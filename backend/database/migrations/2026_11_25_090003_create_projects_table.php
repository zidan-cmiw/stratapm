<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * StrataPM — 03/08. Projects with hour budget, cost budget, schedule and health.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique();
            $table->string('name', 150);
            $table->string('client_name', 150);
            $table->foreignId('manager_id')->constrained('users')->restrictOnDelete();
            $table->decimal('budget_hours', 8, 2)->default(0);
            $table->decimal('budget_amount', 15, 2)->default(0);
            $table->string('status', 20)->default('planning');
            $table->string('health_status', 20)->default('on_track');
            $table->date('start_date');
            $table->date('end_date');
            $table->timestamps();

            $table->index(['manager_id', 'status']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE projects ADD CONSTRAINT projects_end_date_check CHECK (end_date >= start_date)');
            DB::statement("ALTER TABLE projects ADD CONSTRAINT projects_status_check CHECK (status IN ('planning','active','on_hold','completed'))");
            DB::statement("ALTER TABLE projects ADD CONSTRAINT projects_health_check CHECK (health_status IN ('on_track','at_risk','over_budget'))");
            DB::statement('ALTER TABLE projects ADD CONSTRAINT projects_budget_hours_check CHECK (budget_hours >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
    }
};
