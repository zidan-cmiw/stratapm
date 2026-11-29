# BAB V — Evaluasi Proyek, Keterlacakan Rubrik & Rencana Presentasi

## 5.1 Keterlacakan rubrik

| Aspek penilaian (bobot) | Komponen | Luaran wajib | Lokasi artefak | Status |
| --- | --- | --- | --- | --- |
| Analisis kebutuhan & perencanaan (15%) | #1, #2 | Dokumen perencanaan proyek | [`01-perencanaan-proyek.md`](01-perencanaan-proyek.md) | Lengkap |
| Perancangan sistem & arsitektur (15%) | #3, #4 | Dokumen analisis, arsitektur & mockup UI | [`02-analisis-dan-desain-sistem.md`](02-analisis-dan-desain-sistem.md), [`API.md`](API.md), `docs/screenshots/` | Lengkap |
| SDLC & Agile/Scrum (15%) | #5 | Product & Sprint Backlog | [`03-agile-scrum-backlog.md`](03-agile-scrum-backlog.md) | Lengkap |
| Implementasi & fungsionalitas (25%) | #6 | Aplikasi berjalan | `frontend/`, `backend/` + data demo | Lengkap |
| Pengujian, kualitas, risiko (15%) | #7, #8 | Dokumen uji & manajemen risiko | [`04-manajemen-risiko-dan-rencana-pengujian.md`](04-manajemen-risiko-dan-rencana-pengujian.md), `backend/tests` | Lengkap |
| Dokumentasi, kolaborasi, presentasi (15%) | #9, #10 | Laporan akhir, bukti kolaborasi, slide | README, dokumen ini, `docs/screenshots/` | Siap |

## 5.2 Evaluasi capaian fitur

| Epic | SP | Selesai | Persentase | Catatan PO |
| --- | --- | --- | --- | --- |
| EP-01 Autentikasi, RBAC & Master Data | 13 | 13 | 100% | Tambah layar `/master` karena FR-04/05 menuntut CRUD |
| EP-02 Proyek & Milestone | 13 | 13 | 100% | Progres milestone dihitung dari task done |
| EP-03 Resource Allocation & Capacity Guard | 16 | 16 | 100% | Guard + kandidat + override teraudit |
| EP-04 Task Kanban | 13 | 13 | 100% | Drag & drop plus panel aksesibel |
| EP-05 Timesheet, Burn Rate & Audit | 21 | 21 | 100% | CSV (Could Have) ikut selesai |
| **Total** | **76** | **76** | **100%** | |

## 5.3 Evaluasi jadwal

| Minggu | Target | Realisasi |
| --- | --- | --- |
| 1 | 18–24 Nov 2026 — dokumen & mockup | Selesai: dokumen 01–05, kontrak API, 6 mockup (direalisasikan sebagai layar) |
| 2 | 25 Nov – 1 Des 2026 — fondasi & guard | Selesai: auth RBAC, master data, proyek/milestone, matriks kapasitas + guard |
| 3 | 2–8 Des 2026 — workflow & QA | Selesai: Kanban, approval, burn rate, audit, 20/20 test case pass |
| 4 | 9–15 Des 2026 — finalisasi & presentasi | Kerangka laporan, skrip demo 7 menit, dan screenshot siap pakai |

## 5.4 Lessons learned

**Keep** — kontrak API dan tipe TypeScript ditulis sebelum kode; pemisahan `CapacityGuardService`/`BurnRateService` membuat pengujian kasus batas cepat; seeder deterministik membuat angka demo dapat diprediksi.

**Problem** — rate limit 60 req/menit memperlambat pengujian otomatis beruntun; seed awal mencatat jam di atas estimasi task sehingga kartu Kanban tampak selalu merah (diperbaiki dengan menyelaraskan estimasi terhadap jam tercatat).

**Try** — pagination/keyset pada log timesheet untuk dataset 10.000 baris; notifikasi email/Slack di luar scope; penambahan komentar task dan lampiran bila ruang lingkup diperluas.

## 5.5 Outline slide presentasi (12 slide)

| # | Slide | Isi utama | Pembicara |
| --- | --- | --- | --- |
| 1 | Sampul & identitas tim | StrataPM, PT Nusantara Digital Solutions, peran Raffael & Zidane | Zidane |
| 2 | Latar belakang masalah | Over-allocation, budget overrun, timesheet tanpa audit + tujuan terukur | Zidane |
| 3 | Ruang lingkup & WBS | In/out scope, pohon WBS, jadwal 4 minggu | Zidane |
| 4 | SDLC & Agile/Scrum | Sprint 0–2, peran Scrum, board & GitHub Flow | Raffael |
| 5 | Analisis & UML | FR/NFR, use case, class & sequence alur kritis | Raffael |
| 6 | Arsitektur & basis data | React ↔ Laravel ↔ PostgreSQL, ERD 8 tabel | Raffael |
| 7 | Desain UI/UX | Design system "Enterprise Clarity", matriks kapasitas | Zidane |
| 8 | Logika bisnis unggulan | Formula Capacity Guard & burn rate, transaksi approval | Raffael |
| 9 | Demo live (5–7 menit) | Skenario di bawah | Keduanya |
| 10 | Pengujian & kualitas | 36 feature test, 50 smoke check, 20/20 TC | Raffael |
| 11 | Risiko & mitigasi | Risiko High/Medium dan penanganannya | Raffael |
| 12 | Evaluasi & penutup | 76/76 SP, lessons learned, kesimpulan | Zidane |

## 5.6 Skenario demo live (7 menit)

1. **Menit 1 — Executive.** Login `hendra.vp@…`: 4 KPI, PRJ-016 Over Budget (109,7% jam), dua engineer over-allocated, audit trail, unduh CSV.
2. **Menit 2–3 — PM & Capacity Guard.** Login `sarah.pm@…` → `/capacity`: Raffael 36/40 (90%). Alokasi +12 jam → guard menampilkan 48 jam / 120%, kelebihan 8 jam, kandidat Zidane 28/40. Simpan dengan override → audit log bertambah.
3. **Menit 4 — Member.** Login `raffael@…` → papan Kanban: pindahkan kartu (atau lewat drawer), lalu catat timesheet 6,5 jam dan kirim.
4. **Menit 5–6 — PM approval.** `/timesheets`: tolak satu entri tanpa alasan → 422; isi alasan → berhasil; setujui entri valid → burn rate +6,5 jam / +Rp 1.625.000 dan satu baris audit baru.
5. **Menit 7 — Bukti teknis.** Tunjukkan `php artisan test` (36 lulus) dan `scripts\api-smoke-test.ps1` (50 lulus) atau `php artisan stratapm:status`.

## 5.7 Deviasi dari laporan & alasan

| Butir laporan | Implementasi | Alasan |
| --- | --- | --- |
| Laravel 11 | Laravel 12 | Laravel 11 sudah EOL dan ditolak Composer karena advisory keamanan; kontrak & struktur tetap sama |
| 6 mockup | 8 layar (tambah `/master` & `/audit`) | FR-04, FR-05, FR-20 menuntut layar pengelolaan pengguna dan pembacaan audit |
| 26 endpoint | 29 route | Tambahan `POST/PATCH /departments` (FR-04) dan `PATCH /timesheets/{id}` (FR-16 revisi entri) |
| Font dari Figma/CDN | Schibsted Grotesk & Spline Sans Mono self-host | Demo harus berjalan offline (RSK-09) |
| Grafik library eksternal | Chart SVG/CSS buatan sendiri | Ukuran bundle kecil, tanpa ketergantungan CDN |

Semua deviasi dicatat, tidak ada yang mengubah ruang lingkup atau aturan bisnis dari laporan.
