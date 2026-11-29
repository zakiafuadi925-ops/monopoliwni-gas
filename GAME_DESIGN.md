# Dokumen Desain Game — Monopoli WNI Simulator

Dokumen ini merangkum permainan sebagaimana diterapkan di repositori saat ini. Dokumen ini ditujukan sebagai pegangan desain dan konteks bagi pengembangan berikutnya; ia bukan daftar fitur yang dijanjikan.

## Ringkasan

**Monopoli WNI Simulator** adalah permainan papan ekonomi-politik satiris untuk 2–4 pemain. Pemain bergerak di sekitar Indonesia, mengelola kas dan properti, menghadapi biaya hidup serta peristiwa nasional, dan memakai pengaruh politik untuk mengubah aturan. Pemain juga dapat mengambil jalan pintas di Rute Korupsi dengan imbalan uang dan risiko penindakan KPK.

Permainan menggabungkan pengelolaan aset, keputusan berisiko, kejutan berbasis kartu, dan persaingan langsung. Tema dan narasinya menyindir ketimpangan, birokrasi, ekonomi, serta politik Indonesia.

## Prinsip desain

- **Ekonomi yang terasa hidup:** inflasi memengaruhi nilai transaksi, sementara indikator makro dan berita mengubah keadaan permainan.
- **Keuntungan selalu punya harga:** pemain dapat mengejar aset dan kekuasaan, tetapi tagihan, stres, risiko hukum, dan kebangkrutan mengancam posisi mereka.
- **Politik sebagai alat bermain:** pengaruh dapat dipakai untuk meloloskan kebijakan, membentuk koalisi, atau menekan lawan.
- **Kejutan dengan pilihan:** kartu dan petak peristiwa menghadirkan konsekuensi atau pilihan tindakan, bukan hanya perpindahan di papan.
- **Satire yang ringkas:** nama, peristiwa, dan teks UI memakai humor ekonomi-politik Indonesia.

## Persiapan permainan

- Pilih 2, 3, atau 4 pemain.
- Setiap kursi pemain dapat diisi manusia atau AI. AI memiliki tingkat `SANTAI`, `AGRESIF`, atau `KORUPTOR`.
- Pilih mode **Survival** atau **Cepat**.
- Pilih karakter. Karakter menentukan modal awal, stres, pengaruh politik, bonus gaji, ketahanan stres, dan pengali risiko KPK.
- Semua pemain memulai di petak gajian dengan properti kosong. Setup menetapkan radar KPK awal sebesar 10%.

Karakter yang tersedia: Bambang UMR, Pak Joko ASN, Jessica Jaksel, Daud Politisi, dan Kevin Konglo. Keunggulan dan modal awalnya berbeda; detail angka berada di `src/data/characters.ts` agar dokumen ini tidak menduplikasi tabel balans yang dapat berubah.

## Kondisi akhir permainan

### Survival

Pemain yang bangkrut tersingkir. Saat tersisa satu pemain yang belum bangkrut, pemain tersebut menang sebagai penyintas terakhir.

### Cepat

Mode Cepat berakhir saat siklus mencapai batas 15 putaran. Pemenang ditentukan dari kekayaan bersih pemain yang masih bertahan: kas ditambah nilai properti yang disesuaikan inflasi dan nilai peningkatannya. Bila tak ada pemain tersisa, perhitungan memilih dari seluruh pemain.

## Putaran dan giliran

1. Pemain aktif melempar dua dadu dan bergerak. Pergerakan normal mengikuti jalur papan; jalur korupsi memiliki posisi khusus.
2. Petak tujuan diselesaikan: pemain dapat menerima gaji, membeli atau mengembangkan properti, membayar sewa/tagihan, mengambil kartu, atau menjalani interaksi petak khusus.
3. Beberapa interaksi membuka keputusan lanjutan, seperti memilih opsi kartu, membayar kewajiban, mengikuti audit, atau menyelesaikan urusan parlemen.
4. Pemain mengakhiri giliran setelah interaksi wajib selesai. Jika pemain sedang dipenjara, hitungan masa tahanannya berkurang pada akhir gilirannya.
5. Setelah giliran terakhir yang hidup dalam satu putaran, kalender dan siklus ekonomi maju. Hukum yang berlaku berkurang durasinya; pada pergantian bulan ekonomi dan peristiwa musiman dapat berubah.

Permainan menahan pergantian giliran selama dadu/pergerakan berlangsung atau masih ada krisis sewa maupun dialog peristiwa yang harus diselesaikan.

## Papan dan petak

Papan utama memiliki 28 petak perimeter (ID 0–27), mewakili kota dan lokasi di Jawa, Sumatra, Kalimantan, Sulawesi, Papua, serta lokasi nasional. Petak-petaknya mencakup:

- **Gajian UMR:** menerima gaji bulanan yang disesuaikan inflasi dan mengurangi stres.
- **Properti:** dapat dibeli, menghasilkan sewa saat pemain lain mendarat, serta ditingkatkan.
- **Musibah dan Takdir:** mengocok dadu untuk menentukan tingkat dampak; beberapa hasil memberi hadiah khusus atau memengaruhi ekonomi.
- **Dilema:** menawarkan pilihan dengan konsekuensi berbeda.
- **Tagihan dan birokrasi:** menarik biaya atau memicu pemeriksaan sesuai petak.
- **Sukamiskin:** berhubungan dengan penahanan.
- **Parlemen Senayan:** membuka interaksi politik dan kebijakan.
- **Portal Ordal:** akses ke Rute Korupsi.
- **Bansos dan hoki politik:** peluang lain untuk mengubah kas atau pengaruh.

Rute Korupsi terdiri atas petak ID 100–103: Pengadaan Fiktif, Kuota Impor, Pencucian Uang Mewah, dan Sidak KPK. Dua petak pertama memberi keuntungan tunai dengan konsekuensi politik/hukum; petak pencucian uang membuka interaksi aset mewah; petak audit memicu pemeriksaan. Detail hasil audit, suap, dan peluang tertangkap berada di hook korupsi dan dapat berubah terpisah dari dokumen ini.

## Ekonomi dan properti

- Uang tunai membayar pembelian, peningkatan, sewa, pajak, dan konsekuensi peristiwa.
- Harga serta sewa transaksi properti menyesuaikan faktor inflasi. Sewa juga dipengaruhi tingkat properti, hukum subsidi UMKM, dan buff tertentu.
- Properti dapat ditingkatkan hingga level 3. Peningkatan memperbesar sewa; level dan biaya dasarnya tersimpan pada data petak.
- Kekayaan bersih untuk Mode Cepat dihitung dari kas dan valuasi properti/peningkatan yang disesuaikan inflasi.
- Saat krisis sewa, properti dapat dilikuidasi bertahap untuk membayar utang. Harga jual darurat dihitung dari nilai aset dan inflasi dengan pengembalian 80% (batas minimum Rp100.000).
- Jika kewajiban tidak dapat dipenuhi, pemain dapat bangkrut. Asetnya dilepas kembali ke pasar.

## Tekanan, penjara, dan risiko hukum

Stres, pengaruh politik, dan kecurigaan KPK merupakan nilai pemain dengan rentang 0–100. Kartu, petak, karakter, dan kebijakan dapat mengubahnya. Ambang stres memicu penanganan otomatis di sistem permainan; bila biaya psikolog tidak dapat dibayar setelah aset yang tersedia tidak mencukupi, pemain bangkrut.

Penahanan dapat membuat pemain kehilangan giliran sesuai sisa masa tahanan. Jalur korupsi memberi uang atau pengaruh, tetapi meningkatkan risiko. Pemeriksaan KPK dapat berujung pada sanksi berat; beberapa interaksi menyediakan opsi suap. Aturan angka dan hasilnya ditentukan implementasi aktif di `src/hooks/useCorruptionAndJail.ts`.

## Politik dan kebijakan

Pengaruh politik digunakan dalam interaksi Senayan untuk mengajukan kebijakan. Proposal memiliki kebutuhan pengaruh, efek, dan durasi. Contoh efek yang tersedia mencakup penguatan/pelemahan pengawasan KPK, pajak kekayaan, subsidi sewa, pembebasan denda tertentu, bansos, serta kebijakan yang memerlukan koalisi. Koalisi dapat membuka proposal khusus dan menjadi sasaran veto atau respons pemain lain.

Daftar proposal aktif dan deskripsi efeknya ada di `src/data/laws.ts`; hasil penerapan berada di hook politik dan giliran.

## Kartu dan peristiwa

- **Kartu Dilema** menyajikan dua opsi yang umumnya menukar uang, stres, pengaruh, atau risiko.
- **Musibah/Takdir** memakai hasil dadu untuk memilih tingkat dampak. Dampaknya dapat berupa perubahan kas, stres, pengaruh, kecurigaan KPK, penyitaan, atau kartu/buff khusus.
- **Peristiwa musiman** berjalan ketika kalender memasuki bulan baru dan dapat memengaruhi pemain atau indikator makro.
- **Breaking news** dapat muncul selama permainan. Sumber narasinya dapat berupa AI atau template lokal; efek permainan diterapkan oleh sistem berita.
- **Buff Konoha** mengubah indikator makro atau memberi keuntungan tertentu sesuai kartu.

Konten kartu dan template berita berada di `src/data/`; resolusi efeknya berada di `src/hooks/` dan `src/engine/`.

## Ekonomi makro dan kalender

Kalender menampilkan minggu, bulan, dan tahun. Satu minggu setara dua putaran dan bulan berganti setiap delapan putaran. Pada pergantian bulan, inflasi, BI-Rate, dan kurs USD/IDR dapat berfluktuasi dalam batas yang ditentukan engine. Tren ekonomi ditandai Stabil, Naik, Bergejolak, atau Krisis. Peristiwa musiman dan berita dapat menambahkan dampak di luar perubahan rutin ini.

## AI, penyimpanan, dan multiplayer

AI dapat mengelola giliran, pembelian/peningkatan, dan keputusan permainan sesuai tingkat kesulitannya. Permainan mendukung sesi lokal, penyimpanan/resume, dan lobby multiplayer daring. Backend dapat memakai MongoDB atau penyimpanan in-memory; sesi lokal tetap dapat dimainkan ketika layanan backend tidak tersedia.

## Penyajian dan informasi pemain

Antarmuka menampilkan papan, pemain aktif, status kas/aset, indikator ekonomi, log kejadian, serta panel/modal untuk keputusan yang memerlukan tindakan. Pada layar kecil, aksi dan informasi pemain ditata agar tetap dapat dijangkau tanpa menghilangkan konteks papan. Seluruh istilah dan teks permainan menggunakan Bahasa Indonesia.

## Sumber implementasi

- Tipe state dan domain: `src/types/game.ts`
- Data petak: `src/data/tiles.ts`
- Data karakter: `src/data/characters.ts`
- Proposal kebijakan: `src/data/laws.ts`
- Kartu dan peristiwa: `src/data/cards.ts` serta modul terkait di `src/data/`
- Perhitungan ekonomi: `src/engine/economy.ts`
- Pergerakan dan resolusi petak: `src/hooks/useBoardMovement.ts`
- Giliran dan siklus makro: `src/hooks/usePoliticsAndTurn.ts`
- Korupsi dan penjara: `src/hooks/useCorruptionAndJail.ts`
- Setup dan kondisi awal: `src/components/SetupGameModal.tsx`, `src/hooks/useGameLifecycle.ts`
