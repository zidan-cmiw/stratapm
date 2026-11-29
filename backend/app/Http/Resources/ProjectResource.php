<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'client_name' => $this->client_name,
            'manager_id' => $this->manager_id,
            'manager' => $this->whenLoaded('manager', fn () => $this->manager ? [
                'id' => $this->manager->id,
                'name' => $this->manager->name,
                'email' => $this->manager->email,
            ] : null),
            'budget_hours' => (float) $this->budget_hours,
            'budget_amount' => (float) $this->budget_amount,
            'status' => $this->status,
            'health_status' => $this->health_status,
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'burn' => $this->burn_summary ?? null,
            'milestones' => $this->whenLoaded('milestones', fn () => MilestoneResource::collection($this->milestones)),
            'roster' => $this->when(isset($this->roster), fn () => $this->roster),
            'task_counts' => $this->when(isset($this->task_counts), fn () => $this->task_counts),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
