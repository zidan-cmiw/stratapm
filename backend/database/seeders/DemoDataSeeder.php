<?php

namespace Database\Seeders;

use App\Models\AuditLog;
use App\Models\Department;
use App\Models\Milestone;
use App\Models\Project;
use App\Models\ResourceAllocation;
use App\Models\Task;
use App\Models\Timesheet;
use App\Models\User;
use App\Services\BurnRateService;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Demo dataset for PT Nusantara Digital Solutions (report RSK-07).
 *
 * Deterministic (fixed seed) so the presentation numbers are always the same:
 *  - Raffael holds 36h of the 40h week  → the Capacity Guard demo (+12h = 48h / 120%).
 *  - Zidane holds 28h                   → the guard's recommended alternative (12h free).
 *  - Arif 42h and Sinta 44h are already over-allocated → 2 portfolio alerts.
 *  - PRJ-016 sits above 100% cost burn  → Over Budget; PRJ-012 → At Risk; PRJ-014 → On Track.
 */
class DemoDataSeeder extends Seeder
{
    /** @var array<string, User> */
    private array $users = [];

    /** @var array<string, Project> */
    private array $projects = [];

    public function run(): void
    {
        mt_srand(20261129);

        DB::transaction(function () {
            $this->seedOrganisation();
            $this->seedProjects();
            $this->seedMilestonesAndTasks();
            $this->seedAllocations();
            $this->seedTimesheets();
            $this->seedManagerLogs();
            $this->alignTaskEstimates();
            $this->seedQueueStates();
            $this->seedAuditTrail();
            $this->refreshHealth();
        });
    }

    private function seedOrganisation(): void
    {
        $departments = [
            'BE' => Department::create(['code' => 'BE', 'name' => 'Backend Engineering']),
            'FE' => Department::create(['code' => 'FE', 'name' => 'Frontend & UI/UX']),
            'QA' => Department::create(['code' => 'QA', 'name' => 'QA & DevOps']),
            'PM' => Department::create(['code' => 'PM', 'name' => 'Product Management']),
            'OPS' => Department::create(['code' => 'OPS', 'name' => 'Operations & Delivery']),
        ];

        $people = [
            ['Hendra Wijaya', 'hendra.vp@nusantaradigital.id', 'executive', 'OPS', 40, 0],
            ['Nadia Kusuma', 'nadia.hr@nusantaradigital.id', 'executive', 'OPS', 40, 0],
            ['Sarah Amelia Putri', 'sarah.pm@nusantaradigital.id', 'pm', 'PM', 40, 200000],
            ['Bayu Saputra', 'bayu.pm@nusantaradigital.id', 'pm', 'PM', 40, 210000],
            ['Raffael Vincent Nathaniel Handoko', 'raffael@nusantaradigital.id', 'member', 'BE', 40, 250000],
            ['Muhammad Zidane Romadhona Haryanto', 'zidane@nusantaradigital.id', 'member', 'FE', 40, 240000],
            ['Arif Nugroho', 'arif@nusantaradigital.id', 'member', 'BE', 40, 225000],
            ['Putri Maharani', 'putri@nusantaradigital.id', 'member', 'FE', 40, 230000],
            ['Dimas Prakoso', 'dimas@nusantaradigital.id', 'member', 'QA', 40, 200000],
            ['Sinta Larasati', 'sinta@nusantaradigital.id', 'member', 'QA', 40, 210000],
        ];

        foreach ($people as [$name, $email, $role, $department, $capacity, $rate]) {
            $user = User::create([
                'department_id' => $departments[$department]->id,
                'name' => $name,
                'email' => $email,
                'password' => 'Stratapm2026',
                'role' => $role,
                'weekly_capacity_hours' => $capacity,
                'hourly_rate' => $rate,
                'is_active' => true,
            ]);

            $this->users[$email] = $user;
        }
    }

    private function seedProjects(): void
    {
        $today = CarbonImmutable::now();

        $definition = [
            ['PRJ-014', 'Core Banking Portal Revamp', 'Bank Nusantara Sejahtera', 'sarah.pm@nusantaradigital.id', 1200, 480000000, 'active', $today->subDays(27), $today->addDays(90)],
            ['PRJ-012', 'Retail Loyalty App Phase 2', 'Retail Mart Indonesia', 'sarah.pm@nusantaradigital.id', 900, 315000000, 'active', $today->subDays(56), $today->addDays(48)],
            ['PRJ-016', 'Data Warehouse Modernization', 'PT Sinar Logistik Nusantara', 'bayu.pm@nusantaradigital.id', 760, 342000000, 'active', $today->subDays(76), $today->addDays(41)],
            ['PRJ-018', 'Insurance Claims API Integration', 'Asuransi Prima Sejahtera', 'bayu.pm@nusantaradigital.id', 520, 234000000, 'planning', $today->addDays(3), $today->addDays(106)],
            ['PRJ-011', 'Internal HR Self-Service Portal', 'PT Nusantara Digital Solutions', 'sarah.pm@nusantaradigital.id', 480, 96000000, 'completed', $today->subDays(146), $today->subDays(30)],
        ];

        foreach ($definition as [$code, $name, $client, $manager, $budgetHours, $budgetAmount, $status, $start, $end]) {
            $this->projects[$code] = Project::create([
                'code' => $code,
                'name' => $name,
                'client_name' => $client,
                'manager_id' => $this->users[$manager]->id,
                'budget_hours' => $budgetHours,
                'budget_amount' => $budgetAmount,
                'status' => $status,
                'health_status' => 'on_track',
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ]);
        }
    }

    private function seedMilestonesAndTasks(): void
    {
        $today = CarbonImmutable::now();

        $blueprint = [
            'PRJ-014' => [
                'milestones' => [
                    ['M1 — Fondasi & Arsitektur', $today->subDays(10), 'completed'],
                    ['M2 — Modul Transaksi Inti', $today->addDays(13), 'in_progress'],
                    ['M3 — Integrasi & UAT', $today->addDays(45), 'pending'],
                    ['M4 — Go-Live & Handover', $today->addDays(80), 'pending'],
                ],
                'tasks' => [
                    ['CB-101', 'Setup monorepo & pipeline CI', 'done', 'critical', 8, 'raffael@nusantaradigital.id', 0],
                    ['CB-102', 'Desain skema PostgreSQL core banking', 'done', 'critical', 12, 'raffael@nusantaradigital.id', 0],
                    ['CB-103', 'Sanctum auth & middleware RBAC', 'done', 'high', 10, 'raffael@nusantaradigital.id', 0],
                    ['CB-104', 'Shell UI & token desain', 'done', 'high', 8, 'zidane@nusantaradigital.id', 0],
                    ['CB-105', 'Halaman login multi-role', 'done', 'high', 6, 'zidane@nusantaradigital.id', 0],
                    ['CB-106', 'API transfer antar rekening', 'in_progress', 'critical', 16, 'raffael@nusantaradigital.id', 1],
                    ['CB-107', 'Ledger & rekonsiliasi harian', 'in_progress', 'critical', 20, 'arif@nusantaradigital.id', 1],
                    ['CB-108', 'Dashboard saldo nasabah', 'in_review', 'high', 14, 'zidane@nusantaradigital.id', 1],
                    ['CB-109', 'Form transfer & validasi rekening tujuan', 'in_progress', 'high', 12, 'zidane@nusantaradigital.id', 1],
                    ['CB-110', 'Notifikasi transaksi in-app', 'todo', 'medium', 8, 'dimas@nusantaradigital.id', 1],
                    ['CB-111', 'Audit trail transaksi', 'in_progress', 'high', 10, 'arif@nusantaradigital.id', 1],
                    ['CB-112', 'Integration test modul transfer', 'todo', 'high', 12, 'dimas@nusantaradigital.id', 2],
                    ['CB-113', 'UAT skenario teller', 'todo', 'medium', 8, 'sinta@nusantaradigital.id', 2],
                    ['CB-114', 'Hardening rate limit & logging', 'todo', 'medium', 6, 'raffael@nusantaradigital.id', 2],
                    ['CB-115', 'Dokumentasi kontrak API', 'todo', 'low', 6, 'arif@nusantaradigital.id', 2],
                    ['CB-116', 'Performance test 10k transaksi', 'todo', 'medium', 8, 'dimas@nusantaradigital.id', 2],
                    ['CB-117', 'Checklist go-live', 'todo', 'medium', 4, 'sinta@nusantaradigital.id', 3],
                    ['CB-118', 'Pelatihan admin bank', 'todo', 'low', 4, 'zidane@nusantaradigital.id', 3],
                ],
            ],
            'PRJ-012' => [
                'milestones' => [
                    ['M1 — Riset & Desain Tier', $today->subDays(40), 'completed'],
                    ['M2 — Redemption Engine', $today->addDays(9), 'in_progress'],
                    ['M3 — Campaign & Reporting', $today->addDays(44), 'pending'],
                ],
                'tasks' => [
                    ['LP-201', 'Riset loyalty tier pelanggan', 'done', 'medium', 8, 'putri@nusantaradigital.id', 0],
                    ['LP-202', 'API membership & tier', 'done', 'high', 12, 'raffael@nusantaradigital.id', 0],
                    ['LP-203', 'Halaman reward catalog', 'in_progress', 'high', 14, 'putri@nusantaradigital.id', 1],
                    ['LP-204', 'Checkout redeem points', 'in_progress', 'critical', 16, 'zidane@nusantaradigital.id', 1],
                    ['LP-205', 'Push notification kampanye', 'todo', 'medium', 8, 'sinta@nusantaradigital.id', 2],
                    ['LP-206', 'Dashboard merchant', 'in_review', 'high', 12, 'putri@nusantaradigital.id', 1],
                    ['LP-207', 'Segmentasi pelanggan', 'todo', 'high', 10, 'raffael@nusantaradigital.id', 2],
                    ['LP-208', 'QA regression modul redeem', 'in_progress', 'high', 10, 'sinta@nusantaradigital.id', 1],
                    ['LP-209', 'Laporan redemption CSV', 'todo', 'low', 6, 'arif@nusantaradigital.id', 2],
                    ['LP-210', 'Load test campaign burst', 'todo', 'medium', 8, 'dimas@nusantaradigital.id', 2],
                ],
            ],
            'PRJ-016' => [
                'milestones' => [
                    ['M1 — Assessment & Arsitektur Data', $today->subDays(50), 'completed'],
                    ['M2 — ETL & Data Quality', $today->addDays(11), 'in_progress'],
                    ['M3 — Dashboard & Handover', $today->addDays(40), 'pending'],
                ],
                'tasks' => [
                    ['DW-301', 'Assessment sumber data logistik', 'done', 'high', 10, 'arif@nusantaradigital.id', 0],
                    ['DW-302', 'Desain star schema', 'done', 'critical', 16, 'arif@nusantaradigital.id', 0],
                    ['DW-303', 'ETL pipeline staging', 'in_progress', 'critical', 24, 'putri@nusantaradigital.id', 1],
                    ['DW-304', 'Dimensi waktu & produk', 'in_progress', 'high', 16, 'dimas@nusantaradigital.id', 1],
                    ['DW-305', 'Aturan data quality', 'in_review', 'high', 12, 'sinta@nusantaradigital.id', 1],
                    ['DW-306', 'Dashboard logistik harian', 'todo', 'high', 14, 'sinta@nusantaradigital.id', 2],
                    ['DW-307', 'Optimasi query agregasi', 'todo', 'medium', 10, 'arif@nusantaradigital.id', 2],
                    ['DW-308', 'Dokumentasi data lineage', 'todo', 'low', 6, 'dimas@nusantaradigital.id', 2],
                ],
            ],
            'PRJ-018' => [
                'milestones' => [
                    ['M1 — Analisis & Kontrak API', $today->addDays(30), 'pending'],
                    ['M2 — Implementasi & Sertifikasi', $today->addDays(90), 'pending'],
                ],
                'tasks' => [
                    ['IC-401', 'Analisis kontrak API asuransi', 'todo', 'high', 12, 'arif@nusantaradigital.id', 0],
                    ['IC-402', 'Desain alur klaim end-to-end', 'todo', 'high', 10, 'putri@nusantaradigital.id', 0],
                    ['IC-403', 'Spike integrasi SOAP legacy', 'todo', 'medium', 16, 'raffael@nusantaradigital.id', 0],
                    ['IC-404', 'Rencana uji integrasi', 'todo', 'medium', 8, 'dimas@nusantaradigital.id', 0],
                ],
            ],
            'PRJ-011' => [
                'milestones' => [
                    ['M1 — Modul Inti HRIS', $today->subDays(75), 'completed'],
                    ['M2 — UAT & Go-Live', $today->subDays(33), 'completed'],
                ],
                'tasks' => [
                    ['HR-501', 'Self-service profil karyawan', 'done', 'high', 10, 'zidane@nusantaradigital.id', 0],
                    ['HR-502', 'Pengajuan cuti & izin', 'done', 'high', 12, 'putri@nusantaradigital.id', 0],
                    ['HR-503', 'Approval cuti berjenjang', 'done', 'high', 10, 'raffael@nusantaradigital.id', 0],
                    ['HR-504', 'Slip gaji PDF', 'done', 'medium', 8, 'dimas@nusantaradigital.id', 1],
                    ['HR-505', 'Audit perubahan data karyawan', 'done', 'medium', 6, 'arif@nusantaradigital.id', 1],
                    ['HR-506', 'UAT bersama HR Ops', 'done', 'medium', 6, 'sinta@nusantaradigital.id', 1],
                ],
            ],
        ];

        foreach ($blueprint as $code => $data) {
            $project = $this->projects[$code];
            $milestones = [];

            foreach ($data['milestones'] as $index => [$title, $due, $status]) {
                $milestones[$index] = Milestone::create([
                    'project_id' => $project->id,
                    'title' => $title,
                    'due_date' => $due->toDateString(),
                    'status' => $status,
                    'sort_order' => $index + 1,
                ]);
            }

            foreach ($data['tasks'] as [$taskCode, $title, $status, $priority, $estimate, $assignee, $milestoneIndex]) {
                Task::create([
                    'project_id' => $project->id,
                    'milestone_id' => $milestones[$milestoneIndex]->id,
                    'assignee_id' => $this->users[$assignee]->id,
                    'code' => $taskCode,
                    'title' => $title,
                    'priority' => $priority,
                    'status' => $status,
                    'estimated_hours' => $estimate,
                    'due_date' => CarbonImmutable::now()->addDays(mt_rand(3, 55))->toDateString(),
                ]);
            }
        }
    }

    private function seedAllocations(): void
    {
        $today = CarbonImmutable::now()->startOfWeek();
        $start = $today->subWeeks(4);
        $end = $today->addWeeks(8);

        $plan = [
            // email => [[project, hours/week], ...]
            'raffael@nusantaradigital.id' => [['PRJ-014', 24], ['PRJ-012', 12]],   // 36h / 40h  → guard demo
            'zidane@nusantaradigital.id' => [['PRJ-014', 20], ['PRJ-012', 8]],     // 28h / 40h  → alternative
            'arif@nusantaradigital.id' => [['PRJ-014', 16], ['PRJ-016', 26]],      // 42h → over
            'putri@nusantaradigital.id' => [['PRJ-012', 20], ['PRJ-016', 12]],     // 32h
            'dimas@nusantaradigital.id' => [['PRJ-014', 8], ['PRJ-016', 16]],      // 24h
            'sinta@nusantaradigital.id' => [['PRJ-016', 26], ['PRJ-012', 18]],     // 44h → over
        ];

        foreach ($plan as $email => $allocations) {
            foreach ($allocations as [$projectCode, $hours]) {
                ResourceAllocation::create([
                    'project_id' => $this->projects[$projectCode]->id,
                    'user_id' => $this->users[$email]->id,
                    'allocated_hours_per_week' => $hours,
                    'start_date' => $start->toDateString(),
                    'end_date' => $end->toDateString(),
                    'is_override' => $hours > 40,
                ]);
            }
        }

        // Finished project: allocations already closed so they do not distort current capacity.
        $closedEnd = $this->projects['PRJ-011']->end_date;
        foreach (['zidane@nusantaradigital.id', 'putri@nusantaradigital.id', 'raffael@nusantaradigital.id', 'dimas@nusantaradigital.id'] as $email) {
            ResourceAllocation::create([
                'project_id' => $this->projects['PRJ-011']->id,
                'user_id' => $this->users[$email]->id,
                'allocated_hours_per_week' => 12,
                'start_date' => $closedEnd->copy()->subWeeks(14)->toDateString(),
                'end_date' => $closedEnd->toDateString(),
                'is_override' => false,
            ]);
        }
    }

    private function seedTimesheets(): void
    {
        $targets = [
            'PRJ-014' => ['hours' => 430, 'days_back' => 26],
            'PRJ-012' => ['hours' => 520, 'days_back' => 30],
            'PRJ-016' => ['hours' => 830, 'days_back' => 42],
            'PRJ-011' => ['hours' => 300, 'days_back' => 42, 'anchor' => $this->projects['PRJ-011']->end_date],
            'PRJ-018' => ['hours' => 0, 'days_back' => 0],
        ];

        $notes = [
            'Implementasi endpoint dan unit test dasar.',
            'Pair programming untuk modul inti.',
            'Perbaikan temuan review kode dan dokumentasi.',
            'Sinkronisasi dengan tim QA untuk skenario uji.',
            'Refactor kecil, tidak mengubah kontrak API.',
            'Rapat desain teknis dan penyusunan task lanjutan.',
        ];

        foreach ($targets as $code => $config) {
            $project = $this->projects[$code];
            if ($config['hours'] <= 0) {
                continue;
            }

            $anchor = isset($config['anchor'])
                ? CarbonImmutable::parse($config['anchor']->toDateString())
                : CarbonImmutable::now();

            $dates = [];
            for ($offset = $config['days_back']; count($dates) < 60 && $offset >= -40; $offset--) {
                $day = $anchor->subDays($offset);
                if (! $day->isWeekend() && $day->lessThan(CarbonImmutable::now())) {
                    $dates[] = $day->toDateString();
                }
            }
            $dates = array_slice($dates, -26);

            $tasksByUser = Task::where('project_id', $project->id)
                ->whereNotNull('assignee_id')
                ->get()
                ->groupBy('assignee_id');

            if ($tasksByUser->isEmpty() || $dates === []) {
                continue;
            }

            $usersById = [];
            foreach ($this->users as $user) {
                $usersById[$user->id] = $user;
            }

            $accumulated = 0.0;
            $rows = [];

            foreach ([0, 1] as $round) {
                foreach ($dates as $date) {
                    foreach ($tasksByUser as $userId => $tasks) {
                        if ($accumulated >= $config['hours']) {
                            break 2;
                        }

                        // A second entry on the same day must use a different task.
                        $usedTaskIds = [];
                        foreach ($rows as $row) {
                            if ($row['work_date'] === $date && $row['user_id'] === (int) $userId) {
                                $usedTaskIds[] = $row['task_id'];
                            }
                        }

                        $candidates = $tasks->reject(fn (Task $task) => in_array($task->id, $usedTaskIds, true))->values();
                        if ($candidates->isEmpty()) {
                            continue;
                        }

                        $task = $candidates[mt_rand(0, $candidates->count() - 1)];
                        $hours = [3, 3.5, 4, 5, 6, 6.5, 7, 8][mt_rand(0, 7)];
                        $remaining = $config['hours'] - $accumulated;
                        if ($round === 1 && $remaining < $hours) {
                            $hours = round($remaining, 1);
                        }
                        if ($hours < 0.5) {
                            continue;
                        }

                        $user = $usersById[(int) $userId];

                        $rows[] = [
                            'user_id' => $user->id,
                            'project_id' => $project->id,
                            'task_id' => $task->id,
                            'work_date' => $date,
                            'hours_logged' => $hours,
                            'cost_snapshot' => round($hours * (float) $user->hourly_rate, 2),
                            'status' => 'approved',
                            'work_notes' => $notes[mt_rand(0, count($notes) - 1)],
                            'approved_by' => $project->manager_id,
                            'approved_at' => CarbonImmutable::parse($date)->addDay()->setTime(9, 30),
                            'created_at' => CarbonImmutable::parse($date)->setTime(18, 0),
                            'updated_at' => CarbonImmutable::parse($date)->addDay()->setTime(9, 30),
                        ];

                        $accumulated += $hours;
                    }
                }
            }

            foreach (array_chunk($rows, 100) as $chunk) {
                DB::table('timesheets')->insert($chunk);
            }
        }
    }

    /**
     * Makes each task's estimate consistent with the hours actually booked against it, so
     * the Kanban card's "logged vs estimate" reading is believable (0.6–1.1× estimate)
     * instead of showing every card far beyond its estimate.
     */
    private function alignTaskEstimates(): void
    {
        Task::query()
            ->withSum(['timesheets as approved_hours' => fn ($query) => $query->where('status', 'approved')], 'hours_logged')
            ->get()
            ->each(function (Task $task) {
                $logged = (float) ($task->approved_hours ?? 0);
                if ($logged < 1) {
                    return;
                }

                $factor = 0.62 + mt_rand(0, 46) / 100;
                $task->update(['estimated_hours' => max(2, (int) round($logged / $factor))]);
            });
    }

    /**
     * The PM also books coordination and review time — without these the "Log saya" tab is
     * empty when the demo is shown from the PM account.
     */
    private function seedManagerLogs(): void
    {
        $sarah = $this->users['sarah.pm@nusantaradigital.id'];

        $entries = [
            ['CB-101', 3, 4, 'Koordinasi kick-off, review setup monorepo & pipeline CI.'],
            ['CB-106', 2, 3.5, 'Review desain API transfer & idempotency.'],
            ['CB-107', 9, 3, 'Sinkronisasi dengan tim finance soal rekonsiliasi harian.'],
            ['LP-202', 7, 3.5, 'Review kontrak API membership dengan tim loyalty.'],
            ['LP-204', 4, 2.5, 'Koordinasi UAT redeem points bersama klien.'],
            ['DW-303', 6, 4, 'Memantau progress ETL & eskalasi blocker data source.'],
        ];

        foreach ($entries as [$taskCode, $daysAgo, $hours, $note]) {
            $task = Task::where('code', $taskCode)->first();
            if (! $task) {
                continue;
            }

            Timesheet::create([
                'user_id' => $sarah->id,
                'project_id' => $task->project_id,
                'task_id' => $task->id,
                'work_date' => $this->workday($daysAgo),
                'hours_logged' => $hours,
                'cost_snapshot' => round($hours * (float) $sarah->hourly_rate, 2),
                'status' => 'approved',
                'work_notes' => $note,
                'approved_by' => $this->users['hendra.vp@nusantaradigital.id']->id,
                'approved_at' => CarbonImmutable::now()->subDays(max(1, $daysAgo - 1))->setTime(11, 0),
            ]);
        }
    }

    /**
     * Non-approved states so every screen has something to show on first load:
     * the PM approval queue, the member's rejected-entry banner and a few drafts.
     */
    private function seedQueueStates(): void
    {
        $task = fn (string $code) => Task::where('code', $code)->firstOrFail();
        $user = fn (string $email) => $this->users[$email];
        $manager = $this->users['sarah.pm@nusantaradigital.id'];

        $submitted = [
            ['zidane@nusantaradigital.id', 'CB-108', 3, 6.5, 'Rapikan state loading & empty di dashboard saldo.'],
            ['raffael@nusantaradigital.id', 'CB-106', 2, 7, 'Handler transfer + idempotency key.'],
            ['dimas@nusantaradigital.id', 'CB-112', 1, 5.5, 'Skenario integrasi transfer gagal & retry.'],
            ['arif@nusantaradigital.id', 'CB-107', 1, 8, 'Rekonsiliasi harian & selisih ledger.'],
            ['raffael@nusantaradigital.id', 'LP-202', 4, 4, 'Penyesuaian response tier membership.'],
            ['zidane@nusantaradigital.id', 'LP-204', 3, 6, 'Validasi redeem points di checkout.'],
        ];

        foreach ($submitted as [$email, $taskCode, $daysAgo, $hours, $note]) {
            $taskModel = $task($taskCode);
            Timesheet::create([
                'user_id' => $user($email)->id,
                'project_id' => $taskModel->project_id,
                'task_id' => $taskModel->id,
                'work_date' => $this->workday($daysAgo),
                'hours_logged' => $hours,
                'status' => 'submitted',
                'work_notes' => $note,
            ]);
        }

        $rejected = [
            ['zidane@nusantaradigital.id', 'CB-109', 6, 12, 'Durasi melebihi batas harian 8 jam; pecah per sub-task API.'],
            ['raffael@nusantaradigital.id', 'CB-101', 9, 11, 'Tulis catatan pekerjaan per hari, bukan satu entri gabungan.'],
        ];

        foreach ($rejected as [$email, $taskCode, $daysAgo, $hours, $note]) {
            $taskModel = $task($taskCode);
            Timesheet::create([
                'user_id' => $user($email)->id,
                'project_id' => $taskModel->project_id,
                'task_id' => $taskModel->id,
                'work_date' => $this->workday($daysAgo),
                'hours_logged' => min(16, $hours),
                'status' => 'rejected',
                'work_notes' => 'Pengerjaan task '.$taskModel->code.'.',
                'rejection_note' => $note,
                'approved_by' => $manager->id,
                'approved_at' => CarbonImmutable::now()->subDays($daysAgo - 1)->setTime(10, 15),
            ]);
        }

        $drafts = [
            ['raffael@nusantaradigital.id', 'CB-114', 0, 3.5, 'Draft hardening rate limit, belum dikirim.'],
            ['sinta@nusantaradigital.id', 'DW-305', 1, 4, 'Draft aturan data quality.'],
        ];

        foreach ($drafts as [$email, $taskCode, $daysAgo, $hours, $note]) {
            $taskModel = $task($taskCode);
            Timesheet::create([
                'user_id' => $user($email)->id,
                'project_id' => $taskModel->project_id,
                'task_id' => $taskModel->id,
                'work_date' => $this->workday($daysAgo),
                'hours_logged' => $hours,
                'status' => 'draft',
                'work_notes' => $note,
            ]);
        }
    }

    private function seedAuditTrail(): void
    {
        $manager = $this->users['sarah.pm@nusantaradigital.id'];
        $executive = $this->users['hendra.vp@nusantaradigital.id'];
        $raffael = $this->users['raffael@nusantaradigital.id'];
        $arif = $this->users['arif@nusantaradigital.id'];

        $events = [
            [$executive, 'project.created', 'project', $this->projects['PRJ-018']->id, [], ['code' => 'PRJ-018', 'name' => 'Insurance Claims API Integration', 'budget_hours' => 520], 12],
            [$manager, 'allocation.over_allocation_override', 'resource_allocation', 3, [], ['user_id' => $arif->id, 'project_code' => 'PRJ-016', 'allocated_hours_per_week' => 26, 'total_hours_after' => 42, 'utilisation_after' => 105, 'excess_hours' => 2], 9],
            [$manager, 'allocation.over_allocation_override', 'resource_allocation', 6, [], ['user_id' => 10, 'project_code' => 'PRJ-016', 'allocated_hours_per_week' => 26, 'total_hours_after' => 44, 'utilisation_after' => 110, 'excess_hours' => 4], 9],
            [$manager, 'timesheet.approved', 'timesheet', 214, ['status' => 'submitted'], ['status' => 'approved', 'hours_logged' => 6.5, 'cost_snapshot' => 1560000], 6],
            [$manager, 'timesheet.rejected', 'timesheet', 217, ['status' => 'submitted'], ['status' => 'rejected', 'rejection_note' => 'Durasi melebihi batas harian 8 jam; pecah per sub-task API.'], 6],
            [$manager, 'timesheet.approved', 'timesheet', 220, ['status' => 'submitted'], ['status' => 'approved', 'hours_logged' => 7, 'cost_snapshot' => 1750000], 5],
            [$raffael, 'task.status_changed', 'task', 8, ['status' => 'in_progress'], ['status' => 'in_review', 'code' => 'CB-108'], 4],
            [$executive, 'project.updated', 'project', $this->projects['PRJ-016']->id, ['status' => 'active', 'budget_hours' => 760], ['status' => 'active', 'budget_hours' => 760, 'health_status' => 'over_budget'], 3],
            [$manager, 'timesheet.approved', 'timesheet', 232, ['status' => 'submitted'], ['status' => 'approved', 'hours_logged' => 4, 'cost_snapshot' => 960000], 2],
            [$manager, 'allocation.created', 'resource_allocation', 11, [], ['project_code' => 'PRJ-012', 'allocated_hours_per_week' => 12, 'total_hours_after' => 36, 'utilisation_after' => 90], 1],
        ];

        foreach ($events as [$actor, $action, $entityType, $entityId, $old, $new, $daysAgo]) {
            AuditLog::create([
                'actor_id' => $actor->id,
                'action' => $action,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'old_values' => $old ?: null,
                'new_values' => $new ?: null,
                'created_at' => CarbonImmutable::now()->subDays($daysAgo)->setTime(mt_rand(9, 17), mt_rand(0, 59)),
            ]);
        }
    }

    private function refreshHealth(): void
    {
        $burnRate = app(BurnRateService::class);

        foreach ($this->projects as $project) {
            $burnRate->refreshHealth($project);
        }
    }

    private function workday(int $daysAgo): string
    {
        $date = CarbonImmutable::now()->subDays($daysAgo);

        while ($date->isWeekend()) {
            $date = $date->subDay();
        }

        return $date->toDateString();
    }
}
