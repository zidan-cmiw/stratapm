<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * StrataPM — 02/08. Users with role (executive | pm | member), weekly capacity and
 * hourly rate. The role check and the positive-capacity check are enforced by the
 * database, not only by the application (report §3.2.2).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('department_id')->nullable()->constrained('departments')->nullOnDelete();
            $table->string('name', 120);
            $table->string('email', 150)->unique();
            $table->string('password', 255);
            $table->string('role', 20)->default('member');
            $table->decimal('weekly_capacity_hours', 5, 2)->default(40);
            $table->decimal('hourly_rate', 12, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->rememberToken();
            $table->timestamps();

            $table->index(['role', 'is_active']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement("ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('executive','pm','member'))");
            DB::statement('ALTER TABLE users ADD CONSTRAINT users_weekly_capacity_check CHECK (weekly_capacity_hours > 0)');
            DB::statement('ALTER TABLE users ADD CONSTRAINT users_hourly_rate_check CHECK (hourly_rate >= 0)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
