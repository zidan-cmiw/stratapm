<?php

namespace App\Services;

use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Capacity Guard Engine (FR-13 … FR-15).
 *
 * Utilisation is computed per ISO week: the sum of every allocation that is active
 * during that week divided by the engineer's weekly capacity. The engine answers three
 * questions the UI needs: how loaded is each engineer per week, would this new
 * allocation push anyone over 100%, and who else in the department still has room.
 */
class CapacityGuardService
{
    public const BAND_UNDER = 'under_utilized';

    public const BAND_OPTIMAL = 'optimal';

    public const BAND_OVER = 'over_allocated';

    public const MONTHS_ID = [
        1 => 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
        'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
    ];

    /** Monday-based week boundaries that overlap the allocation range. */
    public function weeksBetween(string $startDate, string $endDate, int $limit = 8): array
    {
        $start = CarbonImmutable::parse($startDate)->startOfWeek(CarbonInterface::MONDAY);
        $end = CarbonImmutable::parse($endDate)->endOfWeek(CarbonInterface::SUNDAY);

        $weeks = [];
        for ($cursor = $start; $cursor->lessThanOrEqualTo($end) && count($weeks) < $limit; $cursor = $cursor->addWeek()) {
            $weeks[] = $this->weekDescriptor($cursor);
        }

        return $weeks;
    }

    public function weekDescriptor(CarbonImmutable $weekStart): array
    {
        $weekEnd = $weekStart->endOfWeek(CarbonInterface::SUNDAY);
        $thisMonth = self::MONTHS_ID[(int) $weekStart->month];
        $endMonth = self::MONTHS_ID[(int) $weekEnd->month];

        $label = $weekStart->month === $weekEnd->month
            ? sprintf('%d–%d %s', $weekStart->day, $weekEnd->day, $endMonth)
            : sprintf('%d %s – %d %s', $weekStart->day, $thisMonth, $weekEnd->day, $endMonth);

        return [
            'start' => $weekStart->toDateString(),
            'end' => $weekEnd->toDateString(),
            'label' => $label,
            'iso_week' => (int) $weekStart->isoWeek,
            'is_current' => $weekStart->isSameWeek(CarbonImmutable::now()),
        ];
    }

    /** The N upcoming weeks starting with the current one. */
    public function upcomingWeeks(int $count = 4): array
    {
        $start = CarbonImmutable::now()->startOfWeek(CarbonInterface::MONDAY);

        return collect(range(0, max(0, $count - 1)))
            ->map(fn (int $offset) => $this->weekDescriptor($start->addWeeks($offset)))
            ->all();
    }

    public function bandFor(float $utilisation): string
    {
        return match (true) {
            $utilisation > 100 => self::BAND_OVER,
            $utilisation >= 70 => self::BAND_OPTIMAL,
            default => self::BAND_UNDER,
        };
    }

    /**
     * Weekly load matrix for every active engineer (or a single engineer for the member
     * view). One allocation query drives every cell.
     */
    public function capacityMatrix(int $weeks = 4, ?int $onlyUserId = null, bool $includeRates = true): array
    {
        $weekList = $this->upcomingWeeks($weeks);
        $rangeStart = $weekList[0]['start'];
        $rangeEnd = $weekList[count($weekList) - 1]['end'];

        $users = User::query()
            ->with('department:id,code,name')
            ->where('role', User::ROLE_MEMBER)
            ->where('is_active', true)
            ->when($onlyUserId, fn ($query) => $query->whereKey($onlyUserId))
            ->orderBy('name')
            ->get();

        $allocations = ResourceAllocation::query()
            ->with('project:id,code,name,status')
            ->whereIn('user_id', $users->pluck('id'))
            ->whereDate('start_date', '<=', $rangeEnd)
            ->whereDate('end_date', '>=', $rangeStart)
            ->get();

        $rows = $users->map(function (User $user) use ($weekList, $allocations, $includeRates) {
            $userAllocations = $allocations->where('user_id', $user->id);
            $capacity = (float) $user->weekly_capacity_hours;

            $cells = collect($weekList)->map(function (array $week) use ($userAllocations, $capacity) {
                $active = $userAllocations->filter(
                    fn (ResourceAllocation $allocation) => $allocation->start_date->toDateString() <= $week['end']
                        && $allocation->end_date->toDateString() >= $week['start']
                );

                $hours = round((float) $active->sum('allocated_hours_per_week'), 2);
                $utilisation = $capacity > 0 ? round(($hours / $capacity) * 100, 1) : 0.0;

                return [
                    'week_start' => $week['start'],
                    'hours' => $hours,
                    'utilisation' => $utilisation,
                    'status' => $this->bandFor($utilisation),
                    'projects' => $active->map(fn (ResourceAllocation $allocation) => [
                        'allocation_id' => $allocation->id,
                        'project_id' => $allocation->project_id,
                        'code' => $allocation->project?->code,
                        'name' => $allocation->project?->name,
                        'hours' => (float) $allocation->allocated_hours_per_week,
                    ])->values()->all(),
                ];
            });

            return [
                'user_id' => $user->id,
                'name' => $user->name,
                'role' => $user->role,
                'department' => $user->department ? [
                    'id' => $user->department->id,
                    'code' => $user->department->code,
                    'name' => $user->department->name,
                ] : null,
                'weekly_capacity_hours' => $capacity,
                ...($includeRates ? ['hourly_rate' => (float) $user->hourly_rate] : []),
                'weeks' => $cells->all(),
                'total_hours' => round($cells->sum('hours'), 2),
                'peak_utilisation' => $cells->max('utilisation') ?? 0,
            ];
        })->values();

        $alerts = $rows->flatMap(fn (array $row) => collect($row['weeks'])
            ->filter(fn (array $cell) => $cell['status'] === self::BAND_OVER)
            ->map(fn (array $cell) => [
                'user_id' => $row['user_id'],
                'user_name' => $row['name'],
                'department' => $row['department']['name'] ?? null,
                'week_start' => $cell['week_start'],
                'hours' => $cell['hours'],
                'capacity' => $row['weekly_capacity_hours'],
                'utilisation' => $cell['utilisation'],
                'excess_hours' => round($cell['hours'] - $row['weekly_capacity_hours'], 2),
            ]))->values();

        $totalCapacity = round($rows->sum('weekly_capacity_hours') * count($weekList), 2);
        $totalAllocated = round($rows->sum('total_hours'), 2);

        return [
            'weeks' => $weekList,
            'rows' => $rows->all(),
            'alerts' => $alerts->all(),
            'summary' => [
                'engineers' => $rows->count(),
                'over_allocated_engineers' => $rows->filter(fn (array $row) => $row['peak_utilisation'] > 100)->count(),
                'alerts' => $alerts->count(),
                'allocated_hours' => $totalAllocated,
                'capacity_hours' => $totalCapacity,
                'avg_utilisation' => $totalCapacity > 0 ? round(($totalAllocated / $totalCapacity) * 100, 1) : 0.0,
            ],
        ];
    }

    /**
     * Run the guard for a proposed allocation without persisting anything.
     * Returns the per-week projection, the worst case, and same-department relief.
     */
    public function evaluate(
        User $user,
        float $hoursPerWeek,
        string $startDate,
        string $endDate,
        ?int $ignoreAllocationId = null
    ): array {
        $weekList = $this->weeksBetween($startDate, $endDate);
        $capacity = (float) $user->weekly_capacity_hours;

        $existing = ResourceAllocation::query()
            ->with('project:id,code,name')
            ->where('user_id', $user->id)
            ->when($ignoreAllocationId, fn ($query) => $query->whereKeyNot($ignoreAllocationId))
            ->whereDate('start_date', '<=', $endDate)
            ->whereDate('end_date', '>=', $startDate)
            ->get();

        $projection = collect($weekList)->map(function (array $week) use ($existing, $hoursPerWeek, $capacity) {
            $active = $existing->filter(
                fn (ResourceAllocation $allocation) => $allocation->start_date->toDateString() <= $week['end']
                    && $allocation->end_date->toDateString() >= $week['start']
            );

            $existingHours = round((float) $active->sum('allocated_hours_per_week'), 2);
            $total = round($existingHours + $hoursPerWeek, 2);
            $utilisation = $capacity > 0 ? round(($total / $capacity) * 100, 1) : 0.0;

            return [
                'week_start' => $week['start'],
                'week_label' => $week['label'],
                'existing_hours' => $existingHours,
                'requested_hours' => $hoursPerWeek,
                'total_hours' => $total,
                'capacity_hours' => $capacity,
                'utilisation' => $utilisation,
                'excess_hours' => round(max(0, $total - $capacity), 2),
                'status' => $this->bandFor($utilisation),
                'projects' => $active->map(fn (ResourceAllocation $allocation) => [
                    'project_id' => $allocation->project_id,
                    'code' => $allocation->project?->code,
                    'name' => $allocation->project?->name,
                    'hours' => (float) $allocation->allocated_hours_per_week,
                ])->values()->all(),
            ];
        })->values();

        $worstWeek = $projection->sortByDesc('utilisation')->first();
        $overAllocated = $projection->contains(fn (array $week) => $week['total_hours'] > $capacity);
        $excessHours = round((float) $projection->max('excess_hours'), 2);

        return [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'department_id' => $user->department_id,
                'weekly_capacity_hours' => $capacity,
            ],
            'requested_hours_per_week' => $hoursPerWeek,
            'over_allocated' => $overAllocated,
            'excess_hours' => $excessHours,
            'utilisation' => $worstWeek['utilisation'] ?? 0.0,
            'status' => $this->bandFor((float) ($worstWeek['utilisation'] ?? 0)),
            'weeks' => $projection->all(),
            'worst_week' => $worstWeek,
            'alternatives' => $overAllocated
                ? $this->availablePeers($user, $hoursPerWeek, $worstWeek['week_start'] ?? $startDate)
                : [],
        ];
    }

    /**
     * Portfolio-level attention list for the dashboard: one card per over-allocated
     * engineer, with the projects that caused it and one concrete reassignment suggestion
     * (the same relief logic the Allocation Guard returns).
     */
    public function attentionList(int $limit = 3): array
    {
        $matrix = $this->capacityMatrix(4);
        $rows = collect($matrix['rows'])->keyBy('user_id');

        $byUser = [];
        foreach ($matrix['alerts'] as $alert) {
            $byUser[$alert['user_id']][] = $alert;
        }

        $items = [];
        foreach ($byUser as $userId => $alerts) {
            $row = $rows->get($userId);
            if (! $row) {
                continue;
            }

            usort($alerts, fn (array $a, array $b) => $b['utilisation'] <=> $a['utilisation']);
            $worst = $alerts[0];
            $worstCell = collect($row['weeks'])->firstWhere('week_start', $worst['week_start']);

            $projects = collect($worstCell['projects'] ?? [])
                ->map(fn (array $project) => [
                    'code' => $project['code'],
                    'name' => $project['name'],
                    'hours' => (float) $project['hours'],
                ])
                ->values()
                ->all();

            $engineer = User::find($userId);
            $suggestion = null;
            if ($engineer) {
                $candidates = $this->availablePeers($engineer, (float) $worst['excess_hours'], $worst['week_start'], 1);
                $suggestion = $candidates[0] ?? null;
            }

            $items[] = [
                'user_id' => $userId,
                'name' => $row['name'],
                'department' => $row['department']['name'] ?? null,
                'capacity_hours' => (float) $row['weekly_capacity_hours'],
                'peak_hours' => (float) $worst['hours'],
                'peak_utilisation' => (float) $worst['utilisation'],
                'excess_hours' => (float) $worst['excess_hours'],
                'weeks_over' => count($alerts),
                'week_start' => $worst['week_start'],
                'projects' => $projects,
                'suggestion' => $suggestion ? [
                    'user_id' => $suggestion['user_id'],
                    'name' => $suggestion['name'],
                    'available_hours' => $suggestion['available_hours'],
                    'same_department' => $suggestion['same_department'],
                ] : null,
            ];
        }

        usort($items, fn (array $a, array $b) => $b['excess_hours'] <=> $a['excess_hours']);

        return array_slice($items, 0, $limit);
    }

    /** Total allocations per engineer for the current Monday-based week. */
    public function currentWeekLoads(array $userIds): array
    {
        if ($userIds === []) {
            return [];
        }

        $week = $this->weekDescriptor(CarbonImmutable::now()->startOfWeek(CarbonInterface::MONDAY));

        return ResourceAllocation::query()
            ->selectRaw('user_id, SUM(allocated_hours_per_week) as total_hours')
            ->whereIn('user_id', $userIds)
            ->whereDate('start_date', '<=', $week['end'])
            ->whereDate('end_date', '>=', $week['start'])
            ->groupBy('user_id')
            ->pluck('total_hours', 'user_id')
            ->map(fn ($hours) => (float) $hours)
            ->all();
    }

    /**
     * Engineers with spare capacity in the given week, best first. Same-department peers
     * are preferred, but a peer from another department is offered when the department has
     * nobody free — an engineer on leave is still a valid place to move work to.
     */
    public function availablePeers(User $user, float $hoursNeeded, string $weekStart, int $limit = 3): array
    {
        $week = $this->weekDescriptor(CarbonImmutable::parse($weekStart)->startOfWeek(CarbonInterface::MONDAY));

        $peers = User::query()
            ->with('department:id,code,name')
            ->where('role', User::ROLE_MEMBER)
            ->where('is_active', true)
            ->whereKeyNot($user->id)
            ->get();

        $loads = ResourceAllocation::query()
            ->selectRaw('user_id, SUM(allocated_hours_per_week) as total_hours')
            ->whereIn('user_id', $peers->pluck('id'))
            ->whereDate('start_date', '<=', $week['end'])
            ->whereDate('end_date', '>=', $week['start'])
            ->groupBy('user_id')
            ->pluck('total_hours', 'user_id');

        return $peers
            ->map(function (User $peer) use ($loads, $week, $user, $hoursNeeded) {
                $load = round((float) ($loads[$peer->id] ?? 0), 2);
                $capacity = (float) $peer->weekly_capacity_hours;
                $available = round(max(0, $capacity - $load), 2);

                return [
                    'user_id' => $peer->id,
                    'name' => $peer->name,
                    'department' => $peer->department?->name,
                    'same_department' => $peer->department_id === $user->department_id,
                    'allocated_hours' => $load,
                    'capacity_hours' => $capacity,
                    'available_hours' => $available,
                    'utilisation' => $capacity > 0 ? round(($load / $capacity) * 100, 1) : 0.0,
                    'fits_request' => $available >= $hoursNeeded,
                    'week_start' => $week['start'],
                ];
            })
            ->filter(fn (array $peer) => $peer['available_hours'] > 0)
            ->sortByDesc(fn (array $peer) => [
                $peer['fits_request'] ? 1 : 0,
                $peer['same_department'] ? 1 : 0,
                $peer['available_hours'],
            ])
            ->take($limit)
            ->values()
            ->all();
    }

    /** Utilisation for a single engineer across a week — used by the member capacity card. */
    public function userWeekLoad(User $user, string $weekStart): array
    {
        return $this->evaluate($user, 0, $weekStart, $weekStart)['weeks'][0]
            ?? ['total_hours' => 0, 'utilisation' => 0, 'status' => self::BAND_UNDER, 'projects' => []];
    }

    /** Project roster (allocated engineers) for the project detail screen. */
    public function projectRoster(Project $project): Collection
    {
        return ResourceAllocation::query()
            ->with(['user:id,name,email,role,department_id,weekly_capacity_hours,hourly_rate', 'user.department:id,code,name'])
            ->where('project_id', $project->id)
            ->orderByDesc('allocated_hours_per_week')
            ->get();
    }
}
