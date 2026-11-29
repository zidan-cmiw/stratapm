# BAB I — Identifikasi Kebutuhan & Perencanaan Proyek

> Ringkasan eksekusi dari `Laporan_Proyek_StrataPM_Minggu1.docx` (Sprint 0). Dokumen sumber memuat versi lengkap; berkas ini mencatat keputusan yang **benar-benar dipakai** saat implementasi dan status realisasinya.

## 1.1 Latar belakang & rumusan masalah

PT Nusantara Digital Solutions mengelola 6–10 proyek paralel dengan ±25 engineer. Pengelolaan proyek, alokasi SDM, dan jam kerja tersebar di spreadsheet dan chat, sehingga:

1. **Blindspot kapasitas** — PM tidak melihat beban lintas proyek; engineer bisa ditugaskan 2–3 proyek hingga melewati 40 jam/minggu.
2. **Budget overrun terlambat terdeteksi** — deviasi jam/biaya baru terlihat mendekati tenggat karena timesheet tidak teragregasi.
3. **Tidak ada alur persetujuan & jejak audit** — status timesheet dan perubahan alokasi tidak tervalidasi berjenjang dan tidak terekam.

## 1.2 Tujuan terukur

| # | Tujuan | Indikator pada aplikasi |
| --- | --- | --- |
| 1 | Capacity Guard mendeteksi alokasi > 100% kapasitas | `POST /allocations` mengembalikan `over_allocated`, `excess_hours`, dan alternatif engineer; matriks memberi warna per sel |
| 2 | Burn rate real-time dari jam approved | KPI dashboard, grafik budget vs actual, status `On Track / At Risk / Over Budget` |
| 3 | RBAC 3 peran + audit log immutable | Middleware `role`, `UserResource` menyembunyikan tarif, tabel `audit_logs` append-only dengan trigger PostgreSQL |
| 4 | Monorepo selesai & teruji dalam 3 minggu | 29 route API, 8 layar SPA, 36 feature test, 50 pemeriksaan smoke test |

## 1.3 Ruang lingkup

**In scope (terimplementasi):** login token Sanctum & RBAC 3 peran; master departemen, pengguna (kapasitas, tarif), proyek, milestone; alokasi mingguan + Capacity Guard; papan tugas Kanban 4 kolom; timesheet draft → submitted → approved/rejected dengan alasan wajib; burn rate jam & biaya; dashboard eksekutif + ekspor CSV; audit log append-only.

**Out of scope (tetap tidak dikerjakan):** SSO/2FA, invoicing klien, optimasi penjadwalan AI/LP, komentar real-time WebSocket, lampiran besar, dependensi Gantt otomatis, notifikasi email/Slack, aplikasi mobile native.

## 1.4 WBS Level 1–3 (ringkas) & realisasi

| Kode | Paket kerja | Minggu target | Status |
| --- | --- | --- | --- |
| 1.1–1.3 | Kebutuhan, scope, WBS, RACI, risiko, setup tools | 1 | Selesai (laporan + `docs/`) |
| 2.1 | SRS 20 FR & 8 NFR | 1 | Selesai — [`docs/02`](02-analisis-dan-desain-sistem.md) |
| 2.2 | UML, ERD 8 tabel 3NF, kamus data | 1 | Selesai — migrasi di `backend/database/migrations` |
| 2.3 | Kontrak API & 6 mockup UI | 1 | Selesai — [`docs/API.md`](API.md) + 8 layar terealisasi |
| 3.1–3.3 | Setup monorepo, auth RBAC, master data, Capacity Guard | 2 | Selesai |
| 4.1–4.3 | Kanban, timesheet approval, burn rate dashboard, audit | 3 | Selesai |
| 5.1–5.2 | Postman/API test, black-box, evaluasi | 3 | Selesai — 36 feature test + 50 smoke check |
| 6.1–6.2 | Laporan akhir, slide, gladi resik | 4 | Kerangka siap — [`docs/05`](05-kerangka-laporan-akhir-dan-evaluasi.md) |

## 1.5 Jadwal & milestone

| Minggu | Periode | Fase | Deliverable gate | Realisasi |
| --- | --- | --- | --- | --- |
| 1 | 18–24 Nov 2026 | Sprint 0 | Dokumen perencanaan, SRS, UML, ERD, API spec, backlog, risiko, test plan, mockup | Selesai |
| 2 | 25 Nov – 1 Des 2026 | Sprint 1 | Login RBAC, master data, proyek/milestone, matriks kapasitas + guard | Selesai |
| 3 | 2–8 Des 2026 | Sprint 2 | Kanban, timesheet approval, dashboard burn rate, audit, QA | Selesai |
| 4 | 9–15 Des 2026 | Finalisasi | Laporan akhir, slide, demo live | Kerangka + skrip demo siap |

## 1.6 Peran & RACI

| Paket kerja | Raffael (BE & SM) | Zidane (FE & PO) |
| --- | --- | --- |
| 1.1–1.2 Kebutuhan, scope, WBS, jadwal | C | A/R |
| 1.3 Risiko & setup repo | A/R | C |
| 2.1–2.2 SRS, UML, ERD | R (ERD, sequence) | A/R (SRS, use case) |
| 2.3 API spec & mockup | R (API) | A/R (UI) |
| 3.1–3.3 Sprint 1 | A/R (API & engine) | R (SPA) |
| 4.1–4.3 Sprint 2 | A/R (logika & burn rate) | A/R (Kanban & chart) |
| 5.1–5.2 Pengujian & evaluasi | A/R (API, SQA) | R (UAT) |
| 6.1–6.2 Laporan & demo | R (demo backend) | A/R (slide, demo UI) |

Eksekusi nyata: keduanya bekerja cross-functional fullstack pada satu monorepo.

## 1.7 Estimasi effort & tools

| Anggota | M1 | M2 | M3 | M4 | Total |
| --- | --- | --- | --- | --- | --- |
| Raffael | 18 | 20 | 20 | 8 | 66 jam |
| Zidane | 18 | 20 | 20 | 8 | 66 jam |
| **Total** | 36 | 40 | 40 | 16 | **132 jam** |

Tools: VS Code, Git/GitHub (GitHub Flow), Composer, npm, PostgreSQL 16 (portable/Docker), Postman-style smoke test, Discord (koordinasi). Semua gratis — biaya riil Rp 0; simulasi komersial laporan Rp 14.210.000 tetap berlaku sebagai *estimasi*, bukan klaim.
