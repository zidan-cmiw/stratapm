# StrataPM — Backend (Laravel REST API)

PHP 8.2+ · Laravel 12 · Sanctum · PostgreSQL 16

## Menjalankan

```bat
..\scripts\start-db.cmd          REM PostgreSQL portable di 127.0.0.1:5432
php artisan migrate:fresh --seed
php artisan serve --host=127.0.0.1 --port=8000
```

`.env` sudah diarahkan ke database `stratapm` (user/password `stratapm`). Untuk inspeksi cepat tanpa PostgreSQL, set `DB_CONNECTION=sqlite` lalu jalankan ulang migrasi — CHECK constraint dan trigger append-only hanya aktif di PostgreSQL.

## Struktur

```
app/
├── Console/Commands/DemoStatusCommand.php   php artisan stratapm:status
├── Http/Controllers/Api/                   10 controller (auth … audit)
├── Http/Middleware/                        EnsureUserRole, ForceJsonResponse
├── Http/Requests/                          12 FormRequest, pesan Bahasa Indonesia
├── Http/Resources/                         9 API Resource (rate difilter per peran)
├── Http/Traits/ApiResponse.php             amplop { data, meta, message }
├── Models/                                 8 model domain
└── Services/
    ├── CapacityGuardService.php            utilisasi mingguan, guard, matriks, kandidat
    ├── BurnRateService.php                 hours/cost burn, klasifikasi health, portfolio
    └── AuditLoggerService.php              penulisan audit append-only
routes/api.php                              /api/v1 (29 route)
database/migrations/                        8 tabel bisnis + tabel token Sanctum
database/seeders/DemoDataSeeder.php         dataset PT Nusantara Digital Solutions
tests/Feature/                              36 test: guard, burn, timesheet, RBAC
```

## Perintah penting

| Perintah | Fungsi |
| --- | --- |
| `php artisan migrate:fresh --seed` | Reset + isi data demo (deterministik, ±2 detik) |
| `php artisan stratapm:status` | Ringkasan burn, kesehatan proyek, matriks kapasitas, dan hasil Capacity Guard +12 jam |
| `php artisan test` | 36 feature test |
| `php artisan route:list --path=api` | Daftar 29 route |

## Kontrak & aturan

Lihat [`../docs/API.md`](../docs/API.md) untuk tabel endpoint, contoh payload, dan kode status. Aturan penting:

- Semua response `{ data, meta, message }`; error validasi memakai `{ message, errors }` (422).
- `hourly_rate` tidak pernah dikirim ke pengguna berperan `member`.
- `POST /allocations` mengembalikan 422 + payload `guard` bila over-allocation dan `confirm_override` belum dikirim.
- `approve`/`reject` berjalan dalam `DB::transaction` bersama audit log dan refresh health proyek.
- `audit_logs` tidak memiliki route mutasi; PostgreSQL trigger menolak UPDATE/DELETE.

## Konfigurasi rate limit

Grup `/api/v1` dibatasi **60 request/menit per pengguna** (NFR-02), login **20/menit per email+IP**. Bila suite otomatis kena 429, jalankan `php artisan cache:clear` (throttle memakai cache) sebelum mengulang.
