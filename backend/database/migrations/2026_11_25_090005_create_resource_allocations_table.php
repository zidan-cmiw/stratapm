<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * StrataPM — 05/08. Weekly resource allocations. The Capacity Guard reads this table
 * to compute utilisation across every project an engineer is allocated to.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('resource_allocations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('allocated_hours_per_week', 5, 2);
            $table->date('start_date');
            $table->date('end_date');
            $table->boolean('is_override')->default(false);
            $table->timestamps();

            $table->index(['user_id', 'start_date', 'end_date']);
            $table->index(['project_id', 'user_id']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE resource_allocations ADD CONSTRAINT allocations_hours_check CHECK (allocated_hours_per_week > 0)');
            DB::statement('ALTER TABLE resource_allocations ADD CONSTRAINT allocations_dates_check CHECK (end_date >= start_date)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('resource_allocations');
    }
};
