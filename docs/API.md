# Spesifikasi REST API — `/api/v1`

Seluruh response memakai amplop standar:

```json
{ "data": { }, "meta": { }, "message": "..." }
```

Autentikasi memakai **Bearer token Sanctum**. Kecuali `POST /auth/login`, semua endpoint memerlukan header:

```
Authorization: Bearer <token>
Accept: application/json
```

Kode status yang dipakai: `200 OK`, `201 Created`, `401 Unauthenticated/Token dicabut`, `403 Forbidden (RBAC)`, `404 Not Found`, `405 Method Not Allowed` (tidak ada endpoint mutasi audit), `409 Conflict` (Capacity Guard menolak alokasi yang melewati kapasitas sampai `confirm_override` dikirim), `422 Unprocessable Entity` (validasi FormRequest), `429 Too Many Requests` (60 req/menit per pengguna).

**29 route**: 26 endpoint pada laporan (tabel §3.4) ditambah `POST /departments`, `PATCH /departments/{id}` (FR-04) dan `PATCH /timesheets/{id}` (FR-16: revisi entri draft/rejected).

---

## 1. Autentikasi & sesi

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 1 | POST | `/auth/login` | Publik | Body `{ email, password }` → `{ token, token_type, user, permissions }`. Rate limit 20/menit per email+IP |
| 2 | GET | `/auth/me` | Semua | Profil aktif, departemen, daftar permission |
| 3 | POST | `/auth/logout` | Semua | Mencabut token yang sedang dipakai |

```bash
curl -s -X POST http://127.0.0.1:8000/api/v1/auth/login \
  -H "Content-Type: application/json" -H "Accept: application/json" \
  -d '{"email":"sarah.pm@nusantaradigital.id","password":"Stratapm2026"}'
```

## 2. Master data

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 4 | GET | `/departments` | Semua | Daftar departemen + jumlah pengguna/engineer |
| — | POST | `/departments` | Executive | FR-04: buat departemen |
| — | PATCH | `/departments/{id}` | Executive | FR-04: ubah departemen |
| 5 | GET | `/users` | Executive, PM | Filter `?role=&department_id=&q=&only_active=1`. `hourly_rate` hanya untuk Executive/PM |
| 6 | POST | `/users` | Executive | Buat akun: role, kapasitas mingguan, tarif |
| 7 | PATCH | `/users/{id}` | Executive | Ubah kapasitas, tarif, peran, status aktif |

## 3. Proyek & milestone

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 8 | GET | `/projects` | Semua (difilter RBAC) | Filter `?status=&health=&q=`. Setiap baris membawa `burn` (jam/biaya approved, progres, health) |
| 9 | POST | `/projects` | Executive, PM | `code` opsional (otomatis `PRJ-XXX`), budget jam & biaya, tanggal |
| 10 | GET | `/projects/{id}` | Terkait proyek / Exec | Detail + milestone (completion %) + roster (alokasi proyek, beban lintas proyek, status kapasitas) + ringkasan burn |
| 11 | PUT | `/projects/{id}` | Executive, PM | Ubah anggaran/jadwal/status; menulis audit `project.updated` |
| 12 | POST | `/projects/{id}/milestones` | Executive, PM | Tambah milestone |
| 13 | PATCH | `/milestones/{id}` | Executive, PM | Ubah milestone/status |

## 4. Alokasi & Capacity Guard

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 14 | GET | `/allocations/capacity-matrix?weeks=4` | Semua | PM/Exec: seluruh engineer, `hourly_rate` ikut. Member: hanya baris sendiri tanpa tarif |
| 15 | POST | `/allocations` | Executive, PM | Menjalankan Capacity Guard. `preview: true` → hanya proyeksi. Over-allocation tanpa `confirm_override` → **409 Conflict** + payload `guard` (sesuai sequence diagram 1) |
| 16 | DELETE | `/allocations/{id}` | Executive, PM | Hapus alokasi (audit `allocation.deleted`) |

Contoh guard yang ditolak (TC-09 laporan):

```json
{
  "data": null,
  "message": "Capacity Guard: alokasi melampaui kapasitas 40 jam/minggu. Kelebihan 8,0 jam pada minggu terberat.",
  "code": "CAPACITY_GUARD_TRIGGERED",
  "guard": {
    "over_allocated": true,
    "excess_hours": 8,
    "utilisation": 120,
    "worst_week": { "total_hours": 48, "capacity_hours": 40 },
    "alternatives": [
      { "name": "Dimas Prakoso", "allocated_hours": 24, "capacity_hours": 40, "available_hours": 16, "same_department": false },
      { "name": "Muhammad Zidane Romadhona Haryanto", "allocated_hours": 28, "capacity_hours": 40, "available_hours": 12, "same_department": false }
    ]
  }
}
```

## 5. Task & Kanban

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 17 | GET | `/projects/{id}/tasks` | Terkait proyek | `columns` (todo/in_progress/in_review/done), `tasks`, `meta.counts`, filter `?milestone_id=&priority=&assignee_id=&q=` |
| 18 | POST | `/projects/{id}/tasks` | Executive, PM | Kode otomatis dari prefix proyek; assignee harus sudah dialokasikan |
| 19 | PATCH | `/tasks/{id}/status` | Assignee, PM, Executive | Member hanya boleh memindahkan task miliknya (403); milestone ikut tersinkron |

## 6. Timesheet

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 20 | GET | `/timesheets` | Semua | `?scope=mine|queue|history`; `history` = entri approved untuk PM/Executive. `meta.summary` berisi jam per status, `projected_cost` (jam × tarif) tersedia bagi PM/Executive |
| 21 | POST | `/timesheets` | Member, PM | `task_id`, `work_date`, `hours_logged` (0,5–16), `submit` opsional |
| — | PATCH | `/timesheets/{id}` | Pemilik | Revisi entri draft/rejected |
| 22 | POST | `/timesheets/{id}/submit` | Pemilik | draft/rejected → submitted + audit |
| 23 | POST | `/timesheets/{id}/approve` | PM, Executive | Kunci `cost_snapshot` = jam × tarif, tulis audit, hitung ulang health. Self-approval → 403 |
| 24 | POST | `/timesheets/{id}/reject` | PM, Executive | `rejection_note` wajib ≥ 10 karakter (422 bila kosong) |

## 7. Analitik & audit

| # | Method | Endpoint | Peran | Keterangan |
| --- | --- | --- | --- | --- |
| 25 | GET | `/dashboard/executive` | Executive, PM | 4 KPI (proyek aktif, utilisasi tim, portfolio burn, engineer over-allocated), `totals`, `projects` (burn per proyek + PM), `capacity.alerts`, `capacity.attention` (proyek penyebab + saran pengalihan), `trend` 6 minggu, `recent_audit`. `?export=csv` → unduhan CSV |
| 26 | GET | `/audit-logs` | Executive, PM | Paginasi `?page=&per_page=&action=&entity_type=&q=`. **Tidak ada** endpoint PUT/PATCH/DELETE |

---

## Format tanggal, angka, dan penamaan

- Tanggal: `YYYY-MM-DD`; timestamp: ISO-8601 (`approved_at`, `created_at`).
- Field JSON memakai **snake_case** agar konsisten dengan kontrak laporan (Laravel API Resource melakukan normalisasi; React memakai tipe TypeScript yang sama).
- Angka jam & rupiah dikirim sebagai number, bukan string, agar formatter frontend tidak perlu parsing ulang.

## Verifikasi cepat

```powershell
# 50 pemeriksaan otomatis terhadap seluruh kontrak di atas
powershell -ExecutionPolicy Bypass -File scripts\api-smoke-test.ps1
```
