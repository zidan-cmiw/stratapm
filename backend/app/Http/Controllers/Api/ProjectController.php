<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreProjectRequest;
use App\Http\Requests\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Http\Traits\ApiResponse;
use App\Models\Milestone;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Services\AuditLoggerService;
use App\Services\BurnRateService;
use App\Services\CapacityGuardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ProjectController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly BurnRateService $burnRate,
        private readonly CapacityGuardService $capacityGuard,
        private readonly AuditLoggerService $auditLogger,
    ) {}

    /** GET /api/v1/projects — RBAC-filtered list with live burn summary. */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $projects = Project::query()
            ->with('manager:id,name,email')
            ->when($user->isMember(), function ($query) use ($user) {
                $query->where(function ($inner) use ($user) {
                    $inner->whereHas('allocations', fn ($q) => $q->where('user_id', $user->id))
                        ->orWhereHas('tasks', fn ($q) => $q->where('assignee_id', $user->id))
                        ->orWhereHas('timesheets', fn ($q) => $q->where('user_id', $user->id));
                });
            })
            ->when($request->filled('status'), function ($query) use ($request) {
                $status = (string) $request->string('status');
                // The mockup filter mixes lifecycle and health values; accept both.
                if (in_array($status, Project::STATUSES, true)) {
                    $query->where('status', $status);
                } elseif (in_array($status, ['on_track', 'at_risk', 'over_budget'], true)) {
                    $query->where('health_status', $status);
                }
            })
            ->when($request->filled('health'), fn ($query) => $query->where('health_status', $request->string('health')))
            ->when($request->filled('manager_id'), fn ($query) => $query->where('manager_id', $request->integer('manager_id')))
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.mb_strtolower((string) $request->string('q')).'%';
                $query->where(fn ($inner) => $inner
                    ->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(code) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(client_name) LIKE ?', [$term]));
            })
            ->orderBy('code')
            ->get();

        $this->attachBurn($projects);
        $this->attachTaskCounts($projects);

        return $this->respond(ProjectResource::collection($projects), 'Daftar proyek.', [
            'total' => $projects->count(),
        ]);
    }

    /** GET /api/v1/projects/{project} — detail, milestones, roster and burn. */
    public function show(Request $request, Project $project): JsonResponse
    {
        $user = $request->user();

        if ($user->isMember() && ! $this->memberCanAccess($user, $project)) {
            return $this->respondError('Anda tidak terdaftar pada proyek ini.', 403);
        }

        $project->load(['manager:id,name,email', 'milestones']);

        $taskStats = Task::query()
            ->where('project_id', $project->id)
            ->when($project->milestones->isNotEmpty(), fn ($query) => $query->whereNotNull('milestone_id'))
            ->selectRaw('milestone_id, COUNT(*) as task_count, SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as done_task_count', ['done'])
            ->groupBy('milestone_id')
            ->get()
            ->keyBy('milestone_id');

        $project->milestones->each(function (Milestone $milestone) use ($taskStats) {
            $stats = $taskStats[$milestone->id] ?? null;
            $total = (int) ($stats->task_count ?? 0);
            $done = (int) ($stats->done_task_count ?? 0);
            $milestone->task_count = $total;
            $milestone->done_task_count = $done;
            $milestone->completion_pct = $total > 0 ? round(($done / $total) * 100, 1) : 0;
        });

        $roster = $this->capacityGuard->projectRoster($project);
        $loads = $this->capacityGuard->currentWeekLoads($roster->pluck('user_id')->all());

        $project->roster = $roster->map(function ($allocation) use ($loads) {
            $capacity = (float) ($allocation->user?->weekly_capacity_hours ?? 40);
            $total = $loads[$allocation->user_id] ?? (float) $allocation->allocated_hours_per_week;
            $utilisation = $capacity > 0 ? round(($total / $capacity) * 100, 1) : 0.0;

            return [
                'allocation_id' => $allocation->id,
                'user_id' => $allocation->user_id,
                'name' => $allocation->user?->name,
                'initials' => $allocation->user?->initials,
                'department' => $allocation->user?->department?->name,
                'allocated_hours_per_week' => (float) $allocation->allocated_hours_per_week,
                'total_allocated_hours' => round($total, 2),
                'weekly_capacity_hours' => $capacity,
                'utilisation' => $utilisation,
                'status' => $utilisation > 100 ? 'over_allocated' : ($utilisation >= 70 ? 'optimal' : 'under_utilized'),
                'start_date' => $allocation->start_date->toDateString(),
                'end_date' => $allocation->end_date->toDateString(),
                'is_override' => $allocation->is_override,
            ];
        })->values()->all();

        $project->task_counts = Task::query()
            ->where('project_id', $project->id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $project->burn_summary = $this->burnRate->summary($project);

        return $this->respond(new ProjectResource($project), 'Detail proyek.');
    }

    /** POST /api/v1/projects — Executive and PM (FR-07). */
    public function store(StoreProjectRequest $request): JsonResponse
    {
        $user = $request->user();

        $project = Project::create([
            'code' => $request->filled('code') ? $request->string('code') : $this->nextProjectCode(),
            'name' => $request->string('name'),
            'client_name' => $request->string('client_name'),
            'manager_id' => $request->input('manager_id', $user->id),
            'budget_hours' => $request->input('budget_hours'),
            'budget_amount' => $request->input('budget_amount'),
            'status' => $request->input('status', Project::STATUS_PLANNING),
            'health_status' => Project::HEALTH_ON_TRACK,
            'start_date' => $request->input('start_date'),
            'end_date' => $request->input('end_date'),
        ]);

        $this->auditLogger->log($user, AuditLoggerService::ACTION_PROJECT_CREATED, 'project', $project->id, [], [
            'code' => $project->code,
            'name' => $project->name,
            'budget_hours' => (float) $project->budget_hours,
            'budget_amount' => (float) $project->budget_amount,
            'status' => $project->status,
        ]);

        $project->load('manager:id,name,email');
        $this->attachBurn(collect([$project]));

        return $this->respondCreated(new ProjectResource($project), 'Proyek '.$project->code.' berhasil dibuat.');
    }

    /** PUT /api/v1/projects/{project} — budget, schedule or status changes. */
    public function update(UpdateProjectRequest $request, Project $project): JsonResponse
    {
        $before = [
            'name' => $project->name,
            'budget_hours' => (float) $project->budget_hours,
            'budget_amount' => (float) $project->budget_amount,
            'status' => $project->status,
            'start_date' => $project->start_date->toDateString(),
            'end_date' => $project->end_date->toDateString(),
        ];

        $project->fill($request->only([
            'code', 'name', 'client_name', 'manager_id', 'budget_hours', 'budget_amount', 'status', 'start_date', 'end_date',
        ]))->save();

        $this->auditLogger->log($request->user(), AuditLoggerService::ACTION_PROJECT_UPDATED, 'project', $project->id, $before, [
            'name' => $project->name,
            'budget_hours' => (float) $project->budget_hours,
            'budget_amount' => (float) $project->budget_amount,
            'status' => $project->status,
            'start_date' => $project->start_date->toDateString(),
            'end_date' => $project->end_date->toDateString(),
        ]);

        $this->burnRate->refreshHealth($project);

        $project->load(['manager:id,name,email', 'milestones']);
        $this->attachBurn(collect([$project]));

        return $this->respond(new ProjectResource($project), 'Proyek diperbarui.');
    }

    /** POST /api/v1/projects/{project}/milestones — FR-08. */
    public function storeMilestone(Request $request, Project $project): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'due_date' => ['required', 'date'],
            'status' => ['nullable', 'in:pending,in_progress,completed'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
        ], [
            'title.required' => 'Judul milestone wajib diisi.',
            'due_date.required' => 'Tanggal target milestone wajib diisi.',
        ]);

        $milestone = DB::transaction(function () use ($project, $validated, $request) {
            $sortOrder = $validated['sort_order']
                ?? ((int) Milestone::where('project_id', $project->id)->max('sort_order')) + 1;

            $milestone = $project->milestones()->create([
                'title' => $validated['title'],
                'due_date' => $validated['due_date'],
                'status' => $validated['status'] ?? 'pending',
                'sort_order' => $sortOrder,
            ]);

            $this->auditLogger->log(
                $request->user(),
                AuditLoggerService::ACTION_MILESTONE_CREATED,
                'milestone',
                $milestone->id,
                [],
                ['project_id' => $project->id, 'title' => $milestone->title, 'due_date' => $milestone->due_date->toDateString()]
            );

            return $milestone;
        });

        return $this->respondCreated([
            'id' => $milestone->id,
            'project_id' => $milestone->project_id,
            'title' => $milestone->title,
            'due_date' => $milestone->due_date->toDateString(),
            'status' => $milestone->status,
            'sort_order' => (int) $milestone->sort_order,
            'completion_pct' => 0,
            'task_count' => 0,
            'done_task_count' => 0,
        ], 'Milestone ditambahkan.');
    }

    private function memberCanAccess(User $user, Project $project): bool
    {
        return DB::table('resource_allocations')->where('user_id', $user->id)->where('project_id', $project->id)->exists()
            || Task::where('project_id', $project->id)->where('assignee_id', $user->id)->exists()
            || DB::table('timesheets')->where('user_id', $user->id)->where('project_id', $project->id)->exists();
    }

    private function nextProjectCode(): string
    {
        $last = Project::query()
            ->where('code', 'like', 'PRJ-%')
            ->pluck('code')
            ->map(fn (string $code) => (int) str_replace('PRJ-', '', $code))
            ->max() ?? 0;

        return 'PRJ-'.str_pad((string) ($last + 1), 3, '0', STR_PAD_LEFT);
    }

    private function attachBurn($projects): void
    {
        $summaries = $this->burnRate->summariesFor(collect($projects));
        foreach ($projects as $project) {
            $project->burn_summary = $summaries[$project->id] ?? null;
        }
    }

    private function attachTaskCounts($projects): void
    {
        $counts = Task::query()
            ->whereIn('project_id', collect($projects)->pluck('id'))
            ->selectRaw("project_id, COUNT(*) as total, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done")
            ->groupBy('project_id')
            ->get()
            ->keyBy('project_id');

        foreach ($projects as $project) {
            $row = $counts[$project->id] ?? null;
            $project->task_counts = [
                'total' => (int) ($row->total ?? 0),
                'done' => (int) ($row->done ?? 0),
            ];
        }
    }
}
