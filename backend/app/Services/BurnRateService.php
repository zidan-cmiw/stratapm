<?php

namespace App\Services;

use App\Models\Project;
use App\Models\Task;
use App\Models\Timesheet;
use Illuminate\Support\Collection;

/**
 * Burn Rate Analytics (FR-18, FR-19).
 *
 * Only approved timesheets count towards burn: draft, submitted and rejected entries are
 * queue state, never money. Hours come from timesheets.hours_logged and cost from the
 * locked cost_snapshot, so a later rate change cannot rewrite history.
 */
class BurnRateService
{
    public const HEALTH_ON_TRACK = 'on_track';

    public const HEALTH_AT_RISK = 'at_risk';

    public const HEALTH_OVER_BUDGET = 'over_budget';

    /** Aggregate approved hours/cost and task counts for a set of projects in two queries. */
    public function aggregates(Collection $projectIds): array
    {
        $approved = Timesheet::query()
            ->selectRaw("project_id, SUM(hours_logged) as approved_hours, SUM(COALESCE(cost_snapshot,0)) as actual_cost, COUNT(*) as approved_entries")
            ->whereIn('project_id', $projectIds)
            ->where('status', Timesheet::STATUS_APPROVED)
            ->groupBy('project_id')
            ->get()
            ->keyBy('project_id');

        $submitted = Timesheet::query()
            ->selectRaw('project_id, SUM(hours_logged) as pending_hours, COUNT(*) as pending_entries')
            ->whereIn('project_id', $projectIds)
            ->where('status', Timesheet::STATUS_SUBMITTED)
            ->groupBy('project_id')
            ->get()
            ->keyBy('project_id');

        $tasks = Task::query()
            ->selectRaw("project_id, COUNT(*) as total_tasks, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done_tasks")
            ->whereIn('project_id', $projectIds)
            ->groupBy('project_id')
            ->get()
            ->keyBy('project_id');

        return [$approved, $submitted, $tasks];
    }

    public function summary(Project $project): array
    {
        return $this->summariesFor(collect([$project]))[$project->id];
    }

    /** @return array<int, array<string, mixed>> keyed by project id */
    public function summariesFor(Collection $projects): array
    {
        $ids = $projects->pluck('id');
        [$approved, $submitted, $tasks] = $this->aggregates($ids);

        return $projects->mapWithKeys(function (Project $project) use ($approved, $submitted, $tasks) {
            $hourRow = $approved[$project->id] ?? null;
            $pendingRow = $submitted[$project->id] ?? null;
            $taskRow = $tasks[$project->id] ?? null;

            $approvedHours = round((float) ($hourRow->approved_hours ?? 0), 2);
            $actualCost = round((float) ($hourRow->actual_cost ?? 0), 2);
            $pendingHours = round((float) ($pendingRow->pending_hours ?? 0), 2);
            $totalTasks = (int) ($taskRow->total_tasks ?? 0);
            $doneTasks = (int) ($taskRow->done_tasks ?? 0);

            $budgetHours = (float) $project->budget_hours;
            $budgetAmount = (float) $project->budget_amount;

            $hoursBurn = $budgetHours > 0 ? round(($approvedHours / $budgetHours) * 100, 1) : 0.0;
            $costBurn = $budgetAmount > 0 ? round(($actualCost / $budgetAmount) * 100, 1) : 0.0;
            $progress = $totalTasks > 0 ? round(($doneTasks / $totalTasks) * 100, 1) : 0.0;
            $burn = max($hoursBurn, $costBurn);

            return [$project->id => [
                'project_id' => $project->id,
                'code' => $project->code,
                'name' => $project->name,
                'client_name' => $project->client_name,
                'manager_name' => $project->manager?->name,
                'status' => $project->status,
                'start_date' => $project->start_date->toDateString(),
                'end_date' => $project->end_date->toDateString(),
                'budget_hours' => $budgetHours,
                'budget_amount' => $budgetAmount,
                'approved_hours' => $approvedHours,
                'actual_cost' => $actualCost,
                'remaining_hours' => round(max(0, $budgetHours - $approvedHours), 2),
                'remaining_amount' => round(max(0, $budgetAmount - $actualCost), 2),
                'pending_hours' => $pendingHours,
                'hours_burn_pct' => $hoursBurn,
                'cost_burn_pct' => $costBurn,
                'burn_rate_pct' => $burn,
                'progress_pct' => $progress,
                'total_tasks' => $totalTasks,
                'done_tasks' => $doneTasks,
                'health_status' => $this->classify($hoursBurn, $costBurn, $progress),
                'is_over_budget' => $hoursBurn > 100 || $costBurn > 100,
                'approved_entries' => (int) ($hourRow->approved_entries ?? 0),
                'pending_entries' => (int) ($pendingRow->pending_entries ?? 0),
            ]];
        })->all();
    }

    /**
     * Report §3.3: Over Budget when either burn exceeds 100%; At Risk when burn runs more
     * than 10 points ahead of task progress or crosses 85%; otherwise On Track.
     */
    public function classify(float $hoursBurn, float $costBurn, float $progress): string
    {
        $burn = max($hoursBurn, $costBurn);

        if ($hoursBurn > 100 || $costBurn > 100) {
            return self::HEALTH_OVER_BUDGET;
        }

        if ($burn > $progress + 10 || $burn >= 85) {
            return self::HEALTH_AT_RISK;
        }

        return self::HEALTH_ON_TRACK;
    }

    /** Persist the computed health on the project row so lists can sort/filter on it. */
    public function refreshHealth(Project $project): string
    {
        $summary = $this->summary($project);
        $health = $summary['health_status'];

        if ($project->health_status !== $health) {
            $project->forceFill(['health_status' => $health])->save();
        }

        return $health;
    }

    /** Portfolio KPIs for the executive dashboard. */
    public function portfolio(): array
    {
        $projects = Project::query()->with('manager:id,name')->orderBy('code')->get();
        $summaries = $this->summariesFor($projects);

        $budgetHours = array_sum(array_column($summaries, 'budget_hours'));
        $budgetAmount = array_sum(array_column($summaries, 'budget_amount'));
        $approvedHours = array_sum(array_column($summaries, 'approved_hours'));
        $actualCost = array_sum(array_column($summaries, 'actual_cost'));

        $active = $projects->whereIn('status', [Project::STATUS_ACTIVE, Project::STATUS_ON_HOLD])->count();
        $atRisk = count(array_filter($summaries, fn (array $row) => $row['health_status'] === self::HEALTH_AT_RISK));
        $overBudget = count(array_filter($summaries, fn (array $row) => $row['health_status'] === self::HEALTH_OVER_BUDGET));

        $hoursBurn = $budgetHours > 0 ? round(($approvedHours / $budgetHours) * 100, 1) : 0.0;
        $costBurn = $budgetAmount > 0 ? round(($actualCost / $budgetAmount) * 100, 1) : 0.0;

        return [
            'kpis' => [
                [
                    'key' => 'active_projects',
                    'label' => 'Proyek Aktif',
                    'value' => $active,
                    'unit' => 'proyek',
                    'hint' => $projects->count().' proyek dalam portofolio',
                ],
                [
                    'key' => 'cost_burn',
                    'label' => 'Cost Burn Rate',
                    'value' => $costBurn,
                    'unit' => '%',
                    'hint' => 'Rp '.number_format($actualCost, 0, ',', '.').' dari Rp '.number_format($budgetAmount, 0, ',', '.'),
                ],
                [
                    'key' => 'hours_burn',
                    'label' => 'Hours Burn Rate',
                    'value' => $hoursBurn,
                    'unit' => '%',
                    'hint' => number_format($approvedHours, 1, ',', '.').' jam dari '.number_format($budgetHours, 0, ',', '.').' jam',
                ],
                [
                    'key' => 'projects_at_risk',
                    'label' => 'Proyek Berisiko',
                    'value' => $atRisk + $overBudget,
                    'unit' => 'proyek',
                    'hint' => $atRisk.' At Risk · '.$overBudget.' Over Budget',
                ],
            ],
            'totals' => [
                'projects' => $projects->count(),
                'active_projects' => $active,
                'budget_hours' => round($budgetHours, 2),
                'budget_amount' => round($budgetAmount, 2),
                'approved_hours' => round($approvedHours, 2),
                'actual_cost' => round($actualCost, 2),
                'hours_burn_pct' => $hoursBurn,
                'cost_burn_pct' => $costBurn,
                'remaining_amount' => round(max(0, $budgetAmount - $actualCost), 2),
                'on_track' => count(array_filter($summaries, fn (array $row) => $row['health_status'] === self::HEALTH_ON_TRACK)),
                'at_risk' => $atRisk,
                'over_budget' => $overBudget,
            ],
            'projects' => array_values($summaries),
        ];
    }
}
