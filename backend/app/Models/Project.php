<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Project extends Model
{
    public const STATUS_PLANNING = 'planning';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_ON_HOLD = 'on_hold';

    public const STATUS_COMPLETED = 'completed';

    public const STATUSES = [self::STATUS_PLANNING, self::STATUS_ACTIVE, self::STATUS_ON_HOLD, self::STATUS_COMPLETED];

    public const HEALTH_ON_TRACK = 'on_track';

    public const HEALTH_AT_RISK = 'at_risk';

    public const HEALTH_OVER_BUDGET = 'over_budget';

    protected $fillable = [
        'code',
        'name',
        'client_name',
        'manager_id',
        'budget_hours',
        'budget_amount',
        'status',
        'health_status',
        'start_date',
        'end_date',
    ];

    protected function casts(): array
    {
        return [
            'budget_hours' => 'float',
            'budget_amount' => 'float',
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
        ];
    }

    public function manager(): BelongsTo
    {
        return $this->belongsTo(User::class, 'manager_id');
    }

    public function milestones(): HasMany
    {
        return $this->hasMany(Milestone::class)->orderBy('sort_order');
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(ResourceAllocation::class);
    }

    public function timesheets(): HasMany
    {
        return $this->hasMany(Timesheet::class);
    }
}
