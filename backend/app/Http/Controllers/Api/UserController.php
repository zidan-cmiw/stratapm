<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Resources\UserResource;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use App\Services\AuditLoggerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditLoggerService $auditLogger) {}

    /** GET /api/v1/users — FR-05. hourly_rate is filtered by UserResource for members. */
    public function index(Request $request): JsonResponse
    {
        $users = User::query()
            ->with('department:id,code,name')
            ->when($request->filled('role'), fn ($query) => $query->where('role', $request->string('role')))
            ->when($request->filled('department_id'), fn ($query) => $query->where('department_id', $request->integer('department_id')))
            ->when($request->filled('q'), function ($query) use ($request) {
                $term = '%'.mb_strtolower((string) $request->string('q')).'%';
                $query->where(fn ($inner) => $inner
                    ->whereRaw('LOWER(name) LIKE ?', [$term])
                    ->orWhereRaw('LOWER(email) LIKE ?', [$term]));
            })
            ->when($request->boolean('only_active'), fn ($query) => $query->where('is_active', true))
            ->orderBy('name')
            ->get();

        return $this->respond(UserResource::collection($users), 'Daftar pengguna.');
    }

    /** POST /api/v1/users — Executive only. */
    public function store(StoreUserRequest $request): JsonResponse
    {
        $user = User::create([
            'department_id' => $request->input('department_id'),
            'name' => $request->string('name'),
            'email' => $request->string('email')->lower()->value(),
            'password' => $request->string('password'),
            'role' => $request->string('role'),
            'weekly_capacity_hours' => $request->input('weekly_capacity_hours', 40),
            'hourly_rate' => $request->input('hourly_rate', 0),
            'is_active' => $request->boolean('is_active', true),
        ]);

        $this->auditLogger->log(
            $request->user(),
            'user.created',
            'user',
            $user->id,
            [],
            ['email' => $user->email, 'role' => $user->role, 'weekly_capacity_hours' => (float) $user->weekly_capacity_hours]
        );

        return $this->respondCreated(new UserResource($user->load('department')), 'Pengguna berhasil dibuat.');
    }

    /** PATCH /api/v1/users/{user} — capacity, rate, role or active flag. */
    public function update(UpdateUserRequest $request, User $user): JsonResponse
    {
        $before = [
            'role' => $user->role,
            'weekly_capacity_hours' => (float) $user->weekly_capacity_hours,
            'hourly_rate' => (float) $user->hourly_rate,
            'is_active' => (bool) $user->is_active,
            'department_id' => $user->department_id,
        ];

        $user->fill($request->only([
            'name', 'email', 'role', 'department_id', 'weekly_capacity_hours', 'hourly_rate', 'is_active',
        ]));

        if ($request->filled('password')) {
            $user->password = $request->string('password');
        }

        $user->save();

        $this->auditLogger->log($request->user(), 'user.updated', 'user', $user->id, $before, [
            'role' => $user->role,
            'weekly_capacity_hours' => (float) $user->weekly_capacity_hours,
            'hourly_rate' => (float) $user->hourly_rate,
            'is_active' => (bool) $user->is_active,
            'department_id' => $user->department_id,
        ]);

        return $this->respond(new UserResource($user->load('department')), 'Pengguna diperbarui.');
    }
}
