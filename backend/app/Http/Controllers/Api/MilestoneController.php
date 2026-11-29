<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateMilestoneRequest;
use App\Http\Resources\MilestoneResource;
use App\Http\Traits\ApiResponse;
use App\Models\Milestone;
use App\Services\AuditLoggerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class MilestoneController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLoggerService $auditLogger) {}

    /** PATCH /api/v1/milestones/{milestone} — FR-08. */
    public function update(UpdateMilestoneRequest $request, Milestone $milestone): JsonResponse
    {
        $before = $milestone->only(['title', 'due_date', 'status', 'sort_order']);

        DB::transaction(function () use ($request, $milestone, $before) {
            $milestone->update($request->validated());

            $this->auditLogger->log(
                $request->user(),
                AuditLoggerService::ACTION_MILESTONE_UPDATED,
                'milestone',
                $milestone->id,
                $before,
                $milestone->only(['title', 'due_date', 'status', 'sort_order'])
            );
        });

        $stats = DB::table('tasks')
            ->where('milestone_id', $milestone->id)
            ->selectRaw("COUNT(*) as total, SUM(CASE WHEN status = 'done' THEN 1 ELSE 0 END) as done")
            ->first();

        $total = (int) ($stats->total ?? 0);
        $done = (int) ($stats->done ?? 0);
        $milestone->task_count = $total;
        $milestone->done_task_count = $done;
        $milestone->completion_pct = $total > 0 ? round(($done / $total) * 100, 1) : 0;

        return $this->respond(new MilestoneResource($milestone), 'Milestone diperbarui.');
    }
}
