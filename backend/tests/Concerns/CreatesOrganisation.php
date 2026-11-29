<?php

namespace Tests\Concerns;

use App\Models\Department;
use App\Models\Milestone;
use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;

trait CreatesOrganisation
{
    protected function makeUser(string $role = 'member', array $attributes = []): User
    {
        $department = Department::firstOrCreate(
            ['code' => $attributes['department_code'] ?? 'BE'],
            ['name' => 'Backend Engineering']
        );

        unset($attributes['department_code']);

        return User::create(array_merge([
            'department_id' => $department->id,
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => 'password123',
            'role' => $role,
            'weekly_capacity_hours' => 40,
            'hourly_rate' => 250000,
            'is_active' => true,
        ], $attributes));
    }

    protected function makePm(array $attributes = []): User
    {
        return $this->makeUser('pm', array_merge(['department_code' => 'PM', 'hourly_rate' => 200000], $attributes));
    }

    protected function makeProject(User $manager, array $attributes = []): Project
    {
        $start = CarbonImmutable::now()->subDays(10);

        return Project::create(array_merge([
            'code' => 'PRJ-'.str_pad((string) random_int(1, 999), 3, '0', STR_PAD_LEFT),
            'name' => 'Core Banking Portal Revamp',
            'client_name' => 'Bank Nusantara Sejahtera',
            'manager_id' => $manager->id,
            'budget_hours' => 400,
            'budget_amount' => 100000000,
            'status' => Project::STATUS_ACTIVE,
            'health_status' => Project::HEALTH_ON_TRACK,
            'start_date' => $start->toDateString(),
            'end_date' => $start->addMonths(2)->toDateString(),
        ], $attributes));
    }

    protected function allocate(User $user, Project $project, float $hours, ?string $start = null, ?string $end = null): ResourceAllocation
    {
        return ResourceAllocation::create([
            'project_id' => $project->id,
            'user_id' => $user->id,
            'allocated_hours_per_week' => $hours,
            'start_date' => $start ?? CarbonImmutable::now()->startOfWeek()->toDateString(),
            'end_date' => $end ?? CarbonImmutable::now()->addWeeks(4)->toDateString(),
            'is_override' => false,
        ]);
    }

    protected function makeMilestone(Project $project, array $attributes = []): Milestone
    {
        return Milestone::create(array_merge([
            'project_id' => $project->id,
            'title' => 'M1 — Fondasi',
            'due_date' => CarbonImmutable::now()->addDays(10)->toDateString(),
            'status' => 'in_progress',
            'sort_order' => 1,
        ], $attributes));
    }

    protected function makeTask(Project $project, ?User $assignee = null, array $attributes = []): Task
    {
        static $sequence = 100;

        return Task::create(array_merge([
            'project_id' => $project->id,
            'milestone_id' => null,
            'assignee_id' => $assignee?->id,
            'code' => 'CB-'.(++$sequence),
            'title' => 'Implement transfer API',
            'priority' => 'high',
            'status' => 'todo',
            'estimated_hours' => 8,
            'due_date' => CarbonImmutable::now()->addDays(7)->toDateString(),
        ], $attributes));
    }
}
