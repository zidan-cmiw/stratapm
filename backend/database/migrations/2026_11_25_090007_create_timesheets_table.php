<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * StrataPM — 07/08. Daily timesheets. cost_snapshot is written once, at approval, so a
 * later change to an engineer's hourly rate cannot rewrite historical cost.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('timesheets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->date('work_date');
            $table->decimal('hours_logged', 4, 2);
            $table->decimal('cost_snapshot', 12, 2)->nullable();
            $table->string('status', 20)->default('draft');
            $table->text('work_notes')->nullable();
            $table->text('rejection_note')->nullable();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('approved_at')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'status', 'work_date']);
            $table->index(['user_id', 'work_date']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE timesheets ADD CONSTRAINT timesheets_hours_check CHECK (hours_logged BETWEEN 0.5 AND 16)');
            DB::statement("ALTER TABLE timesheets ADD CONSTRAINT timesheets_status_check CHECK (status IN ('draft','submitted','approved','rejected'))");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('timesheets');
    }
};
