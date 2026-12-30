# Daftar Issue & Tindak Lanjut — Monopoli WNI Simulator

Dokumen ini mencatat daftar issue terbuka, temuan QA, dan peningkatan opsional yang belum dikerjakan atau masih memerlukan verifikasi langsung.

---

## 1. UI/UX, Aksesibilitas, & Perangkat Fisik

- [ ] **[UI/Mobile] Uji perangkat fisik & area aman (*notch*)**
  - `index.html` sudah diperbarui dengan `viewport-fit=cover` dan `MobileActionDock.tsx` memakai inset kiri/kanan/bawah (`env(safe-area-inset-*)`). Masih menunggu verifikasi langsung di perangkat ponsel bertakik & tablet fisik.
  - Rujukan: [IU_UX_ROADMAP.md](IU_UX_ROADMAP.md)
- [ ] **[A11y] Uji pembaca layar (*screen reader*)**
  - Seluruh kontrol form di `SetupGameModal.tsx` dan `GameLogsModal.tsx` sudah dilengkapi `<label htmlFor>`, `id`, dan `name` untuk menghilangkan peringatan label form Chromium. Masih menunggu uji pembaca layar nyata untuk pengumuman *live region* dan fokus modal/drawer.
- [ ] **[UI/QA] Pemicu notifikasi nama pemain panjang dari gameplay**
  - Menguji notifikasi eliminasi, biaya psikolog, dan pergantian bulan dengan nama pemain panjang langsung di sesi permainan (belum cukup hanya dari fixture visual).
- [x] **[UI/QA] Inspeksi visual browser untuk fitur terbaru**
  - Terverifikasi pada desktop `1440×900` dan mobile `390×844` di `http://localhost:3001` (`CharacterBadge`, 8 karakter + trait stats, `Board`, `PlayerHUD`, `LiveStandingsCard`, `TradeModal` pratinjau valuasi/saldo, dan 4 tab `MobileGameWorkspace` + `MobileActionDock`). Catatan minor: tersisa 1 peringatan Chromium *No label associated with a form field* pada audit form.

---

## 2. Backend, Akun, & Deployment

- [ ] **[Backend/Auth] Verifikasi email & pemulihan kata sandi berbasis SMTP**
  - Menambahkan alur verifikasi email dan reset kata sandi via email apabila akun dipakai untuk data produksi jangka panjang (saat ini baru tersedia `POST /api/auth/change-password` untuk akun yang sedang login).
  - Rujukan: [ROADMAP.md](ROADMAP.md)
- [ ] **[Backend/DB] Uji integrasi langsung pada MongoDB staging**
  - Memverifikasi index unik `users.email`, TTL index `rate_limits`, `claimLegacySave`, dan operasi `/api/saves` serta `/api/leaderboard` langsung terhadap instance MongoDB staging.

---

## 3. Gameplay & Pengembangan Opsional

- [ ] **[Gameplay] Mode undian karakter acak (*Takdir Lahir WNI*)**
  - Menyediakan mekanisme undian karakter acak unik otomatis saat memulai permainan di `SetupGameModal` dan `MultiplayerLobbyModal` (saat ini masih memakai pilihan karakter manual).
- [ ] **[Gameplay/Balans] Mekanik aktif khusus untuk Kevin Konglo (`kevin_sultan`)**
  - Meninjau apakah `kevin_sultan` perlu keunggulan aktif selain modal awal `Rp 180 Juta` agar terasa sama khasnya dengan 7 karakter lain.
- [ ] **[Playtest] Sesi playtest penuh pasca-balans**
  - Memvalidasi rasa permainan setelah penurunan tarif *Jalur Ekspres Ordal* ke `Rp 15 Juta` dan penerapan batas atas pengali sewa `2.75x` pada *Kartel Properti Satu Pulau*.

---

## Template Laporan Issue Baru

```markdown
- [ ] **[Kategori] Judul singkat issue**
  - **Deskripsi:** ...
  - **Langkah reproduksi / konteks:** ...
  - **Ekspektasi:** ...
```
