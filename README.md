# Kristo Office

Dashboard kantor virtual real-time untuk memantau **Priz (Bos)** dan **Zutta (Karyawan)** dalam satu layar — dibangun mengikuti dokumen desain final `#diskusi` (6 Des 2026) dengan latar gelap `#0c0c0c`, frosted glassmorphism, aksen ungu tunggal, dan cyan khusus untuk angka/data.

## Fitur Utama

- **Ruang Kantor 3D Interaktif (Three.js · Ala Viewport Blender)**:
  - Diorama kantor dark-glass 3D lengkap dengan **meja bos Priz**, **workstation Zutta**, **rak Server Downloader 3D** dengan LED hijau/merah live, serta **layar dinding telemetri**.
  - **Karakter 3D Priz & Zutta beranimasi live** sesuai status & login Muse (mengetik cepat, memantau layar, santai saat menunggu, atau siluet standby saat offline lalu langsung menyala utuh saat Muse login!).
  - Kontrol kamera penuh ala Blender (`Drag Orbit`, `Scroll Zoom`, `Pan`), tombol preset (`Overview / Priz / Zutta / Server / Top`), tombol **Fokus 3D**, bubble status melayang di atas karakter, dan klik karakter 3D untuk membuka mejanya.
- **Login Akun & Login Muse (Tanpa Password + WebSocket + MCP)**:
  - Login Muse tanpa password lewat **Kode 6-Digit / Magic Link 1-Klik** (`/api/muse/pair/redeem`), WebSocket permanen (`/ws`), maupun **Meta Muse Remote MCP** (`/mcp`) + manifest Poppy (`/.well-known/poppy.json`).
  - **Status LIVE Jujur**: status `LIVE · WEBSOCKET` / `LIVE · HEARTBEAT` hanya menyala saat ada koneksi WebSocket aktif (ping/pong 30 detik) atau heartbeat nyata (< 65 detik), dan otomatis kembali ke `Belum terhubung` saat putus.
- **Layout Satu Layar (Desktop) & Vertikal Rapi (Mobile)**:
  - **Bar Atas**: Nama kantor, penghitung koneksi jujur (`0/2`), tombol buka/ciutkan 3D Studio, jam WITA live, status koneksi WebSocket, tombol **Foto**, tombol **Muse Connect**, & akun aktif.
  - **Baris 1**: Kartu profil **Priz (Bos)** di kiri & **Zutta (Karyawan)** di kanan berdampingan — lengkap dengan status dot, label **Terakhir aktif: HH:MM WITA**, fokus kerja, terakhir selesai, dan drawer **Meja & Log** pribadi.
  - **Baris 2**: Panel **3D Studio** yang bisa diciutkan/diperbesar + Papan tugas 3 kolom (**Antrean / Dikerjakan / Selesai**) dengan **Kategori Proyek** (`jasa web` / `PR.SOCIAL` / `proyek baru`) dan **Prioritas** (`Tinggi` / `Sedang` / `Rendah`), **Card Peek** saat hover, timeline aktivitas per kartu, plus **Feed Aktivitas Real-Time** dengan filter **`Kerja / Koneksi / Semua`** dan deduplikasi log.
  - **Baris 3**: Panel pemasukan **PR.SOCIAL** (saldo besar + selesai hari ini, menunggu tinjauan, total dibayar) & **Status Server Downloader** (dot hijau/merah + PID terakhir).
- **Database Lokal SQLite**: Menggunakan `node:sqlite` bawaan Node 24 (`server/data/kristo-office.db`).

## Menjalankan Aplikasi

```powershell
# Mode development (server API/WS :3001 + Vite :5173)
npm run dev

# Atau build & jalankan satu port produksi (:3001)
npm run build
npm start
```

## Akun & Token Default (Lokal)

| Akun   | Peran             | Password    | Muse API Token             |
| ------ | ----------------- | ----------- | -------------------------- |
| kristo | Pemilik · Monitor | `kristo123` | `muse_kristo_9a2c5f8e1d4b` |
| priz   | Bos               | `priz123`   | `muse_priz_7f4a9c2e8b1d`   |
| zutta  | Karyawan          | `zutta123`  | `muse_zutta_3d8e1a6c9f2b`  |

> Token dapat dilihat, disalin, atau di-regenerate kapan saja melalui tombol **Muse Connect** di pojok kanan atas dashboard.

## Menghubungkan Bot Muse (CLI / Script)

Jalankan di terminal terpisah sambil memantau layar Kristo Office:

```powershell
npm run muse:priz
npm run muse:zutta
```

Atau kirim status langsung via REST API:

```powershell
# Login Muse Zutta
Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/muse/login `
  -ContentType "application/json" `
  -Body '{"token":"muse_zutta_3d8e1a6c9f2b","clientLabel":"Muse Zutta Bot","status":"active","currentTask":"Mengerjakan PR.SOCIAL"}'

# Update PID Server Downloader
Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/server-status `
  -Headers @{ "X-Muse-Token" = "muse_kristo_9a2c5f8e1d4b" } `
  -ContentType "application/json" `
  -Body '{"isOnline":true,"pid":14892,"note":"Worker aktif"}'
```
