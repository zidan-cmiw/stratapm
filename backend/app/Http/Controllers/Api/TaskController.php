<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTaskRequest;
use App\Http\Requests\UpdateTaskStatusRequest;
use App\Http\Resources\TaskResource;
use App\Http\Traits\ApiResponse;
use App\Models\Milestone;
use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\Task;
use App\Models\User;
use App\Services\AuditLoggerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;

class TaskController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLoggerService $auditLogger) {}

    /** GET /api/v1/projects/{project}/tasks — grouped for the 4-column Kanban (FR-11). */
    public function index(Request $request, Project $project): JsonResponse
    {
        $user = $request->user();

        if ($user->isMember() && ! $this->memberParticipates($user, $project)) {
            return $this->respondError('Anda tidak terdaftar pada proyek ini.', 403);
        }

        $tasks = Task::query()
            ->with(['assignee:id,name', 'milestone:id,title'])
            ->withSum(['timesheets as logged_hours' => fn ($query) => $query->where('status', 'approved')], 'hours_logged')
            ->where('project_id', $project->id)
            ->when($request->filled('milestone_id'), fn ($query) => $query->where('milestone_id', $request->integer('milestone_id')))
            ->when($request->filled('priority'), fn ($query) => $query->where('priority', $request->string('priority')))
            ->when($request->filled('assignee_id'), fn ($query) => $query->where('assignee_id', $request->integer('assignee_id')))
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.mb_strtolower((string) $request->string('q')).'%';
                $query->where(fn ($inner) => $inner
                    ->whereRaw('LOWER(title) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(code) LIKE ?', [$term]));
            })
            ->orderByRaw("CASE priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END")
            ->orderBy('id')
            ->get();

        $columns = collect(Task::STATUSES)->mapWithKeys(fn (string $status) => [
            $status => $tasks->where('status', $status)
                ->map(fn (Task $task) => (new TaskResource($task))->resolve($request))
                ->values()
                ->all(),
        ]);

        return $this->respond([
            'project' => ['id' => $project->id, 'code' => $project->code, 'name' => $project->name],
            'columns' => $columns,
            'tasks' => TaskResource::collection($tasks),
        ], 'Papan Kanban proyek '.$project->code.'.', [
            'counts' => collect(Task::STATUSES)->mapWithKeys(fn (string $status) => [$status => $tasks->where('status', $status)->count()]),
            'total' => $tasks->count(),
            'estimated_hours' => round((float) $tasks->sum('estimated_hours'), 2),
        ]);
    }

    /** POST /api/v1/projects/{project}/tasks — FR-10. */
    public function store(StoreTaskRequest $request, Project $project): JsonResponse
    {
        $assigneeId = $request->integer('assignee_id') ?: null;

        if ($assigneeId) {
            $assignee = User::find($assigneeId);
            $allocated = ResourceAllocation::where('project_id', $project->id)
                ->where('user_id', $assigneeId)
                ->exists();

            if ($assignee && $assignee->isMember() && ! $allocated) {
                return $this->respondError(
                    'Engineer tersebut belum dialokasikan ke proyek ini. Tambahkan alokasi terlebih dahulu agar beban kapasitasnya terhitung.',
                    422
                );
            }
        }

        if ($request->filled('milestone_id')) {
            $belongs = Milestone::where('id', $request->integer('milestone_id'))
                ->where('project_id', $project->id)
                ->exists();

            if (! $belongs) {
                return $this->respondError('Milestone yang dipilih bukan milik proyek ini.', 422);
            }
        }

        $task = DB::transaction(function () use ($request, $project, $assigneeId) {
            $task = Task::create([
                'project_id' => $project->id,
                'milestone_id' => $request->input('milestone_id'),
                'assignee_id' => $assigneeId,
                'code' => $this->nextTaskCode($project),
                'title' => $request->string('title'),
                'priority' => $request->input('priority', 'medium'),
                'status' => $request->input('status', 'todo'),
                'estimated_hours' => $request->input('estimated_hours'),
                'due_date' => $request->input('due_date'),
            ]);

            $this->auditLogger->log($request->user(), AuditLoggerService::ACTION_TASK_CREATED, 'task', $task->id, [], [
                'project_id' => $project->id,
                'code' => $task->code,
                'title' => $task->title,
                'priority' => $task->priority,
                'assignee_id' => $task->assignee_id,
                'estimated_hours' => (float) $task->estimated_hours,
            ]);

            return $task;
        });

        $task->load(['assignee:id,name', 'milestone:id,title']);
        $task->logged_hours = 0;

        return $this->respondCreated(new TaskResource($task), 'Task '.$task->code.' ditambahkan ke kolom To Do.');
    }

    /** PATCH /api/v1/tasks/{task}/status — Kanban transition (FR-12, US-14). */
    public function updateStatus(UpdateTaskStatusRequest $request, Task $task): JsonResponse
    {
        $user = $request->user();
        $task->load('project:id,code,name,manager_id');

        if ($user->isMember()) {
            if ((int) $task->assignee_id !== (int) $user->id) {
                return $this->respondError('Anda hanya dapat memindahkan task yang ditugaskan kepada Anda.', 403);
            }

            if (! $this->memberParticipates($user, $task->project)) {
                return $this->respondError('Anda tidak terdaftar pada proyek ini.', 403);
            }
        }

        $from = $task->status;
        $to = (string) $request->string('status');

        if ($from === $to) {
            return $this->respond(new TaskResource($task), 'Status task tidak berubah.');
        }

        DB::transaction(function () use ($request, $task, $from, $to) {
            $task->update(['status' => $to]);

            if ($task->milestone_id) {
                $this->syncMilestoneStatus($task->milestone_id);
            }

            $this->auditLogger->log(
                $request->user(),
                AuditLoggerService::ACTION_TASK_STATUS_CHANGED,
                'task',
                $task->id,
                ['status' => $from],
                ['status' => $to, 'code' => $task->code, 'project_id' => $task->project_id]
            );
        });

        $task->load(['assignee:id,name', 'milestone:id,title']);
        $task->logged_hours = (float) $task->timesheets()->where('status', 'approved')->sum('hours_logged');

        return $this->respond(new TaskResource($task), 'Task '.$task->code.' dipindahkan ke '.$this->statusLabel($to).'.', [
            'from' => $from,
            'to' => $to,
            'milestone' => $task->milestone_id ? $this->milestoneProgress($task->milestone_id) : null,
        ]);
    }

    private function memberParticipates(User $user, Project $project): bool
    {
        return ResourceAllocation::where('user_id', $user->id)->where('project_id', $project->id)->exists()
            || Task::where('project_id', $project->id)->where('assignee_id', $user->id)->exists();
    }

    private function syncMilestoneStatus(int $milestoneId): void
    {
        $milestone = Milestone::find($milestoneId);
        if (! $milestone) {
            return;
        }

        $total = Task::where('milestone_id', $milestoneId)->count();
        $done = Task::where('milestone_id', $milestoneId)->where('status', 'done')->count();
        $active = Task::where('milestone_id', $milestoneId)
            ->whereIn('status', ['in_progress', 'in_review'])
            ->exists();

        $status = match (true) {
            $total > 0 && $done === $total => 'completed',
            $active || $done > 0 => 'in_progress',
            default => 'pending',
        };

        if ($milestone->status !== $status) {
            $milestone->update(['status' => $status]);
        }
    }

    private function milestoneProgress(int $milestoneId): array
    {
        $milestone = Milestone::withCount([
            'tasks as task_count',
            'tasks as done_task_count' => fn ($query) => $query->where('status', 'done'),
        ])->find($milestoneId);

        $total = (int) ($milestone->task_count ?? 0);
        $done = (int) ($milestone->done_task_count ?? 0);

        return [
            'id' => $milestoneId,
            'status' => $milestone?->status,
            'completion_pct' => $total > 0 ? round(($done / $total) * 100, 1) : 0,
        ];
    }

    private function nextTaskCode(Project $project): string
    {
        $codes = Task::where('project_id', $project->id)->pluck('code');

        $prefix = $codes->isNotEmpty()
            ? Str::before((string) $codes->first(), '-')
            : $this->projectPrefix($project);

        $max = $codes
            ->map(fn (string $code) => (int) Str::afterLast($code, '-'))
            ->max() ?? 0;

        do {
            $candidate = $prefix.'-'.($max + 1);
            $max++;
        } while (Task::where('code', $candidate)->exists());

        return $candidate;
    }

    private function projectPrefix(Project $project): string
    {
        $words = preg_split('/\s+/', trim($project->name)) ?: [];
        $letters = '';
        foreach ($words as $word) {
            if ($word !== '' && ctype_alpha($word[0])) {
                $letters .= mb_strtoupper($word[0]);
            }
            if (mb_strlen($letters) === 2) {
                break;
            }
        }

        return $letters !== '' ? $letters : 'TSK';
    }

    private function statusLabel(string $status): string
    {
        return match ($status) {
            'todo' => 'To Do',
            'in_progress' => 'In Progress',
            'in_review' => 'In Review',
            'done' => 'Done',
            default => $status,
        };
    }
}
