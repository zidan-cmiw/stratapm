<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * StrataPM — 04/08. Milestones per project.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('milestones', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('title', 150);
            $table->date('due_date');
            $table->string('status', 20)->default('pending');
            $table->smallInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['project_id', 'sort_order']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE milestones ADD CONSTRAINT milestones_status_check CHECK (status IN ('pending','in_progress','completed'))");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('milestones');
    }
};
