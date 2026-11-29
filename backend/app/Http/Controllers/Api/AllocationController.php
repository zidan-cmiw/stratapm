<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreAllocationRequest;
use App\Http\Resources\AllocationResource;
use App\Http\Traits\ApiResponse;
use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\User;
use App\Services\AuditLoggerService;
use App\Services\CapacityGuardService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AllocationController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly CapacityGuardService $capacityGuard,
        private readonly AuditLoggerService $auditLogger,
    ) {}

    /** GET /api/v1/allocations/capacity-matrix — FR-13. Members only see themselves. */
    public function capacityMatrix(Request $request): JsonResponse
    {
        $viewer = $request->user();
        $weeks = max(1, min(8, (int) $request->integer('weeks', 4)));
        $isMember = $viewer->isMember();

        $matrix = $this->capacityGuard->capacityMatrix(
            weeks: $weeks,
            onlyUserId: $isMember ? $viewer->id : null,
            includeRates: ! $isMember,
        );

        return $this->respond($matrix, 'Matriks kapasitas '.$weeks.' minggu.', [
            'scope' => $isMember ? 'self' : 'organisation',
            'weeks' => $weeks,
        ]);
    }

    /**
     * POST /api/v1/allocations — runs the Capacity Guard before writing (FR-14, FR-15).
     * `preview: true` returns the projection only; an unconfirmed over-allocation is
     * rejected with HTTP 409 Conflict and the guard payload, matching sequence diagram 1,
     * so the UI can ask for an override.
     */
    public function store(StoreAllocationRequest $request): JsonResponse
    {
        $actor = $request->user();
        $target = User::with('department:id,code,name')->findOrFail($request->integer('user_id'));
        $project = Project::findOrFail($request->integer('project_id'));

        if ($target->role !== User::ROLE_MEMBER) {
            return $this->respondError('Alokasi mingguan hanya dapat diberikan kepada engineer (role member).', 422);
        }

        $hours = (float) $request->input('allocated_hours_per_week');
        $start = (string) $request->input('start_date');
        $end = (string) $request->input('end_date');

        $guard = $this->capacityGuard->evaluate($target, $hours, $start, $end);

        if ($request->boolean('preview')) {
            return $this->respond(['guard' => $guard], 'Pratinjau Capacity Guard.');
        }

        if ($guard['over_allocated'] && ! $request->boolean('confirm_override')) {
            return $this->respondError(
                'Capacity Guard: alokasi melampaui kapasitas '.number_format((float) $target->weekly_capacity_hours, 0).' jam/minggu. '
                .'Kelebihan '.number_format($guard['excess_hours'], 1, ',', '.').' jam pada minggu terberat.',
                409,
                ['guard' => $guard, 'code' => 'CAPACITY_GUARD_TRIGGERED']
            );
        }

        $duplicate = ResourceAllocation::query()
            ->where('project_id', $project->id)
            ->where('user_id', $target->id)
            ->whereDate('start_date', $start)
            ->whereDate('end_date', $end)
            ->exists();

        if ($duplicate) {
            return $this->respondError('Engineer ini sudah memiliki alokasi pada proyek dan rentang tanggal yang sama.', 422);
        }

        $allocation = DB::transaction(function () use ($request, $actor, $target, $project, $hours, $start, $end, $guard) {
            $allocation = ResourceAllocation::create([
                'project_id' => $project->id,
                'user_id' => $target->id,
                'allocated_hours_per_week' => $hours,
                'start_date' => $start,
                'end_date' => $end,
                'is_override' => $guard['over_allocated'],
            ]);

            $this->auditLogger->log(
                $actor,
                $guard['over_allocated']
                    ? AuditLoggerService::ACTION_ALLOCATION_OVERRIDE
                    : AuditLoggerService::ACTION_ALLOCATION_CREATED,
                'resource_allocation',
                $allocation->id,
                [],
                [
                    'project_id' => $project->id,
                    'project_code' => $project->code,
                    'user_id' => $target->id,
                    'allocated_hours_per_week' => $hours,
                    'weekly_capacity_hours' => (float) $target->weekly_capacity_hours,
                    'total_hours_after' => $guard['worst_week']['total_hours'] ?? null,
                    'utilisation_after' => $guard['utilisation'],
                    'excess_hours' => $guard['excess_hours'],
                    'start_date' => $start,
                    'end_date' => $end,
                ]
            );

            return $allocation;
        });

        $allocation->load(['project:id,code,name', 'user:id,name,email,role,department_id,weekly_capacity_hours,hourly_rate', 'user.department:id,code,name']);

        return $this->respondCreated([
            'allocation' => new AllocationResource($allocation),
            'guard' => $guard,
        ], $guard['over_allocated']
            ? 'Alokasi disimpan dengan override over-allocation. Tercatat di audit log.'
            : 'Alokasi tersimpan. Utilization masih dalam kapasitas.', [], 201);
    }

    /** DELETE /api/v1/allocations/{allocation}. */
    public function destroy(Request $request, ResourceAllocation $allocation): JsonResponse
    {
        $allocationId = $allocation->id;

        $snapshot = [
            'project_id' => $allocation->project_id,
            'user_id' => $allocation->user_id,
            'allocated_hours_per_week' => (float) $allocation->allocated_hours_per_week,
            'start_date' => $allocation->start_date->toDateString(),
            'end_date' => $allocation->end_date->toDateString(),
        ];

        DB::transaction(function () use ($request, $allocation, $snapshot, $allocationId) {
            $allocation->delete();

            $this->auditLogger->log(
                $request->user(),
                AuditLoggerService::ACTION_ALLOCATION_DELETED,
                'resource_allocation',
                $allocationId,
                $snapshot,
                []
            );
        });

        return $this->respond(null, 'Alokasi dihapus.');
    }
}
