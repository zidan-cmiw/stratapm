<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;

/**
 * Writes the immutable audit trail. Every call happens inside the same database
 * transaction as the mutation it records, so a rolled-back decision leaves no log and a
 * committed decision can never be missing one (NFR-03, FR-20).
 */
class AuditLoggerService
{
    public const ACTION_ALLOCATION_CREATED = 'allocation.created';

    public const ACTION_ALLOCATION_OVERRIDE = 'allocation.over_allocation_override';

    public const ACTION_ALLOCATION_DELETED = 'allocation.deleted';

    public const ACTION_PROJECT_CREATED = 'project.created';

    public const ACTION_PROJECT_UPDATED = 'project.updated';

    public const ACTION_MILESTONE_CREATED = 'milestone.created';

    public const ACTION_MILESTONE_UPDATED = 'milestone.updated';

    public const ACTION_TASK_CREATED = 'task.created';

    public const ACTION_TASK_STATUS_CHANGED = 'task.status_changed';

    public const ACTION_TIMESHEET_SUBMITTED = 'timesheet.submitted';

    public const ACTION_TIMESHEET_APPROVED = 'timesheet.approved';

    public const ACTION_TIMESHEET_REJECTED = 'timesheet.rejected';

    public const ACTION_USER_UPDATED = 'user.updated';

    public function log(
        ?User $actor,
        string $action,
        string $entityType,
        int $entityId,
        array $oldValues = [],
        array $newValues = []
    ): AuditLog {
        return AuditLog::create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'entity_type' => $entityType,
            'entity_id' => $entityId,
            'old_values' => $oldValues ?: null,
            'new_values' => $newValues ?: null,
            'created_at' => now(),
        ]);
    }
}
