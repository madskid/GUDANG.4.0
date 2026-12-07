# Stock GudangKu — Sistem Manajemen Gudang (v3.1.1)

Aplikasi manajemen gudang terintegrasi untuk pencatatan stok barang, inventaris alat, operasional kendaraan, dan data teknisi. Mendukung multi-perusahaan/cabang dengan hak akses berbasis peran.

## Fitur

- **Login & hak akses berbasis peran** dengan token JWT.
- **Dashboard**: ringkasan jumlah barang/alat/kendaraan/teknisi, peringatan stok minimum, alat yang perlu perhatian, jadwal servis & ganti oli kendaraan, serta feed aktivitas terakhir.
- **Stok Barang**:
  - Daftar stok dengan pencarian, tambah barang, dan hapus barang.
  - Pencatatan transaksi **Masuk/Keluar** (stok otomatis menyesuaikan).
  - **Riwayat Transaksi** dengan filter **Barang**, **Penanggung Jawab**, dan **Waktu** (pemilih kalender: tanggal spesifik, bulan, atau tahun) serta pengurutan kolom.
- **Inventaris Alat**:
  - Daftar alat beserta kondisi dan status (Tersedia/Dipinjam).
  - Pencatatan **Pinjam/Kembali** beserta kondisi dan catatan.
  - **Riwayat Penggunaan** dengan filter Alat, Penanggung Jawab, dan Waktu serta pengurutan kolom.
- **Kendaraan**:
  - Kartu armada: status, odometer, pengingat servis berkala & ganti oli.
  - Mulai/selesaikan perjalanan dengan pencatatan odometer awal/akhir.
  - **Riwayat Perjalanan** dan **Catatan Kebutuhan** (BBM, Servis, Ganti Oli, Suku Cadang, Lainnya) beserta biaya.
  - Filter Kendaraan, Penanggung Jawab, dan Waktu pada tabel riwayat.
- **Daftar Teknisi**: pengelolaan data teknisi/pengambil barang.
- **Ekspor Data**: unduh data master dan riwayat ke **CSV** (barang, transaksi, alat, penggunaan alat, kendaraan, perjalanan, kebutuhan, teknisi).
- **Manajemen Akun** (khusus superadmin): pengelolaan pengguna dan perusahaan/cabang (aktif/nonaktif).

## Peran & Hak Akses

| Peran | Cakupan Data | Kemampuan Utama |
|---|---|---|
| `superadmin` | Semua cabang | Semua menu + Manajemen Akun (pengguna & perusahaan). Akses penuh. |
| `admin` | Cabang sendiri | Kelola barang, alat, kendaraan, dan teknisi. Tanpa menu Manajemen Akun di UI. |
| `pengawas` | Semua cabang / cabang pilihan | **Hanya melihat** (view-only) seluruh menu; dapat berpindah cabang. |
| `teknisi` | Cabang sendiri | Dashboard dan Daftar Teknisi (dapat menambah teknisi). |

> Pembatasan tulis (create/update/delete) untuk peran `pengawas` juga ditegakkan di sisi API.

## Teknologi

**Frontend**
- React 19 + TypeScript
- Vite 6
- Tailwind CSS v4
- `motion` (animasi) dan `lucide-react` (ikon)

**Backend**
- Node.js 22 + Express 4
- Prisma ORM 7 dengan `@prisma/client` dan adapter `better-sqlite3`
- SQLite (embedded, tanpa server database terpisah)
- `jsonwebtoken` (JWT) + `bcrypt`
- `helmet`, `express-rate-limit`, `cors`, `dotenv`
- `tsx` untuk menjalankan TypeScript langsung

## Struktur Proyek

```text
.
├── src/                     # Frontend React
│   ├── api/                 # Klien API
│   ├── components/          # Komponen UI (views, filter, dsb.)
│   ├── utils/               # Util (normalisasi teks, dsb.)
│   ├── App.tsx, store.tsx   # Root aplikasi & state
│   └── types.ts
├── server/                  # Backend Express
│   ├── routes/              # Endpoint per domain
│   ├── middleware/          # Auth & otorisasi
│   ├── lib/prisma.ts        # Inisialisasi Prisma + SQLite
│   └── index.ts             # Entry point server
├── prisma/
│   ├── schema.prisma        # Skema database
│   ├── seed.ts              # Data awal (akun & cabang)
│   └── generated/prisma/    # Prisma Client (hasil generate)
├── database/                # File SQLite (warehouse.db)
├── dist/                    # Hasil build frontend (produksi)
├── vite.config.ts           # Konfigurasi Vite + proxy /api
├── prisma7.config.ts        # Konfigurasi Prisma CLI
├── Dockerfile
├── docker-compose.yml
└── CATATAN-DOCKER.md        # Panduan deploy Docker (load image & mount DB)
```

## Prasyarat

- **Node.js 22+** dan npm
- Tidak perlu server database terpisah (SQLite embedded)

## Menjalankan (Development)

1. **Install dependensi**
   ```bash
   npm install
   ```

2. **Konfigurasi environment**
   Salin `.env.example` menjadi `.env`, lalu sesuaikan nilainya (terutama `JWT_SECRET` dan `PORT`).
   ```bash
   copy .env.example .env        # Windows
   # cp .env.example .env        # Linux/macOS
   ```

3. **Siapkan database**
   ```bash
   npm run db:generate   # generate Prisma Client
   npm run db:push       # buat skema SQLite di database/warehouse.db
   npm run seed          # isi data awal (akun & cabang contoh)
   ```

4. **Jalankan aplikasi**
   ```bash
   npm run dev
   ```
   - Frontend (Vite): <http://localhost:3007>
   - Backend API: mengikuti `PORT` pada `.env` (default proyek ini `4002`)

   `npm run dev` menjalankan frontend dan backend sekaligus. Untuk menjalankan terpisah gunakan `npm run dev:frontend` dan `npm run dev:backend`.

> `npm run seed` membuat akun awal dan data cabang contoh. Ganti kata sandi akun tersebut sebelum dipakai di lingkungan nyata.

## Build & Jalankan Produksi

```bash
npm run build
npm start
```

- `npm run build` menghasilkan aset frontend di `dist/`.
- `npm start` menjalankan server dengan `NODE_ENV=production`, menyajikan `dist/` sekaligus API pada satu port (default `3008`).
- Akses aplikasi di `http://localhost:3008`.

> Skrip `start` memakai sintaks `set NODE_ENV=production` yang khusus **Windows (cmd)**. Di Linux/macOS jalankan:
> ```bash
> NODE_ENV=production node --import tsx server/index.ts
> ```

## Docker

Tersedia dua pendekatan:

- **`Dockerfile`** — image produksi multi-stage (membangun frontend, lalu menyajikan `dist` + API pada port `3008`).
- **`docker-compose.yml`** — mode development (mount source, menjalankan `npm run dev`, port `3007` & `3008`).

Saat container pertama kali dijalankan, skema SQLite disiapkan otomatis. Jika database belum memiliki akun, aplikasi menampilkan formulir pendaftaran administrator/superadmin pertama; setelah akun dibuat, halaman login digunakan seperti biasa. Pendaftaran awal hanya dapat dilakukan sebelum akun pertama dibuat.

Panduan lengkap untuk memindahkan aplikasi tanpa Docker Hub (load image `.tar.gz`) dan menyimpan database SQLite di folder host tersedia di [`CATATAN-DOCKER.md`](./CATATAN-DOCKER.md).

## Port

| Mode | Frontend | Backend API | Keterangan |
|---|---|---|---|
| Development (`npm run dev`) | `3007` | `PORT` di `.env` (default `3008`) | Vite mem-proxy `/api` ke port backend |
| Produksi (`npm start`) | — | `PORT` (default `3008`) | Satu port menyajikan `dist` + API |
| Docker (produksi) | — | `3008` | Lihat `CATATAN-DOCKER.md` |

> **Penting:** Vite meneruskan `/api` ke nilai `PORT` dari environment atau `.env` (default `3008`), sama seperti port backend.

## Skrip npm

| Skrip | Fungsi |
|---|---|
| `npm run dev` | Jalankan frontend (Vite) + backend (tsx watch) sekaligus |
| `npm run dev:frontend` | Jalankan Vite saja (port 3007) |
| `npm run dev:backend` | Jalankan backend saja |
| `npm run build` | Build frontend ke `dist/` |
| `npm start` | Jalankan server produksi (sajikan `dist` + API) |
| `npm run preview` | Preview hasil build Vite |
| `npm run lint` | Type-check TypeScript (`tsc --noEmit`) |
| `npm run seed` | Isi data awal (akun & cabang) |
| `npm run db:push` | Sinkronkan skema Prisma ke SQLite |
| `npm run db:generate` | Generate Prisma Client |
| `npm run clean` | Hapus `dist` dan `server.js` (khusus Unix) |

## Troubleshooting

- **`Cannot find module '.../prisma/generated/prisma/...'`** — jalankan `npm run db:generate`.
- **Error build `better-sqlite3`** — pastikan toolchain build tersedia (Python 3, `make`, `g++`). Pada Docker sudah ditangani di `Dockerfile`.
- **Login gagal / tabel tidak ditemukan** — pastikan `database/warehouse.db` sudah dibuat (`npm run db:push`) dan data awal sudah di-seed (`npm run seed`).
- **Port bentrok** — ubah `PORT` di `.env` atau gunakan port host lain saat Docker (`-p 8080:3008`).
- **API tidak merespons di development** — pastikan `PORT` di `.env` sama dengan target proxy di `vite.config.ts`.
- **`npm run clean` gagal di Windows** — skrip memakai `rm -rf` (Unix); hapus folder `dist` secara manual bila perlu.

## Keamanan

- **Wajib** mengganti `JWT_SECRET` dengan nilai acak yang kuat di produksi.
- File `.env` tidak di-commit (lihat `.gitignore`); hanya `.env.example` yang disertakan.
- Kata sandi disimpan sebagai hash (bcrypt).
- Rate limit diterapkan: login dibatasi ketat, dan endpoint `/api` memiliki batas umum.
- Ganti kata sandi akun hasil seed sebelum digunakan di lingkungan nyata.
