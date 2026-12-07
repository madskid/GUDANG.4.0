# Catatan: Load Image dari File & Mount Database ke Host

Panduan ini untuk memindahkan aplikasi ke mesin lain **tanpa Docker Hub**, menggunakan file image `.tar.gz`, sekaligus menyimpan database SQLite di folder host.

## 1. File yang dibutuhkan

- `gudang-v3.1.1-image.tar.gz` — arsip image Docker.
- `database/warehouse.db` — file database dari mesin lama (image **tidak** membawa data).

Salin keduanya ke mesin tujuan.

## 2. Load image dari file

File `.tar.gz` tidak perlu di-extract. Docker bisa membacanya langsung.

```powershell
docker load -i gudang-v3.1.1-image.tar.gz
```

Cek image sudah masuk:

```powershell
docker images ls
```

Output yang diharapkan:

```text
gudang    v3.1.1    ...    1.36GB
```

## 3. Siapkan folder database di host

Buat folder di host, lalu salin file database lama ke dalamnya.

```powershell
New-Item -ItemType Directory -Force database
Copy-Item "D:\path\warehouse.db" ".\database\warehouse.db"
```

Struktur yang diharapkan:

```text
D:\...\GUDANG V3.1.1\
└── database\
    └── warehouse.db
```

## 4. Jalankan container + mount folder database

Untuk instalasi baru, folder database boleh kosong. Skema tabel akan dibuat otomatis saat container mulai, lalu buka aplikasi untuk mendaftarkan akun administrator/superadmin pertama. Proses pendaftaran hanya tersedia selama database belum memiliki akun. Jika menggunakan database lama yang sudah memiliki akun, aplikasi langsung menampilkan halaman login.

PowerShell:

```powershell
docker run -d `
  --name gudang `
  -p 3008:3008 `
  -e JWT_SECRET=ganti-secret-anda `
  -e PORT=3008 `
  -v "${PWD}\database:/app/database" `
  gudang:v3.1.1
```

CMD:

```cmd
docker run -d --name gudang -p 3008:3008 -e JWT_SECRET=ganti-secret-anda -e PORT=3008 -v "%cd%\database:/app/database" gudang:v3.1.1
```

Linux/macOS:

```bash
docker run -d \
  --name gudang \
  -p 3008:3008 \
  -e JWT_SECRET=ganti-secret-anda \
  -e PORT=3008 \
  -v "$(pwd)/database:/app/database" \
  gudang:v3.1.1
```

Penjelasan mount:

| Bagian | Arti |
|---|---|
| `${PWD}\database` | folder database di host |
| `/app/database` | folder database di dalam container |
| `-p 3008:3008` | port host `3008` -> port container `3008` |

Semua perubahan data di `/app/database` akan tersimpan di folder host, sehingga data tetap ada walaupun container dihapus.

## 5. Verifikasi

```powershell
docker ps
docker logs gudang
```

Buka browser: `http://localhost:3008`

## 6. Perintah operasional

```powershell
# hentikan container
docker stop gudang

# jalankan lagi (data tetap ada karena mount ke host)
docker start gudang

# lihat log
docker logs -f gudang

# hapus container (folder database di host TIDAK terhapus)
docker rm -f gudang
```

## 7. Update ke versi image baru

```powershell
docker rm -f gudang
docker load -i gudang-v3.2.0-image.tar.gz
docker run -d --name gudang -p 3008:3008 -e JWT_SECRET=ganti-secret-anda -e PORT=3008 -v "${PWD}\database:/app/database" gudang:v3.2.0
```

## 8. Backup database

Karena database ada di host, backup cukup menyalin foldernya:

```powershell
docker stop gudang
Copy-Item -Recurse ".\database" ".\backup-database-$(Get-Date -Format yyyyMMdd)"
docker start gudang
```

## 9. Troubleshooting

- **Port 3008 sudah dipakai** — ganti sisi host, misalnya `-p 8080:3008`, lalu buka `http://localhost:8080`.
- **Halaman tampil tapi login gagal / error tabel** — pastikan `database\warehouse.db` sudah disalin ke folder host.
- **Perubahan database hilang setelah container dihapus** — pastikan opsi `-v ...:/app/database` dipakai.
- **File .tar.gz tidak ditemukan** — jalankan perintah dari folder tempat file tersebut disimpan, atau gunakan path absolut.
