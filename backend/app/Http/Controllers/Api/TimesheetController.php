<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RejectTimesheetRequest;
use App\Http\Requests\StoreTimesheetRequest;
use App\Http\Resources\TimesheetResource;
use App\Http\Traits\ApiResponse;
use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\Task;
use App\Models\Timesheet;
use App\Models\User;
use App\Services\AuditLoggerService;
use App\Services\BurnRateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TimesheetController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly AuditLoggerService $auditLogger,
        private readonly BurnRateService $burnRate,
    ) {}

    /**
     * GET /api/v1/timesheets?scope=mine|queue|history
     * mine    → the caller's own log, every status.
     * queue   → submitted entries waiting for a decision (PM sees own projects, Executive sees all).
     * history → approved entries (PM: projects they manage; Executive: all), for the
     *           "Approved History" tab in mockup 06.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $requestedScope = (string) $request->string('scope', 'mine');
        $scope = $user->isMember()
            ? 'mine'
            : (in_array($requestedScope, ['queue', 'history'], true) ? $requestedScope : 'mine');

        $query = Timesheet::query()
            ->with(['user:id,name,hourly_rate', 'project:id,code,name', 'task:id,code,title', 'approver:id,name'])
            ->when($scope === 'mine', fn ($q) => $q->where('user_id', $user->id))
            ->when($scope === 'queue', function ($q) use ($user) {
                $q->where('status', Timesheet::STATUS_SUBMITTED);

                if ($user->isPm()) {
                    $q->whereHas('project', fn ($project) => $project->where('manager_id', $user->id));
                }
            })
            ->when($scope === 'history', function ($q) use ($user) {
                $q->where('status', Timesheet::STATUS_APPROVED);

                if ($user->isPm()) {
                    $q->whereHas('project', fn ($project) => $project->where('manager_id', $user->id));
                }
            })
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')))
            ->when($request->filled('project_id'), fn ($q) => $q->where('project_id', $request->integer('project_id')))
            ->when($request->filled('month'), function ($q) use ($request) {
                $q->whereYear('work_date', (int) substr((string) $request->string('month'), 0, 4))
                    ->whereMonth('work_date', (int) substr((string) $request->string('month'), 5, 2));
            })
            ->when($request->filled('from'), fn ($q) => $q->whereDate('work_date', '>=', $request->date('from')))
            ->when($request->filled('to'), fn ($q) => $q->whereDate('work_date', '<=', $request->date('to')));

        $summaryQuery = clone $query;

        $entries = $query
            ->orderByRaw($scope === 'queue' ? 'work_date asc' : 'work_date desc')
            ->orderByDesc('id')
            ->limit((int) min(500, $request->integer('limit', 200)))
            ->get();

        $summary = [
            'draft' => ['entries' => 0, 'hours' => 0.0],
            'submitted' => ['entries' => 0, 'hours' => 0.0],
            'approved' => ['entries' => 0, 'hours' => 0.0],
            'rejected' => ['entries' => 0, 'hours' => 0.0],
        ];
        $cost = 0.0;

        $summaryQuery->get()->each(function (Timesheet $entry) use (&$summary, &$cost) {
            $summary[$entry->status]['entries']++;
            $summary[$entry->status]['hours'] = round($summary[$entry->status]['hours'] + (float) $entry->hours_logged, 2);
            $cost += (float) ($entry->cost_snapshot ?? 0);
        });

        $message = match ($scope) {
            'queue' => 'Antrean persetujuan timesheet.',
            'history' => 'Riwayat timesheet approved.',
            default => 'Timesheet pribadi.',
        };

        return $this->respond(TimesheetResource::collection($entries), $message, [
            'scope' => $scope,
            'summary' => $summary,
            'approved_cost' => round($cost, 2),
            'total_entries' => $entries->count(),
        ]);
    }

    /** POST /api/v1/timesheets — create a draft or submit directly (FR-16). */
    public function store(StoreTimesheetRequest $request): JsonResponse
    {
        $user = $request->user();
        $task = Task::with('project:id,code,name,manager_id')->findOrFail($request->integer('task_id'));

        if ($denied = $this->guardTaskAccess($user, $task)) {
            return $denied;
        }

        $submitted = $request->boolean('submit') || $request->string('status')->value() === Timesheet::STATUS_SUBMITTED;

        $duplicate = Timesheet::where('user_id', $user->id)
            ->where('task_id', $task->id)
            ->whereDate('work_date', (string) $request->input('work_date'))
            ->whereIn('status', [Timesheet::STATUS_DRAFT, Timesheet::STATUS_SUBMITTED, Timesheet::STATUS_APPROVED])
            ->exists();

        if ($duplicate) {
            return $this->respondError('Sudah ada entri timesheet untuk task dan tanggal ini. Ubah entri yang ada atau pilih tanggal lain.', 422);
        }

        $timesheet = DB::transaction(function () use ($request, $user, $task, $submitted) {
            $timesheet = Timesheet::create([
                'user_id' => $user->id,
                'project_id' => $task->project_id,
                'task_id' => $task->id,
                'work_date' => $request->input('work_date'),
                'hours_logged' => $request->input('hours_logged'),
                'cost_snapshot' => null,
                'status' => $submitted ? Timesheet::STATUS_SUBMITTED : Timesheet::STATUS_DRAFT,
                'work_notes' => $request->input('work_notes'),
            ]);

            if ($submitted) {
                $this->auditLogger->log($user, AuditLoggerService::ACTION_TIMESHEET_SUBMITTED, 'timesheet', $timesheet->id, [], [
                    'project_id' => $timesheet->project_id,
                    'task_id' => $timesheet->task_id,
                    'work_date' => $timesheet->work_date->toDateString(),
                    'hours_logged' => (float) $timesheet->hours_logged,
                    'status' => $timesheet->status,
                ]);
            }

            return $timesheet;
        });

        $timesheet->load(['user:id,name', 'project:id,code,name', 'task:id,code,title']);

        return $this->respondCreated(
            new TimesheetResource($timesheet),
            $submitted ? 'Timesheet dikirim ke antrean persetujuan PM.' : 'Timesheet disimpan sebagai draft.',
            [],
            201
        );
    }

    /** PATCH /api/v1/timesheets/{timesheet} — a draft or rejected entry stays editable. */
    public function update(Request $request, Timesheet $timesheet): JsonResponse
    {
        $user = $request->user();

        if ((int) $timesheet->user_id !== (int) $user->id) {
            return $this->respondError('Hanya pemilik entri yang dapat mengubah timesheet ini.', 403);
        }

        if (! $timesheet->isEditableByOwner()) {
            return $this->respondError('Entri berstatus '.$timesheet->status.' tidak dapat diubah lagi.', 422);
        }

        $validated = $request->validate([
            'hours_logged' => ['sometimes', 'numeric', 'min:0.5', 'max:16'],
            'work_date' => ['sometimes', 'date', 'before_or_equal:today'],
            'work_notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ], [
            'hours_logged.min' => 'Durasi minimal 0,5 jam per entri.',
            'hours_logged.max' => 'Durasi maksimal 16 jam per entri.',
        ]);

        $timesheet->update($validated);
        $timesheet->load(['user:id,name', 'project:id,code,name', 'task:id,code,title']);

        return $this->respond(new TimesheetResource($timesheet), 'Timesheet diperbarui.');
    }

    /** POST /api/v1/timesheets/{timesheet}/submit — owner sends draft/rejected to the queue. */
    public function submit(Request $request, Timesheet $timesheet): JsonResponse
    {
        $user = $request->user();

        if ((int) $timesheet->user_id !== (int) $user->id) {
            return $this->respondError('Hanya pemilik entri yang dapat mengirim timesheet ini.', 403);
        }

        if (! $timesheet->isEditableByOwner()) {
            return $this->respondError('Entri berstatus '.$timesheet->status.' tidak dapat dikirim ulang.', 422);
        }

        DB::transaction(function () use ($timesheet, $user) {
            $timesheet->update(['status' => Timesheet::STATUS_SUBMITTED]);

            $this->auditLogger->log($user, AuditLoggerService::ACTION_TIMESHEET_SUBMITTED, 'timesheet', $timesheet->id, [], [
                'project_id' => $timesheet->project_id,
                'work_date' => $timesheet->work_date->toDateString(),
                'hours_logged' => (float) $timesheet->hours_logged,
                'status' => $timesheet->status,
            ]);
        });

        $timesheet->load(['user:id,name', 'project:id,code,name', 'task:id,code,title']);

        return $this->respond(new TimesheetResource($timesheet), 'Timesheet dikirim. Menunggu persetujuan PM.');
    }

    /**
     * POST /api/v1/timesheets/{timesheet}/approve — locks cost_snapshot, writes the audit
     * row and recalculates project health inside one transaction (FR-17, FR-18, NFR-03).
     */
    public function approve(Request $request, Timesheet $timesheet): JsonResponse
    {
        $actor = $request->user();

        if ($denied = $this->guardApproval($actor, $timesheet)) {
            return $denied;
        }

        if ($timesheet->status !== Timesheet::STATUS_SUBMITTED) {
            return $this->respondError('Hanya entri berstatus submitted yang dapat disetujui.', 422);
        }

        $project = Project::findOrFail($timesheet->project_id);
        $owner = User::findOrFail($timesheet->user_id);
        $cost = round((float) $timesheet->hours_logged * (float) $owner->hourly_rate, 2);

        DB::transaction(function () use ($timesheet, $actor, $cost, $project, $owner) {
            $timesheet->update([
                'status' => Timesheet::STATUS_APPROVED,
                'cost_snapshot' => $cost,
                'approved_by' => $actor->id,
                'approved_at' => now(),
                'rejection_note' => null,
            ]);

            $this->auditLogger->log($actor, AuditLoggerService::ACTION_TIMESHEET_APPROVED, 'timesheet', $timesheet->id, [
                'status' => Timesheet::STATUS_SUBMITTED,
            ], [
                'status' => Timesheet::STATUS_APPROVED,
                'project_id' => $project->id,
                'project_code' => $project->code,
                'hours_logged' => (float) $timesheet->hours_logged,
                'hourly_rate' => (float) $owner->hourly_rate,
                'cost_snapshot' => $cost,
                'approved_by' => $actor->id,
            ]);

            $this->burnRate->refreshHealth($project);
        });

        $timesheet->load(['user:id,name', 'project:id,code,name', 'task:id,code,title', 'approver:id,name']);
        $project->refresh();

        return $this->respond([
            'timesheet' => new TimesheetResource($timesheet),
            'project_burn' => $this->burnRate->summary($project),
        ], 'Timesheet disetujui. Burn rate proyek dihitung ulang dan tercatat di audit log.');
    }

    /** POST /api/v1/timesheets/{timesheet}/reject — rejection_note ≥ 10 chars required. */
    public function reject(RejectTimesheetRequest $request, Timesheet $timesheet): JsonResponse
    {
        $actor = $request->user();

        if ($denied = $this->guardApproval($actor, $timesheet)) {
            return $denied;
        }

        if ($timesheet->status !== Timesheet::STATUS_SUBMITTED) {
            return $this->respondError('Hanya entri berstatus submitted yang dapat ditolak.', 422);
        }

        DB::transaction(function () use ($request, $timesheet, $actor) {
            $timesheet->update([
                'status' => Timesheet::STATUS_REJECTED,
                'rejection_note' => $request->string('rejection_note'),
                'approved_by' => $actor->id,
                'approved_at' => now(),
            ]);

            $this->auditLogger->log($actor, AuditLoggerService::ACTION_TIMESHEET_REJECTED, 'timesheet', $timesheet->id, [
                'status' => Timesheet::STATUS_SUBMITTED,
            ], [
                'status' => Timesheet::STATUS_REJECTED,
                'rejection_note' => $request->string('rejection_note'),
                'project_id' => $timesheet->project_id,
            ]);
        });

        $timesheet->load(['user:id,name', 'project:id,code,name', 'task:id,code,title', 'approver:id,name']);

        return $this->respond(new TimesheetResource($timesheet), 'Timesheet ditolak. Alasan dikirim ke member.');
    }

    private function guardTaskAccess(User $user, Task $task): ?JsonResponse
    {
        if ($user->isExecutive()) {
            return null;
        }

        $isAssignee = (int) $task->assignee_id === (int) $user->id;
        $isAllocated = ResourceAllocation::where('user_id', $user->id)
            ->where('project_id', $task->project_id)
            ->exists();

        if ($user->isMember() && ! $isAssignee && ! $isAllocated) {
            return $this->respondError('Task ini bukan milik Anda dan Anda tidak dialokasikan pada proyek ini.', 403);
        }

        if ($user->isMember() && $task->assignee_id !== null && ! $isAssignee) {
            return $this->respondError('Task ini ditugaskan kepada engineer lain. Catat jam pada task Anda sendiri.', 403);
        }

        if ($user->isPm() && ! $isAllocated && ! $isAssignee && (int) $task->project->manager_id !== (int) $user->id) {
            return $this->respondError('Anda bukan PM pada proyek ini.', 403);
        }

        return null;
    }

    private function guardApproval(User $user, Timesheet $timesheet): ?JsonResponse
    {
        if ((int) $timesheet->user_id === (int) $user->id) {
            return $this->respondError('Segregation of duties: Anda tidak dapat menyetujui timesheet milik sendiri.', 403);
        }

        if ($user->isPm()) {
            $manages = Project::where('id', $timesheet->project_id)
                ->where('manager_id', $user->id)
                ->exists();

            if (! $manages) {
                return $this->respondError('Anda hanya dapat memutuskan timesheet pada proyek yang Anda kelola.', 403);
            }
        }

        return null;
    }
}
