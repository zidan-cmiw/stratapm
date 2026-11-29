# StrataPM

**Enterprise Project, Resource Allocation & Timesheet Platform** untuk studi kasus **PT Nusantara Digital Solutions** — tugas akhir Pertemuan 13, dibangun sesuai *Laporan Perencanaan, Analisis Sistem & Perancangan Arsitektur (Minggu 1 / Sprint 0)*.

Monorepo berisi SPA React 19 + TypeScript + Tailwind CSS di `frontend/` dan REST API Laravel + Sanctum + PostgreSQL 16 di `backend/`, lengkap dengan **Capacity Guard Engine**, **Burn Rate Analytics dari timesheet approved**, **RBAC 3 peran**, dan **Immutable Audit Log**.

![Dashboard portofolio](docs/screenshots/dashboard.png)

---

## Isi Cepat

| Bagian | Keterangan |
| --- | --- |
| [`docs/`](docs) | Artefak dokumentasi yang diminta rubrik: perencanaan, analisis & desain, backlog Scrum, risiko & rencana uji, evaluasi, plus kontrak API |
| `frontend/` | React 19 SPA — 8 layar, design system "Enterprise Clarity" |
| `backend/` | Laravel REST API `/api/v1` — 29 route (26 endpoint inti + 3 pendukung FR-04/FR-16), 8 tabel 3NF, 3 service domain |
| `scripts/` | Setup, start/stop database, smoke test API, screenshot QA |
| `docker-compose.yml` | Alternatif PostgreSQL 16 via Docker |

---

## Stack

| Lapisan | Teknologi | Catatan |
| --- | --- | --- |
| Frontend | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4, React Router 7, Axios, Lucide | Font Schibsted Grotesk / Spline Sans Mono di-self-host (offline-safe), chart digambar manual (SVG/CSS) |
| Backend | Laravel 12 (PHP 8.5), Sanctum bearer token, FormRequest, API Resource | **Laravel 12** dipakai karena Laravel 11 sudah EOL dan diblokir Composer karena advisory keamanan; seluruh kontrak, nama service, dan struktur folder tetap sesuai laporan |
| Database | PostgreSQL 16, 8 tabel 3NF, JSONB, CHECK constraint, trigger append-only | SQLite tetap bisa dipakai untuk inspeksi cepat (migrasi kompatibel) |
| Tools | Composer, npm, Postman-style smoke test (PowerShell + curl) | Semua open source, biaya Rp 0 |

---

## Menjalankan (Windows)

**Prasyarat:** PHP 8.2+ (dengan `pdo_pgsql`), Node.js 22+, PostgreSQL 16 (portable atau Docker).

```bat
REM 1. Siapkan dependency, database, migrasi, dan data demo
scripts\setup.cmd

REM 2. Jalankan API dan SPA di dua terminal
scripts\dev.cmd
```

| Layanan | URL |
| --- | --- |
| SPA | http://localhost:5173 |
| API | http://127.0.0.1:8000/api/v1 |
| Health check | http://127.0.0.1:8000/up |

### Akun demo

| Peran | Email | Kata sandi |
| --- | --- | --- |
| Executive / VP Operations | `hendra.vp@nusantaradigital.id` | `Stratapm2026` |
| Project Manager | `sarah.pm@nusantaradigital.id` | `Stratapm2026` |
| Team Member (Backend) | `raffael@nusantaradigital.id` | `Stratapm2026` |
| Team Member (Frontend) | `zidane@nusantaradigital.id` | `Stratapm2026` |

Halaman login menyediakan tombol **Gunakan** pada tiga akun utama, jadi demo tidak perlu mengetik kredensial.

### Perintah harian

```bat
scripts\start-db.cmd        REM nyalakan PostgreSQL portable
scripts\stop-db.cmd         REM matikan
cd backend && php artisan migrate:fresh --seed   REM reset data demo
cd backend && php artisan stratapm:status        REM cek angka demo (burn, kapasitas, guard)
cd backend && php artisan test                   REM 36 feature test
powershell -File scripts\api-smoke-test.ps1      REM 50 pemeriksaan API end-to-end
```

---

## Fitur yang Diimplementasikan

| FR | Fitur | Bukti di aplikasi |
| --- | --- | --- |
| FR-01 – FR-03 | Login token Sanctum, RBAC 3 peran, profil & logout (token dicabut) | `/login`, `AuthContext`, middleware `role` |
| FR-04 – FR-06 | Master departemen, pengguna (kapasitas & tarif), `hourly_rate` disembunyikan dari member | `/master`, `UserResource` |
| FR-07 – FR-09 | Proyek (budget jam/biaya, tanggal), milestone, progres otomatis | `/projects`, `/projects/:id` |
| FR-10 – FR-12 | Task + Kanban 4 kolom, transisi status, filter milestone/prioritas/assignee | `/projects/:id/board` (drag & drop + drawer) |
| FR-13 – FR-15 | Matriks kapasitas 4–8 minggu, alokasi mingguan, **Capacity Guard** dengan preview real-time, kelebihan jam, dan rekomendasi engineer | `/capacity` |
| FR-16 – FR-17 | Timesheet draft → submitted → approved/rejected, alasan penolakan wajib ≥ 10 karakter | `/timesheets` |
| FR-18 | Hours/Cost Burn Rate + status kesehatan proyek dari approved only | `BurnRateService`, dashboard |
| FR-19 | Dashboard eksekutif 4 KPI, grafik budget vs actual, alert kapasitas, ekspor CSV | `/dashboard` |
| FR-20 | Immutable audit log (append-only, nilai lama/baru JSONB, trigger PostgreSQL) | `/audit` |

### Aturan bisnis kunci

```
Utilisasi (%)   = SUM(allocated_hours_per_week aktif di minggu w) ÷ weekly_capacity_hours × 100
                  < 70% under-utilized · 70–100% optimal · > 100% over-allocated (CAPACITY GUARD)
Hours Burn (%)  = SUM(hours_logged [approved]) ÷ project.budget_hours × 100
Cost Burn (%)   = SUM(cost_snapshot [approved]) ÷ project.budget_amount × 100
Health          = Over Budget  → salah satu burn > 100%
                  At Risk      → burn > progress + 10% atau burn ≥ 85%
                  On Track     → selain itu
```

`cost_snapshot` dikunci saat approval sehingga perubahan tarif tidak mengubah biaya historis. Approval timesheet, penulisan audit log, dan refresh health proyek berjalan dalam satu `DB::transaction`.

---

## Arsitektur

```
┌─────────────────────────────┐        ┌──────────────────────────────┐        ┌────────────────────┐
│  React 19 SPA (Vite)        │  /api  │  Laravel 12 REST API         │  PDO   │  PostgreSQL 16     │
│  · AuthContext + RBAC guard │ ─────► │  · Sanctum bearer token       │ ─────► │  8 tabel 3NF       │
│  · Pages: dashboard,        │        │  · FormRequest validation     │        │  · JSONB audit     │
│    projects, kanban,        │        │  · CapacityGuardService       │        │  · CHECK + trigger │
│    capacity, timesheets,    │        │  · BurnRateService            │        │  · ACID            │
│    audit, master data       │        │  · AuditLoggerService         │        │                    │
└─────────────────────────────┘        └──────────────────────────────┘        └────────────────────┘
        Vite proxy /api → 127.0.0.1:8000                API 60 request/menit per pengguna
```

```
backend/app
├── Http/Controllers/Api    Auth, Department, User, Project, Milestone,
│                           Allocation, Task, Timesheet, Dashboard, AuditLog
├── Http/Requests           12 FormRequest (pesan validasi Bahasa Indonesia)
├── Http/Resources          9 API Resource (kontrak snake_case, rate difilter per peran)
├── Http/Middleware         EnsureUserRole, ForceJsonResponse
├── Models                  8 model domain
└── Services                CapacityGuardService, BurnRateService, AuditLoggerService
```

Struktur frontend: `src/lib` (API client, auth, format, types), `src/components` (shell, UI primitives, chart), `src/pages` (8 layar), `src/styles` (token & font).

---

## Alur Demo 5 Menit

1. **Executive** (`hendra.vp@…`) — dashboard: 4 KPI, burn PRJ-016 > 100% (Over Budget), dua engineer over-allocated, audit trail terbaru, unduh CSV.
2. **PM** (`sarah.pm@…`) — `/capacity`: Raffael 36/40 jam (90%). Klik *Alokasi baru* → 12 jam → Capacity Guard menampilkan **48 jam / 120%**, kelebihan **8 jam**, dan rekomendasi Zidane 28/40 (12 jam tersedia). Simpan dengan override → tercatat di audit log.
3. **Team Member** (`raffael@…`) — papan Kanban: pindahkan kartu (drag atau lewat drawer), lalu catat timesheet 6,5 jam dan kirim.
4. **PM** — `/timesheets` antrean approval: klik *Tolak* tanpa alasan → muncul validasi wajib ≥ 10 karakter, isi alasan, lalu setujui entri lain → burn rate proyek bertambah dan audit log bertambah.
5. **Member** — buka entri *Rejected*, klik *Revisi*, koreksi jam, lalu *Simpan & kirim*: entri kembali ke antrean dengan alasan penolakan tetap terlihat.
6. **Audit** — tunjukkan baris `timesheet.approved`, `timesheet.rejected`, dan `allocation.over_allocation_override` beserta nilai lama/baru.

Data demo menjamin urutan ini: Raffael 36 jam, Zidane 28 jam, Arif 42 jam (105%), Sinta 44 jam (110%), PRJ-016 109,7% jam.

---

## Pengujian

| Lapisan | Perintah | Hasil |
| --- | --- | --- |
| Feature test (PHPUnit) | `cd backend && php artisan test` | **36 test / 137 assertion lulus** — Capacity Guard, Burn Rate, workflow timesheet, RBAC, audit |
| Kontrak API end-to-end | `powershell -File scripts\api-smoke-test.ps1` | **50 pemeriksaan lulus** — auth, RBAC, CRUD, guard 409/201, approval, CSV, revoke token |
| Uji manual UI | `scripts\dev.cmd` + skrip demo di atas | 20 test case laporan dipetakan di [`docs/04`](docs/04-manajemen-risiko-dan-rencana-pengujian.md) |

Cuplikan hasil `php artisan stratapm:status`:

```
PRJ-014 Core Banking Portal Revamp    ON_TRACK     443.0 / 1200   36.9% jam   20.8% biaya   27.8% progres
PRJ-016 Data Warehouse Modernization  OVER_BUDGET  834.0 / 760   109.7% jam   52.4% biaya   25.0% progres
Capacity Guard +12 jam → 48.0h / 40h = 120% · kelebihan 8.0h · alternatif: Dimas 16h, Zidane 12h, Putri 8h
```

---

## Troubleshooting

| Gejala | Penyebab & solusi |
| --- | --- |
| `Tidak dapat menghubungi server API` | Jalankan `scripts\start-backend.cmd`; cek `http://127.0.0.1:8000/up` |
| `Terlalu banyak permintaan (429)` | Rate limit 60 req/menit per pengguna (NFR-02). Tunggu 1 menit atau `php artisan cache:clear` |
| `SQLSTATE[08006] connection refused` | PostgreSQL belum jalan: `scripts\start-db.cmd` |
| Login 401 padahal password benar | Data demo belum di-seed: `cd backend && php artisan migrate:fresh --seed` |
| Port 5173/8000 terpakai | Hentikan proses lain, atau ubah port di `frontend/vite.config.ts` dan `scripts\start-backend.cmd` |
| Ingin mulai dari nol | `php artisan migrate:fresh --seed` (aman diulang, deterministik) |

---

## Keterlacakan Rubrik

| Aspek penilaian (bobot) | Artefak |
| --- | --- |
| Analisis kebutuhan & perencanaan (15%) | [`docs/01`](docs/01-perencanaan-proyek.md) |
| Perancangan sistem & arsitektur (15%) | [`docs/02`](docs/02-analisis-dan-desain-sistem.md), [`docs/API.md`](docs/API.md), `mockups/` (referensi UI di laporan) |
| SDLC & Agile/Scrum (15%) | [`docs/03`](docs/03-agile-scrum-backlog.md) |
| Implementasi & fungsionalitas (25%) | `frontend/`, `backend/` (kode berjalan + data demo) |
| Pengujian, kualitas, risiko (15%) | [`docs/04`](docs/04-manajemen-risiko-dan-rencana-pengujian.md), `backend/tests`, `scripts/api-smoke-test.ps1` |
| Dokumentasi, kolaborasi, presentasi (15%) | [`docs/05`](docs/05-kerangka-laporan-akhir-dan-evaluasi.md), README ini, `docs/screenshots/` |

**Tim:** Raffael Vincent Nathaniel Handoko (24050530015) — Backend Developer & Scrum Master · Muhammad Zidane Romadhona Haryanto (24050530013) — Frontend Developer & Product Owner.
