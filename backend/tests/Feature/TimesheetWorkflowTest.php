<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Project;
use App\Models\Timesheet;
use App\Services\BurnRateService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesOrganisation;
use Tests\TestCase;

class TimesheetWorkflowTest extends TestCase
{
    use CreatesOrganisation, RefreshDatabase;

    private function submittedTimesheet($member, $project, $task, float $hours = 6.5): Timesheet
    {
        return Timesheet::create([
            'user_id' => $member->id,
            'project_id' => $project->id,
            'task_id' => $task->id,
            'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
            'hours_logged' => $hours,
            'status' => Timesheet::STATUS_SUBMITTED,
            'work_notes' => 'Endpoint transfer + idempotency key.',
        ]);
    }

    public function test_member_can_log_and_submit_a_timesheet(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);

        $response = $this->actingAs($member, 'sanctum')->postJson('/api/v1/timesheets', [
            'task_id' => $task->id,
            'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
            'hours_logged' => 6.5,
            'work_notes' => 'Implementasi endpoint transfer.',
            'submit' => true,
        ]);

        $response->assertStatus(201)->assertJsonPath('data.status', 'submitted');
        $this->assertDatabaseHas('audit_logs', ['action' => 'timesheet.submitted']);
    }

    public function test_hours_outside_the_allowed_range_are_rejected(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);

        foreach ([20, 0.25] as $hours) {
            $this->actingAs($member, 'sanctum')->postJson('/api/v1/timesheets', [
                'task_id' => $task->id,
                'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
                'hours_logged' => $hours,
            ])->assertStatus(422);
        }
    }

    public function test_member_cannot_log_hours_on_a_task_assigned_to_someone_else(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $other = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $this->allocate($other, $project, 32);
        $foreignTask = $this->makeTask($project, $other);

        $this->actingAs($member, 'sanctum')->postJson('/api/v1/timesheets', [
            'task_id' => $foreignTask->id,
            'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
            'hours_logged' => 4,
        ])->assertStatus(403);
    }

    public function test_approval_locks_the_cost_snapshot_and_writes_an_audit_row(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member', ['hourly_rate' => 250000]);
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task, 6.5);

        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.timesheet.status', 'approved')
            ->assertJsonPath('data.timesheet.cost_snapshot', 1625000);

        $timesheet->refresh();
        $this->assertNotNull($timesheet->approved_at);
        $this->assertEquals($pm->id, $timesheet->approved_by);
        $this->assertDatabaseHas('audit_logs', [
            'action' => 'timesheet.approved',
            'entity_id' => $timesheet->id,
        ]);
    }

    public function test_segregation_of_duties_blocks_self_approval(): void
    {
        $member = $this->makeUser('member');
        $pm = $this->makePm();
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task);

        $this->actingAs($member, 'sanctum')
            ->postJson("/api/v1/timesheets/{$timesheet->id}/approve")
            ->assertStatus(403);
    }

    public function test_pm_cannot_decide_a_timesheet_on_a_project_they_do_not_manage(): void
    {
        $owningPm = $this->makePm();
        $otherPm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($owningPm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task);

        $this->actingAs($otherPm, 'sanctum')
            ->postJson("/api/v1/timesheets/{$timesheet->id}/approve")
            ->assertStatus(403);
    }

    public function test_rejection_requires_a_note_of_at_least_ten_characters(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task);

        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/reject", [
            'rejection_note' => 'singkat',
        ])->assertStatus(422);

        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/reject", [
            'rejection_note' => 'Durasi melebihi batas harian; mohon dipecah per sub-task.',
        ])->assertOk()->assertJsonPath('data.status', 'rejected');

        $this->assertDatabaseHas('audit_logs', ['action' => 'timesheet.rejected']);
    }

    public function test_rejected_entry_can_be_corrected_and_resubmitted(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task, 12);

        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/reject", [
            'rejection_note' => 'Durasi melebihi batas harian; mohon dipecah per sub-task.',
        ])->assertOk();

        $this->actingAs($member, 'sanctum')->patchJson("/api/v1/timesheets/{$timesheet->id}", [
            'hours_logged' => 6,
        ])->assertOk()->assertJsonPath('data.hours_logged', 6);

        $this->actingAs($member, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/submit")
            ->assertOk()->assertJsonPath('data.status', 'submitted');
    }

    public function test_a_timesheet_cannot_be_approved_twice(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);
        $timesheet = $this->submittedTimesheet($member, $project, $task);

        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/approve")->assertOk();
        $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/approve")->assertStatus(422);
    }

    public function test_approval_recalculates_project_health_inside_the_same_transaction(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member', ['hourly_rate' => 250000]);
        $project = $this->makeProject($pm, ['budget_hours' => 10, 'budget_amount' => 5000000]);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);

        $this->actingAs($pm, 'sanctum')->getJson("/api/v1/projects/{$project->id}")
            ->assertOk()->assertJsonPath('data.burn.health_status', Project::HEALTH_ON_TRACK);

        $timesheet = $this->submittedTimesheet($member, $project, $task, 12);

        $response = $this->actingAs($pm, 'sanctum')->postJson("/api/v1/timesheets/{$timesheet->id}/approve");
        $response->assertOk();
        $this->assertEquals(Project::HEALTH_OVER_BUDGET, $response->json('data.project_burn.health_status'));
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'health_status' => Project::HEALTH_OVER_BUDGET]);
    }

    public function test_burn_rate_ignores_everything_that_is_not_approved(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member', ['hourly_rate' => 200000]);
        $project = $this->makeProject($pm, ['budget_hours' => 200, 'budget_amount' => 50000000]);
        $task = $this->makeTask($project, $member);

        foreach ([Timesheet::STATUS_APPROVED, Timesheet::STATUS_APPROVED, Timesheet::STATUS_SUBMITTED, Timesheet::STATUS_REJECTED, Timesheet::STATUS_DRAFT] as $index => $status) {
            Timesheet::create([
                'user_id' => $member->id,
                'project_id' => $project->id,
                'task_id' => $task->id,
                'work_date' => CarbonImmutable::now()->subDays($index + 2)->toDateString(),
                'hours_logged' => 8,
                'cost_snapshot' => $status === Timesheet::STATUS_APPROVED ? 1600000 : null,
                'status' => $status,
            ]);
        }

        $summary = app(BurnRateService::class)->summary($project->fresh());

        $this->assertEquals(16, $summary['approved_hours']);
        $this->assertEquals(3200000, $summary['actual_cost']);
        $this->assertEquals(8, $summary['hours_burn_pct']);
        $this->assertEquals(6.4, $summary['cost_burn_pct']);
    }

    public function test_audit_log_exposes_no_mutation_endpoint(): void
    {
        $pm = $this->makePm();
        $log = AuditLog::create([
            'actor_id' => $pm->id,
            'action' => 'test.event',
            'entity_type' => 'test',
            'entity_id' => 1,
            'old_values' => null,
            'new_values' => ['ok' => true],
        ]);

        $this->assertDatabaseHas('audit_logs', ['id' => $log->id]);
        $this->actingAs($pm, 'sanctum')->putJson("/api/v1/audit-logs/{$log->id}")->assertStatus(404);
        $this->actingAs($pm, 'sanctum')->deleteJson("/api/v1/audit-logs/{$log->id}")->assertStatus(404);
    }
}
