<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Timesheet;
use App\Services\BurnRateService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesOrganisation;
use Tests\TestCase;

class BurnRateTest extends TestCase
{
    use CreatesOrganisation, RefreshDatabase;

    public function test_health_classification_follows_the_report_formula(): void
    {
        $service = app(BurnRateService::class);

        // burns beyond budget -> Over Budget
        $this->assertSame(Project::HEALTH_OVER_BUDGET, $service->classify(101, 40, 90));
        $this->assertSame(Project::HEALTH_OVER_BUDGET, $service->classify(50, 100.1, 90));

        // burn more than 10 points ahead of task progress -> At Risk
        $this->assertSame(Project::HEALTH_AT_RISK, $service->classify(58, 30, 20));

        // burn beyond 85% of budget -> At Risk even when it tracks progress
        $this->assertSame(Project::HEALTH_AT_RISK, $service->classify(86, 60, 90));

        // healthy band
        $this->assertSame(Project::HEALTH_ON_TRACK, $service->classify(36, 20, 40));
    }

    public function test_hours_and_cost_burn_are_computed_from_approved_entries_only(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member', ['hourly_rate' => 250000]);
        $project = $this->makeProject($pm, ['budget_hours' => 400, 'budget_amount' => 100000000]);
        $this->allocate($member, $project, 32);
        $task = $this->makeTask($project, $member);

        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $project->id, 'task_id' => $task->id,
            'work_date' => CarbonImmutable::now()->subDays(3)->toDateString(),
            'hours_logged' => 10, 'cost_snapshot' => 2500000, 'status' => 'approved',
        ]);
        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $project->id, 'task_id' => $task->id,
            'work_date' => CarbonImmutable::now()->subDays(2)->toDateString(),
            'hours_logged' => 6, 'cost_snapshot' => 1500000, 'status' => 'approved',
        ]);
        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $project->id, 'task_id' => $task->id,
            'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
            'hours_logged' => 8, 'status' => 'submitted',
        ]);

        $summary = app(BurnRateService::class)->summary($project);

        $this->assertEquals(16, $summary['approved_hours']);
        $this->assertEquals(4000000, $summary['actual_cost']);
        $this->assertEquals(4, $summary['hours_burn_pct']);
        $this->assertEquals(4, $summary['cost_burn_pct']);
        $this->assertEquals(8, $summary['pending_hours']);
        $this->assertEquals(384, $summary['remaining_hours']);
    }

    public function test_progress_is_the_ratio_of_done_tasks(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $project = $this->makeProject($pm, ['budget_hours' => 400, 'budget_amount' => 100000000]);
        $milestone = $this->makeMilestone($project);

        foreach (['done', 'done', 'in_progress', 'todo'] as $status) {
            $this->makeTask($project, $member, ['status' => $status, 'milestone_id' => $milestone->id]);
        }

        $summary = app(BurnRateService::class)->summary($project);

        $this->assertEquals(50, $summary['progress_pct']);
        $this->assertEquals(4, $summary['total_tasks']);
        $this->assertEquals(2, $summary['done_tasks']);
    }

    public function test_portfolio_rolls_up_every_project_and_counts_health_buckets(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member', ['hourly_rate' => 100000]);

        $healthy = $this->makeProject($pm, [
            'code' => 'PRJ-901', 'budget_hours' => 100, 'budget_amount' => 10000000,
        ]);
        $risky = $this->makeProject($pm, [
            'code' => 'PRJ-902', 'budget_hours' => 100, 'budget_amount' => 10000000,
        ]);
        $busted = $this->makeProject($pm, [
            'code' => 'PRJ-903', 'budget_hours' => 80, 'budget_amount' => 10000000,
        ]);

        $taskHealthy = $this->makeTask($healthy, $member, ['status' => 'done']);
        $taskRisky = $this->makeTask($risky, $member, ['status' => 'todo']);
        $taskBusted = $this->makeTask($busted, $member, ['status' => 'todo']);

        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $healthy->id, 'task_id' => $taskHealthy->id,
            'work_date' => CarbonImmutable::now()->subDays(3)->toDateString(),
            'hours_logged' => 20, 'cost_snapshot' => 2000000, 'status' => 'approved',
        ]);
        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $risky->id, 'task_id' => $taskRisky->id,
            'work_date' => CarbonImmutable::now()->subDays(2)->toDateString(),
            'hours_logged' => 90, 'cost_snapshot' => 9000000, 'status' => 'approved',
        ]);
        Timesheet::create([
            'user_id' => $member->id, 'project_id' => $busted->id, 'task_id' => $taskBusted->id,
            'work_date' => CarbonImmutable::now()->subDay()->toDateString(),
            'hours_logged' => 90, 'cost_snapshot' => 9000000, 'status' => 'approved',
        ]);

        $portfolio = app(BurnRateService::class)->portfolio();

        $this->assertCount(3, $portfolio['projects']);
        $this->assertEquals(3, $portfolio['totals']['projects']);
        $this->assertEquals(200, $portfolio['totals']['approved_hours']);
        $this->assertEquals(20000000, $portfolio['totals']['actual_cost']);
        $this->assertEquals(1, $portfolio['totals']['over_budget']);
        $this->assertEquals(1, $portfolio['totals']['at_risk']);
        $this->assertEquals(1, $portfolio['totals']['on_track']);
        $this->assertCount(4, $portfolio['kpis']);
    }

    public function test_dashboard_endpoint_is_role_protected_and_returns_the_kpi_block(): void
    {
        $pm = $this->makePm();
        $this->makeProject($pm, ['code' => 'PRJ-903']);

        $this->actingAs($pm, 'sanctum')->getJson('/api/v1/dashboard/executive')
            ->assertOk()
            ->assertJsonCount(4, 'data.kpis')
            ->assertJsonStructure(['data' => ['totals', 'projects', 'capacity' => ['alerts'], 'trend', 'recent_audit']]);

        $this->actingAs($this->makeUser('member'), 'sanctum')
            ->getJson('/api/v1/dashboard/executive')
            ->assertStatus(403);
    }

    public function test_csv_export_contains_the_portfolio_rows(): void
    {
        $pm = $this->makePm();
        $this->makeProject($pm, ['code' => 'PRJ-904', 'name' => 'Proyek Ekspor']);

        $response = $this->actingAs($pm, 'sanctum')->get('/api/v1/dashboard/executive?export=csv');

        $response->assertOk();
        $this->assertStringContainsString('Kode Proyek', $response->streamedContent());
        $this->assertStringContainsString('PRJ-904', $response->streamedContent());
    }
}
