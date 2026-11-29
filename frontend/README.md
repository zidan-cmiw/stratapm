# StrataPM — Frontend (React SPA)

React 19 · TypeScript 5.9 · Vite 7 · Tailwind CSS 4 · React Router 7

## Menjalankan

```bat
npm install
npm run dev      REM http://localhost:5173, /api diproksi ke 127.0.0.1:8000
npm run build    REM typecheck + build produksi ke dist/
```

## Struktur

```
src/
├── App.tsx                 rute + RequireAuth + RoleGate
├── index.css               token desain (@theme), base, komponen utilitas
├── lib/
│   ├── api.ts              Axios + interceptor Bearer, ApiError, unduh CSV
│   ├── auth.tsx            AuthProvider (token di localStorage, /auth/me, logout)
│   ├── useQuery.ts         hook fetch ringan (loading/error/reload/optimistic)
│   ├── format.ts           tanggal, rupiah, jam, label status, konversi minggu
│   ├── types.ts            tipe kontrak API (snake_case)
│   └── toast.tsx           notifikasi global
├── components/
│   ├── AppShell.tsx        sidebar slate, topbar, indikator Capacity Guard
│   ├── StatusPills.tsx     health, prioritas, status task/timesheet, peran
│   ├── charts/             BurnChart (budget vs actual), TrendChart (6 minggu)
│   └── ui/                 Button, Badge, Panel, ProgressBar, Field, Modal, Drawer…
├── pages/                  login, dashboard, projects, project detail, board,
│                           capacity, timesheets, audit, master data
└── styles/fonts.css        Schibsted Grotesk & Spline Sans Mono (self-host, variable font)
```

## Design system

Token di `src/index.css` mengikuti laporan §3.5.1: shell `#0F172A`, canvas `#F6F7FB`, aksen `#4F46E5`, semantik emerald/amber/rose, angka tabular, dan radiasi 12–14 px. Font diunduh lewat `scripts/fetch-fonts.ps1` sehingga aplikasi tidak memanggil CDN saat demo.

Signature interaction: matriks kapasitas (`/capacity`) dengan sel panas per minggu dan drawer alokasi yang memanggil `POST /allocations { preview: true }` setiap perubahan input, lalu menampilkan proyeksi mingguan, kelebihan jam, dan kandidat engineer.

## Catatan

- Token disimpan di `localStorage` (`stratapm.token`); 401 dari API otomatis membersihkan sesi dan mengarahkan ke `/login`.
- `RoleGate` menyembunyikan halaman yang bukan hak peran; API tetap menolak dengan 403 (lapisan kedua).
- Semua state loading/error/empty ditangani eksplisit (skeleton, banner retry, empty state dengan aksi).
- `npm run build` dijalankan pada CI/demo untuk memastikan `tsc -b` bersih (strict, `noUnusedLocals`).
