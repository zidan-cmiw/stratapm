<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TaskResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'milestone_id' => $this->milestone_id,
            'milestone' => $this->whenLoaded('milestone', fn () => $this->milestone ? [
                'id' => $this->milestone->id,
                'title' => $this->milestone->title,
            ] : null),
            'assignee_id' => $this->assignee_id,
            'assignee' => $this->whenLoaded('assignee', fn () => $this->assignee ? [
                'id' => $this->assignee->id,
                'name' => $this->assignee->name,
                'initials' => $this->assignee->initials ?? null,
            ] : null),
            'code' => $this->code,
            'title' => $this->title,
            'priority' => $this->priority,
            'status' => $this->status,
            'estimated_hours' => (float) $this->estimated_hours,
            'logged_hours' => (float) ($this->logged_hours ?? 0),
            'due_date' => $this->due_date?->toDateString(),
            'is_overdue' => $this->due_date !== null
                && $this->status !== 'done'
                && $this->due_date->isPast(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
