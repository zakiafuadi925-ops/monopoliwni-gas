# Roadmap Pengembangan Monopoli WNI Simulator

Dokumen ini mencatat jalur modularisasi teknis, backend, dan pengembangan gameplay. Status fitur gameplay di bagian bawah adalah usulan yang belum dikerjakan kecuali ditandai selesai. Perbarui statusnya saat implementasi benar-benar masuk.

Rencana khusus antarmuka lintas perangkat: [IU_UX_ROADMAP.md](IU_UX_ROADMAP.md).

## Jalur A — Modularisasi Kode

**Status: Selesai.** `src/App.tsx` kini hanya menjadi root wrapper `GameProvider` dan `GameContent` (15 baris). Konstanta, modal, lifecycle permainan, domain giliran, persistensi/multiplayer, serta otomasi AI sudah dipisahkan ke modul masing-masing.

### Struktur utama saat ini

- **State global:** `src/context/GameContext.tsx`.
- **Aturan murni:** `src/engine/` mencakup ekonomi, politik, AI, trade, event musiman, narasi, persistensi, cloud API, dan multiplayer.
- **Lifecycle dan aksi giliran:** `src/hooks/useGameLifecycle.ts`, `useBoardMovement.ts`, `usePropertyAndRent.ts`, `useCardEvents.ts`, `useCorruptionAndJail.ts`, `usePoliticsAndTurn.ts`.
- **Efek penyimpanan dan jaringan:** `src/hooks/usePersistenceAndMultiplayer.ts`.
- **Otomasi bot:** `src/hooks/useAiAutomation.ts`.
- **UI dan modal:** `src/components/GameContent.tsx`, `GameModals.tsx`, shell desktop, dan workspace mobile.
- **Konstanta aset:** `src/constants/gameAssets.ts`.

Perubahan selanjutnya tetap mengikuti batas engine/hook/UI di [AGENTS.md](AGENTS.md). Jika `GameContent.tsx` atau hook kembali membesar, pecah berdasarkan tanggung jawab tanpa mengubah perilaku permainan dalam refactor yang sama.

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

**Status: Selesai — implementasi dan skenario UI browser tervalidasi; tarif Rp15 juta dipertahankan.**

Tambahkan sasaran publik berdurasi singkat yang memberi pemain alasan untuk merencanakan pembelian dan rute. Contoh: kuasai dua properti di pulau yang sama, kumpulkan pendapatan sewa tertentu, atau akhiri putaran dengan kas minimum. Tampilkan sasaran, progres, hadiah, dan sisa waktunya dengan jelas.

**Nilai gameplay:** memberi tujuan alternatif selain mengumpulkan properti sebanyak mungkin dan menciptakan keputusan yang relevan pada setiap putaran.

**Implementasi:** satu kontrak publik aktif untuk semua pemain, berganti setiap empat putaran. Tiga sasaran awal menguji kepemilikan properti satu pulau, pengaruh politik, dan simpanan kas. Progres tampil untuk seluruh pemain; hadiah Rp20 juta dan +8 pengaruh diberikan otomatis saat giliran berakhir, maksimal sekali per pemain per kontrak.

**Verifikasi:** log mencatat klaim, status klaim ikut tersimpan/tersinkron, dan logika target memiliki unit test. Lakukan playtest untuk menilai ambang serta besaran hadiah sebelum menambah sasaran.

### Prioritas 2 — Pilihan Strategis di Petak

**Status: Selesai — beli/lewati dan percabangan rute Gerbang Palu (`Rp 15 Jt`) tervalidasi.**

Saat mendarat pada properti netral, pemain dapat membeli atau mengakhiri giliran untuk melewatinya. Harga final setelah inflasi terlihat penuh di tombol desktop dan mobile; kekurangan kas ditampilkan sebelum pemain melewati kesempatan. Engine memvalidasi kelayakan dan menghasilkan perubahan saldo, kepemilikan, serta level petak sebagai satu transaksi murni. AI memakai harga dan validasi yang sama. Aksi beli hanya diproses setelah dadu dilempar dan pada giliran klien yang berhak di mode online. Pembelian dicatat di log permainan. Unit test engine mencakup harga, penolakan pembelian, dan hasil transaksi.

Gerbang Palu kini menawarkan tiga pilihan yang terlihat sebelum pemain memutuskan: jalur rakyat tanpa biaya (giliran berakhir), rute proyek empat tahap dengan potensi hasil dan risiko KPK, atau Jalur Ekspres Ordal seharga Rp15 juta yang langsung menuju DPR Senayan. Tarif diturunkan dari Rp35 juta setelah playtest menyimpulkan harga awal tidak sepadan. Biaya, tujuan, serta konsekuensi waktu/risiko ditampilkan; kelayakan biaya divalidasi oleh engine. Pilihan ekspres membuka aksi parlemen pada giliran yang sama.

**Pemeriksaan skenario berbasis engine, 6 Desember 2026:** transaksi ekspres mengurangi kas Rp15 juta, memindahkan pemain dari Gerbang Palu (#20) ke DPR Senayan (#21), dan membuka parlemen pada giliran yang sama. Dibandingkan rute proyek, pemain melewatkan potensi +Rp105 juta dan +20 pengaruh politik dari dua tahap proyek, sekaligus menghindari tambahan paparan KPK. Peluang OTT bergantung pada level radar akhir: 50% pada radar maksimal 50 dan 67% di atas 50. Pengujian `src/engine/__tests__/routes.test.ts` lulus (6/6), termasuk biaya, tujuan, kas kurang, dan pemain bangkrut.

Playtest langsung menyimpulkan tarif Rp35 juta tidak sepadan. Tarif saat ini diturunkan menjadi Rp15 juta: cukup terjangkau bagi karakter bermodal kecil (`Rp 60 Jt` = 25% kas) untuk langsung mengakses DPR Senayan saat memiliki kuorum (`>= 35` politik), namun dampaknya pada pilihan dan tempo permainan masih perlu dinilai.

**Skenario UI browser terarah, 10 Desember 2026:** pada sesi tiga pemain, pemain pertama dengan kas Rp60 juta dan pengaruh 5 melihat tarif, tujuan, serta radar OTT 50%. Setelah memilih ekspres, kas menjadi Rp45 juta, posisi pindah ke #21, dan sidang terbuka pada giliran yang sama; seluruh RUU tidak memenuhi kuorum dan dapat ditutup sebelum mengakhiri giliran. Pada sesi baru dengan Daud Politisi (kas awal Rp100 juta, pengaruh 35), ekspres menyisakan Rp85 juta dan membuka empat proposal yang memenuhi kuorum setelah diskon Lobi Senayan. RUU Dana Aspirasi Dapil berhasil disahkan pada giliran itu juga, menaikkan kas menjadi Rp130 juta. Lemparan dadu dikendalikan untuk mencapai portal; ini uji alur browser, bukan sesi preferensi dengan kelompok pemain manusia.

**Keputusan balans:** pertahankan tarif Rp15 juta. Biayanya 25% dari kas awal Rp60 juta ketika pengaruh politik belum cukup sehingga pilihan tidak otomatis; untuk Daud, biayanya 15% dari modal dan membuka agenda parlemen yang dapat dipakai. Bandingkan lagi jika sesi multiplayer menunjukkan ekspres selalu dipilih atau selalu dihindari.

**Nilai gameplay:** mengubah hasil lemparan menjadi situasi yang perlu ditanggapi secara taktis.

**Selesai jika:** UI membedakan beli dan lewati; biaya tampil sebelum membeli; pilihan legal divalidasi di engine; AI dapat mengambil keputusan yang sah; aksi tercatat di log. Implementasi dan validasi engine selesai; balans tarif Rp15 juta tetap perlu playtest sebelum prioritas ditutup.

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

### Prioritas 7 — Kartel Properti Satu Pulau

**Status: Implementasi dan uji engine selesai; skenario likuiditas/upgrade sudah dihitung, balans final menunggu playtest pemain.**

Pemilik yang menguasai semua properti pada pulau yang sama menerima bonus sewa `2x`. Pengali bonus dari Kartel, RUU UMKM (`1.35x`), dan Konoha Boom (`1.25x`) dibatasi maksimal `2.75x` (`MAX_COMBINED_RENT_MULTIPLIER`) di `src/engine/economy.ts`; batas ini tidak mencakup pengali level properti. Pada level 3, pengali level `3.25x` masih berlaku terpisah, sehingga tumpukan maksimal setara `8.9375x` sewa dasar sebelum inflasi. Rincian petak menampilkan progres kendali pulau, syarat bonus, dan sewa setelah bonus; modal pembayaran sewa mencantumkan pengali kebijakan/kartel.

**Nilai gameplay:** memberi insentif untuk mengejar satu set pulau dan membuka keputusan baru antara membeli properti yang tersebar atau mengunci satu kawasan untuk menaikkan pendapatan sewa.

**Verifikasi:** uji engine `src/engine/__tests__/economy.test.ts` memastikan full-set menggandakan sewa `2x`, satu properti belum dimiliki meniadakan bonus, dan tumpukan Kartel + RUU + Konoha Boom tertahan di `2.75x`.

**Simulasi skenario engine, 11 Desember 2026:** set Jawa berisi empat properti dengan harga dasar total Rp365 juta. Pada inflasi 10%, tanpa RUU/buff tambahan, sewa level 1 dengan Kartel adalah Rp57,75–103,95 juta (tanpa bonus Kartel: Rp28,875–51,975 juta); level 3 dengan Kartel menjadi Rp107,25–193,05 juta. Pemain dengan kas Rp60 juta tanpa aset tidak mampu membayar sewa DKI Rp103,95 juta. Jika memiliki satu properti Medan level 1, likuidasi menjualnya seharga Rp68,64 juta; pemain bertahan dan tersisa Rp24,69 juta setelah membayar sewa, tetapi kehilangan seluruh sertifikat Medan. Jadi mekanisme likuidasi memberi jalan bertahan dengan biaya kehilangan aset.

Upgrade dari level 1 ke 2 menambah sewa per pendaratan sebesar Rp24,75–44,55 juta di kelompok Jawa, dibanding biaya upgrade Rp35–60 juta. Secara hitungan statis, biaya satu level terbayar setelah sekitar 1,35–1,41 pendaratan pada petak yang sama. Hasil ini menunjukkan Kartel membuat upgrade sangat menguntungkan dan sewa level 1 dapat menghabiskan likuiditas; perlu diamati di sesi pemain sebelum mengubah bonus `2x`.

### Urutan Pengerjaan

1. Lanjutkan validasi UI/UX pada perangkat fisik dan pembaca layar sesuai daftar terbuka di [IU_UX_ROADMAP.md](IU_UX_ROADMAP.md).
2. Playtest Kartel Properti Satu Pulau dengan beberapa pemain; ukur apakah kehilangan satu aset saat likuidasi terasa sebagai konsekuensi yang bisa dipulihkan dan apakah payback upgrade 1,35–1,41 pendaratan terlalu cepat sebelum menetapkan balans final.

Untuk setiap fitur atau playtest, catat keputusan balans, hasil sesi, serta perubahan status di sini. Catatan verifikasi perangkat tetap berada di roadmap UI/UX.
