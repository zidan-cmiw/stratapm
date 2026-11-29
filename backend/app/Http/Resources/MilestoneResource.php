<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MilestoneResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_id' => $this->project_id,
            'title' => $this->title,
            'due_date' => $this->due_date?->toDateString(),
            'status' => $this->status,
            'sort_order' => (int) $this->sort_order,
            'completion_pct' => $this->when(
                $this->resource->getAttribute('completion_pct') !== null,
                fn () => (float) $this->resource->getAttribute('completion_pct')
            ),
            'task_count' => $this->when(
                $this->resource->getAttribute('task_count') !== null,
                fn () => (int) $this->resource->getAttribute('task_count')
            ),
            'done_task_count' => $this->when(
                $this->resource->getAttribute('done_task_count') !== null,
                fn () => (int) $this->resource->getAttribute('done_task_count')
            ),
        ];
    }
}
