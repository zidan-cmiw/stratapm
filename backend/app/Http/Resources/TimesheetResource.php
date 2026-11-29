<?php

namespace App\Http\Resources;

use App\Models\Timesheet;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TimesheetResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $viewer = $request->user();
        $canSeeCost = $viewer?->canSeeRates() ?? false;
        $rate = $this->relationLoaded('user') ? (float) ($this->user?->hourly_rate ?? 0) : 0.0;
        $projectedCost = $this->status === Timesheet::STATUS_APPROVED
            ? (float) ($this->cost_snapshot ?? 0)
            : round((float) $this->hours_logged * $rate, 2);

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'user' => $this->whenLoaded('user', fn () => $this->user ? [
                'id' => $this->user->id,
                'name' => $this->user->name,
                'initials' => $this->user->initials ?? null,
            ] : null),
            'project_id' => $this->project_id,
            'project' => $this->whenLoaded('project', fn () => $this->project ? [
                'id' => $this->project->id,
                'code' => $this->project->code,
                'name' => $this->project->name,
            ] : null),
            'task_id' => $this->task_id,
            'task' => $this->whenLoaded('task', fn () => $this->task ? [
                'id' => $this->task->id,
                'code' => $this->task->code,
                'title' => $this->task->title,
            ] : null),
            'work_date' => $this->work_date?->toDateString(),
            'hours_logged' => (float) $this->hours_logged,
            'cost_snapshot' => $this->when($canSeeCost, fn () => $this->cost_snapshot !== null ? (float) $this->cost_snapshot : null),
            'projected_cost' => $this->when($canSeeCost, fn () => $projectedCost),
            'status' => $this->status,
            'work_notes' => $this->work_notes,
            'rejection_note' => $this->rejection_note,
            'approved_by' => $this->approved_by,
            'approver' => $this->whenLoaded('approver', fn () => $this->approver ? [
                'id' => $this->approver->id,
                'name' => $this->approver->name,
            ] : null),
            'approved_at' => $this->approved_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
