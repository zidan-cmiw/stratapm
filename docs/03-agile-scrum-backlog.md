# BAB III — Penerapan Metodologi Agile / Scrum & Backlog

## 3.1 SDLC × Scrum

| Tahap SDLC | Siklus Scrum | Periode | Fokus |
| --- | --- | --- | --- |
| Planning & requirement | Sprint 0 | Minggu 1 | Kebutuhan, WBS, SRS, UML, ERD, API contract, backlog, mockup |
| System design & core | Sprint 1 | Minggu 2 | Monorepo, auth RBAC, master data, proyek/milestone, Capacity Guard |
| Full implementation & QA | Sprint 2 | Minggu 3 | Kanban, timesheet approval, burn rate, audit, pengujian |
| Evaluation & handover | Final review | Minggu 4 | Laporan akhir, slide, demo |

**Peran:** Product Owner — Zidane (visi produk, prioritas MoSCoW, acceptance criteria, demo UI); Scrum Master — Raffael (fasilitasi, WIP limit, hambatan teknis, kualitas kode & pengujian); keduanya developer fullstack.

**Seremoni:** Sprint Planning 45 menit (awal sprint), Daily Standup 10 menit (20.00 WIB), Sprint Review 30 menit (demo end-to-end), Retrospective 20 menit.

**Definition of Ready:** peran-tujuan-manfaat jelas, story point terestimasi, kontrak endpoint & mockup tersedia, dependensi DB dipetakan.
**Definition of Done:** terintegrasi di `develop`, lolos validasi & RBAC, bebas error konsol/SQL, acceptance criteria terpenuhi, kartu dipindah ke Done.

## 3.2 Product Backlog — 5 epics, 20 user stories, 76 SP

| Epic | US | Ringkasan | Prioritas | SP | Status |
| --- | --- | --- | --- | --- | --- |
| EP-01 Autentikasi, RBAC & Master Data (13) | US-01 | Login email+password → token | Must | 3 | Selesai |
| | US-02 | Pembatasan akses API & rute per peran | Must | 5 | Selesai |
| | US-03 | Kelola departemen & pengguna (kapasitas, tarif) | Must | 5 | Selesai |
| EP-02 Proyek & Milestone (13) | US-04 | Buat/ubah proyek dengan anggaran & tanggal | Must | 5 | Selesai |
| | US-05 | Pecah proyek menjadi milestone + progres otomatis | Must | 5 | Selesai |
| | US-06 | Cari & filter proyek berdasarkan status/klien | Should | 3 | Selesai |
| EP-03 Resource Allocation & Capacity Guard (16) | US-07 | Matriks kapasitas 4 minggu + kode warna | Must | 5 | Selesai |
| | US-08 | Alokasi engineer dengan kuota jam & rentang tanggal | Must | 3 | Selesai |
| | US-09 | Peringatan real-time + kelebihan jam + kandidat | Must | 5 | Selesai |
| | US-10 | Member melihat beban mingguan pribadi | Should | 3 | Selesai |
| EP-04 Task Kanban (13) | US-11 | Buat task + assignee + prioritas + estimasi | Must | 3 | Selesai |
| | US-12 | Transisi status Kanban 4 kolom | Must | 5 | Selesai |
| | US-13 | Filter papan per milestone/assignee/prioritas | Should | 3 | Selesai |
| | US-14 | Member hanya mengubah task miliknya | Should | 2 | Selesai |
| EP-05 Timesheet, Burn Rate & Audit (21) | US-15 | Catat & kirim timesheet (validasi 0,5–16 jam) | Must | 5 | Selesai |
| | US-16 | Approve/reject dengan alasan wajib | Must | 5 | Selesai |
| | US-17 | Dashboard burn rate dari approved only | Must | 5 | Selesai |
| | US-18 | Immutable audit log | Should | 3 | Selesai |
| | US-19 | Ekspor ringkasan CSV | Could | 2 | Selesai |
| | US-20 | Penanda visual entri ditolak + alasan | Should | 1 | Selesai |

**Capaian: 76/76 SP (100%).** US-19 yang berstatus *Could Have* tetap dikerjakan karena biayanya kecil setelah agregasi dashboard tersedia.

## 3.3 Sprint Backlog

### Sprint 1 — Fondasi, Auth RBAC & Capacity Guard (38 SP)

| Task | Deskripsi | Layer | Status |
| --- | --- | --- | --- |
| S1-01 | Inisialisasi Laravel, `.env` PostgreSQL, CORS/proxy | BE | Selesai |
| S1-02 | Vite + React 19 + TS + Tailwind, struktur folder | FE | Selesai |
| S1-03 | 8 migrasi 3NF + seeder PT Nusantara Digital | BE | Selesai |
| S1-04 | Sanctum auth + middleware `EnsureUserRole` | BE | Selesai |
| S1-05 | Halaman login, AuthContext, interceptor token, RoleGuard | FE | Selesai |
| S1-06 | CRUD departments, users, projects, milestones | BE | Selesai |
| S1-07 | Halaman proyek & detail milestone | FE | Selesai |
| S1-08 | `CapacityGuardService`, endpoint matriks & alokasi | BE | Selesai |
| S1-09 | Matriks kapasitas + drawer alokasi dengan guard | FE | Selesai |

### Sprint 2 — Workflow, Analitik & QA (38 SP)

| Task | Deskripsi | Layer | Status |
| --- | --- | --- | --- |
| S2-01 | API task + transisi status + sinkron milestone | BE | Selesai |
| S2-02 | Papan Kanban dengan filter & drag/drop | FE | Selesai |
| S2-03 | Timesheet submit/approve/reject dalam transaksi | BE | Selesai |
| S2-04 | Halaman timesheet + antrean approval + modal alasan | FE | Selesai |
| S2-05 | `BurnRateService`, `AuditLoggerService`, dashboard, audit | BE | Selesai |
| S2-06 | Dashboard eksekutif, grafik burn, tabel health, ekspor CSV | FE | Selesai |
| S2-07 | Smoke test API 50 pemeriksaan + 36 feature test | QA | Selesai |
| S2-08 | Evaluasi, dokumentasi hasil, kerangka laporan akhir | Scrum/PO | Selesai |

## 3.4 Papan kerja & konvensi Git

Kolom: `Product Backlog` → `Sprint Backlog` → `In Progress (WIP ≤ 2/orang)` → `In Review / QA` → `Done`.

Branch: `main` (rilis demo), `develop` (integrasi), `feat/be-<modul>`, `feat/fe-<modul>`, `docs/<topik>`.
Commit: Conventional Commits — `feat(backend): add CapacityGuardService over-allocation validation`, `feat(frontend): build resource capacity matrix heatmap view`, `fix(api): enforce rejection note requirement`, `docs(scrum): finalize sprint backlog`.

## 3.5 Kecepatan & retrospektif

| Sprint | SP rencana | SP selesai | Catatan |
| --- | --- | --- | --- |
| Sprint 0 | — | — | Dokumen & mockup |
| Sprint 1 | 38 | 38 | Guard engine menambah waktu di validasi per-minggu |
| Sprint 2 | 38 | 38 | Approval atomik & audit lebih cepat karena service sudah terpisah |

**Keep:** kontrak API ditulis sebelum kode sehingga integrasi FE/BE tidak berulang.
**Problem:** rate limit 60 req/menit sempat menghambat QA otomatis (diselesaikan dengan jeda & `cache:clear`).
**Try:** menambah pagination pada log timesheet bila dataset tumbuh ke 10.000 baris (target NFR-01).
