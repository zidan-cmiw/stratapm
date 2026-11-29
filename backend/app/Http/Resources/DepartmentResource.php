<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DepartmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'engineer_count' => $this->whenCounted('engineers', fn () => (int) $this->engineers_count),
            'user_count' => $this->whenCounted('users', fn () => (int) $this->users_count),
        ];
    }
}
