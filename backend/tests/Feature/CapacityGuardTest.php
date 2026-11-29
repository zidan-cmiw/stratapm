<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\User;
use App\Services\CapacityGuardService;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Concerns\CreatesOrganisation;
use Tests\TestCase;

class CapacityGuardTest extends TestCase
{
    use CreatesOrganisation, RefreshDatabase;

    private function weekStart(): string
    {
        return CarbonImmutable::now()->startOfWeek()->toDateString();
    }

    private function weekEnd(): string
    {
        return CarbonImmutable::now()->addWeeks(4)->toDateString();
    }

    public function test_guard_allows_an_allocation_that_stays_within_capacity(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member', ['weekly_capacity_hours' => 40]);
        $project = $this->makeProject($pm);
        $other = $this->makeProject($pm);

        $this->allocate($engineer, $other, 20, $this->weekStart(), $this->weekEnd());

        $guard = app(CapacityGuardService::class)->evaluate($engineer, 16, $this->weekStart(), $this->weekEnd());

        $this->assertFalse($guard['over_allocated']);
        $this->assertEquals(36, $guard['weeks'][0]['total_hours']);
        $this->assertEquals(90, $guard['utilisation']);
        $this->assertEquals('optimal', $guard['status']);
        $this->assertEquals(0, $guard['excess_hours']);
    }

    public function test_guard_flags_over_allocation_with_excess_and_utilisation(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member', ['weekly_capacity_hours' => 40]);
        $project = $this->makeProject($pm);
        $other = $this->makeProject($pm);

        $this->allocate($engineer, $other, 36, $this->weekStart(), $this->weekEnd());

        $guard = app(CapacityGuardService::class)->evaluate($engineer, 12, $this->weekStart(), $this->weekEnd());

        $this->assertTrue($guard['over_allocated']);
        $this->assertEquals(48, $guard['worst_week']['total_hours']);
        $this->assertEquals(120, $guard['utilisation']);
        $this->assertEquals(8, $guard['excess_hours']);
        $this->assertEquals('over_allocated', $guard['status']);
    }

    public function test_guard_recommends_a_peer_that_still_has_capacity(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member');
        $peer = $this->makeUser('member');
        $project = $this->makeProject($pm);

        $this->allocate($engineer, $project, 36, $this->weekStart(), $this->weekEnd());
        $this->allocate($peer, $project, 28, $this->weekStart(), $this->weekEnd());

        $guard = app(CapacityGuardService::class)->evaluate($engineer, 12, $this->weekStart(), $this->weekEnd());

        $this->assertNotEmpty($guard['alternatives']);
        $alternative = $guard['alternatives'][0];
        $this->assertEquals($peer->id, $alternative['user_id']);
        $this->assertEquals(28, $alternative['allocated_hours']);
        $this->assertEquals(12, $alternative['available_hours']);
        $this->assertTrue($alternative['fits_request']);
    }

    public function test_capacity_matrix_lists_every_engineer_with_four_weeks(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $this->allocate($engineer, $project, 44, $this->weekStart(), $this->weekEnd());

        $this->actingAs($pm, 'sanctum')->getJson('/api/v1/allocations/capacity-matrix?weeks=4')
            ->assertOk()
            ->assertJsonCount(1, 'data.rows')
            ->assertJsonCount(4, 'data.weeks')
            ->assertJsonPath('data.rows.0.weeks.0.status', 'over_allocated')
            ->assertJsonPath('data.alerts.0.excess_hours', 4);
    }

    public function test_member_only_sees_their_own_row_and_no_rates(): void
    {
        $pm = $this->makePm();
        $member = $this->makeUser('member');
        $colleague = $this->makeUser('member');
        $project = $this->makeProject($pm);

        $this->allocate($member, $project, 20, $this->weekStart(), $this->weekEnd());
        $this->allocate($colleague, $project, 24, $this->weekStart(), $this->weekEnd());

        $response = $this->actingAs($member, 'sanctum')->getJson('/api/v1/allocations/capacity-matrix');

        $response->assertOk()->assertJsonCount(1, 'data.rows');
        $this->assertSame($member->id, $response->json('data.rows.0.user_id'));
        $response->assertJsonMissingPath('data.rows.0.hourly_rate');
    }

    public function test_api_rejects_over_allocation_until_it_is_confirmed(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member');
        $project = $this->makeProject($pm);
        $other = $this->makeProject($pm);

        $this->allocate($engineer, $project, 36, $this->weekStart(), $this->weekEnd());

        $payload = [
            'project_id' => $other->id,
            'user_id' => $engineer->id,
            'allocated_hours_per_week' => 12,
            'start_date' => $this->weekStart(),
            'end_date' => $this->weekEnd(),
        ];

        $blocked = $this->actingAs($pm, 'sanctum')->postJson('/api/v1/allocations', $payload);
        $blocked->assertStatus(422)->assertJsonPath('guard.over_allocated', true);
        $this->assertDatabaseCount('resource_allocations', 1);

        $confirmed = $this->actingAs($pm, 'sanctum')->postJson('/api/v1/allocations', $payload + ['confirm_override' => true]);
        $confirmed->assertStatus(201)->assertJsonPath('data.allocation.is_override', true);
        $this->assertDatabaseCount('resource_allocations', 2);

        $this->assertDatabaseHas('audit_logs', [
            'action' => 'allocation.over_allocation_override',
            'entity_type' => 'resource_allocation',
        ]);
    }

    public function test_allocations_are_rejected_when_hours_are_not_positive(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member');
        $project = $this->makeProject($pm);

        $this->actingAs($pm, 'sanctum')->postJson('/api/v1/allocations', [
            'project_id' => $project->id,
            'user_id' => $engineer->id,
            'allocated_hours_per_week' => 0,
            'start_date' => $this->weekStart(),
            'end_date' => $this->weekEnd(),
        ])->assertStatus(422);
    }

    public function test_weekly_capacity_is_read_from_the_user_record(): void
    {
        $pm = $this->makePm();
        $engineer = $this->makeUser('member', ['weekly_capacity_hours' => 32]);
        $project = $this->makeProject($pm);

        $this->allocate($engineer, $project, 16, $this->weekStart(), $this->weekEnd());

        $guard = app(CapacityGuardService::class)->evaluate($engineer, 20, $this->weekStart(), $this->weekEnd());

        $this->assertTrue($guard['over_allocated']);
        $this->assertEquals(36, $guard['worst_week']['total_hours']);
        $this->assertEquals(112.5, $guard['utilisation']);

        $more = app(CapacityGuardService::class)->evaluate($engineer, 8, $this->weekStart(), $this->weekEnd());
        $this->assertFalse($more['over_allocated']);
        $this->assertEquals(75, $more['utilisation']);
    }

    public function test_capacity_matrix_is_available_to_a_member_but_not_user_management(): void
    {
        $member = $this->makeUser('member');

        $this->actingAs($member, 'sanctum')->getJson('/api/v1/allocations/capacity-matrix')->assertOk();
        $this->actingAs($member, 'sanctum')->postJson('/api/v1/allocations', [])->assertStatus(403);
        $this->assertSame(0, AuditLog::where('entity_type', 'resource_allocation')->count());
    }
}
