# StrataPM — Design System

Dokumen ini mencatat keputusan visual yang **benar-benar dipakai** di `frontend/` (bukan mood board). Arah estetika mengikuti laporan §3.5.1: *Enterprise Clarity* — padat informasi, tenang, dan presisi seperti alat kerja finance, bukan halaman pemasaran.

## Arah

- **Mode permukaan:** Operate. Pengguna datang untuk menyelesaikan pekerjaan (alokasi, approval, audit), sehingga navigasi dan kontrol memakai konvensi web standar. Dunia visual hanya menyumbang **tipografi, palet, densitas, dan satu signature interaction**.
- **Signature interaction:** matriks kapasitas mingguan — sel panas per minggu (jam + % + bar utilisasi) dan drawer alokasi yang memanggil Capacity Guard secara langsung, menampilkan proyeksi per minggu, kelebihan jam, serta kandidat engineer pengganti.
- **Bukan bawaan kategori:** tidak ada kartu KPI generik berjajar empat dengan ikon+judul+teks; KPI dibentuk sebagai satu instrumen horizontal dengan satu metrik utama (cost burn) dan bilah anggaran bersama; tabel kesehatan memakai strip warna di tepi kiri, bukan kartu.

## Palet

| Token | Nilai | Peran |
| --- | --- | --- |
| `--color-shell-900` | `#0F172A` | Sidebar, panel brand login, tombol filter aktif |
| `--color-shell-950` | `#0A101F` | Overlay/backdrop |
| `--color-canvas` | `#F6F7FB` | Latar halaman |
| `--color-surface` | `#FFFFFF` | Panel, kartu, tabel |
| `--color-surface-muted` | `#FAFBFE` | Header tabel, area tenang |
| `--color-line` / `--color-line-strong` | `#E4E8F0` / `#CFD6E4` | Hairline, border kontrol |
| `--color-ink-900 … ink-400` | `#0F172A … #8B98AE` | Teks utama → metadata |
| `--color-brand-500` | `#4F46E5` | Aksi utama, nav aktif, data series |
| `--color-ok-500` | `#10B981` | Optimal / On Track / Approved |
| `--color-warn-500` | `#F59E0B` | At Risk / Submitted / hampir penuh |
| `--color-bad-500` | `#EF4444` | Over-allocated / Over Budget / Rejected |

Warna semantik selalu disertai label teks (pill, angka, atau keterangan) sehingga tidak menjadi satu-satunya pembawa makna. Skala panas matriks memakai tint 4 langkah (`<50%` netral, `50–70%`, `70–85%` emerald, `85–100%` amber, `>100%` rose) dengan angka dan bar sebagai penguat.

## Tipografi

| Peran | Font | Ukuran |
| --- | --- | --- |
| UI & teks | **Schibsted Grotesk** (variable, self-host) | 11–13 px data, 15 px judul halaman, 20–34 px angka |
| Angka | Schibsted Grotesk + `font-variant-numeric: tabular-nums` | Jam, rupiah, persentase, tanggal |
| Kode & metadata teknis | **Spline Sans Mono** | `PRJ-014`, `CB-108`, label `action` audit, key JSON |

Skala tipografi ditetapkan sebagai token, bukan nilai lepas: `2xs 10 · xs 11 · sm 12 · md 13 · lg 15 · xl 20 · 2xl 26 · 3xl 34 · 4xl 44` (px), masing-masing dengan line-height peran. Hanya sembilan langkah itu yang boleh dipakai di seluruh layar.

Schibsted Grotesk dipilih karena bentuk terminalnya tegas dan sedikit editorial — karakter yang tidak dimiliki grotesque netral hasil generator — namun tetap sangat terbaca pada 11–13 px dan angka tabular. Spline Sans Mono dipakai hanya untuk data mesin (kode, aksi audit, key JSON), bukan sebagai kostum "teknis".

Hierarki dibentuk oleh ukuran, bobot, ruang, dan warna — bukan garis bawah, kotak, atau kicker di atas judul. Label kecil memakai 10 px kapital ber-tracking 0.085em; teks isi memakai line-height 1.45–1.6 sesuai lebar kolom.

## Spasial & elevasi

- Grid 4/8 px; panel padding 14–16 px; jarak antarpane 16 px; jarak antarseksi 16 px.
- Radius panel 13 px, kontrol 10 px, badge 6 px, avatar bulat.
- **Elevasi hanya untuk yang benar-benar melayang**: drawer, modal, toast, popover. Panel, kartu, dan tabel hanya memakai hairline 1 px — tidak ada border + bayangan lebar pada elemen diam.
- Lebar konten maksimum 1460 px dengan sidebar 244 px; tabel padat memakai `min-w` dan scroll horizontal di dalam panel, bukan menggeser seluruh halaman.

## Komponen

- **Button**: primary (indigo solid), secondary (putih + hairline), ghost, soft, danger. Tinggi 32/38 px, transisi warna 150 ms.
- **Badge/StatusPill**: 10–11 px, `rounded-md`, dot hanya untuk status berjalan.
- **Panel + PanelHeader**: judul 13 px semibold, deskripsi 12 px, aksi di kanan.
- **MetricStrip**: satu instrumen dengan sel-sel terbagi (bukan empat kartu kembar) untuk KPI dan ringkasan antrean.
- **Tabel**: header 10 px kapital, baris 36–56 px, hover `surface-muted`, angka tabular dan rata kanan.
- **ProgressBar**: track 4–7 px, isi memakai `transform: scaleX()` (bukan animasi `width`) agar compositor-friendly; `marker` menandai progres task pada grafik burn.
- **Drawer** (480–520 px) untuk alokasi, detail task, edit pengguna; **Modal** untuk form pendek dan konfirmasi.
- **EmptyState** dengan ikon 1.6 stroke, alasan, dan aksi nyata; **Skeleton** statis (tanpa shimmer).

## Gerak

Satu momen yang disengaja: **matriks kapasitas "mendarat" kolom demi kolom** — 24 sel memasuki layar dengan stagger maksimum 240 ms, opacity 0→1 dan geser 4 px, sekali per pemuatan (bukan loop).

Sisanya umpan balik, bukan koreografi:

| Peristiwa | Durasi & sifat |
| --- | --- |
| Navigasi halaman | 220 ms opacity + 5 px rise (`page-enter`), tidak ada stagger per seksi |
| Drawer | 260 ms dari kanan, opacity 0.4→1 |
| Modal | 200 ms opacity + 8 px + scale 0.988→1 |
| Toast | 200 ms dari bawah 8 px |
| Hover/aktif kontrol | 120–150 ms warna saja |
| Progress bar/grafik | 500 ms `scaleX` dengan easing `cubic-bezier(.16,1,.3,1)` |

Tidak ada animasi berulang, tidak ada elemen berdenyut, tidak ada bounce/elastic. Loading memakai arc berputar 1 putaran/0.8 s (indikator fungsional) dan skeleton statis. `prefers-reduced-motion` mematikan perpindahan spasial, mempertahankan transisi opacity, dan menghapus delay stagger.

## Status & kondisi

- Loading: skeleton per panel (bukan spinner halaman penuh kecuali saat boot sesi).
- Error: banner dalam panel dengan pesan dari API dan tombol coba lagi.
- Empty: pesan spesifik per konteks + aksi (mis. "Catat jam pertama").
- 403: halaman "Akses ditolak" yang menjelaskan peran dan lapisan RBAC.
- 422: pesan validasi per field (Bahasa Indonesia) + ringkasan di atas form.
- 429: toast/banner yang menyebut batas 60 permintaan/menit.

## Permukaan yang dibangun

`/login` · `/dashboard` · `/projects` · `/projects/:id` · `/projects/:id/board` · `/capacity` · `/timesheets` · `/audit` · `/master` — semuanya didokumentasikan lewat tangkapan layar di [`docs/screenshots/`](screenshots).

## Aksesibilitas

- Kontras teks ≥ 4.5:1 pada canvas dan shell; label 10–11 px memakai `ink-400` hanya untuk metadata non-kritis.
- Fokus terlihat (`:focus-visible` outline 2 px indigo + offset 2 px) pada semua kontrol.
- Drawer/modal: `role="dialog"`, `aria-modal`, fokus awal, jebakan Tab, Escape menutup, fokus kembali ke pemicu.
- Tombol ikon selalu memiliki `aria-label`; sel matriks memiliki `aria-label` berisi jam dan utilisasi.
- Keyboard: navigasi sidebar, seluruh form, dan transisi status task melalui drawer (drag & drop bukan satu-satunya jalan).

## Catatan implementasi

- Token didefinisikan sebagai `@theme` Tailwind 4 di `frontend/src/index.css`; komponen memakai kelas utilitas yang diturunkan dari token tersebut, sehingga tidak ada nilai warna lepas di JSX.
- Font self-host (`frontend/public/fonts`, diunduh `scripts/fetch-fonts.ps1`) karena demo harus berjalan tanpa internet.
- Grafik digambar manual (SVG/CSS) agar tidak menambah dependensi dan tetap tajam pada zoom Windows.
