<?php

namespace App\Console\Commands;

use App\Models\Timesheet;
use App\Models\User;
use App\Services\BurnRateService;
use App\Services\CapacityGuardService;
use Illuminate\Console\Command;

/**
 * Prints the numbers the demo depends on, so a broken seed is caught in one command.
 *   php artisan stratapm:status
 */
class DemoStatusCommand extends Command
{
    protected $signature = 'stratapm:status {--guard-user=raffael@nusantaradigital.id : Engineer probed with a hypothetical +12h allocation}';

    protected $description = 'Ringkasan data demo StrataPM: burn rate, kesehatan proyek, kapasitas engineer, dan Capacity Guard.';

    public function handle(BurnRateService $burnRate, CapacityGuardService $capacityGuard): int
    {
        $portfolio = $burnRate->portfolio();

        $this->info('PORTOFOLIO');
        $this->table(
            ['Kode', 'Proyek', 'Kesehatan', 'Jam', 'Hours Burn', 'Cost Burn', 'Progress'],
            collect($portfolio['projects'])->map(fn (array $p) => [
                $p['code'],
                $p['name'],
                strtoupper($p['health_status']),
                sprintf('%.1f / %.0f', $p['approved_hours'], $p['budget_hours']),
                sprintf('%.1f%%', $p['hours_burn_pct']),
                sprintf('%.1f%%', $p['cost_burn_pct']),
                sprintf('%.1f%%', $p['progress_pct']),
            ])->all()
        );

        $this->info('KPI');
        foreach ($portfolio['kpis'] as $kpi) {
            $this->line(sprintf('  %-18s %s%s  (%s)', $kpi['key'], $kpi['value'], $kpi['unit'], $kpi['hint']));
        }

        $matrix = $capacityGuard->capacityMatrix(4);
        $this->info('KAPASITAS 4 MINGGU');
        $this->table(
            array_merge(['Engineer'], collect($matrix['weeks'])->map(fn (array $w) => $w['label'])->all()),
            collect($matrix['rows'])->map(fn (array $row) => array_merge(
                [$row['name']],
                collect($row['weeks'])->map(fn (array $cell) => sprintf('%.1fh %s', $cell['hours'], $cell['status'] === 'over_allocated' ? '(!) '.$cell['utilisation'].'%' : $cell['utilisation'].'%'))->all()
            ))->all()
        );

        $this->line(sprintf('  Over-allocation alerts: %d', count($matrix['alerts'])));

        $target = User::where('email', $this->option('guard-user'))->first();
        if ($target) {
            $guard = $capacityGuard->evaluate(
                $target,
                12,
                now()->startOfWeek()->toDateString(),
                now()->addWeeks(4)->toDateString()
            );

            $this->info('CAPACITY GUARD — '.$target->name.' +12 jam/minggu');
            $this->line(sprintf(
                '  over_allocated=%s  total=%.1fh  kapasitas=%.0fh  utilisation=%.1f%%  kelebihan=%.1fh',
                $guard['over_allocated'] ? 'true' : 'false',
                $guard['worst_week']['total_hours'] ?? 0,
                $target->weekly_capacity_hours,
                $guard['utilisation'],
                $guard['excess_hours']
            ));

            foreach ($guard['alternatives'] as $alt) {
                $this->line(sprintf(
                    '  alternatif: %-32s %4.1fh/%.0fh  tersedia %.1fh%s',
                    $alt['name'],
                    $alt['allocated_hours'],
                    $alt['capacity_hours'],
                    $alt['available_hours'],
                    $alt['same_department'] ? ' (satu divisi)' : ''
                ));
            }
        }

        $this->info('DATA');
        $this->line(sprintf(
            '  users=%d  timesheets=%d (approved=%d, submitted=%d, rejected=%d, draft=%d)  audit_logs=%d',
            User::count(),
            Timesheet::count(),
            Timesheet::where('status', 'approved')->count(),
            Timesheet::where('status', 'submitted')->count(),
            Timesheet::where('status', 'rejected')->count(),
            Timesheet::where('status', 'draft')->count(),
            \App\Models\AuditLog::count()
        ));

        return self::SUCCESS;
    }
}
