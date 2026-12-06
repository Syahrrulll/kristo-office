# Panduan Deploy Kristo Office ke Render / Railway

Dengan deploy ke **Render** atau **Railway**, **Kristo Office** punya alamat HTTPS + WebSocket (`wss://`) **permanen & terpercaya** (tidak diblokir Sentinel Meta Muse seperti `trycloudflare.com`), online 24 jam, dan tidak membebani laptopmu.

---

## Opsi A — Deploy Gratis ke Render (Disarankan)

1. **Buat repositori GitHub** (boleh **Private** agar kode & konfigurasi tetap aman), lalu push folder proyek ini:
   ```powershell
   git remote add origin https://github.com/<USERNAME_GITHUB>/kristo-office.git
   git push -u origin main
   ```
2. Buka **[dashboard.render.com](https://dashboard.render.com)** → login dengan GitHub.
3. Klik **New +** → pilih **Blueprint** (atau **Web Service** → pilih repo `kristo-office` → Render otomatis membaca `Dockerfile` & `render.yaml`).
4. Pada bagian **Environment Variables**, isi password aman (wajib isi sebelum live publik!):
   - `KRISTO_PASSWORD` = *(password pilihanmu untuk Kristo)*
   - `PRIZ_PASSWORD` = *(password pilihanmu untuk Priz)*
   - `ZUTTA_PASSWORD` = *(password pilihanmu untuk Zutta)*
5. Klik **Apply / Create Web Service** → tunggu build Docker ~2–3 menit sampai status **Live**.
6. Buka alamat permanenmu: `https://kristo-office.onrender.com`!

> **Catatan Render Free Tier:** Service gratis Render akan *sleep* jika tidak ada traffic selama 15 menit (bangun lagi otomatis dalam ~20–30 detik saat ada request). Selama **Priz** atau **Zutta** menjalankan client WebSocket / ping 30 detik (atau pakai monitor gratis seperti UptimeRobot ping `/api/health` tiap 10 menit), service tetap bangun terus. Jika mau penyimpanan SQLite & foto kustom tetap permanen lintas redeploy, pasang **Render Disk** (mount `/data`) dan set env `DATA_DIR=/data` — atau pakai Railway Volume.

---

## Opsi B — Deploy ke Railway

1. Push repo ini ke GitHub (langkah #1 di atas).
2. Buka **[railway.app](https://railway.app)** → **New Project → Deploy from GitHub repo** → pilih `kristo-office` (otomatis memakai `Dockerfile` & `railway.json`).
3. Di tab **Variables**, tambahkan `KRISTO_PASSWORD`, `PRIZ_PASSWORD`, `ZUTTA_PASSWORD`.
4. *(Opsional agar SQLite & foto custom awet lintas redeploy)* Tambahkan **Volume** mount path `/data` dan set variable `DATA_DIR=/data`.
5. Di tab **Settings → Networking**, klik **Generate Domain** → kamu langsung dapat URL permanen `https://kristo-office-production.up.railway.app`!

---

## Setelah Live di Render / Railway

1. Login sebagai **Kristo** di alamat barumu (`https://kristo-office.onrender.com`).
2. Klik **`Muse Connect`** — dashboard otomatis menampilkan **Gateway Cloud Permanen (`HTTPS` & `WSS`)** tanpa perlu menyalakan tunnel lokal.
3. Klik **`Buat Kode 6-Digit`** atau **`Salin Paket Koneksi`** untuk **Zutta** & **Priz**, lalu kirim lewat DM — sekarang keduanya bisa konek langsung dari VM Meta Muse (via WebSocket `wss://`, MCP `/mcp`, maupun Magic Link) tanpa blokir `trycloudflare.com`!
