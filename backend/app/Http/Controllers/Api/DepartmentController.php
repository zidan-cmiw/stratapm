<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\DepartmentResource;
use App\Http\Traits\ApiResponse;
use App\Models\Department;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    use ApiResponse;

    /** GET /api/v1/departments — master data plus engineer head-count. */
    public function index(): JsonResponse
    {
        $departments = Department::query()
            ->withCount([
                'users',
                'engineers',
            ])
            ->orderBy('name')
            ->get();

        return $this->respond(DepartmentResource::collection($departments), 'Daftar departemen.');
    }

    /** POST /api/v1/departments — FR-04. */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:20', 'unique:departments,code'],
            'name' => ['required', 'string', 'max:100'],
        ], [
            'code.unique' => 'Kode departemen sudah dipakai.',
        ]);

        $department = Department::create($validated);

        return $this->respondCreated(new DepartmentResource($department), 'Departemen berhasil dibuat.');
    }

    /** PATCH /api/v1/departments/{department} — FR-04. */
    public function update(Request $request, Department $department): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'string', 'max:20', 'unique:departments,code,'.$department->id],
            'name' => ['sometimes', 'string', 'max:100'],
        ]);

        $department->update($validated);

        return $this->respond(new DepartmentResource($department), 'Departemen diperbarui.');
    }
}
