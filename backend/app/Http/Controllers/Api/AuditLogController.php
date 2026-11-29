<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Http\Traits\ApiResponse;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    use ApiResponse;

    /**
     * GET /api/v1/audit-logs — read-only and paginated. There is deliberately no update
     * or delete route: the trail is append-only (FR-20, NFR-04).
     */
    public function index(Request $request): JsonResponse
    {
        $logs = AuditLog::query()
            ->with('actor:id,name,role')
            ->when($request->filled('action'), fn ($query) => $query->where('action', 'like', $request->string('action').'%'))
            ->when($request->filled('entity_type'), fn ($query) => $query->where('entity_type', $request->string('entity_type')))
            ->when($request->filled('entity_id'), fn ($query) => $query->where('entity_id', $request->integer('entity_id')))
            ->when($request->filled('actor_id'), fn ($query) => $query->where('actor_id', $request->integer('actor_id')))
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.mb_strtolower((string) $request->string('q')).'%';
                $query->where(fn ($inner) => $inner
                    ->whereRaw('LOWER(action) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(entity_type) LIKE ?', [$term]));
            })
            ->orderByDesc('id')
            ->paginate((int) min(100, $request->integer('per_page', 20)));

        return $this->respond(AuditLogResource::collection($logs->items()), 'Audit log (append-only).', [
            'current_page' => $logs->currentPage(),
            'last_page' => $logs->lastPage(),
            'per_page' => $logs->perPage(),
            'total' => $logs->total(),
            'immutable' => true,
        ]);
    }
}
