# Laporan Ringkasan QA Test — Monopoli WNI Simulator

**Tanggal:** 28 Desember 2026  
**Target Aplikasi:** `http://localhost:3001` (`npm run server` menyajikan build produksi `dist/`)  
**Referensi:** [docs/TESTING.md](docs/TESTING.md), [issue.md](issue.md), [IU_UX_ROADMAP.md](IU_UX_ROADMAP.md)

---

## 1. Ringkasan Eksekutif

| Jenis Pengujian | Status | Ringkasan Hasil |
| :--- | :--- | :--- |
| **Typecheck (`npm run lint`)** | Lulus | `tsc --noEmit` bersih tanpa error tipe. |
| **Unit & API Test (`npm test`)** | Lulus | **16 file test, 87/87 test lolos** (`vitest run`). |
| **Build Produksi (`npm run build`)** | Lulus | `2785` modul terbangun; chunk utama `index-*.js` `369,70 kB` (`95,61 kB` gzip), seluruh chunk `< 500 kB`. |
| **QA Browser Desktop (`1440×900`)** | Lulus | Setup 8 karakter, `<CharacterBadge />`, papan, HUD, klasemen, dan `TradeModal` berjalan tanpa overflow. |
| **QA Browser Mobile (`390×844`)** | Lulus | 4 tab `MobileGameWorkspace` dan `MobileActionDock` rapi tanpa overflow (`scrollWidth === 390`). |
| **Network & Console** | Lulus | `43/43` request `200 OK` (`0` error `404`/`500`), `0` JS console error. |

---

## 2. Hasil Verifikasi Otomatis

1. **Typecheck (`npm run lint`):** lolos tanpa error.
2. **Suite Pengujian (`npm test`):**
   - **16 file test / 87 test** lulus seluruhnya (`Duration 2.16s`).
   - Mencakup engine ekonomi (termasuk Kartel `2x` & batas atas pengali `2.75x`), rute korupsi bertahap & Jalur Ekspres `Rp 15 Jt`, peran 8 karakter, negosiasi/counter-offer trade, politik/parlemen, event musiman, kontrak publik, narator, router, auth, serta API server (`7` skenario termasuk rate limit lintas-instance, klaim legacy save, dan ganti kata sandi).
3. **Build Produksi (`npm run build`):**
   - Aset gambar `.webp` ter-bundle (`185,63 kB`, `278,88 kB`, `280,60 kB`).
   - Seluruh chunk JS modal terpisah lewat `React.lazy` (`3,61 kB`–`34,52 kB`) dan chunk vendor terpisah (`vendor-charts` `428,03 kB`, `vendor-react` `221,06 kB`, `vendor-motion` `138,00 kB`, `vendor-icons` `20,09 kB`).

---

## 3. Hasil QA Visual & Fungsional Browser

### A. Desktop (`1440×900`)
- **`SetupGameModal`:**
  - Ikon vektor `<CharacterBadge />` (`12` elemen SVG) tampil jelas dan proporsional.
  - Seluruh **8 karakter** tersedia di dropdown (termasuk `Raka Founder`, `Haji Mandor`, dan `Mbak Sri Aktivis`).
  - Ringkasan trait dan stat (`Kas`, `Gaji`, `Stres`, `KPK`) tampil lengkap tanpa terpotong (`modalScrollWidth: 668 === modalClientWidth: 668`).
- **Papan, `PlayerHUD`, & `LiveStandingsCard`:**
  - Permainan lokal berhasil dimulai; papan (`#0–#27` dan Rute Korupsi `#100–#103`), `PlayerHUD`, dan `LiveStandingsCard` tampil rapi tanpa overflow horizontal (`scrollWidth: 1440 === innerWidth: 1440`).
- **Modal Barter / Negosiasi (`/dagang` — `TradeModal`):**
  - Modal terbuka dari tombol `Dagang` (URL berubah ke `/dagang`).
  - Target AI (`Pemain 3 (Caleg)`) berhasil dipilih; simulasi nominal kas (`Rp 10 Jt` vs `Rp 15 Jt`) menampilkan ringkasan valuasi dan proyeksi saldo akhir kedua pemain dengan akurat, lalu modal menutup kembali ke `/`.

### B. Mobile (`390×844`)
- **`MobileGameWorkspace` & `MobileActionDock`:**
  - Keempat tab (`Papan`, `Giliran`, `Klasemen`, `Ekonomi`) dapat berpindah dan menampilkan konten masing-masing dengan rapi.
  - Tidak ada overflow horizontal pada seluruh tab (`document.documentElement.scrollWidth === 390`, `window.innerWidth === 390`).
  - `MobileActionDock` menempel rapi di bawah tanpa menutupi konten utama (`<main>` memiliki `padding-bottom: 128px`).

### C. Network & Console
- **Network:** Seluruh `43` request (HTML, JS/CSS bundle, Google Fonts, gambar `.webp`, `favicon.ico`, dan `/api/health`) berstatus `200 OK`.
- **Console:** `0` JS error; hanya warning standar browser terkait `AudioContext` sebelum interaksi pengguna.

---

## 4. Temuan Minor & Cakupan yang Masih Terbuka

1. **Peringatan Aksesibilitas Form (Minor):**
   - Audit Chromium mencatat `1` peringatan *No label associated with a form field* (perlu pemeriksaan elemen form yang hanya memakai `aria-label` tanpa `<label>` terkait).
2. **Transisi Emulasi Viewport:**
   - Saat berpindah emulasi dari desktop ke mobile, `SetupGameModal` sempat muncul menawarkan `Lanjutkan Sesi Terakhir (Putaran #1)`, dan dapat dilanjutkan kembali dengan satu klik.
3. **Pengujian Lanjutan yang Belum Tercakup Sesi Ini (lihat [issue.md](issue.md)):**
   - Uji perangkat ponsel bertakik dan tablet fisik (*safe-area-inset* & sentuh nyata).
   - Uji pembaca layar (*screen reader*).
   - Uji langsung modal lanjutan di tengah sesi permainan (`CorruptionStageModal`, `ParliamentModal` durasi/dampak RUU, serta notifikasi nama pemain panjang).
