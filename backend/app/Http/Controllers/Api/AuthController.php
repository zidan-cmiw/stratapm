<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Resources\UserResource;
use App\Http\Traits\ApiResponse;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    use ApiResponse;

    /** POST /api/v1/auth/login — issues a Sanctum bearer token (FR-01). */
    public function login(LoginRequest $request): JsonResponse
    {
        $user = User::with('department')->where('email', $request->string('email')->lower()->value())->first();

        if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
            return $this->respondError('Email atau kata sandi salah. Periksa kembali kredensial Anda.', 401);
        }

        if (! $user->is_active) {
            return $this->respondError('Akun ini dinonaktifkan. Hubungi admin operasional.', 403);
        }

        $token = $user->createToken('stratapm-spa', [$user->role])->plainTextToken;

        return $this->respond([
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user),
            'permissions' => $this->permissionsFor($user),
        ], 'Login berhasil.');
    }

    /** GET /api/v1/auth/me — current profile, department and permission list. */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('department');

        return $this->respond([
            'user' => new UserResource($user),
            'department' => $user->department ? [
                'id' => $user->department->id,
                'code' => $user->department->code,
                'name' => $user->department->name,
            ] : null,
            'permissions' => $this->permissionsFor($user),
            'capacity' => [
                'weekly_capacity_hours' => (float) $user->weekly_capacity_hours,
            ],
        ], 'Profil aktif.');
    }

    /** POST /api/v1/auth/logout — revokes the token used for this request. */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return $this->respond(null, 'Anda telah keluar. Token sesi dicabut.');
    }

    private function permissionsFor(User $user): array
    {
        return match ($user->role) {
            User::ROLE_EXECUTIVE => [
                'dashboard.view', 'projects.view', 'projects.manage', 'milestones.manage',
                'capacity.view', 'capacity.manage', 'tasks.view', 'tasks.manage',
                'timesheets.view', 'timesheets.approve', 'audit.view', 'master.manage',
                'exports.download',
            ],
            User::ROLE_PM => [
                'dashboard.view', 'projects.view', 'projects.manage', 'milestones.manage',
                'capacity.view', 'capacity.manage', 'tasks.view', 'tasks.manage',
                'timesheets.view', 'timesheets.approve', 'audit.view', 'exports.download',
            ],
            default => [
                'projects.view', 'capacity.view', 'tasks.view', 'tasks.update',
                'timesheets.log', 'timesheets.view',
            ],
        };
    }
}
