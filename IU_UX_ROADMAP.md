# Roadmap UI/UX — Monopoli WNI Simulator

Dokumen ini merencanakan penyempurnaan antarmuka untuk desktop, tablet, dan mobile dalam satu sistem responsif. Istilah desktop mencakup penggunaan PC/laptop; keduanya tidak membutuhkan roadmap terpisah.

Roadmap ini berfokus pada hierarki informasi, pemanfaatan ruang, keterbacaan, dan kemudahan aksi. Perubahan mekanik permainan dicatat di [ROADMAP.md](ROADMAP.md), sedangkan aturan permainan ada di [GAME_DESIGN.md](GAME_DESIGN.md).

## Prinsip UI/UX

- **Papan tetap menjadi pusat permainan.** Panel pendukung tidak boleh mengalahkan ruang papan atau menutupi bidak dan petak penting.
- **Aksi giliran mudah ditemukan.** Lempar dadu, beli/lewati properti, bayar kewajiban, dan akhiri giliran harus jelas serta mudah dijangkau.
- **Informasi padat, bukan bertumpuk.** Ringkasan cukup tampil di layar utama; detail panjang dibuka saat dibutuhkan.
- **Satu sistem untuk semua ukuran layar.** Komponen dan istilah konsisten, dengan susunan yang menyesuaikan lebar layar.
- **Keterbacaan dan aksesibilitas.** Teks, kontras, fokus keyboard, label kontrol, dan area sentuh tetap layak pada berbagai perangkat.

## Kondisi saat ini

Berikut fondasi yang sudah tersedia di komponen aktif. Status ini mencatat keberadaan implementasi, bukan hasil audit visual lengkap di seluruh ukuran layar.

- **Desktop:** area permainan memakai papan pada kolom utama, indikator makro di atas, HUD giliran dan panel sekunder di sidebar.
- **Mobile:** `MobileGameWorkspace` memisahkan papan, HUD, klasemen, dan ekonomi ke tab; `MobileActionDock` menempatkan aksi utama dekat jempol.
- **Log:** papan menampilkan beberapa log terbaru dan `GameLogsModal` menyediakan riwayat yang lebih lengkap.
- **Komponen informasi:** tersedia banner notifikasi, indikator makro, radar KPK, klasemen, serta panel/modal untuk detail.
- Tampilan papan memakai satu papan utama 8×8; pilihan tampilan alternatif telah dihapus agar ruang dan kontrol papan lebih sederhana.

Referensi implementasi: `src/components/GameContent.tsx`, `src/components/MobileGameWorkspace.tsx`, `src/components/MobileActionDock.tsx`, `src/components/Board.tsx`, dan `src/components/GameLogsModal.tsx`.

## Prioritas pengerjaan

### 1. Rapikan hierarki desktop dan cegah panel menumpuk

**Status: Selesai untuk viewport sasaran awal.**

Tinjau ulang komposisi layar desktop pada ukuran 1280×720, 1440×900, dan 1920×1080. Jaga papan sebagai area terbesar; kelompokkan informasi sekunder di sidebar dengan tinggi yang terkendali. Pastikan HUD giliran, panel radar/klasemen, indikator makro, notifikasi, dan log tidak memaksa pengguna menggulir tanpa kebutuhan.

Untuk log, pertahankan ringkasan beberapa kejadian terbaru di layar utama dan pindahkan penelusuran panjang ke modal log. Cegah beberapa daftar log atau panel aktivitas tampil sekaligus dengan isi yang sama.

**Perubahan dan hasil inspeksi:**

- Panel kontrak dipindahkan ke tab sidebar desktop agar tidak menambah satu baris panel di atas papan. Di mobile, kontrak tetap tersedia di area kerja utama.
- Grafik intelijen pada sidebar memakai mode ringkas: kontrol metrik dan rincian pemain tampil saat grafik diperbesar. Grafik tetap dapat diperluas untuk analisis lengkap.
- Papan menyesuaikan tinggi viewport pendek: batas ukurannya turun pada desktop dengan tinggi layar maksimal 760 piksel.
- Pada 1280×720, 1440×900, dan 1920×1080, dokumen mengisi tinggi viewport tanpa scroll vertikal maupun horizontal. `Warta Papan` tetap menjadi ringkasan log di papan; riwayat penuh tersedia melalui modal.

**Kriteria selesai:**

- Papan dan aksi giliran terlihat tanpa tumpang-tindih pada tiga resolusi sasaran.
- Sidebar tidak memotong konten penting; panel sekunder dapat diganti atau dibuka saat diperlukan.
- Ringkasan log tidak menggandakan riwayat penuh.
- Tidak ada scrollbar horizontal pada viewport sasaran.

### 2. Selesaikan alur satu layar mobile

**Status: Perapian awal selesai; validasi alur penuh masih berjalan.**

Uji tab papan, HUD, klasemen, dan ekonomi bersama dock aksi tetap. Periksa apakah dock menutupi konten, apakah informasi status yang dibutuhkan pemain tersedia pada tab yang tepat, serta apakah perpindahan tab mempertahankan konteks giliran.

Pemeriksaan terbaru pada 360×800, 390×844, dan 430×932 menemukan tidak ada overflow horizontal. Kartu kontrak mobile dipadatkan dengan progres pemain yang bisa dibuka saat diperlukan; tinggi ringkasnya sekitar 142 px. Tab ekonomi tetap menampilkan kontrol metrik dan filter pemain. Dock aksi tetap berada di bawah layar dengan tinggi 88 px. Logbook diuji pada 360×800, 390×844, serta lanskap 600×360 dan 800×360: judul ringkas tampil di ponsel, footer tetap di dalam modal, dan daftar log mendapat area gulir. Fixture visual tiga notifikasi dengan nama dan isi panjang diuji di 360×800 serta 600×360; tumpukan tetap di atas dock, dan pada lanskap pendek dapat digulir tanpa overflow horizontal. Dalam sesi gameplay, Warta Kilat muncul alami dan diperiksa pada potret 360×800 serta lanskap 600×360; tombol lanjut tetap terlihat. Pergantian ke Februari pada Putaran #9 juga memunculkan notifikasi bulan. Overlay logbook dan warta kilat memakai inset area aman pada viewport sempit. Notifikasi dengan nama pemain panjang belum dipicu langsung dari gameplay, dan perangkat bertakik fisik masih perlu playtest.

Verifikasi browser 2 Desember 2026: workspace permainan diperiksa pada 360×800, 390×844, 600×360, 800×360, 900×768, dan 1023×768; tidak ada overflow horizontal, dan dock aksi berada di bawah viewport (88 px; 59 px pada 900×768). Pada 1024×768 layout beralih ke desktop tanpa dock mobile. Emulasi reduced-motion aktif pada viewport kecil dan lanskap. Perangkat fisik/takik dan nama notifikasi panjang tetap perlu playtest.

Uji alur tab 2 Desember 2026 pada 390×844 mencakup Papan → Giliran → Klasemen → Ekonomi. Isi tab berganti tanpa mengubah pemain aktif, dock tetap di bawah layar, dan tidak ada overflow horizontal. Tab mendukung Panah Kiri/Kanan dengan fokus dan pilihan mengikuti tab baru serta Home/End untuk menuju tab pertama/terakhir. Hasil ini belum mencakup sesi sentuh pada perangkat fisik.

Verifikasi browser 11 Desember 2026 pada 360×800, 390×844, 600×360, dan 900×768: dock tetap di bawah viewport setinggi 97 px, tanpa overflow horizontal; tombol Statistik dan aksi utama masing-masing 44×44 px atau lebih. Pada 1024×768, layout desktop aktif tanpa dock mobile. Emulasi sentuh aktif dan `prefers-reduced-motion: reduce` terdeteksi pada semua ukuran; durasi animasi dekoratif yang diperiksa menjadi 0,00001 detik. Pemeriksaan accessibility tree mobile menemukan tujuh tombol bernama dan tidak menemukan tombol tanpa nama. Ini pemeriksaan browser, belum mencakup sentuhan fisik atau pembaca layar.

Utamakan aksi giliran di dock dan gunakan ruang aman perangkat (`safe-area-inset`). Jangan memaksakan seluruh informasi muat tanpa scroll jika akibatnya teks atau kontrol menjadi terlalu kecil; informasi sekunder dapat berada di tab atau panel gulir.

Tuas geser pembayaran sewa menghitung jarak gerak dari lebar track dan ukuran gagang. Interaksi mouse dan sentuh disatukan dengan Pointer Events dan pointer capture agar drag tetap terlacak saat pointer keluar dari gagang; pembatalan pointer mengembalikan tuas ke posisi awal. Uji browser langsung pada 360×800, 390×844, dan 430×932 berhasil menggeser tuas hingga lunas, mengumumkan status pembayaran, dan memanggil konfirmasi tanpa overflow horizontal. Emulasi `prefers-reduced-motion` aktif sepanjang uji. Uji sentuh pada perangkat fisik tetap diperlukan.

**Kriteria selesai:**

- Pada lebar 360, 390, dan 430 piksel, tombol utama tidak tertutup dock atau area sistem.
- Kontrol sentuh memiliki area tekan yang memadai dan labelnya tidak terpotong.
- Papan tetap dapat dibaca dan digerakkan tanpa scroll horizontal halaman.
- Modal panjang dapat digulir dan tetap menyediakan cara menutup yang jelas.

### 3. Buat respons tablet konsisten

**Status: Perapian awal selesai; uji interaksi di perangkat masih diperlukan.**

Periksa breakpoint di rentang sekitar 768–1100 piksel. Tentukan kapan layout beralih dari workspace mobile ke layout desktop. Hindari keadaan peralihan dengan papan terlalu kecil, sidebar terlalu sempit, atau aksi yang berpindah mendadak.

Pada 768×1024 dan 820×1180 (potret), workspace mobile mempertahankan papan lebar sekitar 717–772 px. Pada lanskap 900×768 dan 1023×768, papan sebelumnya mengikuti lebar layar dan memaksa halaman lebih panjang; kini lebar area papan dibatasi menjadi 65% tinggi viewport dan dipusatkan. Padding bawah diperkuat di rentang tablet agar dock aksi tetap punya ruang saat halaman digulir. Di 1024×768 layout beralih ke desktop dengan papan sekitar 538 px dan sidebar. Semua ukuran tidak menunjukkan overflow horizontal. Perubahan orientasi dan titik breakpoint sudah diperiksa pada browser; uji sentuh dan sesi permainan di tablet fisik/emulator belum dilakukan.

Verifikasi browser 2 Desember 2026: pada 900×768 dan 1023×768 lanskap, workspace bertab dan dock tampil tanpa overflow horizontal; pada 1024×768 layout desktop aktif dan papan berukuran sekitar 538 px. Uji browser desktop 1440×900 tidak menunjukkan overflow horizontal maupun vertikal. Uji sentuh di tablet fisik/emulator tetap diperlukan.

Perubahan orientasi/breakpoint diuji pada sesi yang sama: tab Ekonomi aktif di 900×768, lalu viewport berpindah ke 1023×768 dan 1024×768 sebelum kembali ke 900×768. Tab Ekonomi, putaran, dan pemain aktif tetap terjaga; pada 1024×768 layout desktop tampil dengan papan 538×538 px. Tidak ditemukan overflow horizontal.

**Kriteria selesai:**

- Peralihan tab, dock, papan, dan sidebar terasa konsisten pada orientasi potret maupun lanskap.
- Tidak ada elemen yang terjepit pada lebar breakpoint.
- Perubahan orientasi tidak menghilangkan status permainan atau aksi yang sedang berlangsung.

### 4. Samakan pola komponen dan aksesibilitas

**Status: Fondasi fokus dan 21 dialog/drawer sudah diperbaiki; dock mobile memenuhi target 44×44 px; audit fisik dan pembaca layar masih berjalan.**

Rapikan pola judul panel, badge status, tombol utama/sekunder, jarak, dan pesan kosong. Pastikan kontrol interaktif memiliki label yang jelas, urutan fokus masuk akal, fokus keyboard terlihat, dan status tidak disampaikan lewat warna saja.

Pemeriksaan browser menemukan semua kontrol yang tampak memiliki nama. Tombol ikon statistik dan suara di header mobile memakai label aksesibel; menu, toggle makro, dan kebijakan drastis menyatakan status buka/tutup. Fokus keyboard mendapat outline global. Dialog aktif memakai nama yang tertaut ke judul, pengelolaan fokus awal, penahanan Tab, dan perilaku Escape sesuai jenis aksi. Indikator radar, stres, dan politik dapat dibuka dengan Enter/Spasi. Pada dock mobile, stres ≥80% dan radar KPK ≥60% memiliki label Siaga/Radar tinggi selain perubahan warna. Lighthouse menemukan beberapa lencana pemain dengan kontras kurang; lencana kini memakai teks kontras tinggi pada permukaan gelap, status bangkrut tetap terbaca, dan angka peringkat memakai warna teks yang lebih jelas. Selector karakter di setup diberi label. Progress bar vitals dikembalikan ke semantik dekoratif (sebelumnya keliru terbaca sebagai dialog). Teks redup `text-slate-500/600` dinaikkan ke `text-slate-400`; pada permukaan `slate-900` rasio kontras naik dari 3,75:1 menjadi 6,96:1.

Verifikasi browser 29 November 2026: Lighthouse Accessibility **100/100** pada desktop 1440×900 dan mobile 390×844; tidak ada temuan aksesibilitas pada kedua snapshot. Setup diuji pada 390×844, fokus awal jatuh ke tombol tutup dan Escape menutupnya. Drawer statistik diuji dengan Tab terbalik: fokus tetap di dalam drawer, dan Escape menutup serta mengembalikan fokus. Indikator stres diuji dengan Enter: dialog bernama terbuka dan fokus awal masuk ke tombol tutup; Escape menutupnya. Audit masih menemukan tiga item non-aksesibilitas: `robots.txt`, `llms.txt`, dan manifest ARD; tidak termasuk cakupan UI permainan ini. Pengujian visual untuk permukaan warna lain, pembaca layar, dan perangkat fisik masih diperlukan.

Dukungan `prefers-reduced-motion` ditambahkan setelah audit tersebut: animasi dekoratif dan transisi CSS dipersingkat, getaran panel krisis dimatikan, serta bidak tidak lagi membesar, memantul, atau meluncur saat preferensi pengurangan gerak aktif. Modal pembayaran sewa dan layar akhir melewati confetti; pembayaran juga langsung menampilkan jumlah akhir tanpa hitung bertahap atau uang terbang saat pengurangan gerak aktif. Tuas geser pembayaran mendukung Enter/Spasi, dan status transfer diumumkan melalui live region. Hasil akhir lemparan dadu, kartu peristiwa, serta sidak KPK kini diumumkan melalui live region setelah animasi selesai, tanpa membaca setiap angka sementara. Pada preferensi pengurangan gerak, animasi acak dadu utama, kartu peristiwa, sidak KPK, dan debat parlemen dilewati sambil mempertahankan hasil acak serta umpan balik hasil. Notifikasi eliminasi, biaya psikolog, pergantian bulan, dan giliran pemain online memakai live region sesuai tingkat urgensinya; tombol penutup menyebut jenis notifikasi dan memiliki area sentuh 44×44 px. Uji emulasi browser untuk perilaku ini masih perlu dilakukan.

Emulasi browser 2 Desember 2026 mengaktifkan `prefers-reduced-motion: reduce` pada potret 360×800/390×844 serta lanskap 600×360/800×360. Lighthouse Accessibility pada mobile 390×844 mendapat 100/100 tanpa temuan aksesibilitas; tiga kegagalan audit lain adalah robots.txt, llms.txt, dan manifest ARD di luar UI permainan. Modal setup diperiksa pada 360×800: konten internal bergulir, tombol footer dapat dijangkau, Escape menutup dialog. Uji perangkat fisik dan pembaca layar masih diperlukan.

**Kriteria selesai:**

- Semua tombol ikon memiliki nama aksesibel atau tooltip yang membantu.
- Modal mengelola fokus dan dapat ditutup dengan pola yang konsisten.
- Teks penting terbaca dengan kontras memadai di tema gelap.
- Status aktif, terkunci, berhasil, dan berbahaya memiliki penanda teks selain warna.

### 5. Verifikasi visual sebelum menutup pekerjaan

**Status: Berlaku untuk setiap tahap UI.**

Untuk perubahan layout, verifikasi setidaknya satu ukuran desktop, satu tablet, dan satu mobile. Tinjau keadaan normal dan keadaan padat: notifikasi tampil, log bertambah, modal terbuka, giliran AI, krisis pembayaran, serta nama atau nilai panjang.

Catat resolusi, keadaan permainan, temuan, dan perubahan yang dilakukan. Pastikan pembaruan UI tidak mengubah perhitungan aturan permainan.

## Urutan kerja

1. Audit ulang komposisi desktop dan log yang tampak bertumpuk.
2. Perbaiki hierarki desktop serta kepadatan panel tanpa mengubah mekanik.
3. Uji dock dan tab pada mobile dengan area aman perangkat.
4. Atur breakpoint tablet berdasarkan hasil inspeksi nyata.
5. Audit konsistensi kontrol, aksesibilitas, dan tampilan modal.

## Catatan status

Perbarui status setiap tahap setelah implementasi dan pemeriksaan visual benar-benar dilakukan. Jangan tandai selesai hanya karena komponen sudah tersedia di kode; hasilnya harus diperiksa pada ukuran layar dan keadaan permainan yang disebutkan di atas.
