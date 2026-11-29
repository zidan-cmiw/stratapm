<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Role gate for the three StrataPM roles (FR-02). Returns a JSON 403 so the SPA can show
 * the "akses ditolak" state instead of a redirect to a login page.
 */
class EnsureUserRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'data' => null,
                'message' => 'Sesi tidak ditemukan. Silakan masuk kembali.',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'data' => null,
                'message' => 'Akun Anda dinonaktifkan. Hubungi admin operasional.',
            ], 403);
        }

        if ($roles !== [] && ! $user->hasRole($roles)) {
            return response()->json([
                'data' => null,
                'message' => 'Akses ditolak. Peran Anda ('.$user->role.') tidak diizinkan untuk aksi ini.',
                'required_roles' => array_values($roles),
            ], 403);
        }

        return $next($request);
    }
}
