<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuditLogResource;
use App\Http\Traits\ApiResponse;
use App\Models\AuditLog;
use App\Models\Timesheet;
use App\Services\BurnRateService;
use App\Services\CapacityGuardService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;

class DashboardController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly BurnRateService $burnRate,
        private readonly CapacityGuardService $capacityGuard,
    ) {}

    /**
     * GET /api/v1/dashboard/executive — 4 portfolio KPIs, budget-vs-actual series, health
     * table, capacity alerts and the latest audit trail (FR-19).
     * `?export=csv` streams the same numbers as a spreadsheet-ready file (US-19).
     */
    public function executive(Request $request): JsonResponse|\Symfony\Component\HttpFoundation\StreamedResponse
    {
        $portfolio = $this->burnRate->portfolio();
        $matrix = $this->capacityGuard->capacityMatrix(4, null, true);

        if ($request->string('export')->value() === 'csv') {
            return $this->exportCsv($portfolio['projects']);
        }

        $audit = AuditLog::query()
            ->with('actor:id,name,role')
            ->orderByDesc('id')
            ->limit(8)
            ->get();

        // Portfolio KPIs follow the order of mockup 02: active projects, average team
        // utilisation, portfolio burn rate and over-allocated staff.
        $totals = $portfolio['totals'];
        $matrixSummary = $matrix['summary'];
        $attention = $this->capacityGuard->attentionList(3);

        return $this->respond([
            'kpis' => [
                [
                    'key' => 'active_projects',
                    'label' => 'Proyek Aktif',
                    'value' => $totals['active_projects'],
                    'unit' => 'proyek',
                    'hint' => $totals['on_track'].' On Track · '.$totals['at_risk'].' At Risk · '.$totals['over_budget'].' Over Budget',
                ],
                [
                    'key' => 'avg_utilization',
                    'label' => 'Utilisasi Tim',
                    'value' => $matrixSummary['avg_utilisation'],
                    'unit' => '%',
                    'hint' => number_format($matrixSummary['allocated_hours'], 0, ',', '.').' jam dari '
                        .number_format($matrixSummary['capacity_hours'], 0, ',', '.').' jam kapasitas 4 minggu',
                ],
                [
                    'key' => 'cost_burn',
                    'label' => 'Portfolio Burn Rate',
                    'value' => $totals['cost_burn_pct'],
                    'unit' => '%',
                    'hint' => 'Rp '.number_format($totals['actual_cost'], 0, ',', '.').' dari Rp '
                        .number_format($totals['budget_amount'], 0, ',', '.').' (kurva jam '
                        .number_format($totals['hours_burn_pct'], 1, ',', '.').'%)',
                ],
                [
                    'key' => 'over_allocated_staff',
                    'label' => 'Engineer Over-Allocated',
                    'value' => $matrixSummary['over_allocated_engineers'],
                    'unit' => 'orang',
                    'hint' => $attention === []
                        ? 'Semua engineer dalam kapasitas'
                        : collect($attention)->map(fn (array $item) => $item['name'].' ('
                            .number_format($item['peak_utilisation'], 0, ',', '.').'%)')->join(' · '),
                ],
            ],
            'totals' => $totals,
            'projects' => $portfolio['projects'],
            'capacity' => [
                'weeks' => $matrix['weeks'],
                'alerts' => $matrix['alerts'],
                'summary' => $matrixSummary,
                'attention' => $attention,
            ],
            'trend' => $this->weeklyTrend(6),
            'recent_audit' => AuditLogResource::collection($audit),
        ], 'Dashboard portofolio.');
    }

    private function weeklyTrend(int $weeks): array
    {
        $start = CarbonImmutable::now()->startOfWeek()->subWeeks($weeks - 1);

        $entries = Timesheet::query()
            ->where('status', Timesheet::STATUS_APPROVED)
            ->whereDate('work_date', '>=', $start->toDateString())
            ->get(['work_date', 'hours_logged', 'cost_snapshot']);

        $buckets = collect(range(0, $weeks - 1))->map(function (int $offset) use ($start, $entries) {
            $weekStart = $start->addWeeks($offset);
            $weekEnd = $weekStart->endOfWeek();

            $rows = $entries->filter(fn (Timesheet $entry) => $entry->work_date->betweenIncluded(
                $weekStart->startOfDay(),
                $weekEnd->endOfDay()
            ));

            return [
                'week_start' => $weekStart->toDateString(),
                'label' => $this->weekLabel($weekStart),
                'hours' => round((float) $rows->sum('hours_logged'), 2),
                'cost' => round((float) $rows->sum(fn (Timesheet $row) => (float) $row->cost_snapshot), 2),
            ];
        });

        return $buckets->all();
    }

    private function weekLabel(CarbonImmutable $weekStart): string
    {
        $months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

        return sprintf('%d %s', $weekStart->day, $months[$weekStart->month - 1]);
    }

    /** @param array<int, array<string, mixed>> $projects */
    private function exportCsv(array $projects): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $rows = [
            ['Kode Proyek', 'Nama Proyek', 'Klien', 'Status', 'Kesehatan', 'Budget Jam', 'Jam Terpakai', 'Hours Burn %', 'Budget Biaya (IDR)', 'Biaya Aktual (IDR)', 'Cost Burn %', 'Progress Task %'],
        ];

        foreach ($projects as $project) {
            $rows[] = [
                $project['code'],
                $project['name'],
                $project['client_name'],
                $project['status'],
                $project['health_status'],
                number_format($project['budget_hours'], 2, ',', '.'),
                number_format($project['approved_hours'], 2, ',', '.'),
                number_format($project['hours_burn_pct'], 1, ',', '.'),
                number_format($project['budget_amount'], 2, ',', '.'),
                number_format($project['actual_cost'], 2, ',', '.'),
                number_format($project['cost_burn_pct'], 1, ',', '.'),
                number_format($project['progress_pct'], 1, ',', '.'),
            ];
        }

        $filename = 'stratapm-portfolio-'.now()->format('Ymd-His').'.csv';

        return Response::streamDownload(function () use ($rows) {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "\xEF\xBB\xBF"); // BOM so Excel reads the file as UTF-8
            foreach ($rows as $row) {
                fputcsv($handle, $row);
            }
            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Cache-Control' => 'no-store',
        ]);
    }
}
