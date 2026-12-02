# Panduan Deployment — Monopoli WNI Simulator

Aplikasi ini terdiri dari dua bagian yang dapat di-deploy secara terpisah maupun bersamaan:
1. **Frontend (Vite + React 19)** — Aplikasi statis di folder `dist/`.
2. **Backend RESTful API & Multiplayer (`server/index.ts`)** — Server Node.js/TypeScript ringan untuk MongoDB Cloud Save, Global Leaderboard, AI Breaking News, dan Room Multiplayer SSE.

> Catatan: Frontend tetap dapat berjalan **100% standalone** tanpa backend (mode lokal/AI menggunakan `localStorage` dan template berita statis).

---

## 1. Deploy Fullstack (Frontend + Serverless API) di Vercel

Proyek ini sudah dilengkapi adapter serverless di `api/[...path].ts` dan konfigurasi `vercel.json` sehingga frontend dan RESTful API (`/api/health`, `/api/auth/*`, `/api/saves`, `/api/leaderboard`, `/api/breaking-news`) berjalan di **satu domain yang sama**:

1. Push repositori ke GitHub lalu import ke [Vercel](https://vercel.com).
2. Vercel otomatis membaca `vercel.json` (`installCommand`, `buildCommand`, `outputDirectory`).
3. Tambahkan **Environment Variables** berikut di dashboard Vercel (Project Settings → Environment Variables):
   - `MONGODB_URI="mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority"`
   - `MONGODB_DB_NAME="monopoli_wni"`
   - `AUTH_TOKEN_SECRET` — rahasia acak minimal 32 byte; buat dengan `openssl rand -base64 48`. Gunakan nilai yang sama pada semua instance backend.
   - *(Opsional)* `GEMINI_API_KEY="your-gemini-api-key"`
   - *(Tidak perlu mengisi `VITE_API_URL` untuk deployment same-origin; frontend otomatis memanggil `/api/*` pada domain yang sama.)*
4. Klik **Deploy**.

> **Catatan Multiplayer Online:** Mode Multiplayer SSE (`/api/rooms/:code/events`) membutuhkan proses server persisten (`npm run server` di Railway/Render/VPS). Jika tidak memakai server eksternal, seluruh mode lokal, AI bots, Cloud Save, Global Leaderboard, dan AI Breaking News tetap berjalan normal di Vercel.

---

## 2. Deploy Terpisah / VPS (Dengan Multiplayer Online SSE)

### Persiapan Database MongoDB
1. Buat cluster gratis di [MongoDB Atlas](https://www.mongodb.com/atlas) (atau gunakan MongoDB lokal/Docker).
2. Buat user database dan izinkan IP server hosting Anda di *Network Access*.
3. Salin *Connection String* ke variabel `MONGODB_URI`.

### Variabel Lingkungan Backend (`.env`)
```env
API_PORT=3001
MONGODB_URI="mongodb+srv://user:password@cluster.mongodb.net/?retryWrites=true&w=majority"
MONGODB_DB_NAME="monopoli_wni"
AUTH_TOKEN_SECRET="hasil-openssl-rand-base64-48"
# Isi bila frontend dan API berbeda domain; boleh beberapa origin dipisahkan koma.
CORS_ORIGINS="https://monopoli-wni.example.com"

# Opsional: untuk AI Breaking News Dinamis
GEMINI_API_KEY="your-gemini-api-key"
GEMINI_MODEL="gemini-2.5-flash"
```

Jika frontend dan backend di-host pada domain berbeda, set `VITE_API_URL` ke URL publik backend pada environment build frontend dan `CORS_ORIGINS` ke origin frontend pada backend. Untuk same-origin, variabel CORS ini tidak diperlukan.

### Autentikasi dan data akun

- Daftarkan akun melalui `POST /api/auth/register` dengan JSON `{"email":"pemain@example.com","password":"kata-sandi-minimal-12-karakter"}`. Login memakai format sama di `POST /api/auth/login`.
- Respons sukses mengembalikan `accessToken` yang berlaku 12 jam. Sertakan token sebagai `Authorization: Bearer <accessToken>` pada `GET /api/auth/me` dan seluruh endpoint `/api/saves`.
- Kata sandi disimpan menggunakan scrypt dengan salt unik. Token ditandatangani HMAC-SHA256; `AUTH_TOKEN_SECRET` hanya berada di backend.
- Koleksi MongoDB: `users` (indeks unik email), `saves` (indeks pemilik dan waktu), dan `leaderboard`. Save baru hanya dapat diakses, diubah, atau dihapus oleh akun pemilik.
- Data simpanan lama yang dibuat sebelum autentikasi tidak memiliki `ownerId`, sehingga tidak muncul pada akun baru. Salin atau migrasikan secara manual setelah menentukan akun pemilik; data lama tidak dihapus otomatis.
- Tanpa MongoDB, fallback in-memory tetap mendukung login untuk pengujian lokal, tetapi akun dan simpanan hilang saat proses server berhenti.

### Menjalankan di Server / VPS
```bash
# Install dependensi (termasuk driver mongodb)
npm install --legacy-peer-deps

# Jalankan server API
npm run server
```

Untuk produksi di VPS dengan **PM2**:
```bash
pm2 start "npm run server" --name monopoli-wni-api
```

---

## 3. Verifikasi Setelah Deploy

1. Buka `https://api-domain-anda.com/api/health`:
   - Pastikan respons mengembalikan `"ok": true` dan `"database": { "connected": true, "mode": "mongodb" }`.
2. Buka frontend di browser:
   - Cek modal setup awal untuk memastikan status **Simpanan Cloud (MongoDB) — Terhubung**.
   - Uji tombol **Main Online** di 2 tab berbeda untuk memastikan stream SSE (`/api/rooms/:code/events`) tidak terblokir buffering reverse proxy (bila memakai Nginx, tambahkan `proxy_buffering off;` untuk rute `/api/rooms/`).
