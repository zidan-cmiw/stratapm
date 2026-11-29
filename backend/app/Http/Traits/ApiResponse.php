<?php

namespace App\Http\Traits;

use Illuminate\Http\JsonResponse;

/**
 * Standard envelope: { data, meta, message } (report §3.4).
 */
trait ApiResponse
{
    protected function respond(mixed $data = null, string $message = 'OK', array $meta = [], int $status = 200): JsonResponse
    {
        return response()->json([
            'data' => $data,
            'meta' => (object) $meta,
            'message' => $message,
        ], $status);
    }

    protected function respondCreated(mixed $data, string $message = 'Data berhasil dibuat.', array $meta = [], int $status = 201): JsonResponse
    {
        return $this->respond($data, $message, $meta, $status);
    }

    protected function respondError(string $message, int $status = 422, array $extra = []): JsonResponse
    {
        return response()->json(array_merge([
            'data' => null,
            'message' => $message,
        ], $extra), $status);
    }
}
