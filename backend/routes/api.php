<?php

use App\Http\Controllers\Api\AllocationController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\MilestoneController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\TaskController;
use App\Http\Controllers\Api\TimesheetController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| StrataPM REST API — /api/v1
|--------------------------------------------------------------------------
| Contract: { data, meta, message } for every response. Bearer token required on
| every route except auth/login. Role gates live in the `role` middleware; data-level
| rules (ownership, segregation of duties) live in the controllers.
| NFR-02: 60 requests/minute per client, login tightened to 10/minute.
*/

Route::prefix('v1')->middleware('throttle:60,1')->group(function () {
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login');

    Route::middleware('auth:sanctum')->group(function () {
        // 1–3. Session
        Route::get('auth/me', [AuthController::class, 'me']);
        Route::post('auth/logout', [AuthController::class, 'logout']);

        // 4. Departments (FR-04)
        Route::get('departments', [DepartmentController::class, 'index']);
        Route::post('departments', [DepartmentController::class, 'store'])->middleware('role:executive');
        Route::patch('departments/{department}', [DepartmentController::class, 'update'])->middleware('role:executive');

        // 5–7. Users & capacity master data (FR-05)
        Route::get('users', [UserController::class, 'index'])->middleware('role:executive,pm');
        Route::post('users', [UserController::class, 'store'])->middleware('role:executive');
        Route::patch('users/{user}', [UserController::class, 'update'])->middleware('role:executive');

        // 8–13. Projects & milestones (FR-07, FR-08)
        Route::get('projects', [ProjectController::class, 'index']);
        Route::post('projects', [ProjectController::class, 'store'])->middleware('role:executive,pm');
        Route::get('projects/{project}', [ProjectController::class, 'show']);
        Route::put('projects/{project}', [ProjectController::class, 'update'])->middleware('role:executive,pm');
        Route::post('projects/{project}/milestones', [ProjectController::class, 'storeMilestone'])->middleware('role:executive,pm');
        Route::patch('milestones/{milestone}', [MilestoneController::class, 'update'])->middleware('role:executive,pm');

        // 14–16. Resource allocation & Capacity Guard (FR-13 … FR-15)
        Route::get('allocations/capacity-matrix', [AllocationController::class, 'capacityMatrix']);
        Route::post('allocations', [AllocationController::class, 'store'])->middleware('role:executive,pm');
        Route::delete('allocations/{allocation}', [AllocationController::class, 'destroy'])->middleware('role:executive,pm');

        // 17–19. Task Kanban (FR-10 … FR-12)
        Route::get('projects/{project}/tasks', [TaskController::class, 'index']);
        Route::post('projects/{project}/tasks', [TaskController::class, 'store'])->middleware('role:executive,pm');
        Route::patch('tasks/{task}/status', [TaskController::class, 'updateStatus']);

        // 20–24. Timesheet workflow (FR-16, FR-17)
        Route::get('timesheets', [TimesheetController::class, 'index']);
        Route::post('timesheets', [TimesheetController::class, 'store']);
        Route::patch('timesheets/{timesheet}', [TimesheetController::class, 'update']);
        Route::post('timesheets/{timesheet}/submit', [TimesheetController::class, 'submit']);
        Route::post('timesheets/{timesheet}/approve', [TimesheetController::class, 'approve'])->middleware('role:pm,executive');
        Route::post('timesheets/{timesheet}/reject', [TimesheetController::class, 'reject'])->middleware('role:pm,executive');

        // 25–26. Analytics & audit trail (FR-18 … FR-20)
        Route::get('dashboard/executive', [DashboardController::class, 'executive'])->middleware('role:executive,pm');
        Route::get('audit-logs', [AuditLogController::class, 'index'])->middleware('role:executive,pm');
    });
});
