# BAB IV — Manajemen Risiko & Rencana Pengujian (SQA)

## 4.1 Risk register (P × I) dan status mitigasi

| Kode | Risiko | P | I | Skor | Mitigasi yang dijalankan | Status |
| --- | --- | --- | --- | --- | --- | --- |
| RSK-01 | Deadline ketat → modul analitik/uji tertunda | 4 | 5 | 20 | Scope dikunci, MoSCoW, Must Have diselesaikan lebih dulu | Termitigasi |
| RSK-02 | Kontrak JSON BE/FE tidak cocok | 4 | 4 | 16 | `docs/API.md` + `src/lib/types.ts` ditulis sebelum integrasi | Termitigasi |
| RSK-03 | Bug logika Capacity Guard / Burn Rate | 3 | 5 | 15 | Logika di service terpisah + feature test kasus batas | Termitigasi |
| RSK-04 | CORS / token / port conflict | 3 | 4 | 12 | Bearer token + proxy Vite `/api` → 8000 | Termitigasi |
| RSK-05 | Tim 2 orang, satu sakit | 3 | 4 | 12 | Cross-functional fullstack, WIP limit | Dipantau |
| RSK-06 | Duplikasi edit di monorepo | 2 | 4 | 8 | Branch per fitur, folder BE/FE terpisah | Termitigasi |
| RSK-07 | Data uji tidak realistis saat demo | 3 | 4 | 12 | Seeder deterministik 10 user, 5 proyek, 411 timesheet, `migrate:fresh --seed` 2 detik | Termitigasi |
| RSK-08 | Celah RBAC (member approve / lihat tarif) | 2 | 5 | 10 | Middleware + policy di controller + test 403 & `hourly_rate` | Termitigasi |
| RSK-09 | Kegagalan teknis saat presentasi | 2 | 5 | 10 | Stack lokal penuh, font & aset self-host, tanpa CDN, `scripts\dev.cmd` | Termitigasi |
| RSK-10 | Scope creep di Sprint 2 | 3 | 3 | 9 | Backlog dikunci; ide baru ke Future Backlog | Termitigasi |
| RSK-11 | Beda versi runtime antar laptop | 2 | 3 | 6 | Versi minimum didokumentasikan, `.env.example` seragam, opsi Docker | Termitigasi |
| RSK-12 | Konversi mockup → aplikasi terlambat | 2 | 3 | 6 | Mockup HTML/CSS jadi acuan langsung; screenshot QA | Termitigasi |

## 4.2 Pendekatan pengujian

1. **Automated feature & service test (PHPUnit)** — `php artisan test`: 36 test, 137 assertion.
2. **API integration (Postman-style)** — `scripts/api-smoke-test.ps1`: 50 pemeriksaan status & struktur JSON, termasuk 401/403/409/422.
3. **Black-box & RBAC end-to-end** — tiga akun (executive, pm, member) pada SPA.
4. **Evaluasi ISO/IEC 25010** — functional suitability, security (authorization), performance efficiency, reliability.

Lingkungan: React SPA `localhost:5173`, API `127.0.0.1:8000`, PostgreSQL 16 lokal, Chrome/Edge terbaru.

## 4.3 20 test case — hasil eksekusi

| TC | Modul | Skenario | Ekspektasi | Hasil | Bukti |
| --- | --- | --- | --- | --- | --- |
| TC-01 | Auth | Login PM valid | 200 + token + role `pm` | **Pass** | smoke #1, `AuthRbacTest` |
| TC-02 | Auth | Password salah | 401, tanpa token tersimpan | **Pass** | smoke #2 |
| TC-03 | Auth | Akses tanpa Bearer | 401 JSON | **Pass** | smoke #3 |
| TC-04 | RBAC | Member akses `/users` & dashboard | 403 + rute UI ditolak | **Pass** | smoke #6/#7, `AuthRbacTest` |
| TC-05 | Project | PM buat proyek dengan anggaran | 201 + kode `PRJ-XXX` | **Pass** | smoke #12 |
| TC-06 | Project | `end_date` < `start_date` | 422 + pesan validasi | **Pass** | smoke #13, TC-06 |
| TC-07 | Milestone | Progres dari task done | 75% pada contoh 3/4 | **Pass** | `BurnRateTest > progress` |
| TC-08 | Guard | Alokasi ≤ 100% | 201, `over_allocated:false`, sel hijau | **Pass** | smoke #17/#20 |
| TC-09 | Guard | Alokasi > 100% | 409 Conflict + `excess_hours` + alternatif | **Pass** | smoke #19/#20 |
| TC-10 | Guard | Jam 0 / negatif | 422 | **Pass** | smoke #21, `CapacityGuardTest` |
| TC-11 | Kanban | PM buat task + assignee | 201, kartu di To Do | **Pass** | smoke #27 |
| TC-12 | Kanban | Member pindah status task | 200 + milestone update | **Pass** | smoke #28, `TaskController` |
| TC-13 | Kanban | Filter prioritas critical | Hanya kartu critical | **Pass** | smoke #26 |
| TC-14 | Timesheet | Member simpan & submit 6,5 jam | 201 submitted + masuk antrean | **Pass** | smoke #31 |
| TC-15 | Timesheet | Member approve milik sendiri | 403 (segregation of duties) | **Pass** | smoke #35, `TimesheetWorkflowTest` |
| TC-16 | Timesheet | Reject tanpa alasan | 422 min. 10 karakter | **Pass** | smoke #36 |
| TC-17 | Timesheet | Reject dengan alasan valid | 200 rejected + alasan tampil | **Pass** | smoke #37 |
| TC-18 | Burn/Audit | Approve memicu burn + audit | +6,5 jam, +Rp 1.625.000, 1 baris audit | **Pass** | smoke #41/#42, `TimesheetWorkflowTest` |
| TC-19 | Burn | Submitted tidak memengaruhi burn | Burn tetap dari approved | **Pass** | `BurnRateTest > approved only` |
| TC-20 | Audit/Export | Audit immutable + CSV | Tanpa tombol edit/hapus; CSV sinkron | **Pass** | smoke #45/#47, `audit_log_no_mutation_endpoint` |

**Rekap: 20/20 Pass.** Tidak ada test case berstatus Fail.

## 4.4 Catatan kualitas

- **Authorization:** 0 kebocoran lintas peran pada suite otomatis; `hourly_rate` diuji tidak muncul pada respons member (`assertJsonMissingPath`).
- **Integritas data:** approval + audit + refresh health berada di satu transaksi; percobaan UPDATE/DELETE `audit_logs` ditolak database pada PostgreSQL (trigger).
- **Performa:** dashboard demo merespons < 150 ms pada dataset seed (5 proyek, 411 timesheet) di laptop lokal.
- **Batasan pengujian:** rate limit 60 req/menit dapat memperlambat suite otomatis bila dijalankan beruntun — jalankan `php artisan cache:clear` sebelum suite smoke.
