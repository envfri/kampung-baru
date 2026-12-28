# Changelog

Semua perubahan BUPI. Versi mengikuti [semver](https://semver.org/lang/id/): fitur baru menaikkan MINOR, perbaikan menaikkan PATCH; 1.0.0 untuk peluncuran publik.

> Berkas ini dibuat dari `packages/shared/src/changelog.ts` dengan `npm run changelog`. Jangan diedit langsung.

## 0.55.0 · 2026-12-28 · Pesanan Warga & resep rahasia

_Penjaga toko kini menitip pesanan masakan tiap hari. Antar pesanannya untuk koin lebih, makin akrab dengan mereka, dengarkan cerita kampung, dan pelajari resep rahasianya._

### Baru

- Pesanan Warga: tiap hari tiga penjaga toko menitip pesanan masakan di tab Pesanan (panel Kedai-ku). Antar masakannya dari Tas untuk bayaran 30% di atas harga kedai dan sedikit XP. Pesanan baru datang tiap pukul 06.00 WIB. _(pemain)_
- Belum punya masakannya? Ketuk "Masak dulu" dan resepnya langsung disorot di Dapur. Pesanan juga bisa diantar langsung di toko penjaganya. _(pemain)_
- Keakraban: tiap pesanan terantar membuatmu makin dekat dengan warga itu, dari Tetangga jadi Kenal (3 pesanan), Akrab (8), lalu Sahabat (15). Tiap tahap membuka satu cerita tentang mereka dan kampung, dengan hadiah koin di tahap Kenal dan Mutiara di tahap Sahabat. _(pemain)_
- Resep rahasia: saat Akrab, tiap warga mengajarkan satu masakan yang tidak ada di tempat lain: Serabi Jagung Kuah Kinca (Bu Serabi), Nasi Liwet (Pak Jati), Puding Stroberi (Mbak Benang), Es Mutiara Melati (Nyai Mutiara), Jus Sehat Wortel Tomat (Mbok Jamu), dan Nasi Bungkus (Pak Tukang). Bisa dimakan pet dan dijual di kedai dengan untung lebih baik. _(pemain)_
- 4 lencana baru: Kurir Kampung, Andalan Warga, Pewaris Resep, dan Sahabat Sekampung. _(pemain)_

### Perubahan

- Panel Kedai-ku kini punya empat tab: Kedai, Dapur, Pesanan, dan Resep (Buku Resep). Tombol Kedai di rumah bertitik merah saat ada pesanan yang belum kamu lihat hari itu. _(pemain)_
- Admin: Pengaturan › pesanan (jumlah pesanan per hari, persen bayaran, XP, ambang keakraban, hadiah tahap). Item › Makanan › Resep punya pilihan "Resep rahasia milik" seorang penjaga toko, jadi resep rahasia baru bisa ditambah tanpa rilis. Pengumuman "Baru: Pesanan Warga & resep rahasia" dipasang sekali saat paket terpasang (10 hari, bisa diubah/dihapus); tujuan tombol pengumuman baru: Lihat pesanan warga.
- Teknis: shared warga.ts (enam warga, pesanan harian yang tetap per pemain & hari kedai, tahap keakraban) & art-warga.ts (6 ikon); migrasi 039_pesanan.sql (pesanan, warga_akrab); lib/pesanan.ts; rute GET /api/pesanan & POST /api/pesanan/antar; /api/me kedai.pesanan; /api/kedai mengirim resep rahasia yang terbuka; paket konten 33 (seed-warga.ts, pack_warga33): 6 masakan & 4 lencana, harga kedai ≈ 1,45 × nilai bahan + 12; peristiwa tugas pesanan & warga_akrab. Nama & rupa penjaga toko kini dari satu daftar bersama. Uji baru: pesanan.test.ts, warga-art.test.ts, e2e-pesanan.

## 0.54.0 · 2026-12-28 · Dapur & Kedai-ku

_Masak hasil kebun dan ikan jadi 22 masakan Nusantara, lalu jual di gerobak depan rumahmu. Warga membeli juga saat kamu pergi, dan gerobakmu bisa naik jadi kedai._

### Baru

- Dapur: masak 22 masakan Nusantara dari hasil kebun, ikan kolam, dan bahan dasar dari Pasar, mulai Tumis Kangkung dan Jagung Rebus sampai Kolak Labu, Pindang Ikan, dan Tumpeng Kampung. Bahannya diambil dari Tas dan masakannya langsung jadi; bisa beberapa porsi sekaligus. Resep ikan menerima ikan apa saja dari tingkat yang sama. _(pemain)_
- Kedai-ku: gerobak di pekaranganmu. Taruh masakan di rak, lalu warga membeli satu porsi tiap 10 menit, juga saat kamu tidak membuka game. Uangnya menumpuk di laci; ketuk Ambil untuk memasukkannya ke dompet. Pembeli per hari terbatas dan datang lagi tiap pukul 06.00 WIB. _(pemain)_
- Kedai naik tingkat dari jumlah porsi terjual (30, 100, 250, 500): rak bertambah dari 3 sampai 6, isi rak dari 4 sampai 8 porsi, pembeli dari 16 sampai 32 orang sehari, dan resep baru terbuka di tiap tingkat. Gerobak Dorong berubah jadi Gerobak Beratap di tingkat 3 dan Kedai Kecil di tingkat 5. _(pemain)_
- Jajan di kedai teman: saat berkunjung, ketuk Jajan untuk membeli satu porsi per kedai per hari. Masakannya masuk Tas-mu, temanmu mendapat koin dan tip. _(pemain)_
- Masakanmu juga bisa dimakan pet, dengan rasa kenyang dan ceria yang lebih besar daripada jajanan Pasar. _(pemain)_
- Bahan dasar baru di Pasar Pagi: Beras, Telur Ayam, Tepung Terigu, Santan Kelapa, Gula Aren, dan Bumbu Dapur. _(pemain)_
- Buku Resep mencatat masakan yang pernah kamu masak, dan ada 6 lencana baru: Juru Masak, Koki Andalan, Buka Lapak, Juragan Kedai, Langganan Setia, dan Punya Kedai Sendiri. _(pemain)_
- Notifikasi saat kedaimu kehabisan stok dan saat teman jajan di kedaimu. Dapur & Kedai-ku terbuka mulai pet Lv 3. _(pemain)_

### Perubahan

- Admin: Pengaturan › kedai (level buka, jeda pembeli, ambang tingkat, rak / isi rak / pembeli per tingkat, jajan & tip, XP masak). Item › Makanan punya isian Resep Dapur (bahan per baris, harga jual di kedai, tingkat kedai), jadi masakan baru bisa ditambah tanpa rilis. Pusat notifikasi: "Kedai-ku kehabisan stok" & "Teman jajan di kedaimu". Pengumuman "Baru: Dapur & Kedai-ku!" dipasang sekali saat paket terpasang (14 hari, bisa diubah/dihapus); tujuan tombol pengumuman baru: Buka Kedai-ku.
- Teknis: shared dapur.ts (resep, kelompok ikan, simulasi pembeli deterministik dengan batas harian & hari kedai 06.00 WIB) & art-dapur.ts (28 ikon, gerobak 3 tahap); migrasi 038_kedai.sql (kedai, resep_log, kedai_jajan); lib/kedai.ts & routes/kedai.ts (/api/kedai, /api/dapur/masak, /api/kedai/stok|tarik|ambil|of/:id|jajan); paket konten 32 (seed-dapur.ts, pack_dapur32): 28 item & 6 lencana; peristiwa tugas masak, kedai_jual, kedai_naik, jajan; pekerja latar mengirim notifikasi stok habis. Harga kedai ≈ 1,3 × nilai bahan + 12; harga jual kembali di Pasar selalu di bawah nilai bahan. Uji baru: dapur.test.ts, dapur-art.test.ts, e2e-kedai. Uji Panen Buah tidak lagi gagal acak.

Commit: [`35a6548`](https://github.com/envfri/kampung-baru/commit/35a6548), [`ebb0f1d`](https://github.com/envfri/kampung-baru/commit/ebb0f1d)

## 0.53.0 · 2026-12-28 · Rumah Besar: 6 ruangan & 88 barang koin baru

_Enam ruangan baru yang dibeli dengan koin, puluhan perabot untuk teras, taman, ruang makan, ruang belajar, ruang olahraga dan garasi, serta 16 pakaian baru di Butik. Rumahmu kini bisa sampai 18 ruangan._

### Baru

- Enam ruangan baru di Toko Bangunan, semuanya dibeli dengan koin: Teras Depan (500), Ruang Belajar (650), Ruang Makan (800), Ruang Olahraga (950), Garasi & Bengkel (1.200), dan Taman Belakang (1.500). Tiap ruangan datang dengan lantai khususnya (ruangan dalam juga dengan dinding khusus) dan satu perabot bonus. Rumah kini bisa sampai 18 ruangan. _(pemain)_
- Teras & taman (Toko Bangunan): 25 perabot baru, di antaranya Ayunan Sofa Kanopi, Lincak Bambu, Kursi Rotan Teras, Gazebo Joglo, Kolam Koi Air Terjun, Panggangan Bata, Api Unggun, Kursi Malas Kayu, dan aneka pot tanaman. _(pemain)_
- Ruang makan & ruang belajar (Toko Mebel): 24 perabot baru, di antaranya Meja Makan Bundar Putar, Lemari Makan Kasa, Bufet Jati, Tudung Saji Anyaman, Rak Buku Tinggi Bertangga, Meja Komputer, Bola Dunia Berdiri, Papan Tulis Beroda, dan Meja Sains Mini. _(pemain)_
- Ruang olahraga & garasi: 23 perabot baru. Di Toko Mebel ada Sepeda Statis Pro, Samsak Berdiri, Bangku Angkat Beban, Trampolin Mini, dan Podium Juara; di Toko Bangunan ada Skuter Klasik, Sepeda Onthel, Meja Kerja Bengkel, Lemari Perkakas Beroda, dan Rak Helm. _(pemain)_
- Butik Benang: 16 pakaian koin baru. Tiga padu-padan lengkap, yaitu Senam Pagi (Jaket Training, Ikat Kepala Senam, Handuk Leher, Barbel Mini), Montir Cilik (Wearpack Montir, Topi Montir, Kacamata Bengkel, Kunci Inggris), dan Kutu Buku (Kardigan, Kacamata Baca, Tudung Buku, Setumpuk Buku), plus Topi Anyaman Pandan, Celemek Berkebun, Serbet Makan, dan Gembor Mini. _(pemain)_
- Lebih dari 60 perabot baru bisa dipakai pet: berayun di ayunan sofa, ngaso di gazebo, bakar jagung, memberi makan koi, membaca di rak buku, memutar bola dunia, gowes sepeda statis, meninju samsak, sampai naik skuter. _(pemain)_
- Barang besar untuk ditabung: sebelumnya perabot koin termahal 240 koin, kini ada Skuter Klasik (1.500), Kolam Koi Air Terjun (1.200), Gazebo Joglo (900), dan beberapa perabot 300–450 koin. _(pemain)_

### Perubahan

- Atur denah lebih rapi untuk rumah besar: di layar HP, label nama ruangan tidak lagi saling menutupi. Ruangan lain bisa dipilih lewat deretan nama di kartu Atur denah atau dengan memperbesar tampilan. _(pemain)_
- Admin: batas rumah bawaan naik 12 → 18 ruangan (Pengaturan › house.maxRooms; angka yang sudah Anda ubah sendiri tidak disentuh). Pengumuman "Rumah makin besar: 6 ruangan baru!" dengan tombol Ke Toko Bangunan dipasang sekali saat paket terpasang dan tampil 14 hari (bisa diubah/dihapus). Tujuan tombol pengumuman baru: Toko Bangunan, Toko Mebel, Butik. Semua harga ruangan & barang bisa diubah di menu Item.
- Teknis: paket konten 28 (seed-rumah-luar, pack_rumahluar28), 29 (seed-rumah-dalam, pack_rumahdalam29), 30 (seed-rumah-hobi, pack_rumahhobi30), 31 (seed-busana, pack_busana31): 108 item (6 ruangan, 88 barang koin yang dijual, 14 barang khusus ruangan) dan 62 aktivitas mebel; gambar di art-rumah-luar/-dalam/-hobi & art-busana. Migrasi 037_rumah_18_ruangan.sql. Ikon ruangan luar bertema memakai registerRoomLooks. seedKabarRilis (pengumuman rilis sekali, setelah barangnya ada). Uji baru: rumah-luar/-dalam/-hobi, busana, rumah-besar (gabungan); e2e-rumah-luar/-dalam/-hobi, e2e-busana. Uji Kolam Pancing & e2e kamar mandi 2 tidak lagi bergantung tanggal/promo.

Commit: [`14e9278`](https://github.com/envfri/kampung-baru/commit/14e9278), [`fe7750c`](https://github.com/envfri/kampung-baru/commit/fe7750c)

## 0.52.0 · 2026-12-18 · Kampung Berhias Natal & Tahun Baru

_Pohon kado kini ada di ruanganmu, Kabar kampung punya tombol langsung ke tujuan, dua set Mutiara baru, pakaian rajut & pesta, dan suasana Natal–Tahun Baru di seluruh kampung._

### Baru

- Pohon kado di dalam rumah: selama Natal, pohon cemara dengan kado dari teman berdiri di sudut ruangan yang sedang kamu lihat. Ketuk pohonnya untuk melihat & membuka kado; saat berkunjung, ketuk pohon teman untuk menaruh kado. Sudah punya Pohon Cemara Hias atau Pohon Cemara Besar? Kadonya ditumpuk di depan pohonmu sendiri. _(pemain)_
- Set Natal Hangat di Toko Mutiara: Pohon Cemara Besar, Sofa Rajut, Meja Kue Natal (ambil Kue Putri Salju 2× sehari), Karpet Rajut Kepingan Salju, Lentera Salju, dan Dinding Kepingan Salju. Pasang 3 barangnya untuk suasana salju turun pelan & lampu kelap-kelip. _(pemain)_
- Set Malam Tahun Baru di Toko Mutiara: Jam Hitung Mundur, Meja Pesta, Rangkaian Balon Emas, Bola Disko Kampung, Tirai Lampu Bintang, dan Lantai Konfeti Emas. Pasang 3 barangnya untuk kembang api kecil & kertas warna-warni di ruanganmu. _(pemain)_
- Pakaian baru di Butik Benang: Kupluk Pompom Salju & Sweter Kepingan Salju (padu-padan Rajut Salju), Topi Kerucut Rumbai & Kacamata Kembang Api (Pesta Kembang Api). Di Pasar Pagi ada Kue Putri Salju. _(pemain)_
- Kabar kampung: kabar kini punya tombol yang langsung membawamu ke tujuannya (Toko Mutiara, kado, alun-alun, dan lainnya), dan tombol Kabar diberi titik saat ada kabar baru. Jadwal kabar akhir tahun sudah disiapkan sampai Tahun Baru. _(pemain)_
- Pengingat: notifikasi saat kado di bawah pohonmu sudah bisa dibuka (25 Desember pukul 06.00 WIB), dan 20 menit sebelum Hitung Mundur 2027 di alun-alun dimulai. _(pemain)_
- Suasana musim: penjaga toko memakai kupluk & syal saat Natal dan topi pesta saat Tahun Baru dengan sapaan musiman, pet sesekali berceloteh tentang Natal & tahun baru, lampu kecil menghiasi menu bawah, dan halaman depan ikut berhias. _(pemain)_

### Perubahan

- Admin: Pengumuman punya Tujuan tombol (pilihan tujuan dalam game) & Teks tombol, dan waktu berhenti harus sesudah waktu mulai; 6 pengumuman akhir tahun terjadwal dipasang sekali (bisa diubah/dihapus). Pusat notifikasi: "Kado di bawah pohon bisa dibuka" & "Pengingat Hitung Mundur Tahun Baru". Pengaturan › speech: celetukan natal, jelangtahun, tahunbaru.
- Teknis: migrasi 036_kabar.sql (announcements.url/cta); seed-kabar.ts (pack_kabar_2026, hanya bila tanggal belum lewat); pengingat akhirReminders di pekerja latar (sekali per kunci di settings); /api/config.musim; shared kabar.ts, musim.ts; paket konten 27 (seed-musim.ts, pack_musim27, art-musim.ts): 17 barang, 2 set premium bersuasana, 9 aktivitas mebel. Uji baru: kabar.test.ts, musim.test.ts, e2e-musim; e2e Natal & Sahabat tidak lagi bergantung tanggal (promo & label Baru).

### Perbaikan

- Hitung mundur kado tidak lagi menampilkan "23 jam 60 mnt". _(pemain)_

Commit: [`1af5786`](https://github.com/envfri/kampung-baru/commit/1af5786)

## 0.51.0 · 2026-12-11 · Natal di Kampung & Malam Tahun Baru

_Kampung berhias lampu dan salju tipis untuk Natal, kado di bawah pohon teman, Kalender Kado harian, dan hitung mundur bersama menuju 2027 di alun-alun._

### Baru

- Event Natal di Kampung (20–27 Desember): lampu kelap-kelip dan salju tipis di seluruh kampung, pohon cemara berhias menggantikan air mancur alun-alun, dan koin ×1,2. Kumpulkan Kado dari kirim hadiah, berkunjung, hadiah harian, Main Bareng, dan Kuis Harian untuk Syal Rajut Natal, Pohon Cemara Hias, Toples Nastar, dan 5 Mutiara. _(pemain)_
- Kado di Bawah Pohon: saat berkunjung ke rumah teman (20 Desember – 25 Desember pukul 06.00 WIB), taruh satu barang dari tasmu sebagai kado terbungkus di bawah pohon cemaranya. Temanmu melihat tumpukan kado dan pengirimnya, tetapi baru bisa membukanya mulai 25 Desember pukul 06.00 WIB. Satu kado per teman, paling banyak 5 kado sehari. _(pemain)_
- Kalender Kado (20–31 Desember): satu kotak hadiah per hari di panel Event. Kotak ke-7 dan ke-12 berisi hadiah lebih besar, kotak terakhir ada 2 Mutiara. Kotak hari yang terlewat tetap tertutup, jadi jangan lupa buka tiap hari. _(pemain)_
- Event Malam Tahun Baru (28 Desember – 3 Januari): kembang api di langit kampung, koin ×1,25, gerobak Jagung Bakar di alun-alun, dan tiup terompet bareng semua yang ada di alun-alun. Hadiah event baru: Terompet Kertas. _(pemain)_
- Hitung Mundur 2027 di alun-alun: layar hitung mundur muncul pukul 23.55 WIB tanggal 31 Desember, lalu pesta kembang api besar. Yang hadir di alun-alun tepat pukul 00.00 dapat lencana Saksi Kembang Api 2027 (+2 Mutiara) dan pet jadi ceria. _(pemain)_
- Lencana baru: Pemberi Kado (taruh 5 kado di rumah teman) dan Rajin Buka Kalender (buka 7 kotak Kalender Kado). _(pemain)_

### Perubahan

- Admin: Pengaturan › Kado di Bawah Pohon, Kalender Kado (hadiah tiap kotak & barang tambahan), dan Hitung Mundur Tahun Baru, dengan waktu WIB format TTTT-BB-HH JJ:MM. Pengaturan berisi teks kini diedit di kotak teks biasa. Event natal-2026 & tahunbaru-2026 ada di menu Event (tanggal, poin, hadiah bisa diubah); template Natal baru, sumber poin baru Selesaikan Main Bareng & Selesaikan Kuis Harian; notifikasi baru "Dapat kado di bawah pohon".
- Teknis: paket konten 26 (seed-akhirtahun.ts, pack_akhirtahun): 4 barang hadiah, 2 event, 3 lencana; migrasi 035_akhirtahun.sql (gifts.kind/season, kalender_claims, countdown_witness); GET/POST /api/kado, /api/kado/:id/open, /api/kalender, /api/kalender/buka; aksi alun-alun terompet & jajan; saksi hitung mundur dicek server dari kehadiran di alun-alun. Shared akhirtahun.ts & art-akhirtahun.ts; dekorasi event natal. Uji baru: akhirtahun.test.ts, e2e-akhirtahun.

Commit: [`a01d8d3`](https://github.com/envfri/kampung-baru/commit/a01d8d3), [`226480e`](https://github.com/envfri/kampung-baru/commit/226480e)

## 0.50.0 · 2026-12-11 · Ajak Teman Baru & Promo Akhir Tahun

_Ajak teman baru main BUPI dan dapat +5 Mutiara untuk tiap teman, plus diskon barang Mutiara sepanjang Desember._

### Baru

- Ajak Teman Baru (12–31 Desember): bagikan kode atau link undanganmu dari menu Teman. Untuk tiap teman BARU yang daftar lewat kodemu, kamu dapat +5 Mutiara setelah pet-nya Lv 3 dan ia main di 2 hari berbeda. Paling banyak 10 teman berhadiah (50 Mutiara). _(pemain)_
- Teman yang datang lewat undangan langsung dapat hadiah sambutan 150 koin + Topi Pesta Emas. Kode bisa dipakai lewat link atau diketik di menu Teman paling lambat 7 hari setelah daftar. _(pemain)_
- Kartu "Ajak Teman Baru" di menu Teman: lihat siapa saja yang bergabung lewat undanganmu, syarat yang masih kurang (misalnya "Lv 2/3 · main 1/2 hari"), dan Mutiara yang sudah kamu dapat. Ada notifikasi saat teman bergabung dan saat hadiah masuk. _(pemain)_
- Promo Mutiara akhir tahun: Promo 12.12 diskon 30% (12 Desember), Diskon Akhir Tahun 20% (13–31 Desember), serta Flash Malam Natal (24–25 Desember) dan Flash Malam Tahun Baru (31 Desember) diskon 30% untuk barang set premium. Barang Edisi Spesial tidak ikut diskon. _(pemain)_
- Selama promo, Toko Mutiara menampilkan spanduk dengan sisa waktu, harga coret di tiap barang, dan lencana diskon di atas Toko Mutiara di peta. Harga paket set memakai yang lebih murah: diskon paket atau diskon promo. _(pemain)_

### Perubahan

- Admin: menu baru Promo Mutiara untuk menjadwalkan promo (nama, mulai & berakhir WIB, persen 1–90, cakupan semua barang / barang set / barang pilihan, Edisi ikut atau tidak) dengan pratinjau harga, menonaktifkan satu promo, atau mematikan semua promo sekaligus.
- Admin: menu baru Ajak Teman berisi daftar undangan (teman baru ← pengundang, progres syarat, status), ringkasan Mutiara yang dibayar, pengundang teratas, ekspor CSV, dan tombol Bayar / Batalkan untuk undangan yang ditahan. Lebih dari 2 teman baru dari jaringan internet yang sama untuk satu pengundang ditahan dulu untuk diperiksa (lencana di menu).
- Teknis: shared promo.ts (pearlPrice, setPrice, cleanPromos) & undang.ts; Pengaturan › promo dan › undang (bawaan mati/kosong; jadwal akhir tahun dipasang sekali oleh seed-promo.ts, pack_promo_2026, tidak di database uji); migrasi 034_undang.sql; GET /api/undang, /api/admin/undang; pekerja latar membayar undangan; susulan undangan sejak 12 Desember dari data pertemanan (sekali). Katalog publik kini membawa premium, promo, undang. Uji baru: undang.test.ts, e2e-undang.

### Keamanan

- Ajak Teman: hanya akun yang dibuat dalam masa program; pemain lama yang saling menambah teman tidak dihitung; satu pengundang per akun; batas hadiah dijaga dengan kunci per pengundang; akun yang diblokir dibatalkan otomatis; alamat IP tidak disimpan (hanya sidik jaringan ter-hash). Harga promo dihitung di server dan pembelian ditolak bila harga di layar sudah berubah.

Commit: [`9ede63f`](https://github.com/envfri/kampung-baru/commit/9ede63f)

## 0.49.0 · 2026-11-27 · Cerdas Cermat Kampung

_Asah otak bersama Pak Kancil: kuis harian 10 soal, cerdas cermat bareng teman dengan lonceng, dan tantang teman menjawab soal yang sama._

### Baru

- Cerdas Cermat Kampung bersama Pak Kancil: buka kartu Kuis di Balai Main. Ada 400 soal dari 8 kategori (Budaya Nusantara, Makanan Khas, Geografi Indonesia, Alam & Hewan, Sains, Bahasa & Peribahasa, Matematika, Sejarah & Pahlawan), dari mudah sampai sulit, dan semuanya sudah diperiksa kebenarannya. _(pemain)_
- Kuis Harian: 10 soal sehari, 15 detik per soal. Bentuk soalnya beragam: pilihan ganda, benar atau salah, tebak gambar (hewan, rumah adat, alat musik Nusantara), urutkan, cocokkan pasangan, lengkapi peribahasa, dan berhitung. Setelah menjawab, Pak Kancil memberi penjelasan "Tahukah kamu?". _(pemain)_
- Hadiah kuis: koin dan XP untuk tiap jawaban benar, bonus bila semua benar, dan bonus beruntun di hari ke-3 dan ke-7 (hari ke-7 dapat Mutiara). Ada papan peringkat mingguan bersama teman-temanmu. _(pemain)_
- Cerdas Cermat Bareng untuk 2–4 pemain, di rumah teman (menu Main bareng) atau di Panggung alun-alun. Yang pertama menjawab benar membunyikan lonceng dan dapat 3 poin, jawaban benar lainnya 2 poin. Pemenang naik podium. _(pemain)_
- Tantang Teman: kamu dan temanmu menjawab 5 soal yang sama. Yang lebih banyak benar menang; kalau seri, yang lebih cepat menang. Tantangan juga bisa dibuat dari menu Duel. _(pemain)_
- Lencana baru Si Pintar untuk tiap kategori dan Juara Cerdas Cermat, serta tugas harian "Jawab Kuis Harian". Ada tombol "Laporkan soal" bila kamu menemukan soal yang keliru. _(pemain)_

### Perubahan

- Admin: menu baru Kuis untuk mencari dan menyaring soal, melihat statistik (berapa persen yang menjawab benar), soal yang ditandai otomatis (benar < 25 % setelah ≥ 30 jawaban, atau ≥ 3 laporan terbuka), menambah dan mengubah soal dengan pemeriksaan langsung dan pratinjau, serta kotak laporan pemain. Semua angka (jumlah soal, waktu, hadiah, poin, batas harian) diatur di Pengaturan › kuis.
- Teknis: paket konten 25 (seed-kuis.ts, pack_kuis) dengan sinkron soal baru dari kuis-soal.json; migrasi 033_kuis.sql; game bareng "kuis"; Tantang Teman memakai tabel duel (game kuis). Uji baru: kuis.test.ts, e2e-kuis.

### Perbaikan

- Spasi sebelum tanda "·" di beberapa keterangan tidak lagi hilang, misalnya hadiah main bareng ("+30 koin · +6 XP") dan catatan energi di Kolam Pancing. _(pemain)_

### Keamanan

- Kunci jawaban kuis hanya ada di server. Waktu menjawab dihitung server (toleransi jaringan graceSec), tiap soal hanya bisa dijawab sekali, dan batas koin harian dijaga dalam satu transaksi.

Commit: [`59a3d1d`](https://github.com/envfri/kampung-baru/commit/59a3d1d)

## 0.48.0 · 2026-11-27 · Sahabat Edisi Natal

_Sambut Natal bersama dua sahabat besar edisi terbatas: Beruang Es yang ditemani butiran salju dan Rusa Kutup dengan lampu kerlap-kerlip di tanduknya._

### Baru

- Sahabat Edisi Natal: Beruang Es dan Rusa Kutup, masing-masing 25 Mutiara. Ukurannya lebih besar dari sahabat lain dan mereka ikut menemani pet-mu ke mana pun: di rumah, ke rumah teman, keliling kampung, ke alun-alun, dan ikut terfoto di Jepret. _(pemain)_
- Beruang Es: butiran salju menari di sekitarnya, jejak kakinya berkilau es, dan sesekali napasnya berembun. Triknya meluncur di perut sambil mendorong bola salju. _(pemain)_
- Rusa Kutup: tanduknya berhias lampu kerlap-kerlip, kalungnya berlonceng emas, dan langkahnya meninggalkan kilau emas. Triknya melompat tinggi dengan lengkung bintang. _(pemain)_
- Saat sudah Akrab, Beruang Es berbaring menjadi bantal di samping pet-mu yang tidur, dan Rusa Kutup berdiri menemani pet-mu dengan lampu tanduk yang menyala lembut. _(pemain)_
- Edisi terbatas: dijual di Toko Mutiara (tab Edisi Spesial) dan Pondok Sahabat sampai 6 Januari 2027. Yang sudah diadopsi tetap menemanimu selamanya. Album Sahabat punya bagian Edisi Natal tersendiri. _(pemain)_

### Perubahan

- Admin: masa jual Edisi Natal diatur di Item & harga › Mulai / Berhenti dijual (item sahabat-beruang & sahabat-rusa); nama edisi di pita kartu bisa diubah. Pembelian di luar masa jual ditolak server dengan pesan yang menyebut tanggalnya. Oleh-oleh keduanya diatur di Sahabat Mungil › gifts.
- Teknis: paket konten 24 (seed-natal.ts, pack_natal), tanpa migrasi baru; aturan pose istirahat sahabat besar (buddyRestPose), efek ringan berbasis CSS transform/opacity yang berhenti saat Kurangi animasi. Uji baru: natal.test.ts, e2e-natal.

### Perbaikan

- Trik sahabat kini selalu tampil sampai selesai, juga saat sahabat sedang berjalan. _(pemain)_

Commit: [`7f8f304`](https://github.com/envfri/kampung-baru/commit/7f8f304)

## 0.47.1 · 2026-11-23 · Jalan setapak ke Pondok Sahabat

_Pondok Sahabat kini punya jalan setapak dari jalan utama kampung, jadi pet-mu tidak lagi berjalan menembus rumput._

### Perubahan

- Teknis: renderMap menggambar jalan setapak otomatis untuk tempat yang letaknya jauh di belakang deretan toko (y < 140), menyatu dengan jalan utama. Uji: sahabat.test.ts.

### Perbaikan

- Peta kampung: ada jalan setapak dari jalan utama ke Pondok Sahabat, lewat celah antara Toko Mutiara dan Balai Main. Pet-mu dan sahabatnya berjalan di atas jalan setapak itu. _(pemain)_

Commit: [`6e36432`](https://github.com/envfri/kampung-baru/commit/6e36432)

## 0.47.0 · 2026-11-23 · Sahabat Mungil

_Pet-mu kini punya teman kecil yang ikut ke mana pun: di rumah, ke rumah teman, keliling kampung, ke alun-alun, sampai ikut terfoto di Jepret._

### Baru

- Sahabat Mungil: hewan kecil yang menemani pet-mu ke mana pun. Ia ikut berjalan di rumah, saat berkunjung ke rumah teman, di peta kampung, di alun-alun, dan ikut terfoto di Jepret. Teman-temanmu juga bisa melihatnya. _(pemain)_
- Sahabat pertama gratis: seekor anak ayam menunggu di dekat rumahmu. Ketuk dia, lalu beri nama sendiri. Nama sahabat bisa diganti kapan saja. _(pemain)_
- Sembilan sahabat untuk dikumpulkan. Umang-umang (rumah kerangnya bisa diganti warna) dan Anak Bebek diadopsi dengan koin. Kelinci Mini, Hamster Pipi Tembam, dan Landak Mini dibeli dengan Mutiara. Kura-kura kadang ikut tersangkut di Kolam Pancing. Burung Pipit datang sendiri ke Tempat Minum Burung atau Sangkar Burung di halamanmu, dan Kunang-kunang muncul di halaman pada malam hari (19.00–04.00). _(pemain)_
- Pondok Sahabat di peta kampung: adopsi sahabat, beli Camilan Sahabat, dan buka Album Sahabat. Sahabat yang belum kamu punya tampil sebagai bayangan, lengkap dengan petunjuk cara mendapatkannya. _(pemain)_
- Satu sahabat menemani pet-mu, sisanya beristirahat di rumah, dekat Kurungan Ayam, Sangkar Burung, atau Kolam Ikan bila kamu punya. Ketuk sahabat untuk mengajaknya main. Atur sahabatmu di Tas › Sahabat Mungil. _(pemain)_
- Keakraban naik setiap kali kamu memberi camilan, mengajak main, dan pergi bersama. Saat sudah Akrab, sahabat punya trik dan duduk di kepala pet-mu ketika pet duduk atau tidur. Sahabat Sejati mendapat kalung emas dan tampil di kartu profil. Sahabat tidak pernah sakit, kabur, atau mati. _(pemain)_
- Oleh-oleh harian: sekali sehari sahabatmu membawa temuan kecil, misalnya koin, bibit, bunga, atau Kerang Hias. Kerang Hias bisa dijual di Pasar Pagi. _(pemain)_
- Tugas harian "Beri makan sahabat", serta lencana Kawan Satwa (3, 6, dan 9 sahabat) dan Sahabat Sejati. _(pemain)_

### Perubahan

- Admin: bagian pengaturan "Sahabat Mungil" (buka/tutup, poin keakraban, batas Akrab & Sahabat Sejati, peluang kura-kura, jam kunang-kunang, sahabat istirahat yang tampil, daftar oleh-oleh). Harga sahabat & Camilan Sahabat diatur di Item & harga (jenis barang baru Sahabat), Pondok Sahabat di Lokasi. Reset peluncuran juga menghapus sahabat.
- Teknis: paket konten 23 (seed-sahabat.ts, pack_sahabat), migrasi 032 (tabel pet_buddies, satu sahabat aktif per pemain), lib/sahabat.ts & routes/sahabat.ts, art-sahabat.ts; batas harian, peluang, jam malam, pembelian & oleh-oleh dicek di server dalam transaksi. Uji baru: sahabat.test.ts, e2e-sahabat; npm run sahabat-sheet membuat lembar kontak gambar.

Commit: [`a78eb3d`](https://github.com/envfri/kampung-baru/commit/a78eb3d)

## 0.46.0 · 2026-11-23 · Kamar mandi baru & enam ruangan Mutiara

_Dua belas barang kamar mandi baru di Mebel Jati, dua bak mandi istimewa, dan enam ruangan baru di Toko Mutiara, masing-masing lengkap dengan dinding, lantai, dan mebel khasnya._

### Baru

- Barang kamar mandi baru di Mebel Jati: Bak Mandi Keramik & Gayung (mandi gayung), Shower & Tirai Ikan, Pengering Bulu, Mesin Gelembung Sabun, Rak Mainan Mandi, Ember Rendam Kaki, Rak Sabun & Sampo, Lampu Ubur-ubur, Keranjang Cucian Rotan, Pot Lidah Mertua, plus Dinding Ubin Perahu Layar dan Lantai Batu Kali Kecil. _(pemain)_
- Gerakan baru saat mandi: pet diguyur gayung, mandi di bawah shower, dan bulunya mengembang saat dikeringkan. _(pemain)_
- Di Toko Mutiara: Bak Mandi Kaki Kucing yang penuh busa, dan Pancuran Gajah yang belalainya menyemburkan air ke pet-mu. _(pemain)_
- Enam ruangan baru di Toko Mutiara: Ruang Main Anak, Rumah Pohon, Studio Karaoke, Rumah Kaca Anggrek, Pemandian Air Panas, dan Ruang Akuarium. Setiap ruangan sudah termasuk dinding & lantai khusus serta mebel khasnya (Kolam Bola, Ayunan Ban, Mesin Karaoke, Rak Anggrek, Kolam Air Panas, Sofa Kerang). Bonusnya juga masuk Tas, jadi bisa dipasang lagi kapan saja. _(pemain)_

### Perubahan

- Rumah kini bisa punya sampai 12 ruangan, jadi semua jenis ruangan bisa kamu miliki sekaligus. Nama ruangan di Atur denah diringkas bila saling menutupi. _(pemain)_
- Admin: house.maxRooms bawaan 12 (nilai tersimpan 6 dinaikkan otomatis; angka lain tidak disentuh). Barang ruangan punya kolom "Barang bonus" (maks 8, tidak boleh ruangan). Mebel khas, dinding & lantai khusus tidak dijual dan tidak bisa dijual kembali.
- Teknis: paket konten 22 (seed-mandi2.ts, pack_mandi2), migrasi 031, art-mandi2.ts, animasi gayung/shower/kering, bonus ruangan diberikan dalam transaksi pembelian. Uji baru: mandi2.test.ts, e2e-mandi2. Rumah 12 ruangan terisi penuh terasa berat di HP kelas bawah; batas bisa diturunkan dari admin.

### Perbaikan

- Di setiap toko, barang baru kini tampil paling atas. Toko Mutiara hanya langsung membuka tab Edisi Spesial bila edisi itulah barang terbarunya, jadi barang dan ruangan yang lebih baru tidak lagi tersembunyi. _(pemain)_

Commit: [`8ab1906`](https://github.com/envfri/kampung-baru/commit/8ab1906)

## 0.45.2 · 2026-11-21 · Tantangan duel bisa dibatalkan

_Teman yang ditantang duel tidak datang? Batalkan sendiri kapan saja, atau tantangan batal otomatis setelah 6 jam._

### Baru

- Tombol Batalkan tantangan di ruang duel dan di daftar Duel Teman, juga setelah kamu main duluan. Ketuk dua kali supaya tidak terpencet. Teman yang ditantang tetap bisa Tolak. _(pemain)_

### Perubahan

- Riwayat duel menjelaskan duel yang tidak jadi: "Kamu batalkan", "Dibatalkan …", "Ditolak …", atau "Batal otomatis, … tidak datang". Kartu duel menunjukkan kapan batal otomatis. _(pemain)_
- Admin: Duel teman › expireHours bawaan 6 jam (pengaturan yang masih 48 diubah otomatis; angka lain dari admin tidak disentuh). Hadiah duel di daftar duel kini mengikuti pengaturan admin.
- Teknis: migrasi 030 (status duel 'cancelled', batas 6 jam juga untuk tantangan yang sedang menunggu), POST /api/duels/:id/decline dipakai untuk tolak & batal (ditolak saat teman sedang main; mulai >10 menit tanpa selesai dianggap pergi). Uji: duel.test.ts, e2e-duel.

### Perbaikan

- Tantangan duel yang tidak didatangi teman kini batal otomatis setelah 6 jam (sebelumnya baru setelah 2 hari), jadi kamu bisa langsung menantang temanmu lagi. _(pemain)_

Commit: [`e9e241c`](https://github.com/envfri/kampung-baru/commit/e9e241c)

## 0.45.1 · 2026-11-21 · Semua kasur bisa dipakai tidur

_Dipan Kayu dan Kasur Roket kini bisa dipakai tidur sampai segar, sama seperti Kasur Rotan, tidak hanya rebahan sebentar._

### Perubahan

- Teknis: BED_ARTS/isBedItem di @kb/shared (kasur, dipan, kasurroket); Room memakai kasur yang diketuk untuk tidur. Ayunan jaring & hamak tetap untuk tidur siang. Uji baru: e2e-kasur.

### Perbaikan

- Semua kasur bisa dipakai tidur sungguhan: ketuk Kasur Rotan, Dipan Kayu, atau Kasur Roket lalu pilih "Tidur sampai segar". Lampu dimatikan dan energi terisi pelan-pelan sampai pet bangun sendiri. Rebahan sebentar (Rebahan, Leyeh-leyeh, Rebahan di roket) tetap ada untuk tambahan energi cepat. _(pemain)_
- Pet tidur di kasur yang kamu ketuk. Lewat tombol Tidur, pet berjalan ke kasur mana pun di rumahmu, jadi tidak lagi tidur di lantai bila kasurnya bukan Kasur Rotan. _(pemain)_
- Setelah memakai perabot di rumah sendiri, pesan menunjukkan kebutuhan yang bertambah (mis. "+15 Energi"), atau bahwa kebutuhannya sudah penuh. _(pemain)_

Commit: [`888e6ea`](https://github.com/envfri/kampung-baru/commit/888e6ea)

## 0.45.0 · 2026-11-20 · Kerja Sambilan

_Pet-mu bisa kerja paruh waktu di tempat-tempat kampung selama 1, 3 atau 8 jam, lalu pulang membawa gaji, XP, kadang barang bonus, dan cerita lucu._

### Baru

- Papan Lowongan di peta kampung: pilih tempat kerja untuk pet-mu. Ada jaga warung di Pasar Pagi, bantu panen di Kebun, bersihkan kolam di Kolam Pancing (Lv 2), amplas & pernis di Mebel Jati (Lv 3), lipat & jahit di Butik Benang (Lv 4), dan ronda malam di Pos Ronda (Lv 6). _(pemain)_
- Pilih 1 jam (20 koin), 3 jam (50 koin) atau 8 jam (110 koin). Ronda malam selalu 8 jam dengan gaji 150 koin, dan hanya bisa dimulai pukul 19.00–23.00. Paling banyak 12 jam kerja sehari. _(pemain)_
- Selama kerja, kebutuhan pet tidak turun dan pet tidak bisa sakit karena ditinggal. Saat pulang, energi dan kenyang berkurang sekali sesuai lama kerja (bantu panen dan bersihkan kolam juga bikin kotor). Syarat berangkat: energi dan kenyang paling sedikit 25, tidak sakit, tidak tidur. _(pemain)_
- Pet berjalan ke tempat kerjanya di peta dan tampil berseragam dengan hitung mundur. Di rumah ada catatan di pintu dengan jam pulang, dan kamu bisa menekan Panggil pulang kapan saja (gaji dan XP dibayar sebanding lama kerja, tanpa barang bonus). _(pemain)_
- Saat waktunya habis kamu dapat notifikasi "sudah pulang kerja". Pet menunggu di rumah memegang amplop. Buka kartu Terima gaji untuk melihat cerita lucunya, koin, XP, dan kadang barang bonus dari tempat kerja. _(pemain)_
- Pangkat per tempat kerja: Magang, Karyawan (5 shift), Senior (15), Kepala (40). Setiap pangkat menambah gaji 10%. Saat jadi Karyawan, pet dapat seragam gratis tempat itu (8 pakaian baru yang tidak dijual di toko). _(pemain)_
- Selama pet kerja, kamu tetap bisa belanja, atur rumah, ganti baju, berkebun, mengerjakan tugas, mengirim hadiah, dan Jepret. Merawat pet, memakai perabot, berkunjung, alun-alun, mancing, mini-game dan duel menunggu pet pulang (atau panggil pulang dulu). _(pemain)_
- Teman yang berkunjung saat pet-mu kerja melihat catatan di pintu. Mereka tetap boleh memakai perabotmu. Daftar Teman menunjukkan "Sedang kerja di …". _(pemain)_
- Tugas harian baru "Kerja sambilan", lencana Pekerja Keras I–III dan Kepala. Pet yang belum pernah kerja akan mengajak sekali ke Papan Lowongan. _(pemain)_

### Perubahan

- Admin: pengaturan Ekonomi & fitur › Kerja sambilan (nyala/mati, lama kerja dalam menit, gaji, XP, biaya kebutuhan, syarat, batas harian, pangkat, jendela ronda, level/bonus per tempat, cerita). Jenis lokasi baru jobs & ronda, jenis notifikasi kerja_done.
- Teknis: migrasi 029 (pet_jobs, pet_job_progress, pets.work_until/work_cost/work_job), paket konten 21 (pack_kerja: 8 seragam, 2 tempat peta, tugas & lencana), GET /api/kerja, POST /api/kerja/start|recall|claim, satu pemeriksa server assertNotWorking. Uji baru: kerja.test.ts, e2e-kerja.

Commit: [`76f1970`](https://github.com/envfri/kampung-baru/commit/76f1970)

## 0.44.1 · 2026-11-20 · Rumah teman terlihat jelas di HP kecil

_Saat berkunjung di HP berlayar pendek, ruangan teman tidak lagi tertutup kartu rumah teman dan bar kunjungan._

### Perubahan

- Teknis: kartu kunjungan .visit.compact & HouseBar rapat di (max-width: 899px) and (max-height: 760px); Room mengukur tepi kamera kunjungan dari kartu & bar (visitPad). Uji e2e-tamu ditambah 320×568, 320×640, 360×640, 375×667, 390×844.

### Perbaikan

- Berkunjung di HP kecil (layar pendek): kartu rumah teman dibuat ringkas (judul satu baris, tombol satu baris) dan bar kunjungan dirapatkan, jadi ruangan, perabot dan pet teman terlihat jelas di antaranya. Di HP 320 × 568 ruang yang terlihat naik dari ±20 px menjadi ±190 px. _(pemain)_
- Kamera rumah teman di HP membingkai ruangan tepat di antara kartu rumah teman dan bar kunjungan, juga saat obrolan dibuka. _(pemain)_

Commit: [`48b22d7`](https://github.com/envfri/kampung-baru/commit/48b22d7)

## 0.44.0 · 2026-11-20 · Pakai perabot di rumah teman + barang dapur, kamar mandi & taman

_Saat berkunjung, pet-mu bisa ikut memakai perabot teman. Ada 29 barang baru untuk dapur, kamar mandi dan taman, plus 3 gerakan baru._

### Baru

- Pakai perabot di rumah teman: ketuk sofa, bak mandi, kompor atau perabot lain di rumah teman, lalu pet-mu berjalan ke sana dan ikut memakainya. Hasilnya (Kenyang, Bersih, Ceria, Energi, koin) untuk pet-mu sendiri, dan teman serta tamu lain melihat pet-mu duduk, berendam atau memasak. _(pemain)_
- Jeda dan batas harian aktivitas di rumah teman dihitung bersama rumah sendiri. Satu perabot hanya bisa dipakai satu pet sekaligus (duduk, rebahan, berendam, gowes, berayun). _(pemain)_
- Tuan rumah dapat catatan di buku tamu dan tip +1 koin setiap perabotnya dipakai teman (paling banyak 10 koin sehari). Tidak mau perabotmu dipakai? Matikan "Teman boleh memakai perabot di rumahku" di Pengaturan. _(pemain)_
- Saat berkunjung, kamu juga melihat pet tuan rumah memakai perabotnya sendiri (tidur di kasur, duduk di sofa, dan lainnya). _(pemain)_
- Dapur baru di Mebel Jati: Dandang & Kukusan (kukus kue lapis), Penanak Nasi, Galon & Dispenser, Blender Jus, Rak Bumbu & Cobek, Bak Cuci Piring, Tempat Sampah Pilah, Meja Makan Taplak Kotak, Dinding Keramik Dapur dan Lantai Tegel Catur. _(pemain)_
- Kamar mandi baru di Mebel Jati: Wastafel & Cermin (sikat gigi), Baskom Bebek Karet, Ember & Papan Gilas, Mesin Cuci yang tabungnya berputar, Timbangan Badan, Gantungan Handuk Bambu, Keset Kaki, Dinding Keramik Biru Laut dan Lantai Mozaik. _(pemain)_
- Taman baru di Toko Bangunan: Ayunan Kayu, Hamak, Meja Piknik, Bedeng Cabai & Tomat, Sangkar Burung, Bak Pasir, Tempat Minum Burung, Gerobak Bunga, Pagar Tanaman dan Lantai Rumput Berbunga. _(pemain)_
- Tiga gerakan baru untuk pet: berayun di ayunan, sikat gigi, dan mencuci dengan spons berbusa. Semua barang baru bisa diputar 4 arah. _(pemain)_

### Perubahan

- Admin: pengaturan Kunjungan › Perabot rumah teman (nyala/mati, tip koin tuan rumah, batas tip harian). Aktivitas admin bisa memakai animasi baru ayun, sikat, cuci.
- Teknis: POST /api/visit/:id/activity (logika aktivitas dipakai bersama /api/activity, kunci jeda act:<id> sama), satu pet per perabot (lib/facility.ts), migrasi 028 (users.facility_visits, visit_acts.activity_id), sinkron live menerima semua pose ACTIVITY_ANIMS; paket konten 20 (pack_perabot3: 24 perabot, 5 dinding/lantai, 23 aktivitas). Uji baru: fasilitas.test.ts, perabot3.test.ts, e2e-fasilitas, e2e-perabot3.

### Perbaikan

- Pet yang sedang jalan-jalan sendiri tepat di samping perabot kini berhenti dulu sebelum beraktivitas, jadi gerakannya tidak tertimpa langkah. _(pemain)_
- Label nama pet tidak lagi bergeser dari petnya saat ruangan sempat tergulir oleh tombol. _(pemain)_

Commit: [`b688137`](https://github.com/envfri/kampung-baru/commit/b688137)

## 0.43.1 · 2026-11-18 · Nampan makanan tidak tertutup kartu tamu

_Saat ada teman berkunjung, nampan makanan dan bar tidur tidak lagi tertutup kartu tamu._

### Perubahan

- Teknis: HouseBar menerima lift (px), FoodTray & bar tidur punya posisi .side di desktop. Uji baru: e2e-tamu (HP 390/320 & desktop 1366: nampan, bar mandi, bar tidur vs kartu tamu).

### Perbaikan

- Saat ada teman di rumahmu, nampan makanan tidak lagi tertutup kartu tamu. Di HP, kartu tamu disembunyikan sementara selama nampan terbuka dan muncul lagi setelah nampan ditutup. Di komputer, nampan bergeser ke kiri panel tamu. _(pemain)_
- Saat pet tidur dan ada tamu, kartu tamu naik ke atas bar tidur di HP, atau bar tidur bergeser ke kiri panel tamu di komputer, jadi tombol "Nyalakan lampu & bangunkan" tetap terlihat dan bisa diketuk. _(pemain)_

Commit: [`41eadec`](https://github.com/envfri/kampung-baru/commit/41eadec)

## 0.43.0 · 2026-11-18 · Barang baru di 3 toko & Edisi Spesial Toko Mutiara

_Makanan baru di Pasar Pagi, perabot baru di Mebel Jati, barang halaman di Toko Bangunan, dan Edisi Spesial bergerak di Toko Mutiara._

### Baru

- Pasar Pagi punya 8 makanan baru: gado-gado, soto ayam, nasi uduk, onde-onde, pisang molen, es buah, serabi, dan wedang ronde. _(pemain)_
- Mebel Jati punya 8 perabot baru: kursi goyang rotan, meja belajar, cermin berdiri, jam bandul yang berayun, lemari kaca pajangan, kipas angin berdiri yang berputar, radio tua, dan dipan kayu. Ada juga dinding lis kayu, dinding kembang kecil, dan lantai tegel kembang. _(pemain)_
- Toko Bangunan punya 9 barang halaman: saung bambu, sumur timba, kolam ikan dengan ikan berenang, pot kembang sepatu, lampu taman joglo, batu pijakan, kurungan ayam, jemuran bambu, dan pagar bambu. Ada juga lantai kerikil dan bata merah. _(pemain)_
- Toko Mutiara punya tab baru ✦ Edisi Spesial berisi barang yang bergerak di rumahmu: pohon tabebuya dengan kelopak berguguran, akuarium ubur-ubur bercahaya, kincir angin bambu, air mancur kristal, gramofon antik, lampu lava pelangi, teleskop bintang, wayang golek menari, dinding aurora, dan lantai kolam kaca dengan ikan berenang. _(pemain)_
- Banyak aktivitas baru untuk pet: duduk di kursi goyang, belajar di meja, dengar radio, ngaso di saung, timba sumur, kasih makan ikan dan ayam, tangkap kelopak tabebuya, putar gramofon, jadi dalang wayang golek, dan lainnya. Semua perabot baru bisa diputar 4 arah. _(pemain)_
- Pengaturan › Aplikasi › Kurangi animasi: efek bergerak di rumah dan toko jadi diam, cocok untuk HP yang lambat. Kalau HP-mu sudah diatur untuk mengurangi animasi, efeknya juga otomatis diam. _(pemain)_

### Perubahan

- Admin: barang bisa ditandai Edisi Spesial (centang, filter & chip di halaman Barang). Batas jual memakai "Berhenti dijual" yang sudah ada: kartu toko menampilkan hitung mundur dan server menolak pembelian setelahnya.
- Teknis: paket konten 18 (seed-toko3, pack_toko3) & 19 (seed-edisi1, pack_edisi1), tidak menimpa ubahan admin. Efek Edisi Spesial = SVG + CSS (kelas ed-*, tanpa JS per frame). Kurangi animasi: lib/motion.ts (kb-motion) memasang <html class="reduce-motion">; tiap aturan @media (prefers-reduced-motion) punya kembaran :root.reduce-motion. Uji: toko3.test.ts, edisi1.test.ts, e2e-toko3, e2e-edisi1.

Commit: [`0956d23`](https://github.com/envfri/kampung-baru/commit/0956d23), [`927c102`](https://github.com/envfri/kampung-baru/commit/927c102)

## 0.42.1 · 2026-11-18 · Label suasana tidak tertutup banner

_Di HP kecil, label "Suasana" set premium tidak lagi tertutup banner event._

### Perubahan

- Teknis: isi label dibungkus .mood-shift (premiumMoodSVG); Room.svelte menggesernya turun bila bertumpuk dengan .event / .roombar / .jbtn / .needs / .hud (dicek tiap 300 ms).

### Perbaikan

- Di HP kecil, label "✦ Suasana …" set premium tidak lagi tertutup banner event atau tombol di atas ruangan. Labelnya otomatis turun tepat di bawahnya. _(pemain)_

Commit: [`2b1861c`](https://github.com/envfri/kampung-baru/commit/2b1861c)

## 0.42.0 · 2026-11-15 · Set premium baru: Dapur Nenek, Sanggar Seni, Spa Bali

_Tiga set perabot premium baru di Toko Mutiara, lengkap dengan suasana khasnya dan perabot yang bisa dipakai pet._

### Baru

- Set Dapur Nenek: tungku tanah liat, rak piring kayu, gentong air, meja makan dan bangku panjang, lampu petromaks, plus dinding anyaman bambu. Suasananya: bara hangat dan asap tungku. _(pemain)_
- Set Sanggar Seni: rak angklung, kecapi, kelir wayang mini, meja membatik, kendang, plus lantai parket jati. Suasananya: lampu sorot dan nada beterbangan. Putar kelir ke belakang untuk melihat bayangan wayangnya! _(pemain)_
- Set Spa Bali: bak berendam kayu, pancuran batu, pot kamboja, rak handuk bambu, lilin aroma, plus lantai batu kali. Suasananya: uap wangi dan bunga kamboja. _(pemain)_
- Perabot baru bisa dipakai pet: menggoreng pisang di tungku, makan bareng di meja makan, main angklung, kecapi, dan kendang, menonton wayang, membatik, berendam, menyiram kamboja, dan lainnya. _(pemain)_

### Perubahan

- Semua perabot baru bisa diputar 4 arah. Beli satuan atau sekaligus lewat tab Set di Toko Mutiara (paket hemat 20%). _(pemain)_
- Teknis: paket konten 17 (seed-premium2, penanda pack_premium2, tidak menimpa ubahan admin) menambah 15 mebel + 1 dinding + 2 lantai, 3 set & 15 aktivitas. Efek suasana pindah ke premiumMoodSVG() (shared/premium.ts) dan dipakai Room.svelte. Uji: premium2.test.ts (7), e2e-premium2.

Commit: [`a1bd514`](https://github.com/envfri/kampung-baru/commit/a1bd514)

## 0.41.0 · 2026-11-15 · Putar perabot 4 arah

_Perabot sekarang bisa diputar ke 4 arah, termasuk membelakangi kamera._

### Baru

- Tombol Putar sekarang memutar perabot seperempat putaran tiap ketukan, jadi ada 4 arah: menghadap kiri, menghadap kanan, dan membelakangi kamera dari dua sisi. Sofa bisa menghadap TV di sisi mana pun. Di komputer, tekan R. _(pemain)_

### Perubahan

- Dari belakang, sisi depan perabot tidak terlihat: layar TV, pintu lemari, pintu oven, dan papan menu tersembunyi, sedangkan sandaran sofa, sandaran kursi, dan kepala kasur ada di depan. _(pemain)_
- Perabot dari gambar unggahan admin tetap 2 arah. Admin bisa membatasi perabot lain ke 2 arah lewat pilihan "Tanpa tampak belakang" di editor barang.
- Teknis: r 0–3 (0 tidak disimpan; r: 1 dari v0.40.0 tetap sama). Tampak belakang dibuat otomatis (furnBack): titik dicerminkan terhadap pusat petak, panel depan (quadX/quadY) tidak digambar, balok diurutkan ulang (sortBoxes: belakang/bawah dulu). Penyesuaian gambar: lemari, kulkas, mesin kopi, tenda, karpet awan. Uji: putar.test.ts, e2e-putar.

Commit: [`2d784f2`](https://github.com/envfri/kampung-baru/commit/2d784f2)

## 0.40.0 · 2026-11-15 · Putar perabot

_Perabot sekarang bisa diputar menghadap dinding lainnya, jadi sofa, kasur, dan TV bisa ditata sesukamu._

### Baru

- Di mode Atur, ketuk perabot lalu ketuk Putar untuk memutarnya menghadap dinding lainnya. Sofa dan kasur kini bisa menempel di dinding kiri, dan TV serta kursi bisa dihadapkan ke sofa. Ketuk Putar lagi untuk kembali ke arah semula. Di komputer, tekan R. _(pemain)_
- Kalau setelah diputar perabot tidak muat, perabot bergeser sedikit. Kalau tetap tidak muat, kamu diberi tahu supaya menggesernya dulu ke tempat yang lebih lega. _(pemain)_

### Perubahan

- Arah perabot tersimpan dan tampil sama saat temanmu berkunjung. Pet tetap bisa duduk, tidur, dan memakai perabot yang diputar. _(pemain)_
- Admin: centang "Tidak bisa diputar" di editor barang (mebel) untuk gambar unggahan yang berisi tulisan. Bila dicentang belakangan, arah putar barang itu diabaikan.
- Teknis: susunan ruangan { i, x, y } + r: 1 bila diputar (tanpa r = arah awal, rumah lama tidak berubah). Diputar = gambar dicerminkan terhadap titik iso (0,0) ruangan & lebar/dalam ditukar (footprint/occupied/fits/rotatePlaced di shared art.ts); server memeriksa r & tabrakan. Uji: putar.test.ts (6 uji), e2e-putar (24 cek).

Commit: [`9823db0`](https://github.com/envfri/kampung-baru/commit/9823db0)

## 0.39.1 · 2026-11-15 · Alun-alun pindah ke dekat Rumahku

_Di peta kampung, Alun-alun dan Lapangan Lomba bertukar tempat: Alun-alun sekarang di samping Kebun, dekat Rumahku._

### Perubahan

- Alun-alun pindah ke kiri bawah peta, di samping Kebun dan dekat Rumahku, jadi di HP langsung kelihatan tanpa menggeser peta. Lapangan Lomba pindah ke ujung kanan. _(pemain)_
- Teknis: paket konten 16 menukar letak di tabel locations hanya bila keduanya masih di letak bawaan (letak buatan admin tidak disentuh) dan menaikkan versi katalog. Uji: peta.test.ts (tidak menimpa jalan / tempat lain).

Commit: [`0393957`](https://github.com/envfri/kampung-baru/commit/0393957)

## 0.39.0 · 2026-11-15 · Pet ngajak ke Alun-alun

_Kalau ada orang di alun-alun, pet-mu sesekali mengajak ke sana, apalagi kalau ada temanmu atau sebentar lagi ada acara seru._

### Baru

- Saat kamu di rumah dan ada orang lain di alun-alun, pet-mu sesekali mengajak lewat gelembung bicara, misalnya "Ke alun-alun yuk! Wajik lagi di sana." Ketuk Ayo! dan pet-mu langsung jalan ke alun-alun tempat temanmu berada, atau ketuk Nanti. _(pemain)_
- Ajakannya menyesuaikan yang sedang terjadi: kembang api sebentar lagi, Lomba Mancing atau arak-arakan ondel-ondel mau mulai, ada temanmu di sana, atau alun-alun sedang ramai. _(pemain)_

### Perubahan

- Pet tidak cerewet: paling cepat 1 menit setelah kamu masuk rumah, lalu paling sering tiap 15 menit dan paling banyak 4 kali sehari. Pet juga tidak mengajak saat kamu sibuk atau baru pulang dari alun-alun. Kalau kamu ketuk Nanti 2 kali berturut-turut, pet tidak mengajak lagi sampai besok. _(pemain)_
- Admin: fitur bisa dinyalakan/dimatikan di features.ajakAlun; jeda, batas per hari, jumlah orang minimal, dan kalimat per alasan diatur di ajakAlun ({teman}, {jumlah}, {menit}, {pet}).
- Teknis: GET /api/square sekarang menghitung orang lain saja (diri sendiri tidak) dan menyertakan maks 3 teman yang sedang di alun-alun (nama pet; teman yang menyembunyikan status online tidak ikut). Pilihan alasan & kalimat ada di shared/ajak.ts; jeda & batas dicatat di HP (kb-ajak). Catatan ajak_alun {reason, choice}. Uji: ajak.test.ts (9 uji) dan e2e-ajak (48 cek).

Commit: [`cef3914`](https://github.com/envfri/kampung-baru/commit/cef3914)

## 0.38.1 · 2026-11-14 · Nampan makanan bisa digeser di HP

_Kalau makananmu banyak, nampan makanan sekarang bisa digeser ke samping untuk memilih makanan lain._

### Perubahan

- Ada bayangan di tepi nampan sebagai tanda masih ada makanan lain. Di komputer, nampan bisa digeser dengan roda mouse atau diseret dengan mouse. Angka jumlah makanan tidak lagi terpotong. _(pemain)_
- Teknis: FoodTray membaca gerakan sendiri di atas makanan (touch-action: none): gerak mendatar < ~30° = gulir dengan luncuran, selain itu = seret. Audit geser dengan sentuhan CDP di 320 & 390 untuk semua daftar yang bisa digulir (Tas, Lemari, toko, Tugas, Teman, peta, kebun, dan lainnya): semua bisa digeser.

### Perbaikan

- Nampan makanan bisa digeser ke samping di HP, walau jarimu mulai di atas makanan, jadi makanan di ujung kanan bisa dipilih. Geser ke samping untuk melihat makanan lain, seret ke atas untuk menyuapi pet, atau ketuk untuk langsung menyuapi. _(pemain)_
- Seret makanan ke pet yang berdiri agak di samping tetap menyuapi, tidak malah menggeser nampan. Nampan juga masih meluncur sebentar setelah disentil. _(pemain)_

Commit: [`26f28e8`](https://github.com/envfri/kampung-baru/commit/26f28e8), [`47dbee7`](https://github.com/envfri/kampung-baru/commit/47dbee7)

## 0.38.0 · 2026-11-14 · Jepret & Bagikan ke Story

_Potret rumahmu, rumah teman, atau alun-alun, lalu bagikan jadi gambar Story atau Feed lengkap dengan nama pet dan link BUPI._

### Baru

- Tombol 📷 Jepret di rumah, saat berkunjung, dan di alun-alun. Geser untuk pindah, cubit (atau scroll) untuk zoom, lalu ketuk tombol kamera. Tombol Pet-ku memusatkan pet-mu, Semua memperlihatkan seisi ruangan. Nama pet bisa ditampilkan atau disembunyikan. Di komputer, tekan J untuk membuka Jepret, Spasi untuk memotret, dan Esc untuk menutup. _(pemain)_
- Fotomu jadi kartu siap pamer dengan keterangan otomatis (misalnya "Lupis di Alun-alun · malam, bareng Wajik & Putu") dan link BUPI. Pilih ukuran Story (9:16) atau Feed (4:5). _(pemain)_
- Ketuk Bagikan untuk mengirim gambar ke Instagram, WhatsApp, atau aplikasi lain. Link BUPI ikut tersalin, jadi di Story tinggal tempel lewat stiker Link. Bisa juga Simpan ke galeri. Di komputer ada tombol Unduh gambar dan Salin link. _(pemain)_
- Pilihan "Kode temanku" untuk menaruh kode temanmu di gambar dan di link. Pilihan ini mati sampai kamu menyalakannya, karena siapa pun yang melihat kodenya bisa langsung berteman denganmu. _(pemain)_
- Foto bareng sekarang juga punya tombol Bagikan dan Simpan ke galeri. _(pemain)_
- Tugas harian baru: Bagikan 1 foto (+10 koin, +2 XP). _(pemain)_

### Perubahan

- Gambar dibuat di HP atau komputer pemain dan tidak disimpan di server. Server hanya mencatat lewat POST /api/share (paling banyak 10 per menit, dihitung paling banyak jepret.shareEventsPerDay kali per hari) untuk tugas h-bagikan (paket konten 15). Fitur bisa dimatikan di features.jepret; saat mati, tugasnya tidak masuk daftar harian.
- Teknis: shared/jepret.ts menyusun kartu SVG (keterangan, label nama, area aman Story 250/340 px) dan app jepret.svelte.ts mengubahnya jadi PNG lewat canvas, dengan font Baloo 2 tertanam. Uji: jepret.test.ts (12 uji) dan e2e-jepret (122 cek).

### Perbaikan

- Di HP kecil, menu Foto bareng saat berkunjung tidak lagi tertutup kartu rumah teman, jadi gaya Senyum dan Lompat bisa dipilih lagi. _(pemain)_
- Di layar komputer, kartu tugas tidak lagi menimpa panel tamu di rumah. _(pemain)_

Commit: [`5a14d99`](https://github.com/envfri/kampung-baru/commit/5a14d99)

## 0.37.1 · 2026-11-13 · Lampu Pos Ronda & warna bidak di ruang tunggu Ludo

_Pos Ronda di alun-alun sekarang punya bohlam yang menyala di malam hari, dan di ruang tunggu Ludo langsung kelihatan siapa dapat bidak warna apa._

### Baru

- Pos Ronda punya bohlam yang tergantung di pojok depan atapnya. Malam hari bohlamnya menyala dan menerangi bale-bale tempat main catur. _(pemain)_
- Ruang tunggu & ajakan Ludo menunjukkan warna bidak tiap pemain (hijau, kuning, biru, merah) dengan bentuk kepala bidak yang sama seperti di papan, jadi tetap mudah dibedakan walau warnanya mirip. _(pemain)_

### Perubahan

- Teknis: RONDA_BULB & rondaNightSVG (art-catur.ts) dipasang di lapisan malam alun-alun; bentuk kepala bidak dipindah ke LUDO_HEADS (ludo.ts) dan dipakai papan & kartu ajakan. Uji baru: posisi bohlam di antara kursi pemain; e2e-ludo memeriksa warna bidak di ruang tunggu.

Commit: [`709ac27`](https://github.com/envfri/kampung-baru/commit/709ac27)

## 0.37.0 · 2026-11-13 · Catur & Ludo main bareng

_Dua permainan papan baru untuk main bareng teman: Catur berdua dan Ludo untuk 2–4 orang, di rumah atau di pojok permainan alun-alun._

### Baru

- Catur untuk berdua (Catur Kilat 5+3): tiap pemain punya jam 5 menit + 3 detik tiap langkah, warna diundi. Aturan lengkap: rokade, en passant, promosi pion, skak, skakmat, dan remis. Ada tombol Tawar remis & Menyerah. Diam 60 detik dapat peringatan, 90 detik kalah waktu. Teman lain bisa ikut menonton. _(pemain)_
- Ludo untuk 2–4 orang: angka 6 untuk keluar kandang & lempar lagi, makan bidak lawan = lempar lagi, kotak bintang aman, masuk rumah harus pas, tiga kali 6 berturut-turut hangus. Berdua masing-masing 4 bidak, bertiga/berempat 2 bidak, paling lama 15 menit. Papan diputar supaya kandangmu selalu di kiri bawah. _(pemain)_
- Pojok permainan di sisi barat alun-alun: Pos Ronda dengan papan catur di bale-bale (pemainnya duduk di sana) dan Tikar Ludo (pemainnya berdiri di pojok warnanya). Ketuk bendanya untuk mengajak main atau menonton. _(pemain)_

### Perubahan

- Menu Main bareng sekarang berupa ubin papan & dadu (Congklak, Ular Tangga, Balap Karung, Catur, Ludo) lengkap dengan jumlah pemain dan tempat mainnya. Saat ada yang main di alun-alun, ubinnya menunjukkan siapa lawan siapa dan bisa langsung ditonton. _(pemain)_
- Hadiah Catur & Ludo ×1,5 karena permainannya lebih lama. Supaya adil, hadiah baru diberikan kalau sudah benar-benar main: Catur paling tidak 20 langkah (gabungan kedua pemain), Ludo selesai sampai akhir atau sudah 5 menit, Ular Tangga selesai sampai akhir atau sudah melempar 6 kali sendiri. Kalau belum, jatah main bareng harianmu juga tidak terpakai. _(pemain)_
- Di HP, selama papan Catur atau Ludo terbuka, tombol aksi, lingkaran kebutuhan pet, dan pil ruangan disembunyikan supaya papannya muat penuh. _(pemain)_
- Teknis: aturan catur di shared/catur.ts (diuji perft posisi awal, Kiwipete & posisi 3–5), Ludo di shared/ludo.ts; sesi di server/lib/catur-game.ts & lib/ludo-game.ts lewat kait kecil di routes/bareng.ts. Pengaturan baru catur, ludo, bareng.longMult, features.catur & features.ludo (divalidasi di admin). BARENG_GAMES.long, REWARD_GATES per game, ubin menu dari barengTiles.ts. Benda alun-alun baru ditambah di akhir ALUN_LAYOUT (Pos Ronda (0,9), Tikar Ludo (2,10)); uji benda tinggi kini berlaku umum untuk semua benda yang bisa dimainkan. Uji e2e baru: e2e-catur & e2e-ludo.

### Perbaikan

- Ajakan main yang tidak jadi (dibatalkan atau tidak ada yang ikut) tidak lagi menampilkan "Kamu menang!". Hitung mundur di kartu ajakan tidak lagi keluar dari pilnya, dan pil "sedang dimainkan · Tonton" tidak lagi menutupi menu Main. _(pemain)_

Commit: [`ffe1edb`](https://github.com/envfri/kampung-baru/commit/ffe1edb)

## 0.36.1 · 2026-11-13 · Ular Tangga harus pas & Panjat Pinang lebih licin

_Ular Tangga sekarang seperti aslinya: finis harus pas di kotak 36, kelebihan langkah = mundur. Tiang Panjat Pinang punya bagian berminyak yang bikin kepeleset!_

### Perubahan

- Ular Tangga: finis harus pas di kotak 36. Kalau angka dadu kelebihan, bidak mundur sebanyak kelebihannya (sisa 1 dapat 3: maju ke 36 lalu mundur ke 34). Kalau mundurnya berhenti di kepala ular, tetap turun! _(pemain)_
- Panjat Pinang: tiang punya 3 bagian berminyak (lebih gelap). Di situ naiknya lebih berat, diam melorot lebih cepat, dan kadang kepeleset turun. Irama tenang tetap bisa sampai puncak. _(pemain)_
- Teknis: ularMove mengembalikan land & back, bingkai animasi baru "back"; batas waktu Ular Tangga 10 → 15 menit (simulasi 4 pemain: rata-rata ±5 menit). Panjat Pinang: pinangStart/pinangTap/pinangOil dipakai bersama game & server (hitungan sama persis), parameter PINANG.oil ditakar dengan simulasi.

Commit: [`91a9a57`](https://github.com/envfri/kampung-baru/commit/91a9a57)

## 0.36.0 · 2026-11-13 · Bonus Ramai-ramai di kolam alun-alun

_Mancing bareng makin seru: kalau paling tidak 3 pet duduk di dermaga, ikan lebih cepat datang dan tiap tangkapan dapat XP tambahan._

### Baru

- Bonus Ramai-ramai di Kolam Pemancingan Bareng: kalau paling tidak 3 pet memancing di dermaga, ikan lebih cepat datang dan tiap tangkapan dapat +1 XP. Panel mancing menunjukkan berapa pemancing sekarang dan berapa lagi yang perlu diajak. _(pemain)_

### Perubahan

- Teknis: pengaturan square.ramai (anglers 3, waitPct 70, xp 1) dengan validasi admin; jumlah pemancing dihitung server dari dermaga yang terisi saat melempar, bonus XP dicatat di lemparan (payload.ramaiXp) dan hanya untuk mancing santai, tidak saat Lomba Mancing. Lampu gerbang kanan pindah ke 12,20. Uji baru: bonus Ramai-ramai & ondel-ondel tidak menutupi benda bermain.

### Perbaikan

- Ondel-ondel di alun-alun tidak lagi menutupi tikar Ular Tangga saat diam. Mereka berjaga agak jauh di kiri-kanan gerbang, berjalan ke gerbang sebelum arak-arakan dan pulang lagi sesudahnya, dan jadi tembus pandang kalau ada pet di belakangnya. _(pemain)_

Commit: [`e8e1915`](https://github.com/envfri/kampung-baru/commit/e8e1915)

## 0.35.0 · 2026-11-13 · Alun-alun makin ramai: Pojok Wahana, 8 acara & Lomba Mancing

_Alun-alun sekarang lebih luas: ada bianglala, kereta kelinci, lempar gelang, arak-arakan ondel-ondel, layar tancap, kembang api, dan Lomba Mancing tiap 20 menit!_

### Baru

- Alun-alun lebih luas dengan Pojok Wahana di balik gapura: Bianglala, Kereta Kelinci keliling pagar, dan Lempar Gelang (3 gelang, bonus koin kalau masuk semua, sekali sehari). _(pemain)_
- Panggung sekarang punya 8 acara bergiliran: Orkes Kampung, Wayang Kardus, Tari Payung, Sulap Pak Badut, Angklung Kampung, Pencak Silat, Kuda Lumping, dan Lawak Kampung. _(pemain)_
- Arak-arakan ondel-ondel tiap 10 menit. Pet bisa ikut berjalan di belakangnya (maks. 8 pet). _(pemain)_
- Malam di alun-alun: layar tancap jam 19.00–22.00 dan kembang api jam 20.00 & 21.00 (pet jadi lebih ceria, sekali sehari). _(pemain)_
- Mancing bareng di Kolam Pemancingan Bareng: duduk di salah satu dari 6 dermaga, pemain lain melihat pet-mu memancing. Memakai jatah & hadiah Kolam Pancing. _(pemain)_
- Lomba Mancing tiap 20 menit selama 3 menit: papan skor langsung, skor = total berat ikan. Juara 1–3 dapat 40·25·15 koin, peserta lain yang dapat ikan dapat 5 koin. Ikan lomba dicatat di Buku Ikan lalu dilepas lagi. Jatah lomba 12 lemparan per hari. _(pemain)_

### Perubahan

- Jatah main berhadiah di alun-alun naik dari 10 menjadi 14 per hari. Wahana panjang (bianglala, kereta kelinci, arak-arakan) memberi hadiah setelah selesai. _(pemain)_
- Teknis: alun-alun 28x22 (denah ruangan persegi panjang w x d di houseLayout, rumah tetap persegi), jadwal panggung/arak-arakan/kereta/bianglala/malam/lomba sebagai fungsi murni di @kb/shared. Paket konten 14 (penanda pack_alun). Migrasi 027: fishing_casts.contest & square_contests. Rute /api/square/ride, /api/square/pier, /api/square/fish/cast·hook·land·lost, /api/square/lomba. Pengaturan square.lomba + rideCoins/rideXp/rideCeria/gelangBonus/fireworkCeria dengan validasi admin.

### Keamanan

- Hasil lempar gelang, wahana dan Lomba Mancing ditentukan server. Hasil lomba diselesaikan server sekali (tercatat, tidak dibayar dua kali) walau pemain terputus; lemparan lomba tidak bisa diklaim sebagai tangkapan Kolam Pancing; maks. 3 lomba berhadiah per hari.

Commit: [`bbf61a1`](https://github.com/envfri/kampung-baru/commit/bbf61a1)

## 0.34.0 · 2026-11-13 · Kolam Pancing baru: 25 ikan, ikan rahasia & harta karun

_Mancing sekarang ada tahapannya: lempar, tunggu bayangan ikan, sambar, lalu tarik-ulur. Ada 25 ikan, 3 ikan rahasia, dan peti harta karun!_

### Baru

- Mancing bertahap: tahan untuk atur tenaga lempar (Dekat, Sedang, Jauh), tunggu bayangan ikan mendekat, ikan ngicip-ngicip dulu, sambar tepat waktu, lalu tarik-ulur sambil menjaga tali supaya tidak kendur atau putus. _(pemain)_
- 25 ikan dalam 4 kelas (Biasa, Jarang, Langka, Legenda). Ada ikan yang lebih sering muncul pagi, malam, di tepi atau di tengah kolam. Lempar jauh memakai energi lebih banyak, tapi lebih sering dapat ikan langka. _(pemain)_
- 3 ikan rahasia tampil sebagai "???" di Buku Ikan sampai tertangkap. Petunjuknya bisa ditemukan di Botol Berisi Pesan. _(pemain)_
- Temuan dari kolam: sandal, kaleng, botol berisi pesan (koin + pesan), Kendi Antik (hiasan rumah), Kalung Kerang Mutiara, dan Peti Harta Karun berisi 50–300 koin, kadang juga Mutiara (maks. 3 Mutiara per hari dari kolam). _(pemain)_
- Buku Ikan baru: dikelompokkan per kelas, dengan siluet, kapan & di mana ikan muncul, tab Temuan dan Rekor. Kolam ikut jam: pagi, siang, sore & malam. _(pemain)_
- Peta Kampung menampilkan berapa orang sedang di Alun-alun ("● 7 orang di sini · Alun-alun 1 · 7/20"), dengan tanda "Ramai!" kalau hampir penuh. _(pemain)_

### Perubahan

- Teknis: migrasi 024, lib/fishing.ts (dipakai ulang untuk alun-alun nanti: place, kuota, hadiah), rute /api/fish/cast·hook·land·lost; /api/fish/reel lama menjawab update_required. Paket konten 11 (penanda pack_ikan): id ikan lama tetap, sandal pindah ke temuan. Admin: pengaturan Kolam Pancing lengkap & isian ikan baru. Komponen FishingFlow & CatchCard. Lebar kartu badge peta diukur dari teks sungguhan.

### Keamanan

- Hasil lemparan ditentukan server saat melempar; nama, gambar & petunjuk ikan rahasia tidak dikirim sebelum tertangkap; waktu sambar & lama tarik-ulur minimum dicek server, jadi skrip tidak bisa langsung menangkap.

Commit: [`2b7b060`](https://github.com/envfri/kampung-baru/commit/2b7b060)

## 0.33.0 · 2026-11-13 · Kebun bisa diperluas & 18 bibit

_Kebun sekarang bisa diperluas sampai 18 petak, ada 14 bibit baru, dan tombol Siram semua, Tanam semua & Panen semua._

### Baru

- Perluas kebun dari Lv1 (6 petak) sampai Lv5 (18 petak): 400, 1.200, 3.000 & 6.000 koin, saat pet Lv 3, 6, 10 & 15. Tiap level menambah hiasan: orang-orangan sawah & pagar bambu, gentong air, gubuk, papan nama & bunga. _(pemain)_
- Bonus tiap level: Lv2 kadang panen +1, Lv3 membuka Siram semua, Lv4 membuka Tanam semua, Lv5 tanaman tumbuh 10% lebih cepat. _(pemain)_
- 14 bibit baru (total 18): beberapa terbuka di level pet tertentu, dan ada bibit musiman dari acara. _(pemain)_
- Siram tanaman (waktu tumbuh −10%) dan beri Pupuk (−25%, beli di Pasar Pagi). Tombol Panen semua, Siram semua & Tanam semua, plus "Pilih bibit" yang bisa beli & tanam sekali ketuk. _(pemain)_

### Perubahan

- Di layar lebar, kebun Lv3 ke atas tampil dua bedeng berdampingan supaya tidak kecil. Papan nama kebun memakai nama pet dan selalu muat. _(pemain)_
- Teknis: migrasi 025 (users.garden_level; garden_plots grow_sec, watered_at, fertilized_at), rute kebun dipindah ke routes/garden.ts (expand, harvest-all, water, fertilize, plant buy/all). Paket konten 13 memakai penanda pack_kebun. Admin Ekonomi & fitur → Kebun: tabel level, persen siram/pupuk/bonus, XP panen, batas XP & tanam harian. Bibit di atas level pet tidak bisa dibeli.

### Keamanan

- Naik level kebun mengunci baris pemain dalam satu transaksi (ketuk dua kali tidak membayar dua kali); semua aksi kebun & aksi "semua" dicek di server; batas XP panen 150/hari & tanam 300/hari.

Commit: [`63882f0`](https://github.com/envfri/kampung-baru/commit/63882f0)

## 0.32.0 · 2026-11-13 · Butik Benang: baju untuk pet

_Pet sekarang bisa pakai baju! 28 baju baru dan 12 aksesori di Butik Benang, bisa dicoba dulu sebelum dibeli._

### Baru

- Bagian baru "Baju": 28 pakaian, dari kaos polos, daster bunga, piyama bintang, sarung, baju lurik, batik Parang/Kawung/Mega Mendung, baju silat, sampai kebaya & beskap. Bisa dipadukan dengan topi, kalung, ransel & barang bawaan. _(pemain)_
- Tiga baju istimewa di Toko Mutiara: Kostum Dino, Jaket Payet Panggung & Baju Songket Emas. _(pemain)_
- 12 aksesori baru, jadi isi Butik Benang naik dari 50 ke 85 barang. _(pemain)_
- Tombol "Coba": lihat petmu memakai barangnya dulu. Semua yang dicoba terkumpul di Kaca Pas dan bisa dibeli sekaligus, lalu langsung dipakai semua. _(pemain)_

### Perubahan

- Butik punya tab per bagian (Baju, Kepala, Wajah, Leher, Punggung, Dibawa), lencana "Baru" untuk barang baru selama 14 hari, dan manekin yang berganti tiap hari. Lemari punya bagian Baju. _(pemain)_
- Teknis: slot pakaian `body` digambar di renderPet (lengan di belakang badan, kain mengikuti badan di bawah garis luar, aksesori depan tetap di atas); disembunyikan di Balap Karung karena tertutup karung. Paket konten 12 memakai penanda pack_butik sehingga urutan paket tidak saling melewatkan. Admin: slot Baju & isian "Set padu-padan".

### Keamanan

- POST /api/shop/buy-many (Kaca Pas): hanya barang pakai, tanpa dobel, menolak barang yang sudah dimiliki, total koin & Mutiara dicek dalam satu transaksi (kurang = tidak ada yang terbeli), idempoten per requestId.

Commit: [`c8ea922`](https://github.com/envfri/kampung-baru/commit/c8ea922)

## 0.31.3 · 2026-11-13 · Bagian atas layar HP lebih rapi

### Perubahan

- HP sempit (≤380 px): level pindah ke pojok avatar dan tombol ikon sedikit lebih kecil supaya nama pet tetap terbaca. Teknis: HUD menulis kelebihan tingginya ke --hud-x; Needs, roombar, event, kartu kunjungan, toast, --prompt-top & tepi kamera rumah ikut menyesuaikan.

### Perbaikan

- Di HP, tombol lonceng, kabar, kalender & pengaturan tidak lagi menutupi lingkaran Kenyang/Bersih/Ceria/Energi. Koin & Mutiara diusahakan tetap sebaris; kalau tetap turun dua baris (koin sangat banyak atau huruf HP diperbesar), kebutuhan, pilihan ruangan & tombol acara ikut turun. _(pemain)_
- Nama acara di tombol acara tidak lagi terpotong ("Pekan Ceria Kampun…"); sekarang boleh dua baris. _(pemain)_
- Petunjuk di peta Kampung tidak lagi terpotong di HP; teks turun ke baris kedua. _(pemain)_

Commit: [`37925c0`](https://github.com/envfri/kampung-baru/commit/37925c0)

## 0.31.2 · 2026-11-13 · Alun-alun tampil utuh 20×20

### Perubahan

- Teknis: batas ukuran satu ruangan di houseLayout dinaikkan dari 16 ke 24 (ALUN_SIZE 20 tidak lagi terpotong); ukuran rumah pemain tetap dibatasi aturan pembelian ruangan.

### Perbaikan

- Alun-alun sekarang tergambar utuh 20×20 petak. Sebelumnya rumput & pagar terpotong di 16 petak, sehingga gerobak jajan, beberapa bangku, jalan batu, tikar Ular Tangga, garis start Balap Karung, dan pet yang berjalan ke sana tampak berada di luar lapangan. _(pemain)_

Commit: [`276a3b8`](https://github.com/envfri/kampung-baru/commit/276a3b8)

## 0.31.1 · 2026-11-13 · Panggung alun-alun lebih rapi

### Perubahan

- Teknis: ?acara=tari|orkes|wayang|sulap untuk pratinjau tampilan panggung (hanya tampilan, tidak mengubah jadwal acara).

### Perbaikan

- Panggung alun-alun: pengisi acara paling kiri tidak lagi tertutup tirai & lantai panggung. Ketiganya sekarang berdiri sebaris dengan jarak sama, dan payung tari, gitar, serta wayangnya terlihat semua. _(pemain)_

Commit: [`b195d9a`](https://github.com/envfri/kampung-baru/commit/b195d9a)

## 0.31.0 · 2026-11-12 · Halaman depan baru: rumah, pekarangan & langit

### Perubahan

- Halaman depan dirombak. Di desktop jadi dua kolom: judul, tombol Main sekarang / Masuk dengan email di kiri, dan adegan besar rumah dua ruangan di atas pekarangan (pohon, pagar bambu, bunga, jalan batu, lampu taman) di kanan. _(pemain)_
- Tiga pet di halaman depan diacak setiap kali dibuka (warna, telinga, motif & aksesori) dan bergerak pelan. Langit ikut jam pengunjung (pagi, siang, sore, malam berbintang dengan lampu taman menyala), lengkap dengan bukit & awan. _(pemain)_
- Kartu fitur bergambar (pet, miniatur ruangan, main bareng, gasing & layangan) dan tautan Instagram di pojok atas. Di HP adegan rumah tampil di atas, lalu judul, tombol & kartu fitur. _(pemain)_
- Teknis: lib/heroScene.ts menggambar adegan dari fungsi rumah & pekarangan yang sudah ada (tanpa unduhan gambar); ?langit= & ?pets= untuk pratinjau; layar ≥1600 px ikut membesar; diuji 7 ukuran layar tanpa geser samping & tanpa teks keluar dari latar.

Commit: [`46e0354`](https://github.com/envfri/kampung-baru/commit/46e0354)

## 0.30.0 · 2026-11-12 · Admin → Server: pemantauan CPU, memori, penyimpanan & database

### Baru

- Halaman Server (owner & admin): CPU, memori, penyimpanan, dan database (ukuran, koneksi, kecepatan kueri, cache), lengkap dengan grafik 1 jam. Bila server berjalan di container, yang dipakai batas container-nya. Diperbarui tiap 10 atau 30 detik.
- Aplikasi & pemain: jeda event loop, permintaan per menit, waktu respons, persentase error 5xx, pemain online beserta sebarannya (rumah, berkunjung, alun-alun, peta, mini-game), sesi main bareng, dan antrean email/WhatsApp.
- Riwayat CPU, memori & pemain online: 1 jam & 24 jam dari memori, 7 & 30 hari dari database (rata-rata 5 menit, disimpan 30 hari, tetap ada setelah restart).
- Peringatan ke owner lewat email, WhatsApp & lonceng admin (angka merah di menu Server) dengan jeda 30 menit per jenis: CPU di atas 85% selama 5 menit, memori di atas 90%, penyimpanan di atas 85%, kueri database di atas 200 ms, error di atas 2% dalam 5 menit, dan (opsional) server menyala ulang. Ambang, saluran & penerima bisa diubah, ada tombol Kirim tes dan riwayat peringatan.
- Endpoint paling lambat (p95, 1 jam), error terakhir, tabel database terbesar, info sistem, dan Unduh laporan (JSON).

### Perubahan

- Pusat notifikasi: jenis baru "Peringatan server (ke owner)" untuk mengatur teks email/WhatsApp dan template WhatsApp Official.
- Teknis: migrasi 023_monitor (server_metrics, server_alerts), lib/monitor.ts (cgroup v1/v2, statfs, monitorEventLoopDelay, hook permintaan /api/), routes/server-monitor.ts, angka menu "server", uji server-monitor.test.ts & e2e admin.

Commit: [`a1b8f5c`](https://github.com/envfri/kampung-baru/commit/a1b8f5c)

## 0.29.1 · 2026-11-12 · Teks tidak lagi keluar dari tombol & kartu

### Perubahan

- Teknis: pemeriksaan otomatis teks-keluar-dari-latar di semua panel, tab, toko, mini-game, menu benda rumah & alun-alun pada lebar 320, 360, 390 & 1366 px (0 temuan); gaya titik online di panel Teman dibatasi ke <i> supaya tidak mengenai tab.

### Perbaikan

- Tulisan panjang di tombol sekarang turun ke baris baru dan tetap di dalam tombol, misalnya "Buka Lemari: ubah warna, telinga, motif, mata, ekor" di Tas. _(pemain)_
- Menu aktivitas benda (misalnya Air Mancur → Foto bareng): keterangan di kanan tidak lagi keluar dari tombol. _(pemain)_
- Deret kategori di Tas, Lemari & Toko tidak lagi terpotong di tepi layar HP: kategori yang tidak muat pindah ke baris kedua. _(pemain)_
- Panel Teman: tab yang sedang dipilih (Buku tamu, Album, Favorit) tidak lagi menyempit sampai tulisannya keluar; tab yang tidak muat pindah ke baris kedua. _(pemain)_

Commit: [`b2e0979`](https://github.com/envfri/kampung-baru/commit/b2e0979), [`7ec0630`](https://github.com/envfri/kampung-baru/commit/7ec0630)

## 0.29.0 · 2026-11-12 · Pekarangan, langit ikut jam & kamera desktop

### Baru

- Pekarangan: rumah sekarang berdiri di pulau rumput dengan pohon, beringin yang mengintip di belakang, semak, bunga, jalan batu, lampu taman, kotak surat, dan pagar bambu. Ukurannya ikut membesar saat rumah bertambah ruangan, juga di rumah teman. _(pemain)_
- Langit ikut jam: pagi, siang, sore, dan malam (bintang, bulan, lampu taman menyala), dengan awan yang bergerak pelan. Cukup gradasi warna & satu gambar kecil, tetap ringan. _(pemain)_
- Desktop: panel kamera di kiri bawah. Dekat (zoom ke pet, kamera ikut saat berjalan), Ruangan, Pekarangan, plus tombol −/+. Bisa juga gulir untuk zoom, seret untuk geser, dan tombol 1/2/3, +/−, R. _(pemain)_
- Desktop: Putar sudut (lihat rumah dari sisi seberang) dan Mode santai (setelah 30 detik tidak disentuh, kamera bergerak pelan di sekitar pet; berhenti begitu mouse bergerak dan paling lama 3 menit). _(pemain)_

### Perubahan

- Tata letak dirapikan supaya menu & kartu tidak saling menutupi (diuji di 10 ukuran layar, dari HP 360 px sampai layar 2560 px): kartu main bareng kini di atas menu bawah, dan selama kartu itu tampil kartu tugas, tombol aksi & panel tamu disembunyikan dulu; di HP kartu tugas tidak lagi menimpa panel tamu; kartu ajakan berteman, ajakan notifikasi & tombol Tonton pindah ke bawah bar atas; menu aktivitas mebel tidak menutupi tombol aksi. _(pemain)_
- Teknis: houseYardSVG, houseYardBounds & skyTime di @kb/shared (pekarangan dibuat ulang hanya saat denah berubah); kamera near/yard, G.mirror & G.santai disimpan per perangkat; BG.card & --prompt-top untuk tata letak; uji yard.test.ts; e2e rumah/alun-alun/main bareng disesuaikan.

Commit: [`dfd6762`](https://github.com/envfri/kampung-baru/commit/dfd6762)

## 0.28.2 · 2026-11-12 · Permainan lebih besar di layar desktop

### Perubahan

- Desktop: papan Congklak sekarang hampir dua kali lebih lebar, dengan nama, sisa waktu, dan petunjuk yang ikut membesar. _(pemain)_
- Desktop: papan Ular Tangga setinggi layar di sebelah kiri, sedangkan daftar pemain, catatan langkah, dadu, dan tombol lempar ada di panel kanan. _(pemain)_
- Desktop: kartu Ingat Jajanan lebih besar dan disusun 8 × 2 di tengah layar lebar. Tampilan di HP tidak berubah. _(pemain)_

Commit: [`973652d`](https://github.com/envfri/kampung-baru/commit/973652d)

## 0.28.1 · 2026-11-12 · Kartu rumah teman ikut disembunyikan saat main bareng

### Perbaikan

- Saat main bareng di rumah teman, kartu "Rumah …" (Ambil koin, Suka, Hadiah, Pulang) ikut disembunyikan supaya tidak mengintip di belakang papan di HP. Kartunya kembali setelah permainan selesai. _(pemain)_

Commit: [`1ed18f0`](https://github.com/envfri/kampung-baru/commit/1ed18f0)

## 0.28.0 · 2026-11-12 · Main bareng langkah demi langkah & latar bermotif

### Perubahan

- Congklak: biji diambil lalu dijatuhkan satu per satu ke tiap lubang (angkanya ikut berubah), ada tangan yang membawa sisa biji, jeda saat mengambil lagi, dan efek saat menembak biji lawan. _(pemain)_
- Ular Tangga Kampung: dadu berputar dulu, lalu bidak melompat kotak demi kotak, memanjat tangga bambu, meluncur mengikuti lengkung ular, maju dua langkah di Warung, dan bergoyang di Becek. _(pemain)_
- Waktu giliran berikutnya ditambah selama langkah sebelumnya dimainkan, dan kartu hasil baru muncul setelah langkah terakhir selesai. _(pemain)_
- Selama main bareng, kartu Sapa/Ngobrol di rumah dan bar Alun-alun disembunyikan supaya papan lebih lega; muncul lagi setelah permainan selesai. Papan Ular Tangga dan Congklak sekarang di tengah layar. _(pemain)_
- Latar di rumah dan alun-alun tidak lagi polos: motif kawung, daun, dan bunga melati yang tipis (satu gambar kecil, tetap ringan). _(pemain)_
- Teknis: congklakFrames, ularFrames, dan framesMs di @kb/shared dipakai server (tambahan waktu giliran) dan game (animasi); langkah terakhir membawa at & anim. Uji bareng & e2e disesuaikan.

Commit: [`e0d69c6`](https://github.com/envfri/kampung-baru/commit/e0d69c6)

## 0.27.0 · 2026-11-12 · Aksesori baru: jubah, sayap, topi, topeng & slot Dibawa

_36 aksesori baru dan slot kelima untuk barang yang dibawa di samping pet._

### Baru

- Punggung: Jubah Malam Berbintang, Jubah Batik Parang, Jas Hujan Bertudung, Jubah Kerah Tinggi, Selendang Penari, Sayap Merpati, Sayap Capung, Bakul Gendong, dan Tempurung Kura-kura. _(pemain)_
- Kepala: Udeng, Topi Penyihir, Bando Bunga Matahari, Helm Proyek, Topi Ember, Mahkota Daun, dan Topi Wisuda. Wajah & leher: Topeng Kayu, Kacamata Hati, Monokel Emas, Masker Batik, Kalung Kerang, Medali Juara, dan Syal Rajut Belang. _(pemain)_
- Warna baru dari aksesori lama: Jubah Pahlawan Biru, Hijau, dan Hitam; Sayap Kupu Merah Muda; Kupluk Biru; Baret Hitam; Syal Motif Hijau; dan Caping Merah Bata. _(pemain)_
- Slot baru "Dibawa": pet bisa membawa Balon (merah, kuning, biru), Lampion, atau Kincir Kertas di samping, bersamaan dengan aksesori kepala, wajah, leher, dan punggung. Atur di Lemari › Aksesori. Di mini-game, aksesori punggung dan yang dibawa tetap disembunyikan supaya tidak menghalangi. _(pemain)_

### Perubahan

- Kebanyakan dijual di Butik Benang (25–110 koin); Jubah Malam Berbintang, Jubah Kerah Tinggi, Sayap Merpati, Sayap Capung, Topi Penyihir, dan Monokel Emas di Toko Mutiara (3–8 Mutiara). _(pemain)_
- Lawan "Tempe" di Lomba Karung berganti nama jadi "Lupis". _(pemain)_
- Teknis: paket konten 10 (36 item), WEAR_SLOTS di @kb/shared (head, face, neck, back, hand) dipakai server, admin, dan Lemari; pilihan slot "Dibawa" di admin Item & harga. Uji baru: wear.test.ts.

Commit: [`d1c7930`](https://github.com/envfri/kampung-baru/commit/d1c7930)

## 0.26.2 · 2026-11-12 · Saran nama pet baru

### Perubahan

- Saran nama saat membuat pet tidak lagi memuat "Tempe"; diganti "Klepon". _(pemain)_

Commit: [`1797346`](https://github.com/envfri/kampung-baru/commit/1797346)

## 0.26.1 · 2026-11-12 · Daftar teman rapi di HP & pet berjalan halus

### Perubahan

- Uji e2e alun-alun menunggu syarat 1 menit sebelum melapor, supaya tidak gagal di mesin yang cepat.

### Perbaikan

- Daftar teman di HP tidak lagi berantakan saat ada teman di Alun-alun: nama terbaca utuh, tombol pindah ke baris bawah, dan "Susul ke Alun-alun" jadi tombol lebar tersendiri. _(pemain)_
- Pet tidak lagi seperti berpindah tempat tiba-tiba di komputer/HP yang memakai setelan "kurangi animasi": pet tetap berjalan halus di rumah, alun-alun, dan peta kampung (hanya goyangan langkah yang dimatikan). _(pemain)_
- Pet pemain lain yang berpindah jauh di alun-alun atau rumah teman sekarang berjalan menyusuri jalan, bukan langsung muncul di tempat baru. _(pemain)_

Commit: [`5b5b0b9`](https://github.com/envfri/kampung-baru/commit/5b5b0b9)

## 0.26.0 · 2026-11-12 · Panel admin baru: filter, modal konfirmasi, progres, dan tampilan HP

### Baru

- Semua tabel admin punya kotak cari, filter dropdown (pilihan yang aktif tampil sebagai chip yang bisa dihapus satu per satu), urutkan per kolom, jumlah baris per halaman, kolom yang bisa disembunyikan/diurutkan ulang (diingat per admin), dan ekspor CSV. Filter tersimpan di tautan, jadi bisa dibagikan ke admin lain.
- Menu samping baru: ikon, angka laporan & pembayaran yang perlu dicek, grup bisa dilipat, dan Ctrl K untuk mencari halaman atau pemain. Bar progres tipis saat memuat, notifikasi bertumpuk dengan tombol aksi, kerangka saat memuat, dan tampilan kosong yang jelas.
- Pemain: kartu ringkasan yang bisa diklik jadi filter, filter status/aktif/login/level/tanggal daftar/pembayaran, detail bertab (Ringkasan, Dompet, Tas, Pembayaran, Moderasi) dengan bar level, kebutuhan pet, dan jatah harian. Baru: bisukan obrolan dari admin, kirim notifikasi ke banyak pemain (admin), dan beri hadiah massal (owner saja).
- Dasbor: pilihan rentang (hari ini sampai 90 hari), tren dibanding kemarin, grafik dengan angka per hari saat kursor diarahkan, daftar "Perlu perhatian" (laporan, pembayaran macet, email gagal, event berjalan), paling dimainkan hari ini, dan status server. Diperbarui sendiri tiap 60 detik.
- Pembayaran: ringkasan hari ini, filter status/waktu/paket/mode, hitung mundur QR untuk yang menunggu, alur Dibuat → Dibayar → Mutiara terkirim di detail. Moderasi dipecah jadi tab Laporan / Obrolan alun-alun / Obrolan di rumah / Kata terlarang dengan aksi cepat dan tandai selesai massal. Log audit: filter admin, jenis aksi, waktu, dan detail Sebelum → Sesudah.
- Ekonomi & fitur: cari pengaturan, saringan "hanya yang beda dari bawaan", tombol kembalikan per nilai, bagian bisa dilipat, bar simpan yang muncul saat ada perubahan, dan modal Tinjau perubahan sebelum menyimpan.

### Perubahan

- Aksi berbahaya memakai modal konfirmasi. Blokir pemain, hapus data, ubah saldo besar (lebih dari 1.000 koin atau 100 Mutiara), menyalakan mode perawatan (ketik PERAWATAN), tarik Mutiara demo, dan cut-off peluncuran harus diketik dulu. Menutup form dengan perubahan belum disimpan juga ditanya dulu.
- Halaman lain ikut dirapikan: Item (filter set premium, aktif/nonaktif massal dengan Urungkan), Event (status & progres waktu), Aktivitas, Tugas, Peta & toko, Paket, Pengumuman, Media (unggah banyak + seret, filter), Broadcast (pratinjau layar kunci, ketik KIRIM untuk semua pemain), Email, WhatsApp (daftar nomor tersambung), Pusat notifikasi, Admin, Akun saya (indikator kekuatan password), Situs & SEO, Peluncuran (daftar langkah), Integrasi, dan Versi. Di HP tabel tampil sebagai kartu dan filter terbuka dari bawah.
- Teknis: endpoint daftar admin baru dengan filter, urut, total, dan ekspor CSV (routes/admin-extra.ts); /api/admin/dashboard, /api/admin/badges, mute, bulk-notify, bulk-gift (owner), dan reports/handle massal. Aktif/nonaktif item massal (admin-content.ts), daftar nomor WhatsApp (admin-comms.ts). Log audit pengaturan menyimpan perubahan Sebelum → Sesudah. Uji baru: admin-panel.test.ts, admin-content.test.ts, dan npm run test:e2e:admin.

### Perbaikan

- Menyimpan item premium dari admin tidak lagi menghapus kaitan set-nya, jadi efek suasana set di rumah pemain tetap jalan.

Commit: [`d0d23d2`](https://github.com/envfri/kampung-baru/commit/d0d23d2)

## 0.25.1 · 2026-11-12 · Halaman masuk admin lebih bersih

### Keamanan

- Halaman masuk panel admin tidak lagi menampilkan petunjuk tentang file konfigurasi server (.env, ADMIN_EMAIL, ADMIN_PASSWORD). Halaman ini terbuka untuk umum, jadi info teknis server tidak perlu terlihat.

Commit: [`53cf001`](https://github.com/envfri/kampung-baru/commit/53cf001)

## 0.25.0 · 2026-11-12 · Main bareng: Congklak, Ular Tangga Kampung, Balap Karung Live + set premium

_Tiga permainan baru untuk dimainkan bareng teman, lima set hiasan premium, dan pohon alun-alun yang tidak lagi menutupi pet._

### Baru

- Congklak (2 pemain) di rumah: Main bareng › Congklak. Tiap lubang berisi 7 biji. Biji terakhir jatuh di lumbungmu = jalan lagi, di lubang berisi = ambil dan bagi lagi, di lubang kosongmu = tembak biji lawan di seberangnya. Giliran 15 detik. _(pemain)_
- Ular Tangga Kampung (2–4 pemain) di rumah atau di tikar Ular Tangga di alun-alun: naik tangga bambu, turun lewat ular sawah, kotak Warung maju 2, kotak Becek diam sekali. Giliran 10 detik. _(pemain)_
- Balap Karung Live (2–5 pemain) di garis start alun-alun: semua lomba bersamaan dan saling melihat posisi masing-masing. Kontrolnya sama dengan Lomba Karung (KIRI/KANAN bergantian), memakai energi & jatah Lomba Karung, hadiahnya lebih besar. _(pemain)_
- Saat ada yang mengajak main, yang lain di tempat itu mendapat kartu ajakan (Nanti / Ikut main). Permainan mulai otomatis saat kursi penuh atau hitung mundur habis, dan pengajak bisa menekan Mulai sekarang. Yang tidak ikut bisa menonton. _(pemain)_
- Lima set hiasan premium di Toko Mutiara (tab Set): Taman Malam, Keraton, Kafe Kopi Kampung, Pantai, dan Kamar Bintang. Ada perabot, dinding, dan lantai baru, sebagian bergerak (kolam koi, lampu berkelip, uap kopi, ikan berenang). _(pemain)_
- Beli satu set sekaligus lebih hemat 20%, dihitung dari item yang belum kamu punya. Pasang minimal 3 item dari set yang sama di satu ruangan untuk memunculkan suasana khususnya (mis. bintang berkelip di Kamar Bintang). _(pemain)_

### Perubahan

- Pohon di alun-alun dan halaman lebih kecil. Daun pohon jadi tembus pandang saat ada pet di belakangnya, jadi pet tidak lagi tertutup. _(pemain)_
- Hadiah: Congklak & Ular Tangga memakai jatah dan hadiah Main bareng (Congklak menang 25 / kalah 10 / seri 15 koin; Ular Tangga 25/15/10/5 menurut peringkat). Balap Karung Live = hadiah Lomba Karung + 5 koin per peringkat. Semua mengikuti pengali event. _(pemain)_
- Teknis: sesi permainan di memori server (routes/bareng.ts, aturan di shared/bareng.ts) dengan giliran otomatis saat waktu habis dan pemain hilang 15 detik dianggap keluar; data permainan ikut sinkron rumah/alun-alun. Paket konten 9 (30 item premium, 12 aktivitas), POST /api/shop/bundle, pengaturan premium (bundleDiscount, bonusMin). Uji server bareng.test.ts dan npm run test:e2e:bareng.

Commit: [`467f77e`](https://github.com/envfri/kampung-baru/commit/467f77e)

## 0.24.0 · 2026-11-11 · Kartu profil & ajakan berteman

### Baru

- Ketuk pet atau label nama orang lain di Alun-alun, rumah teman, atau rumahmu untuk membuka kartu profilnya: nama pet, pemilik, level, dan tempat. Dari kartu ini kamu bisa Ajak berteman, Kirim hati, atau langsung Kunjungi rumahnya kalau sudah berteman. _(pemain)_
- Ajakan berteman harus diterima dulu: yang diajak melihat kartu ajakan (Terima / Tolak), ajakannya juga tersimpan di menu Teman › Ajakan berteman selama 14 hari. Kalau dua orang saling mengajak, langsung berteman. Berteman lewat kode teman tetap langsung. _(pemain)_

### Perubahan

- "Terima ajakan berteman dari orang yang ditemui" bawaannya mati. Saat pertama masuk Alun-alun kamu ditanya sekali "Mau punya teman baru?"; bisa diubah kapan saja di Pengaturan › Privasi. _(pemain)_
- Tombol Orang di alun-alun & rumah teman serta daftar Tamu di rumahmu diganti kartu profil. Laporkan, Blokir, dan Antar pulang ada di bagian bawah kartu. Mengetuk pet orang lain tidak lagi langsung mengirim hati: pakai tombol Kirim hati. _(pemain)_
- Migrasi 022 (users.friend_requests bawaan false untuk semua pemain, users.friend_prompt_at); /api/friends/relations memberi status closed; label nama bisa difokus keyboard sebagai pengganti daftar. Tes server & e2e alun-alun/kunjungan diperbarui.

### Keamanan

- Ajakan hanya untuk orang yang benar-benar sedang/baru saja (10 menit) berada di tempat yang sama, maksimal 30 per hari. Penolakan tidak diberitahukan dan yang menolak tidak diganggu lagi selama 7 hari. Blokir membatalkan ajakan. _(pemain)_

Commit: [`1524edb`](https://github.com/envfri/kampung-baru/commit/1524edb)

## 0.23.0 · 2026-11-11 · Ajak berteman (dasar server)

### Baru

- Dasar ajakan berteman untuk pemain yang bertemu di alun-alun / rumah teman: tabel friend_requests (migrasi 021), API ajakan, kabar live lewat sinkron, notifikasi Ajakan berteman & Ajakan berteman diterima, pengaturan privasi. Tampilannya diganti kartu profil di 0.24.0.

Commit: [`d7d1ff9`](https://github.com/envfri/kampung-baru/commit/d7d1ff9)

## 0.22.1 · 2026-11-11 · Akun Instagram yang benar: @playbupi

### Perbaikan

- Akun Instagram BUPI yang benar adalah @playbupi (sebelumnya tertulis @playbudi) di halaman perawatan, layar depan, Pengaturan › Tentang, dan data untuk Google. _(pemain)_
- Server yang sudah menyimpan Situs & SEO dengan akun lama otomatis diperbaiki saat versi ini berjalan; akun lain yang diisi admin tidak diubah. Halaman perawatan statis (Caddy) dan aset Instagram (marketing/instagram, npm run instagram) dibuat ulang.

Commit: [`4221284`](https://github.com/envfri/kampung-baru/commit/4221284)

## 0.22.0 · 2026-11-11 · SEO, pratinjau tautan & mode perawatan

### Baru

- Mode perawatan: halaman beranimasi (pet berhelm proyek memalu papan "DIRAPIKAN", temannya menyunggi batu bata) dengan perkiraan selesai & hitung mundur, tautan Instagram @playbupi, dan cek otomatis. Pemain yang sedang main langsung dialihkan lalu kembali ke game sendiri begitu perawatan selesai. Progres tetap aman. _(pemain)_
- Tautan BUPI yang dibagikan ke WhatsApp, Facebook, X, atau Telegram kini tampil dengan gambar & judul. Tautan undangan teman tampil sebagai "Nama ngajak kamu main BUPI!". _(pemain)_
- Layar depan berisi hal-hal yang bisa dilakukan di BUPI dan tautan media sosial. Ikuti kabar terbaru di Instagram @playbupi (juga di Pengaturan › Tentang). _(pemain)_
- Admin › Situs & SEO: judul, deskripsi, kata kunci, gambar pratinjau (bawaan atau dari Media), izin mesin pencari, verifikasi Google Search Console/Bing, akun media sosial (Instagram, TikTok, YouTube, Facebook, X), dengan pratinjau hasil Google & kartu tautan. Mode perawatan dinyalakan/dimatikan dari sini (dengan perkiraan selesai, teks, dan izin admin tetap main), tercatat di Log audit, dan ditandai merah di semua halaman admin.
- SEO: tag title/description/canonical/robots, Open Graph & kartu X lengkap (gambar 1200×630), data terstruktur JSON-LD (WebSite, Organization + akun sosial, VideoGame gratis), robots.txt, sitemap.xml, favicon.ico, konten noscript, dan X-Robots-Tag noindex untuk API/admin/bayar. Server uji otomatis tidak diindeks; indeks hanya di produksi ber-HTTPS.

### Perubahan

- Mode perawatan membalas HTTP 503 + Retry-After (aman untuk peringkat Google). Panel admin, webhook ZePay/Mailketing/Klik Flow, file statis, dan /healthz tetap jalan. Halaman perawatan statis opsional untuk Caddy saat server dimulai ulang (lihat DEPLOY.md). Aset dibuat dengan npm run site-assets; uji baru: tes server Situs & SEO dan npm run test:e2e:situs.

Commit: [`8d45259`](https://github.com/envfri/kampung-baru/commit/8d45259)

## 0.21.1 · 2026-11-11 · Audit alun-alun

### Baru

- Pengingat di obrolan alun-alun: jangan bagikan kode akun, kode pindah perangkat, nomor, atau alamat. Tim BUPI tidak pernah memintanya. _(pemain)_
- Tombol Main di bar alun-alun: pilih nonton, komidi putar, ayunan, berteduh, duduk, atau jajan tanpa harus mengetuk bendanya. _(pemain)_
- Migrasi 020 (users.chat_muted_until). Admin: Buka bisu di Moderasi & detail pemain, jumlah pelapor berbeda per 7 hari. Tes alun-alun diperluas (jam panggung tetap, laporan, bisu, filter, batas 0, kejadian setelah dibuat ulang, nama terlarang).

### Perubahan

- Main di alun-alun diberi jeda 3 detik; setelah jatah harian habis tetap boleh main tanpa koin, XP, ceria, atau kemajuan tugas. Joget bareng dihitung dari joget sungguhan saat musik. Foto alun-alun masuk album yang memotret & temannya saja, dan tidak dihitung untuk lencana foto di rumah teman. _(pemain)_

### Perbaikan

- Mandi atau nampan makan yang belum selesai di rumah tidak lagi membuat alun-alun macet. Ketuk jalan batu kini membuat pet berjalan ke sana, ketukan lantai tidak mengganggu aktivitas yang sedang berjalan, menu aktivitas tidak tertutup bar, dan label nama tidak lagi menumpuk jadi kolom panjang saat ramai (ada label "(kamu)" untuk pet sendiri). _(pemain)_
- Obrolan & ekspresi lama tidak diputar ulang saat baru masuk, tidak ada pemberitahuan setiap orang asing datang/pergi, pemberitahuan foto hanya bila kamu ikut difoto, foto alun-alun bergaya luar ruang, dan menyusul teman ke alun-alun yang sudah penuh diberi tahu. _(pemain)_
- Server: nomor urut kejadian bersama (obrolan tidak hilang saat alun-alun kosong dibuat ulang), pengaturan bernilai 0 dihormati, alun-alun yang ditutup juga menolak obrolan/aksi/foto/laporan, laporan dengan ID salah tidak lagi error 500, kabar masuk tidak membanjiri saat keluar-masuk cepat, log obrolan alun-alun dibersihkan setelah 60 hari. Game: penanganan galat jaringan, posisi terbaru dikirim saat masuk & berfoto, polling lebih jarang saat sendirian, dan gambar pet lain disimpan per pet.

### Keamanan

- Laporan hanya sah dari pemain yang sedang bertemu dengan yang dilaporkan di alun-alun yang sama (dan sudah 1 menit di sana). Akun sekali pakai tidak bisa lagi membisukan orang lain. Bisu 30 menit hanya sekali per gelombang laporan (tidak diperpanjang terus), tersimpan di server, berlaku di alun-alun & rumah, dan bisa dibuka moderator.
- Filter obrolan diperketat: yang disimpan & disiarkan adalah teks yang sudah dibersihkan; karakter pembalik arah, huruf mirip dari aksara lain, tanda gabung & angka aksara lain ditolak; kode akun / kode pindah perangkat dan nomor yang dicicil beberapa pesan ditolak; kata terlarang yang dieja per huruf tertangkap. Nama yang menyamar jadi tim BUPI (Admin, Moderator, Tim BUPI, ...) tidak bisa dipakai. _(pemain)_

Commit: [`2738769`](https://github.com/envfri/kampung-baru/commit/2738769)

## 0.21.0 · 2026-11-11 · Alun-alun kampung

_Alun-alun sudah dibuka! Jalan-jalan ke sana dari peta kampung, ketemu pemain lain, nonton panggung, naik komidi putar, jajan, dan joget bareng._

### Baru

- Alun-alun di peta kampung: lapangan luas tempat semua pemain berkumpul, dengan beringin kembar, air mancur, jalan batu, bangku, lampu taman, komidi putar, ayunan, dan gerobak jajanan. _(pemain)_
- Panggung hiburan bergiliran: Orkes Kampung, Wayang Kardus, Tari Payung, dan Sulap Pak Badut. Semua orang menonton acara yang sama; saat musik main, tekan Joget untuk joget bareng (makin ramai makin ceria). _(pemain)_
- Main di alun-alun: ketuk benda untuk nonton, naik komidi putar, main ayunan, berteduh di bawah beringin, duduk santai, atau jajan Es Dawet, Bakso, dan Arum Manis. Ada hadiah kunjungan harian dan hadiah main (dibatasi per hari). _(pemain)_
- Ngobrol, ekspresi, dan foto bareng dengan pet di sekitarmu, seperti saat berkunjung ke rumah teman. Satu alun-alun maksimal 20 orang; kalau penuh otomatis dibuka Alun-alun 2. Teman yang sedang di alun-alun bisa disusul dari daftar Teman. _(pemain)_
- Tugas harian "Jalan-jalan ke Alun-alun" serta lencana Anak Alun-alun dan Raja Joget. _(pemain)_
- Admin: Moderasi menampilkan laporan pemain (dengan obrolan terakhirnya, tandai selesai) dan obrolan alun-alun; pengaturan Ekonomi & fitur › Alun-alun (buka/tutup, kapasitas, ketik bebas atau frasa saja, hadiah). Tautan langsung #/players/<id> membuka detail pemain.
- Migrasi 019 (square_chat, reports, jenis lokasi square), paket konten v8. API: /api/square (sync, leave, say, act, photo, report), /api/admin/square-chat, /api/admin/reports. Peta kampung diperlebar ke 1260. Tes: square.test.ts & npm run test:e2e:alun.

### Perbaikan

- Frasa siap pakai obrolan di rumah sendiri kini muncul (pengaturan kunjungan sebelumnya tidak terkirim ke game). _(pemain)_

### Keamanan

- Karena di alun-alun bisa bertemu orang yang bukan teman: obrolan disaring (kata terlarang, tautan & nomor ditolak) dengan frasa siap pakai, pemain bisa Laporkan atau Blokir (yang diblokir tidak saling melihat & mendengar sama sekali), tiga laporan dari pemain berbeda dalam satu jam membisukan obrolan pemain itu 30 menit, dan semua obrolan tercatat untuk moderasi. _(pemain)_

Commit: [`c6b1e76`](https://github.com/envfri/kampung-baru/commit/c6b1e76)

## 0.20.1 · 2026-11-11 · Audit rumah tersambung & atur denah

### Baru

- Saat Atur mebel, ada peringatan bila sebuah ruangan jadi tidak bisa dimasuki karena jalannya tertutup mebel. _(pemain)_

### Perubahan

- Main bareng sekarang lewat ajakan: yang memulai mengajak, teman lain memilih sendiri "Ikut main" atau "Tidak" (15 detik). Jatah main bareng harian hanya terpakai kalau kamu ikut. Kalau tidak ada yang ikut, ajakan batal sendiri. _(pemain)_
- Foto bareng berisi pet tuan rumah, yang memotret, dan pet yang sedang satu ruangan dengannya. _(pemain)_
- API main bareng: action join / begin, fase ajak → main (event coop_join, coop_go; why sepi/batal). Tes: ajakan & blokir di main bareng, foto se-ruangan & blokir, validasi sinkron, uji "Susun otomatis" yang sungguhan.

### Perbaikan

- Atur denah: kamera tidak lagi bergeser sendiri saat ruangan dipindah, ruangan lain tidak ikut bergeser saat satu ruangan dibawa ke pojok belakang, ruangan baru bisa diseret setelah dipilih (seret di tempat lain = geser layar, cubit tetap bisa), dan ada tombol nama ruangan untuk memilih tanpa mengetuk gambar. _(pemain)_
- Pet tidak lagi berbelok ke petak acak saat diminta pindah ruangan, tetap berjalan ke ruangan pilihan setelah selesai mandi/beraktivitas/tidur, dan tidak lagi berdiri di atas kasur setelah bangun. Tamu tetap bisa berjalan walau pet tuan rumah sedang tidur. _(pemain)_
- Rumah lebih ringan di HP: hanya ruangan yang berubah yang digambar ulang, remah di lapisan sendiri. Mebel yang menempel ke dinding pemisah tidak lagi tergambar di depan dinding. Jendela & lukisan di pratinjau admin tidak lagi mencuat melewati dinding.
- Atur denah otomatis dibatalkan saat pindah layar atau ganti akun; semua masalah denah (bertumpuk, terpisah, terlalu jauh) punya pesan sendiri. Tamu yang pulang langsung hilang dari rumah walau tuan rumah sendirian.

### Keamanan

- Pemain yang saling memblokir tidak pernah ikut main bareng yang sama dan tidak ada di foto yang sama (foto tidak masuk album / lukisan mereka).
- Sinkron rumah live: ruangan yang dikirim harus milik tuan rumah dan posisi dibatasi ukuran ruangannya (cache daftar ruangan dibersihkan saat ruangan dibeli/diperluas). Batas koordinat denah diperlebar (±1000) supaya denah yang sah tidak tertolak setelah digeser.

Commit: [`d297ac2`](https://github.com/envfri/kampung-baru/commit/d297ac2)

## 0.20.0 · 2026-11-11 · Atur denah sendiri

_Sekarang kamu bisa mengatur letak ruangan sendiri: halaman di samping, dapur di belakang, sesukamu. Pintunya muncul sendiri._

### Baru

- Atur denah (Rumahku › Atur denah): ketuk ruangan, lalu geser dengan jari atau tombol panah. Pintu muncul sendiri di dinding yang menempel, dinding tinggi berjendela menyesuaikan sisi belakang rumah. _(pemain)_
- Ruangan tidak bisa ditumpuk. Ruangan yang belum menempel ke ruangan lain diberi garis merah dan harus ditempelkan dulu sebelum disimpan, supaya pet selalu bisa berjalan ke semua ruangan. _(pemain)_
- Susun otomatis: kembalikan denah ke susunan rapi bawaan kapan saja. Ruangan yang baru dibeli langsung menempel ke denahmu. _(pemain)_
- Migrasi 018 (rooms.gx, rooms.gy). API: POST /api/room/plan { rooms: [{ id, gx, gy }] } atau { auto: true }, kode galat plan_overlap / plan_apart; /api/room/expand mengembalikan planReset. @kb/shared: houseLayout memakai letak tersimpan (yang bertumpuk/terpisah disusun ulang), opsi strict, dan planProblem untuk validasi.

### Perubahan

- Kalau ruangan yang diperluas jadi menabrak ruangan lain di denahmu, denah kembali tersusun otomatis (ada pemberitahuan) dan bisa diatur lagi. _(pemain)_
- Teman yang berkunjung melihat denah rumahmu persis seperti yang kamu atur.

Commit: [`01eae37`](https://github.com/envfri/kampung-baru/commit/01eae37)

## 0.19.0 · 2026-11-11 · Rumah tersambung

_Semua ruanganmu kini menyambung jadi satu rumah: kamar, ruang tamu, dapur, kamar mandi, dan halaman tampil sekaligus. Pet berjalan antarruangan lewat pintu._

### Baru

- Rumah tersambung: ruangan yang kamu beli tidak lagi dipilih satu per satu, tapi tampil menyambung jadi satu rumah. Ruangan dalam disusun rapat dengan dinding rendah berpintu di antaranya, dan halaman ada di depan rumah. _(pemain)_
- Pet berjalan sendiri ke ruangan lain lewat pintu: ketuk lantai ruangan mana pun, atau pilih ruangan dari Rumahku. Kamera mengikuti ruangan tempat pet berada. _(pemain)_
- Tombol "Seluruh rumah" untuk melihat semua ruangan sekaligus. Rumah bisa digeser dengan jari, dicubit untuk memperbesar, atau digulir dengan mouse; tombol "Ikuti pet" membawa kamera kembali. _(pemain)_
- Denah otomatis (@kb/shared houseLayout): ruangan diletakkan supaya rumah sepadat mungkin, pintu di petak kosong terdekat ke tengah sisi bersama (bergeser bila tertutup mebel), dinding tinggi hanya bila tidak menutupi ruangan lain. Tidak ada perubahan database; ruangan yang diperluas atau dibeli membuat denah menyesuaikan sendiri.

### Perubahan

- Atur mebel per ruangan: ruangan yang sedang diatur terang, ruangan lain diredupkan. Ketuk ruangan lain untuk mengaturnya (simpan dulu perubahannya). _(pemain)_
- Kunjungan bareng satu rumah: teman yang sedang di dapur, halaman, atau ruangan lain tetap terlihat dan bisa diajak main bareng atau ikut foto bareng. _(pemain)_
- Jendela & lukisan ada di dinding belakang rumah. Remah & bulu rontok muncul di ruangan tempat pet berada. Kalau pet tidur, ia berjalan ke kasur walau kasurnya di ruangan lain.
- API: /api/house/:id/sync mengembalikan semua anggota rumah beserta roomId (posisi tetap per ruangan), elsewhere selalu kosong; main bareng & foto bareng mencakup semua yang ada di rumah; posisi hingga 16 petak. Tes baru: house-plan.test.ts dan npm run test:e2e:rumah.

Commit: [`f423382`](https://github.com/envfri/kampung-baru/commit/f423382)

## 0.18.1 · 2026-11-11 · Audit kunjungan bareng

### Baru

- Blokir pemain dari daftar tamu (Tamu › Blokir): langsung diantar pulang, berhenti berteman, dan tidak bisa menambahkanmu atau berkunjung lagi. Kelola di Pengaturan › Teman & tamu. _(pemain)_
- Hapus foto dari albummu sendiri. Kalau kamu memilih tidak memajang foto, foto berikutnya tidak lagi otomatis dipajang di lukisan. _(pemain)_
- Migrasi 017 (blocks, users.photo_off). API: POST/GET /api/blocks, DELETE /api/blocks/:id, DELETE /api/photos/:id; /api/house/:id/sync mengirim boot id.

### Perbaikan

- Main bareng: yang menekan Berhenti hanya keluar sendiri (permainan tetap jalan untuk yang lain), permainan yang dihentikan tanpa satu langkah pun tidak memakai jatah hadiah, dan bola pindah ke pemain lain bila pemegangnya pergi. _(pemain)_
- Ekspresi yang ditekan cepat tidak lagi hilang, obrolan tetap muncul setelah server diperbarui, dan dialog/kartu yang muncul tidak lagi bergeser sesaat saat dibuka. _(pemain)_
- Server: rumah kosong & catatan sementara di memori dibersihkan berkala (tidak menumpuk), pencarian pemain main bareng tidak lagi memindai semua rumah, baris pet dikunci berurutan (mencegah deadlock Postgres saat dua pemain saling berkunjung), batas jatah main bareng atomik, dan pemain yang bergabung bersamaan tidak lagi melebihi batas tamu. Klien lebih hemat: rumah yang tidak live dicek tiap 15 detik, tuan rumah tanpa tamu tiap 8 detik.

### Keamanan

- Tamu yang diantar pulang tidak bisa lagi beraksi, mengobrol, atau memotret di rumah itu. Berhenti berteman langsung berlaku. Foto bareng hanya bisa diambil dari dalam ruangan (tidak bisa memotret tamu lain dari jauh), dengan notifikasi maksimal sekali per jam per pemotret.
- Aksi ke pet teman diberi jeda 4 detik dan batas harian per teman; buku tamu hanya mencatat aksi berhadiah & camilan sehingga tidak bisa dibanjiri. Filter obrolan menormalkan karakter tak terlihat & angka lebar penuh.

Commit: [`e41aaaf`](https://github.com/envfri/kampung-baru/commit/e41aaaf)

## 0.18.0 · 2026-11-11 · Perluas ruangan

_Ruanganmu kini bisa diperluas sampai 12×12. Mebel tetap di tempatnya, dan main bareng teman jadi lega._

### Baru

- Perluas ruangan: tiap ruangan bisa diperbesar bertahap (mis. 6×6 → 8×8 → 10×10 → 12×12) di Rumahku atau di Toko Bangunan. Lantai baru bertambah di sisi depan, mebel yang sudah ada tidak bergeser, dan batas jumlah barang ikut bertambah. _(pemain)_
- Admin → Ekonomi & fitur → Rumah: maxSize (ukuran maksimal, sampai 14), expandStep (tambahan petak per perluasan), expandCoins (harga perluasan ke-1, ke-2, dst.). Migrasi 016 (rooms.size). API: POST /api/room/expand.

### Perbaikan

- Saat banyak teman berkunjung, pet tidak lagi bertumpuk di satu tempat: tiap pet mencari tempat sendiri dengan jarak dari pet lain. _(pemain)_

### Keamanan

- Obrolan di rumah disimpan 60 hari dan buku tamu 180 hari, lalu dihapus otomatis.

Commit: [`89e14c9`](https://github.com/envfri/kampung-baru/commit/89e14c9)

## 0.17.0 · 2026-11-11 · Kunjungan bareng: pet ikut main ke rumah teman

_Pet-mu kini ikut berkunjung. Main dengan pet teman, ngobrol, masak bareng, lempar bola, dan foto bareng. Kalau teman sedang online, kalian tampil bersama di rumah yang sama._

### Baru

- Pet-mu ikut berkunjung ke rumah teman dan berjalan-jalan di sana. Ketuk lantai untuk memindahkannya. _(pemain)_
- Main dengan pet teman: Sapa, Peluk, kasih Camilan dari tasmu (Kenyang pet teman bertambah), Kejar-kejaran, dan Duduk bareng. Ada hadiah koin untuk beberapa kali main per teman per hari, dan tuan rumah melihatnya di Buku tamu. _(pemain)_
- Main bareng langsung: kalau teman sedang di rumahnya atau teman lain sedang berkunjung, semua pet tampil bersama di ruangan yang sama (sampai 4 tamu sekaligus), lengkap dengan nama di bawah pet. _(pemain)_
- Ngobrol pakai frasa siap pakai atau ketik sendiri (tautan, nomor, dan kata kasar otomatis ditolak), plus ekspresi: lambai, tertawa, sayang, kaget. _(pemain)_
- Masak bareng: ikuti resep bergiliran, kalau berhasil semua pemain dapat koin dan makanan. Lempar bola: oper bola tepat waktu bersama-sama. _(pemain)_
- Foto bareng (gaya Senyum, Lompat, atau Peluk): masuk album semua pet yang ada di foto dan bisa dipajang di lukisan dinding rumahmu. _(pemain)_
- Status online di daftar Teman (di rumah / main ke rumah siapa / ramai berapa tamu), tab baru Buku tamu dan Album, serta pengaturan privasi: sembunyikan status online atau matikan main bareng langsung di rumahmu. Tuan rumah bisa mengantar tamu pulang. _(pemain)_
- Admin: bagian Kunjungan bareng di Ekonomi & fitur (aktif/nonaktif, jumlah tamu live, hadiah, ketik bebas, daftar frasa, batas main bareng & foto per hari) dan daftar obrolan terbaru di Moderasi kata. Notifikasi baru: tamu main dengan pet-mu, foto bareng. Tugas harian "Main ke rumah teman" dan lencana Tetangga Akrab, Koki Kampung, Kenangan Bareng.
- Migrasi 015 (visit_acts, house_chat, photos, photo_members; users.show_online, live_visits, featured_photo, guestbook_seen_at). API: /api/visit/:id/act, /api/house/:id/sync|leave|say|kick|coop|photo, /api/photos, /api/guestbook, /api/presence, /api/me/privacy. Keadaan rumah live disimpan di memori server (polling ±0,9 detik; tuan rumah tanpa tamu 5 detik).

Commit: [`d2371b4`](https://github.com/envfri/kampung-baru/commit/d2371b4)

## 0.16.1 · 2026-11-11 · Akhir mini-game lebih jelas

### Perbaikan

- Balap Bakiak: tim kini benar-benar melewati bendera finis dulu ("Finis!") sebelum hasil muncul. Gerakan tim lebih halus, pet-mu di depan, dan garis finis tidak lagi di ujung layar HP. _(pemain)_
- Lomba Karung: pet berhenti tepat di garis finis yang tergambar (sebelumnya berhenti sebelum garis) lalu melompatinya; lawan tetap berlomba sebentar sebelum papan hasil. _(pemain)_
- Semua mini-game memberi tanda akhir sebelum kartu hasil: "Waktu habis!", "Sampai puncak!" (Panjat Pinang), atau total putaran Gasing. _(pemain)_
- Lomba Karung punya batas waktu (semua lawan finis + 8 detik) dan Gasing melepas otomatis setelah 8 detik, supaya pemain yang berhenti tidak terjebak di layar permainan tanpa tombol keluar. _(pemain)_

Commit: [`0419067`](https://github.com/envfri/kampung-baru/commit/0419067)

## 0.16.0 · 2026-11-11 · Persiapan peluncuran: Mutiara uji aman & cut-off

### Baru

- Pembayaran uji (simulasi atau kunci uji ZePay) ditandai "uji" di admin › Pembayaran, dan Mutiara-nya bisa ditarik kembali dari admin › Peluncuran.
- Admin › Peluncuran: cut-off supaya semua pemain mulai dari 0 saat produksi dibuka (reset progres dengan akun tetap, atau hapus semua pemain). Konten & pengaturan admin tidak tersentuh, catatan pembayaran sungguhan dilindungi, wajib ketik RESET BUPI, tercatat di log audit.
- Migrasi 014 (payments.test, payments.revoked_at; pembayaran mock lama otomatis ditandai uji). API admin: GET /api/admin/launch, POST /api/admin/launch/revoke-demo, POST /api/admin/launch/reset.

### Perubahan

- Sebelum peluncuran resmi, menu Mutiara memberi tahu bahwa pembelian belum dibuka; Mutiara tetap bisa didapat dari hadiah harian, tugas, dan event. _(pemain)_

### Keamanan

- Server produksi yang masih memakai pembayaran simulasi (PAYMENT_PROVIDER=mock): pembelian Mutiara terkunci untuk pemain (game menampilkan "Pembelian Mutiara belum dibuka"); halaman simulasi & checkout hanya bisa dipakai admin yang sedang login di browser yang sama.

Commit: [`3836f4d`](https://github.com/envfri/kampung-baru/commit/3836f4d)

## 0.15.0 · 2026-11-11 · Simpan progres & pindah perangkat

_Main tanpa daftar tetap aman: simpan pet-mu ke Google atau email, atau pindah ke HP lain pakai kode sekali pakai._

### Baru

- Simpan progres: hubungkan akun tamu ke Google atau email dari Pengaturan › Akun. Pet, rumah, dan temanmu tetap sama, dan bisa dibuka di HP atau browser lain dengan masuk memakai Google/email yang sama. _(pemain)_
- Kode pindah perangkat: buat kode sekali pakai di Pengaturan › Akun, lalu ketik di HP/browser baru lewat "Punya kode pindah perangkat?". Tanpa perlu Google atau email. _(pemain)_
- Pengingat Simpan progres untuk pemain tamu (setelah beberapa hari main, Lv 3, teman pertama, atau menang duel), bisa ditunda. _(pemain)_
- Kalau perangkat ini sedang memakai akun lain, game bertanya dulu sebelum pindah akun supaya progres tidak hilang tanpa sengaja. _(pemain)_
- Admin → Ekonomi & fitur: bagian Akun (kode pindah aktif/nonaktif, masa berlaku kode, kapan pengingat Simpan progres muncul & lama tunda).
- Migrasi 013 (transfer_codes). API: POST /api/auth/transfer, POST /api/auth/transfer/redeem; login Google/email/Facebook dan tebus kode menolak pindah akun tanpa { switch: true } (kode identity_in_use / transfer_confirm berisi ringkasan kedua akun). Kode OTP email baru dihapus setelah login berhasil.

### Perubahan

- Sesi masuk diperpanjang otomatis selama dipakai: pemain aktif (termasuk tamu) tidak lagi terlempar keluar setelah 180 hari. _(pemain)_

Commit: [`869501b`](https://github.com/envfri/kampung-baru/commit/869501b)

## 0.14.0 · 2026-11-11 · Duel dengan teman

_Adu skor mini-game dengan teman: main bareng saat sama-sama online, atau kirim tantangan dan temanmu melawan bayangan permainanmu._

### Baru

- Duel Teman: tantang teman main Balap Bakiak, Gasing, atau Tangkap Layangan dengan soal yang sama persis. Buka dari menu Teman (tombol Duel di tiap teman) atau Balai Main. _(pemain)_
- Main bareng: kalau kalian berdua ada di ruang duel, permainan mulai bersamaan dan skor lawan terlihat langsung di layar. _(pemain)_
- Tantangan: tidak perlu menunggu teman online. Main duluan, nanti temanmu melawan "bayangan" permainanmu. _(pemain)_
- Hadiah koin untuk kedua pemain (menang lebih banyak, kalah tetap dapat), tanpa taruhan. Ada lencana Jagoan Duel dan tugas harian Adu seru. _(pemain)_
- Admin → Ekonomi & fitur: bagian Duel (aktif/nonaktif, batas duel per hari, koin menang/seri/kalah, XP, masa berlaku tantangan). Notifikasi baru di Pusat notifikasi: tantangan duel masuk dan hasil duel.
- Migrasi 012 (tabel duels). API: /api/duels (daftar & buat), /api/duels/:id (lihat, ready, start, progress, finish, decline). Skor duel diputar ulang di server dari langkah pemain; progres main bareng disimpan di memori server. Paket konten v6: lencana b-duel dan tugas harian h-duel.

Commit: [`6a7ac8b`](https://github.com/envfri/kampung-baru/commit/6a7ac8b)

## 0.13.1 · 2026-11-11 · Rapi di layar komputer

### Perbaikan

- Di layar komputer, tombol mini-game (Kiri/Kanan, Lepas gasing, Panjat!) tidak lagi melebar selebar layar. _(pemain)_
- Warung Jamu di peta tidak lagi tertimpa pohon, dan tempat yang diklik tidak memunculkan kotak garis. _(pemain)_
- Spasi yang hilang di keterangan tab Terfavorit.

Commit: [`f0acdd0`](https://github.com/envfri/kampung-baru/commit/f0acdd0)

## 0.13.0 · 2026-11-10 · Pet terasa hidup: rawat dengan sentuhan, jamu, lencana, mini-game Nusantara

_Wajah pet kini ikut perasaannya. Suapi, mandikan, dan tidurkan dengan sentuhan. Ada Warung Jamu, lencana, empat mini-game baru, dan suka rumah teman._

### Baru

- Wajah pet ikut perasaannya: senang tersenyum lebar, lapar berair mata, capek sayu dan menguap, kotor bernoda dan dikerubungi lalat, sakit berkompres. Matanya mengikuti jarimu. _(pemain)_
- Makan: buka nampan lalu seret makanan ke mulut pet (atau ketuk). Pet mangap dan mengunyah. _(pemain)_
- Mandi: gosok badan pet dengan sabun sampai berbusa, lalu bilas dengan gayung. _(pemain)_
- Tidur: matikan lampu, pet naik ke kasur dan energinya terisi pelan-pelan. Pet bangun sendiri saat segar (ada notifikasi), atau bangunkan kapan saja. _(pemain)_
- Pet suka berceletuk sesuai suasana hatinya. _(pemain)_
- Pet bisa sakit ringan bila lama dibiarkan lapar dan kotor. Belikan jamu di Warung Jamu (Peta Kampung, sisi kanan) untuk menyembuhkannya. _(pemain)_
- Kebanyakan makan bikin pet gembul. Olahraga dengan Sepeda Statis atau lompat tali di Matras Senam (Mebel Jati). _(pemain)_
- Remah dan bulu rontok muncul di lantai. Ketuk untuk menyapu dan dapat koin. _(pemain)_
- Lencana: 15 pencapaian dengan hadiah (Tugas › Lencana). _(pemain)_
- Mini-game baru di Balai Main: Balap Bakiak, Gasing, Tangkap Layangan, dan Panjat Pinang (khusus event Agustusan). _(pemain)_
- Suka rumah teman saat berkunjung (sekali seminggu), dan lihat Rumah terfavorit minggu ini di menu Teman. _(pemain)_
- Admin → Ekonomi & fitur: bagian Tidur, Kesehatan, Berat badan, Remah, Celetukan pet (satu baris satu kalimat), dan pengaturan 4 mini-game baru. Item makanan bisa ditandai "menyembuhkan"; Aktivitas punya efek "berat"; Tugas punya jenis Lencana.
- Notifikasi baru di Pusat notifikasi: pet bangun tidur, pet sakit, rumah disukai.
- Migrasi 011 (pets: sleep_from, sick_at, weight, crumbs_at; quests kind badge; house_likes). API: /api/sleep, /api/sweep, /api/visit/:id/like, /api/houses/top; aksi "tidur" dari PWA lama kini memulai tidur. Paket konten v5: Warung Jamu, 4 jamu, olahraga, 15 lencana, 3 tugas harian. Peta diperlebar ke 1080 (posisi X lokasi sampai 1040).

### Perubahan

- Aktivitas kasur bawaan menjadi "Rebahan" sebentar; tidur sungguhan lewat lampu (tombol Tidur, atau ketuk kasur/lampu). _(pemain)_

Commit: [`bade17f`](https://github.com/envfri/kampung-baru/commit/bade17f)

## 0.12.0 · 2026-11-10 · Rumah berkamar-kamar, mebel bisa dipakai, belanja jalan kaki

_Bangun rumahmu: tambah ruang tamu, dapur, sampai halaman. Ketuk mebel untuk tidur, duduk, menyiram, atau membaca. Belanja kini dengan berjalan ke toko di Peta Kampung._

### Baru

- Toko Bangunan di Peta Kampung: beli ruangan baru untuk rumahmu (Ruang Tamu, Dapur, Kamar Mandi, Halaman Rumput berpagar, dan Loteng Bintang di Toko Mutiara). Pindah ruangan lewat tombol nama ruangan di Rumah. _(pemain)_
- Mebel bisa dipakai: ketuk kasur untuk tidur, sofa/kursi untuk duduk santai, tanaman untuk disiram, rak buku untuk membaca, TV, akuarium, kulkas, kompor (masak roti), bak mandi, juga jendela dan lukisan di dinding. _(pemain)_
- Belanja dengan mendatangi tokonya: ketuk toko di Peta Kampung, pet berjalan ke sana lalu masuk. Tiap toko punya penjaga dan barangnya sendiri. _(pemain)_
- Mebel baru: Kompor Dapur, Bak Mandi, Bangku Taman, Pohon Mangga; lantai Rumput dan Batu Paving. _(pemain)_
- Admin → Aktivitas di rumah: tambah/ubah aktivitas (mebel atau bagian ruangan yang bisa dipakai, animasi, efek kebutuhan, XP, koin, hadiah barang, jeda, batas harian, level minimal, pesan) dengan pratinjau pose pet.
- Item jenis Ruangan rumah (ukuran 4–10, ruangan dalam atau halaman, dinding & lantai awal) dan pengaturan house.maxRooms. Migrasi 010: rooms punya id per ruangan (data kamar lama tetap utuh), tabel activities.
- API: POST /api/activity, POST /api/room menerima roomId (tanpa roomId = kamar awal, aman untuk PWA lama), state & kunjungan mengirim daftar rooms. Tugas harian baru "Betah di rumah" (peristiwa activity).

### Perubahan

- Tombol Toko di bawah diganti Tugas (dengan tanda hadiah siap). Saat berkunjung, kamu bisa melihat semua ruangan rumah teman. _(pemain)_

Commit: [`663e93c`](https://github.com/envfri/kampung-baru/commit/663e93c)

## 0.11.1 · 2026-11-10 · Login lewat http:// & perbaikan tampilan desktop

_Masuk dan main dari browser desktop kini lebih lancar._

### Baru

- Saat kenalan, nama pet bisa diketik bebas atau diacak dengan tombol Acak. _(pemain)_

### Perbaikan

- Main tanpa daftar tidak lagi langsung diminta masuk ulang saat game dibuka lewat alamat http:// (mis. IP server sebelum domain siap). _(pemain)_
- Di layar komputer, jumlah koin & Mutiara tetap terlihat saat Tas/Toko terbuka, dan semua kategori terlihat tanpa harus digeser. _(pemain)_
- Bagikan undangan menyalin ajakan lengkap dengan link berisi kode teman. Ada juga tombol Salin link. _(pemain)_
- Isi-otomatis browser/pengelola sandi dimatikan di form kenalan; sesi tamu yang hilang sebelum pet dibuat dipulihkan otomatis.

### Keamanan

- Cookie sesi memakai flag Secure hanya bila PUBLIC_URL https:// (sebelumnya mengikuti NODE_ENV, sehingga di http:// browser membuang cookie dan semua /api/* 401).

Commit: [`aae0213`](https://github.com/envfri/kampung-baru/commit/aae0213), [`4a3e68c`](https://github.com/envfri/kampung-baru/commit/4a3e68c)

## 0.11.0 · 2026-11-10 · Nama baru: BUPI

_Kampung Bulu sekarang bernama BUPI! Pet-mu, rumahmu, dan teman-temanmu tetap sama._

### Perubahan

- Game berganti nama menjadi BUPI. Kampungnya sekarang bernama Kampung Bupi, dan pet-mu disebut bupi. _(pemain)_
- Nama di layar utama HP ikut berganti. Bila ikon lama masih bernama Kampung Bulu, pasang ulang dari menu browser. _(pemain)_
- Nama BUPI di judul & manifest PWA, layar masuk, admin, email (pengirim, isi, halaman berhenti langganan), WhatsApp, teks berbagi kode teman, notifikasi push, dan dokumentasi.
- Nama teknis: database bupi, file backup bupi-*.sql.gz, paket bupi, folder pemasangan ~/bupi (DEPLOY.md).

### Perbaikan

- backup.sh tidak lagi meninggalkan file backup kosong/rusak bila pg_dump gagal (mis. database mati): dump ditulis ke file sementara dan dicek penanda akhirnya dulu.
- Dua backup di detik yang sama (backup pengaman restore.sh) tidak lagi saling menimpa.

## 0.10.2 · 2026-11-10 · Panduan deploy & skrip deploy lebih aman

### Baru

- DEPLOY.md: panduan deploy rekomendasi untuk Ubuntu 24.04/26.04 LTS (spesifikasi, DNS, pengamanan VPS, instalasi, setelah instal, update, rollback, backup di luar server, masalah umum).
- deploy/restore.sh: pulihkan database dari backup dengan konfirmasi, didahului backup kondisi sekarang.

### Perubahan

- update.sh membuat backup database dulu, lalu memeriksa server sehat dan menampilkan versi yang berjalan.
- install.sh mendukung Ubuntu 26.04 (resolute) dan memakai paket Docker bawaan Ubuntu bila repo Docker belum punya rilis tersebut.

### Perbaikan

- install.sh tidak lagi berhenti di langkah terakhir pada VPS baru yang belum punya crontab (backup harian kini terpasang dan password admin tercetak).
- Backup harian berjalan sebagai user deploy (bukan root), sehingga update.sh tanpa sudo bisa menulis backup.
- Nama file backup memakai detik agar dua backup di menit yang sama tidak saling menimpa.

Commit: [`a89984a`](https://github.com/envfri/kampung-baru/commit/a89984a)

## 0.10.1 · 2026-11-10 · Tampilan lebih rapi & update PWA lebih andal

### Perubahan

- PWA memeriksa versi baru tiap 30 menit dan saat aplikasi dibuka lagi dari latar, sehingga pemain yang membiarkan aplikasi terbuka tetap mendapat update.

### Perbaikan

- Di HP layar kecil, daftar Balai Main dan daftar teman tidak lagi berdesakan. _(pemain)_
- Pemberitahuan "Versi baru tersedia" pindah ke atas sehingga tidak menutupi tombol Makan sampai Atur. _(pemain)_
- Info event kembali rapi ("Pekan Ceria Kampung · koin ×1.2"). _(pemain)_

Commit: [`e218691`](https://github.com/envfri/kampung-baru/commit/e218691)

## 0.10.0 · 2026-11-10 · Integrasi & URL webhook

### Baru

- Admin → Integrasi & URL: semua URL yang perlu didaftarkan (webhook ZePay, Klik Flow, Mailketing, Midtrans; origin login Google/Facebook; health check), status tiap layanan, variabel .env, tempat menempelkan, tombol salin, dan ringkasan teks untuk dibagikan.
- INTEGRASI.md di repo: daftar URL untuk domain produksi amt.ai.id dan langkah setiap layanan.

### Perubahan

- install.sh menampilkan URL webhook utama di ringkasan akhir instalasi.

Commit: [`24be392`](https://github.com/envfri/kampung-baru/commit/24be392)

## 0.9.0 · 2026-11-10 · Halaman versi & changelog

_Sekarang kamu bisa melihat apa saja yang baru di setiap pembaruan._

### Baru

- Menu "Apa yang baru" di Pengaturan, dan kabar singkat setelah game diperbarui. _(pemain)_
- Admin → Versi & changelog: versi yang berjalan, commit, waktu build, uptime, versi database, migrasi, status penyedia, riwayat deploy, dan changelog lengkap dengan pencarian.
- Riwayat deploy dicatat otomatis setiap server berjalan dengan versi/commit baru.
- Endpoint publik /api/version untuk memantau versi yang terpasang.

### Perubahan

- Commit Git ikut tercetak di build (install.sh dan update.sh mengirim GIT_SHA ke Docker).
- CHANGELOG.md di repo dibuat dari data yang sama (npm run changelog); uji gagal bila versi tidak sinkron.

Commit: [`01aff52`](https://github.com/envfri/kampung-baru/commit/01aff52)

## 0.8.1 · 2026-11-10 · Perbaikan sebelum instalasi

### Perbaikan

- Di HP layar kecil, tombol Makan, Mandi, Main, Tidur, dan Atur kini muat di layar. _(pemain)_
- Nama pet yang panjang tetap terbaca; level tampil sebagai lencana di pojok avatar. _(pemain)_
- Webhook ZePay, Klik Flow, Mailketing, dan Midtrans dikecualikan dari rate limit.
- Batch kirim lebih kecil dan pembaruan status dijaga agar email tidak terkirim dua kali.
- Pengingat hadiah harian juga untuk pemain yang hanya punya email/WhatsApp.

### Keamanan

- Kode verifikasi WhatsApp hanya untuk akun yang disimpan, maks. 3 kode per nomor per 24 jam, plus batas harian global.
- Pesan antre diperiksa ulang saat dikirim: STOP, nomor diputus, berhenti langganan, pemain diblokir, saluran dimatikan, jam tenang.
- Kunci ZePay live menolak event tanpa livemode; secret webhook mode uji tidak dipakai di mode live.
- Perbandingan tanda tangan webhook aman untuk masukan non-ASCII (tidak lagi error 500).

Commit: [`2e93dba`](https://github.com/envfri/kampung-baru/commit/2e93dba)

## 0.8.0 · 2026-11-10 · Pusat notifikasi & WhatsApp

_Kabar penting bisa dikirim ke WhatsApp-mu._

### Baru

- Sambungkan nomor WhatsApp di Pengaturan untuk menerima kabar penting. Balas STOP kapan saja untuk berhenti. _(pemain)_
- Pusat notifikasi: 18 jenis notifikasi, nyala/mati per saluran (kotak masuk, push, email, WhatsApp), teks bisa diedit dengan variabel, pratinjau, kirim uji, kembalikan ke bawaan.
- WhatsApp lewat Klik Flow API v2: scan QR (teks) dan WhatsApp Official (template disetujui + OTP), webhook status, STOP/MULAI.
- Pengaturan saluran: batas pesan per pemain per hari dan jam tenang WhatsApp.
- Halaman admin WhatsApp dan pilihan "Kirim juga ke WhatsApp" di broadcast.

### Perubahan

- Saklar notifikasi lama di Ekonomi & fitur dipindah otomatis ke Pusat notifikasi.

Commit: [`7cf0271`](https://github.com/envfri/kampung-baru/commit/7cf0271)

## 0.7.0 · 2026-11-10 · Email lewat Mailketing

### Baru

- Bukti pembelian Mutiara dan kabar event bisa dikirim ke email. Bisa dimatikan di Pengaturan atau lewat tautan di email. _(pemain)_
- Semua email (kode masuk & notifikasi) lewat Mailketing API v2, dengan antrean dan percobaan ulang.
- Admin → Email: sisa kredit, kirim email uji, URL webhook bounce, riwayat, alamat yang diblokir.

### Keamanan

- nodemailer/SMTP dihapus (menutup celah keamanan nodemailer).

Commit: [`6850a73`](https://github.com/envfri/kampung-baru/commit/6850a73)

## 0.6.1 · 2026-11-10 · Batas cek status ZePay

### Perbaikan

- Cek status QRIS dibatasi 30 per menit agar kuota 60 request/menit ZePay tetap cukup untuk membuat QR.

Commit: [`79efadd`](https://github.com/envfri/kampung-baru/commit/79efadd)

## 0.6.0 · 2026-11-10 · Bayar Mutiara dengan QRIS

_Beli Mutiara cukup pindai QRIS dari aplikasi bank atau e-wallet apa pun._

### Baru

- Beli Mutiara dengan QRIS langsung di dalam game: pindai dari aplikasi bank atau e-wallet, atau simpan QR ke galeri. _(pemain)_
- Tagihan yang belum dibayar bisa dilanjutkan atau dibatalkan dari Riwayat. _(pemain)_
- Integrasi ZePay: request bertanda tangan HMAC, webhook bertanda tangan, cek status cadangan, admin daftar webhook & simulasi lunas.

Commit: [`7be1ada`](https://github.com/envfri/kampung-baru/commit/7be1ada)

## 0.5.0 · 2026-11-10 · Balai Main & event musiman

_Dua mini-game baru dan event musiman dengan hadiah bertingkat._

### Baru

- Balai Main di peta: mini-game Panen Buah dan Ingat Jajanan. _(pemain)_
- Event musiman dengan poin dan hadiah bertingkat, dekorasi rumah, dan bonus koin. _(pemain)_
- Editor event di admin: template, tanggal, dekorasi, pengali koin, poin per aktivitas, hadiah bertingkat, berulang tiap tahun.

### Keamanan

- Skor mini-game dihitung ulang di server dari seed.

Commit: [`b2e54d3`](https://github.com/envfri/kampung-baru/commit/b2e54d3)

## 0.4.0 · 2026-11-09 · Jenis pet & Lemari

_Lebih banyak pilihan bentuk pet dan aksesori._

### Baru

- Jenis pet baru, pola bulu, mata, dan ekor yang terbuka seiring naik level. _(pemain)_
- Lemari untuk mengganti penampilan dan aksesori pet, termasuk slot punggung. _(pemain)_
- Barang & aksesori baru di toko. _(pemain)_

Commit: [`7bb5ab7`](https://github.com/envfri/kampung-baru/commit/7bb5ab7)

## 0.3.0 · 2026-11-09 · Tugas & pet jalan-jalan

### Baru

- Tugas pemula untuk mengenal game, dan tugas harian dengan hadiah. _(pemain)_
- Pet berjalan-jalan sendiri di rumah. Ketuk lantai untuk memanggilnya. _(pemain)_
- Editor tugas di admin.

Commit: [`03948be`](https://github.com/envfri/kampung-baru/commit/03948be)

## 0.2.0 · 2026-11-09 · Siap dipasang di VPS

### Baru

- Docker Compose dengan Caddy (HTTPS otomatis), PostgreSQL, Redis; skrip install, update, dan backup harian.

### Perbaikan

- Perbaikan hasil audit: batas request tamu, nama tampilan tamu, mode simulasi pembelian, dan lainnya.

Commit: [`27e3444`](https://github.com/envfri/kampung-baru/commit/27e3444), [`129e246`](https://github.com/envfri/kampung-baru/commit/129e246)

## 0.1.0 · 2026-11-09 · Versi pertama

_Rawat pet, hias rumah, dan bermain bersama teman di kampung._

### Baru

- Rawat pet-mu: makan, mandi, main, tidur. Hias rumah dengan mebel dari toko. _(pemain)_
- Peta kampung: kebun, Lomba Karung, Kolam Pancing, dan toko. _(pemain)_
- Berteman, berkunjung, dan kirim hadiah. _(pemain)_
- Bisa dipasang di layar utama HP dan menerima notifikasi. _(pemain)_
- Server API dengan ekonomi di server, panel admin, PWA, notifikasi push.

Commit: [`6608d85`](https://github.com/envfri/kampung-baru/commit/6608d85)

