# Roadmap Pengembangan Monopoli WNI Simulator

Dokumen ini mencatat jalur modularisasi teknis, backend, dan pengembangan gameplay. Status fitur gameplay di bagian bawah adalah usulan yang belum dikerjakan kecuali ditandai selesai. Perbarui statusnya saat implementasi benar-benar masuk.

Rencana khusus antarmuka lintas perangkat: [IU_UX_ROADMAP.md](IU_UX_ROADMAP.md).

## Jalur A — Modularisasi Kode

Bagian ini menjadi panduan bertahap untuk memecah [src/App.tsx](src/App.tsx) (~3.383 baris saat roadmap ini disusun) menjadi modul-modul yang lebih kecil, terfokus, dan mudah diuji tanpa mematahkan alur permainan.

---

## 1. Status Saat Ini

### Sudah Termodularisasi
- **State Global & Reducer:** [src/context/GameContext.tsx](src/context/GameContext.tsx)
- **Domain Engine:**
  - [src/engine/economy.ts](src/engine/economy.ts) — perhitungan sewa, valuasi aset, likuidasi, siklus makro
  - [src/engine/politics.ts](src/engine/politics.ts) — efek RUU parlemen & koalisi
  - [src/engine/ai.ts](src/engine/ai.ts) — keputusan bot AI (suap penjara, rute korupsi, kartu dilema, parlemen)
  - [src/engine/trade.ts](src/engine/trade.ts) — barter & negosiasi properti
  - [src/engine/seasonalEvents.ts](src/engine/seasonalEvents.ts) — event musiman bulanan
  - [src/engine/narrator.ts](src/engine/narrator.ts) — konteks narasi & *breaking news*
  - [src/engine/persistence.ts](src/engine/persistence.ts) — simpan/muat `localStorage`
  - [src/engine/cloudApi.ts](src/engine/cloudApi.ts) — simpan/muat sesi ke backend API
  - [src/engine/multiplayer.ts](src/engine/multiplayer.ts) — room online, sinkronisasi state, `clientId`
- **UI Shell & Mobile (Baru Diekstrak):**
  - [src/components/GameHeader.tsx](src/components/GameHeader.tsx)
  - [src/components/GameNoticesBanner.tsx](src/components/GameNoticesBanner.tsx)
  - [src/components/LiveStandingsCard.tsx](src/components/LiveStandingsCard.tsx)
  - [src/components/MobileActionDock.tsx](src/components/MobileActionDock.tsx)

### Peta Anatomi `src/App.tsx` Saat Ini

| Rentang Baris (Perkiraan) | Tanggung Jawab | Target Modul |
|---|---|---|
| `1–195` | Import, konstanta aset (`BANNER_IMAGE`, `CREST_IMAGE`, `CARD_IMAGE`), `MONTH_NAMES`, helper sisa | `src/constants/gameAssets.ts` |
| `440–653` | Persistensi lokal, cloud save, dan sinkronisasi room multiplayer (`useEffect` & `handleEnterOnlineGame`, `handleLeaveOnlineRoom`, `handleSaveToCloud`) | `src/hooks/usePersistenceAndMultiplayer.ts` |
| `654–832` | Siklus permainan: start/restart, trade, dan eliminasi/kebangkrutan (`handleStartGame`, `handleRestartNewRound`, `handleQuickRestart`, `handleExecuteTrade`, `handlePlayerBankruptcy`) | `src/hooks/useGameLifecycle.ts` |
| `833–1458` | Cek stres psikolog, lempar dadu, animasi langkah bidak, dan resolusi petak mendarat (`checkStressThreshold`, `handleRollDice`, `executePlayerMove`, `resolveLandingTile`) | `src/hooks/useBoardMovement.ts` |
| `1459–1689` | Krisis sewa, pembayaran sewa manual, jual/beli/upgrade properti | `src/hooks/usePropertyAndRent.ts` |
| `1690–2081` | Kartu dilema & event Musibah/Takdir 3-tier (`handleChooseCardOption`, `handleConfirmDrawCardOutcome`) | `src/hooks/useCardEvents.ts` |
| `2082–2383` | Rute korupsi, audit BPK/KPK, suap KPK, suap penjara, dan pencucian uang properti mewah | `src/hooks/useCorruptionAndJail.ts` |
| `2384–2815` | Parlemen DPR Senayan (`handleVetoLaw`, `handlePassLaw`) dan pergantian giliran/siklus (`handleEndTurn`, `advanceCycle`) | `src/hooks/usePoliticsAndTurn.ts` |
| `2816–3017` | Otomasi turn AI (`useEffect` bot AI, auto-select dilema/parlemen/event) & auto-dismiss toast | `src/hooks/useAiAutomation.ts` |
| `3155–3375` | Kumpulan render 14+ modal permainan | `src/components/GameModals.tsx` |

---

## 2. Rencana Eksekusi Bertahap

Kerjakan satu fase dalam satu PR/sesi agar mudah di-review dan diverifikasi.

### Fase 1 — Ekstrak Konstanta & Wadah Modal (`Low Risk`)
**Tujuan:** Mengurangi ~250 baris JSX & konstanta statis dari `App.tsx` tanpa menyentuh logika bisnis.
1. Buat `src/constants/gameAssets.ts`:
   - Pindahkan `BANNER_IMAGE`, `CREST_IMAGE`, `CARD_IMAGE`, `MONTH_NAMES`.
   - Hapus konstanta duplikat `_INITIAL_MACRO_HISTORY`, `_createInitialCorruptionHistory`, `_createDefaultPlayers` jika sudah tidak dipakai (pakai langsung dari `src/context/GameContext.tsx`).
2. Buat `src/components/GameModals.tsx`:
   - Pindahkan blok render modal (baris `3155–3375`: `SetupGameModal`, `TradeModal`, `CardModal`, `CorruptionGateModal`, `CorruptionAuditModal`, `KPKBribeModal`, `DrawCardModal`, `ParliamentModal`, `MoneyLaunderingModal`, `PlayerStatsDrawer`, `TileDetailModal`, `GameLogsModal`, `GameOverModal`, `RentCrisisModal`, `ManualRentPaymentModal`, `MultiplayerLobbyModal`, `QuickGuideModal`).
   - Kelompokkan props berdasarkan domain (`modalState`, `handlers`) agar rapi.

### Fase 2 — Ekstrak Persistensi & Multiplayer (`src/hooks/usePersistenceAndMultiplayer.ts`)
**Tujuan:** Memisahkan efek sinkronisasi jaringan/storage dari logika papan permainan.
- Pindahkan:
  - Auto-save `localStorage` & restore `savedSnapshot`
  - `subscribeToOnlineRoom`, `syncOnlineRoomState`, `handleEnterOnlineGame`, `handleLeaveOnlineRoom`
  - `handleSaveToCloud` & `cloudSaveStatus`
- Kembalikan `{ clientId, onlineRoomCode, cloudSaveStatus, savedSnapshot, handleSaveToCloud, handleEnterOnlineGame, handleLeaveOnlineRoom, handleResumeSavedGame, handleResumeCloudGame }`.

### Fase 3 — Ekstrak Handler Domain ke Custom Hooks (`src/hooks/`)
Urutan disarankan dari yang paling mandiri ke yang paling terhubung:
1. `src/hooks/useCorruptionAndJail.ts`
   - Pindahkan `handleCorruptionAuditResolve`, `handlePayKpkBribe`, `handleRefuseKpkBribe`, `handlePayJailBribe`, `handleLaunderBuyLuxury`, `handleLaunderBuyPerimeter`, `handleSkipLaundering`.
2. `src/hooks/usePropertyAndRent.ts`
   - Pindahkan `handleBuyProperty`, `handleUpgradeProperty`, `handleSellPropertyForRent`, `handleSellAllPropertiesForRent`, `handlePayRentFromCrisis`, `handleBankruptcyFromRentCrisis`, `handleUseSpecialCardForRent`, `handleConfirmManualRentPayment`, `handleUseSpecialCardForManualRent`.
3. `src/hooks/useCardEvents.ts`
   - Pindahkan `handleChooseCardOption` dan `handleConfirmDrawCardOutcome` (termasuk logika murni efek buff Konoha ke `src/engine/cardEffects.ts` bila memungkinkan agar bisa di-unit-test).
4. `src/hooks/usePoliticsAndTurn.ts`
   - Pindahkan `handleVetoLaw`, `handlePassLaw`, `handleEndTurn`, `advanceCycle`.
5. `src/hooks/useBoardMovement.ts`
   - Pindahkan `checkStressThreshold`, `handleRollDice`, `handleRollAnimationComplete`, `executePlayerMove`, `resolveLandingTile`.

### Fase 4 — Ekstrak Otomasi Bot AI (`src/hooks/useAiAutomation.ts`)
**Tujuan:** Memisahkan seluruh `useEffect` timer bot AI (`2816–2994`) dari UI utama.
- Pindahkan timer giliran AI, auto-pilih kartu dilema, auto-sidang parlemen, auto-pilih event Musibah/Takdir, dan watchdog anti-macet AI.
- Pastikan seluruh `clearTimeout` tetap dibersihkan pada cleanup `useEffect`.

### Fase 5 — Final Cleanup `src/App.tsx`
Target ukuran akhir `src/App.tsx`: **~200–350 baris** yang hanya berisi:
- Komposisi hooks (`usePersistenceAndMultiplayer`, `useBoardMovement`, `useAiAutomation`, dll.)
- Layout utama (`GameHeader`, `DrasticLawBanner`, `GameNoticesBanner`, `MacroIndicator`, `Board`, `PlayerHUD`, `CorruptionD3AreaChart`, `LiveStandingsCard`, `MobileActionDock`)
- Render `<GameModals />`

---

## 3. Aturan Kerja & Verifikasi

1. **Jangan pecah sambil mengubah perilaku fitur** — pisahkan *refactor* (memindahkan kode) dari *feature/bugfix* agar regresi mudah dilacak.
2. **Ekstrak fungsi murni ke `src/engine/` terlebih dahulu** bila ada kalkulasi baru, lalu tambahkan unit test di `src/engine/__tests__/`.
3. **Pertahankan konvensi proyek** sesuai [AGENTS.md](AGENTS.md):
   - Teks UI & log berbahasa Indonesia.
   - Format mata uang memakai `formatRupiah` / `formatRupiahShort` dari [src/utils/format.ts](src/utils/format.ts).
   - Jangan ubah blok `hmr` dan `watch` di [vite.config.ts](vite.config.ts).
4. **Wajib lolos verifikasi setelah setiap fase:**
   ```bash
   npm run lint
   npm test
   npm run build
   ```

## Jalur C — Backend, REST API, MongoDB, dan Akun

**Status: Koneksi MongoDB dan fallback tersedia; autentikasi akun serta kepemilikan Cloud Save sudah diterapkan.**

### Selesai

- Adapter `DatabaseStore` memakai MongoDB jika `MONGODB_URI` tersedia dan tetap berjalan dengan penyimpanan in-memory untuk pengembangan/offline.
- Koleksi `users` memakai indeks email unik. Kata sandi di-hash menggunakan scrypt dengan salt acak per akun.
- REST API menyediakan `POST /api/auth/register`, `POST /api/auth/login`, dan `GET /api/auth/me`. Login menghasilkan bearer token HMAC-SHA256 dengan masa berlaku 12 jam.
- Semua operasi `/api/saves` memerlukan token valid dan dibatasi ke `ownerId`; akun lain tidak dapat membaca, mengubah, atau menghapus simpanan tersebut.
- Halaman terpisah `/login` mendukung masuk/daftar, dan panel Simpanan Cloud menaut ke halaman tersebut. Token disimpan di memori tab agar halaman perlu login ulang setelah dimuat ulang.
- Endpoint login dibatasi 30 percobaan per alamat koneksi per 15 menit; pendaftaran dibatasi 10 percobaan per alamat per jam. Hitungan MongoDB atomik, dibagi antar-instance, serta kedaluwarsa lewat TTL index. Fallback memory tetap memberi batas per proses. Kunci penyimpanan adalah HMAC alamat koneksi; IP mentah tidak disimpan. Teruji integrasi lintas-instance pada `server/__tests__/api.test.ts`.
- Penggantian kata sandi terautentikasi (`POST /api/auth/change-password`) tersedia untuk memperbarui hash scrypt & salt akun.
- Kebijakan klaim simpanan lama tanpa `ownerId` (`POST /api/saves/:id/claim` & `DatabaseStore.claimLegacySave`) melarang klaim otomatis dan mewajibkan header `x-legacy-claim-secret` (`LEGACY_CLAIM_SECRET`) yang diverifikasi operator; simpanan yang sudah berpemilik tidak dapat diklaim ulang.
- Penulisan `POST /api/leaderboard` dilindungi autentikasi bearer token, validasi batas wajar skor (`0 <= netWorth <= 5 Miliar`, `0 <= cash <= netWorth`, `archetypeId` valid, `cycleRound 1..500`), serta rate limit per akun; pembacaan `GET /api/leaderboard` tetap publik.
- `AUTH_TOKEN_SECRET` wajib dikonfigurasi dan tidak boleh diekspos melalui variabel `VITE_*`. Fallback memory tetap mendukung alur auth untuk pengembangan, tetapi data hilang saat server restart.

### Berikutnya

1. Pertimbangkan verifikasi email dan pemulihan kata sandi berbasis SMTP apabila akun dipakai untuk data produksi jangka panjang.
2. Uji integrasi langsung terhadap instance MongoDB staging saat deployment.

### Konfigurasi deployment

- Wajib: `AUTH_TOKEN_SECRET` acak minimal 32 byte; contoh generator `openssl rand -base64 48`.
- Persistensi lintas restart: `MONGODB_URI` dan `MONGODB_DB_NAME` harus diisi.
- Jangan menyimpan secret di frontend atau commit nilai `.env` ke repositori.

---

## Jalur B — Pengembangan Gameplay

### Sasaran

Meningkatkan jumlah keputusan bermakna per giliran dan membuat strategi pemain terasa berbeda, tanpa mengganti fondasi papan, ekonomi, dan mode permainan yang sudah berjalan. Implementasi fitur baru harus tetap mengikuti batas engine/hook/UI di [AGENTS.md](AGENTS.md).

### Prioritas 1 — Kontrak dan Tujuan Putaran

**Status: Selesai — prototipe dasar diterapkan.**

Tambahkan sasaran publik berdurasi singkat yang memberi pemain alasan untuk merencanakan pembelian dan rute. Contoh: kuasai dua properti di pulau yang sama, kumpulkan pendapatan sewa tertentu, atau akhiri putaran dengan kas minimum. Tampilkan sasaran, progres, hadiah, dan sisa waktunya dengan jelas.

**Nilai gameplay:** memberi tujuan alternatif selain mengumpulkan properti sebanyak mungkin dan menciptakan keputusan yang relevan pada setiap putaran.

**Implementasi:** satu kontrak publik aktif untuk semua pemain, berganti setiap empat putaran. Tiga sasaran awal menguji kepemilikan properti satu pulau, pengaruh politik, dan simpanan kas. Progres tampil untuk seluruh pemain; hadiah Rp20 juta dan +8 pengaruh diberikan otomatis saat giliran berakhir, maksimal sekali per pemain per kontrak.

**Verifikasi:** log mencatat klaim, status klaim ikut tersimpan/tersinkron, dan logika target memiliki unit test. Lakukan playtest untuk menilai ambang serta besaran hadiah sebelum menambah sasaran.

### Prioritas 2 — Pilihan Strategis di Petak

**Status: Tahap beli/lewati selesai; prototipe percabangan rute tersedia untuk playtest.**

Saat mendarat pada properti netral, pemain dapat membeli atau mengakhiri giliran untuk melewatinya. Harga final setelah inflasi terlihat penuh di tombol desktop dan mobile; kekurangan kas ditampilkan sebelum pemain melewati kesempatan. Engine memvalidasi kelayakan dan menghasilkan perubahan saldo, kepemilikan, serta level petak sebagai satu transaksi murni. AI memakai harga dan validasi yang sama. Aksi beli hanya diproses setelah dadu dilempar dan pada giliran klien yang berhak di mode online. Pembelian dicatat di log permainan. Unit test engine mencakup harga, penolakan pembelian, dan hasil transaksi.

Opsi pembiayaan/penawaran belum dibuat. Langkah gameplay berikutnya adalah menguji satu percabangan rute berbiaya: rute langsung yang mahal dibanding rute biasa yang lebih panjang atau berisiko. Tampilkan tujuan, biaya, dan konsekuensi sebelum pemain memilih.

Gerbang Palu kini menawarkan tiga pilihan yang terlihat sebelum pemain memutuskan: jalur rakyat tanpa biaya (giliran berakhir), rute proyek empat tahap dengan potensi hasil dan risiko KPK, atau Jalur Ekspres Ordal seharga Rp35 juta yang langsung menuju DPR Senayan. Biaya, tujuan, serta konsekuensi waktu/risiko ditampilkan; kelayakan biaya divalidasi oleh engine. Pilihan ekspres membuka aksi parlemen pada giliran yang sama.

Nilai tarif dan tempo rute masih prototipe; lakukan playtest untuk menilai apakah Rp35 juta sepadan dengan lompatan empat tahap dan akses langsung ke Senayan sebelum menjadikannya balans final.

**Nilai gameplay:** mengubah hasil lemparan menjadi situasi yang perlu ditanggapi secara taktis.

**Selesai jika:** UI membedakan beli dan lewati; biaya tampil sebelum membeli; pilihan legal divalidasi di engine; AI dapat mengambil keputusan yang sah; aksi tercatat di log. Tahap ini belum selesai sampai percabangan rute atau opsi tindakan tambahan diputuskan dan diprototipekan.

### Prioritas 3 — Negosiasi Aset Antarpemain

**Status: Selesai — pratinjau valuasi, hasil akhir saldo/aset, serta counter-offer AI diterapkan.**

Alur trade di `src/engine/trade.ts` dan `TradeModal` kini menyediakan `summarizeTradeOffer` (valuasi pasar serta proyeksi kas dan jumlah aset kedua pihak sebelum menyetujui) dan `suggestAiCounterOffer` (penawaran balik kas otomatis saat AI menolak jika pengusul sanggup membayar). Transaksi tetap divalidasi ulang secara atomik di `applyTradeOffer` terhadap state terkini, dan pembatalan tidak mengubah state.

**Nilai gameplay:** menambah interaksi langsung, terutama ketika posisi bidak tidak mempertemukan pemain dengan aset lawan.

**Selesai jika:** semua aset/uang yang ditawarkan tervalidasi terhadap state terkini; transaksi atomik; penawaran batal atau kedaluwarsa tidak mengubah state; pemain dapat memahami hasil akhir sebelum menyetujui.

### Prioritas 4 — Keputusan Bertahap pada Rute Korupsi

**Status: Selesai — prototipe keputusan bertahap, paparan risiko, dan mitigasi diterapkan.**

Rute korupsi kini menampilkan paparan risiko (`kpkSuspicionLevel`, proyeksi radar, serta peluang OTT dadu 1-3 vs 1-4 di `#103`) di gerbang masuk maupun pada setiap tahap proyek (`#100` Pengadaan Fiktif APBD dan `#101` Kuota Impor Pangan). Di setiap tahap proyek, pemain dapat memilih **Lanjut Ambil Proyek**, **Ambil + Mitigasi Berkas** (biaya jelas `Rp 18.000.000`, maksimal 1x/tahap, menekan kenaikan radar KPK sebesar 15% jika kas tunai mencukupi), atau **Keluar Rute ke Portal Palu (`#20`)** tanpa tambahan risiko. Seluruh aturan validasi, kalkulasi paparan, dan pilihan AI diuji di unit test engine.

**Nilai gameplay:** menjadikan rute sebagai keputusan risiko yang direncanakan alih-alih kejutan yang baru terbaca setelah pemain masuk.

**Selesai jika:** pemain melihat konsekuensi utama sebelum mengambil keputusan; mitigasi punya biaya dan batas yang jelas; peluang audit tetap seimbang; aturan dapat diuji sebagai fungsi engine.

### Prioritas 5 — Peran Karakter yang Lebih Khas

**Status: Selesai — seluruh trait aktif di engine/hooks dan tampil lengkap di setup.**

Audit menemukan trait `jessica_jaksel` (Viral Power) dan pengali `stressResistance` / `kpkRiskMultiplier` belum terhubung ke logika gameplay, sementara `daud_politisi` baru memiliki pengaruh awal tinggi. Kini seluruh efek peran dipusatkan di `src/engine/characters.ts`:
- **Bambang UMR:** Ketahanan stres `0.75x` dan paparan KPK `0.8x` pada rute korupsi.
- **Pak Joko ASN:** Bonus gaji `+15%` serta kebal pungli/denda KTP di Kelurahan.
- **Jessica Jaksel:** *Viral Power* aktif (+5 pengaruh politik tiap mendarat di petak properti komersial) dengan risiko stres `1.2x`.
- **Daud Politisi:** *Lobi Senayan* memberi diskon kuorum RUU `25%` (terintegrasi di parlemen & AI) dengan risiko KPK `1.4x`.
- **Kevin Konglo:** Modal awal `Rp 180 Juta` dengan penalti gaji `-15%` dan paparan KPK `1.2x`.

Modal setup kini menampilkan deskripsi trait penuh beserta ringkasan stat (`Kas`, `Gaji`, `Stres`, `KPK`), dan seluruh efek tercakup unit test di `src/engine/__tests__/characters.test.ts`.

**Nilai gameplay:** memberi alasan untuk mencoba ulang dengan karakter dan strategi berbeda.

**Selesai jika:** setiap karakter punya keunggulan yang dapat dirasakan tanpa mendominasi; trait tampil dan dijelaskan di setup; efeknya tercakup dalam unit test atau skenario balans.

### Prioritas 6 — Kebijakan sebagai Agenda Politik

**Status: Selesai — durasi, dampak per pihak, validasi koalisi/duplikat, dan pengujian engine diterapkan.**

Setiap proposal RUU di `src/data/laws.ts` kini menyertakan durasi eksplisit (`Efek Instan` vs `3` atau `4` putaran) serta rincian dampak bagi **Pengusul**, **Koalisi**, dan **Lawan** yang tampil di `ParliamentModal` sebelum voting. Validasi kelayakan (`canPassLawProposal`, termasuk diskon lobi Daud Politisi dan pencegahan penumpukan kebijakan berdurasi aktif yang sama) serta resolusi veto (`resolveVetoInfluence`) dipusatkan di `src/engine/politics.ts` dan diuji di `src/engine/__tests__/politics.test.ts`. Kebijakan instan tidak lagi mengisi daftar `activeLaws` sebagai buff hantu.

**Nilai gameplay:** membuat pengaruh politik menjadi rencana jangka menengah dan sumber persaingan, bukan hanya sumber bonus.

**Selesai jika:** syarat serta durasi terlihat sebelum voting; dampak kebijakan dapat diprediksi; interaksi veto/koalisi tidak mengunci permainan; efek inti dicakup pengujian engine.

### Urutan Pengerjaan

1. Ukur dan tinjau mekanik yang sudah aktif: trade, karakter, parlemen, serta jalur korupsi.
2. Prototipe kontrak/tujuan putaran sebagai fitur gameplay baru pertama.
3. Iterasi pilihan tindakan pada petak; baru kemudian uji percabangan rute kecil.
4. Tingkatkan trade berdasarkan temuan penggunaan dan kebutuhan sesi multiplayer.
5. Perdalam risiko korupsi, karakter, dan kebijakan setelah data permainan menunjukkan titik yang kurang menarik atau terlalu kuat.

Urutan ini mengutamakan mekanik yang menambah keputusan secara langsung dan dapat diprototipekan tanpa merombak sistem ekonomi inti. Untuk setiap fitur, catat perubahan status, keputusan balans, dan hasil verifikasi di sini.
