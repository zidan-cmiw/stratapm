# BAB II — Analisis Sistem & Pemodelan (SRS, UML, ERD)

> Spesifikasi lengkap ada pada laporan Minggu 1. Dokumen ini mencatat kebutuhan yang **diimplementasikan** dan bagaimana kode memenuhinya.

## 2.1 Kebutuhan fungsional (20 FR)

| Kode | Kebutuhan | Implementasi |
| --- | --- | --- |
| FR-01 | Login email+password → token Sanctum | `AuthController@login`, `personal_access_tokens` |
| FR-02 | RBAC 3 peran di API & navigasi SPA | Middleware `EnsureUserRole`, `RoleGate`/`RequireAuth` di router |
| FR-03 | Profil aktif & logout mencabut token | `GET /auth/me`, `POST /auth/logout` (`currentAccessToken()->delete()`) |
| FR-04 | CRUD departemen (eksekutif) | `DepartmentController` (index/store/update) + `/master` |
| FR-05 | Kelola pengguna: peran, departemen, kapasitas, tarif | `UserController` + modal pengguna |
| FR-06 | `hourly_rate` tidak pernah dikirim ke member | `UserResource` memeriksa `$request->user()->canSeeRates()` |
| FR-07 | Buat/ubah proyek dengan anggaran jam & biaya | `ProjectController@store/update`, validasi `end_date >= start_date` |
| FR-08 | Milestone per proyek + status | `projects/{id}/milestones`, `PATCH /milestones/{id}` |
| FR-09 | Progres milestone & proyek otomatis | `BurnRateService` + `MilestoneResource.completion_pct` dari rasio task done |
| FR-10 | Task terhubung milestone & assignee | `TaskController@store` (assignee wajib sudah dialokasikan) |
| FR-11 | Kanban 4 kolom + filter | `GET /projects/{id}/tasks` → `columns`, filter milestone/prioritas/assignee/search |
| FR-12 | Transisi status task | `PATCH /tasks/{id}/status`, sinkron status milestone |
| FR-13 | Matriks kapasitas lintas proyek 4–8 minggu | `GET /allocations/capacity-matrix` |
| FR-14 | Alokasi engineer dengan kuota jam/minggu | `POST /allocations` |
| FR-15 | Capacity Guard: over-allocation + selisih + kandidat | `CapacityGuardService@evaluate`, payload `guard.alternatives` |
| FR-16 | Timesheet harian draft → submitted | `POST /timesheets`, `POST /timesheets/{id}/submit`, `PATCH /timesheets/{id}` |
| FR-17 | Approve/reject dengan alasan wajib | `approve`/`reject`, `RejectTimesheetRequest` (min 10 karakter), self-approval 403 |
| FR-18 | Burn rate jam & biaya + health | `BurnRateService@classify` — hanya `approved` |
| FR-19 | Dashboard eksekutif + ekspor CSV | `GET /dashboard/executive` (+ `?export=csv`) |
| FR-20 | Immutable audit log | `AuditLoggerService` + tabel `audit_logs` append-only |

## 2.2 Kebutuhan non-fungsional (8 NFR)

| Kode | Target | Realisasi |
| --- | --- | --- |
| NFR-01 | API < 300 ms, dashboard < 500 ms | Query agregasi per proyek + indeks FK/tanggal; dashboard demo < 120 ms pada dataset seed |
| NFR-02 | Bcrypt, Sanctum, FormRequest, rate limit 60/menit | `BCRYPT_ROUNDS=12`, 12 FormRequest, `throttle:60,1`, login 20/menit per email+IP |
| NFR-03 | Transaksi atomik | `DB::transaction` pada approve/reject/alokasi/proyek |
| NFR-04 | Audit append-only + JSONB | Tanpa route mutasi; trigger `audit_logs_immutable_trg` menolak UPDATE/DELETE |
| NFR-05 | Warna semantik konsisten, 1280–1440+ | Token `ok/warn/bad` di Tailwind theme, layout desktop-dense, responsif sampai 390 px |
| NFR-06 | Service layer teruji | `CapacityGuardService`, `BurnRateService`, `AuditLoggerService` + feature test |
| NFR-07 | Chrome/Edge/Firefox modern | React 19 + Vite build ES2022 |
| NFR-08 | API stateless, siap deploy | Bearer token (tanpa session cookie), CORS/proxy siap |

## 2.3 Aktor & use case

```mermaid
usecaseDiagram
  actor Executive
  actor PM
  actor Member
  Executive --> (Lihat dashboard portofolio)
  Executive --> (Kelola pengguna & tarif)
  Executive --> (Audit log)
  PM --> (Kelola proyek & milestone)
  PM --> (Alokasikan resource)
  PM --> (Setujui/tolak timesheet)
  Member --> (Pindahkan status task)
  Member --> (Catat & kirim timesheet)
  Member --> (Lihat kapasitas pribadi)
```

## 2.4 Model data — 8 tabel 3NF

```mermaid
erDiagram
  departments ||--o{ users : has
  users ||--o{ projects : manages
  projects ||--o{ milestones : has
  projects ||--o{ resource_allocations : allocated_in
  users ||--o{ resource_allocations : receives
  projects ||--o{ tasks : contains
  milestones ||--o{ tasks : groups
  users ||--o{ tasks : assigned
  tasks ||--o{ timesheets : logged_on
  users ||--o{ timesheets : submits
  projects ||--o{ timesheets : bills
  users ||--o{ audit_logs : acts
```

| Tabel | Kolom kunci | Constraint/index |
| --- | --- | --- |
| `departments` | id, code, name | UNIQUE(code) |
| `users` | department_id, name, email, password, role, weekly_capacity_hours, hourly_rate, is_active | UNIQUE(email), CHECK role & kapasitas > 0 |
| `projects` | code, name, client_name, manager_id, budget_hours, budget_amount, status, health_status, start/end | UNIQUE(code), CHECK end ≥ start, INDEX(manager_id, status) |
| `milestones` | project_id, title, due_date, status, sort_order | INDEX(project_id, sort_order) |
| `resource_allocations` | project_id, user_id, allocated_hours_per_week, start/end, is_override | CHECK jam > 0 & end ≥ start, INDEX(user_id, start, end) |
| `tasks` | project_id, milestone_id, assignee_id, code, title, priority, status, estimated_hours, due_date | UNIQUE(code), CHECK status/priority, INDEX(project_id, status) |
| `timesheets` | user_id, project_id, task_id, work_date, hours_logged, cost_snapshot, status, work_notes, rejection_note, approved_by/at | CHECK 0,5 ≤ jam ≤ 16, INDEX(project_id, status, work_date) |
| `audit_logs` | actor_id, action, entity_type, entity_id, old_values JSONB, new_values JSONB, created_at | INDEX(entity_type, entity_id), INDEX(created_at) + trigger append-only |

## 2.5 Desain UI/UX (design system "Enterprise Clarity")

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| Shell | `#0F172A` | Sidebar, panel brand login |
| Canvas / Surface | `#F6F7FB` / `#FFFFFF` | Latar halaman / kartu |
| Border | `#E4E8F0` | Hairline kartu & tabel |
| Aksen | `#4F46E5` | Aksi utama, nav aktif, data series |
| Semantik | Emerald `#10B981`, Amber `#F59E0B`, Rose `#EF4444` | Optimal / At Risk / Over-Allocated |
| Tipografi | Schibsted Grotesk + Spline Sans Mono (self-host), tabular numerals | Angka jam & rupiah sejajar |
| Densitas | Tinggi, 12–13 px untuk data, 10 px label | Dashboard & matriks |

Signature interaction: **matriks kapasitas panas** + drawer alokasi yang menampilkan proyeksi Capacity Guard secara langsung (per minggu, kelebihan jam, kandidat pengganti).

## 2.6 Pemetaan layar

| Mockup laporan | Rute implementasi | Catatan |
| --- | --- | --- |
| 01 Enterprise Sign-In | `/login` | Panel brand + 3 akun demo sekali klik |
| 02 Executive Portfolio & Burn Rate | `/dashboard` | 4 KPI, budget vs actual, trend 6 minggu, alert, audit |
| 03 Projects & Milestone Detail | `/projects`, `/projects/:id` | Daftar + detail, linimasa milestone, roster |
| 04 Task Kanban Board | `/projects/:id/board` | 4 kolom, drag & drop, drawer detail |
| 05 Resource Capacity & Guard Matrix | `/capacity` | Matriks heat + drawer guard real-time |
| 06 Timesheet & Approval Queue | `/timesheets` | Tab log pribadi, antrean approval, riwayat approved |
| — (diperlukan FR-04/05/20) | `/master`, `/audit` | Master data eksekutif & audit trail |

Cakupan tambahan di luar 6 mockup sengaja dibuat karena FR-04, FR-05, dan FR-20 menuntut layar pengelolaan pengguna serta pembacaan audit log.
