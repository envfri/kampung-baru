// Kabar kampung (pengumuman di dalam game): tujuan tombol yang boleh dipakai & jadwal pengumuman akhir tahun 2026.
// Pengumuman tampil di menu Kabar kampung (HUD), dengan titik merah bila ada yang belum dibaca. Admin mengatur di menu Pengumuman.

/** Tujuan tombol pengumuman: [url, label tombol bawaan]. '' = tanpa tombol. */
export const KABAR_LINKS: [string, string][] = [
  ['', 'Tanpa tombol'],
  ['/#friends', 'Buka menu Teman'],
  ['/#event', 'Lihat event'],
  ['/#kado', 'Lihat kado'],
  ['/#kedai', 'Buka Kedai-ku'],
  ['/#pesanan', 'Lihat pesanan warga'],
  ['/#mutiara', 'Ke Toko Mutiara'],
  ['/#shop', 'Ke toko'],
  ['/#bangunan', 'Ke Toko Bangunan'],
  ['/#mebel', 'Ke Toko Mebel'],
  ['/#butik', 'Ke Butik'],
  ['/#alun', 'Ke alun-alun'],
  ['/#map', 'Ke peta kampung'],
  ['/#quests', 'Lihat tugas'],
  ['/#badges', 'Lihat lencana'],
  ['/#daily', 'Hadiah harian'],
  ['/#pearls', 'Tambah Mutiara'],
];
export const KABAR_LINK_LABEL: Record<string, string> = Object.fromEntries(KABAR_LINKS);
/** teks tombol pengumuman: isian admin, atau label bawaan tujuannya */
export const kabarCta = (a: { url?: string | null; cta?: string | null }) => (a.url ? (a.cta?.trim() || KABAR_LINK_LABEL[a.url] || 'Buka') : '');

export interface KabarSeed { key: string; title: string; body: string; from: string; to: string; url?: string; cta?: string }

/**
 * Jadwal pengumuman akhir tahun 2026 (WIB). Dipasang sekali saat server baru berjalan (bukan di database uji);
 * pengumuman yang mulainya sudah lewat tetap dipasang selama belum berakhir. Admin bisa mengubah atau mematikannya.
 */
export const KABAR_AKHIR_TAHUN_2026: KabarSeed[] = [
  {
    key: 'ajak', title: 'Ajak Teman Baru, dapat Mutiara!', url: '/#friends', cta: 'Ajak teman',
    body: 'Bagikan kode undanganmu dari menu Teman. Untuk tiap teman BARU yang pet-nya sampai Lv 3 dan main di 2 hari berbeda, kamu dapat +5 Mutiara (paling banyak 10 teman). Temanmu langsung dapat 150 koin + Topi Pesta Emas. Sampai 31 Desember.',
    from: '2026-12-12T00:00:00+07:00', to: '2027-01-01T00:00:00+07:00',
  },
  {
    key: 'promo', title: 'Diskon Mutiara akhir tahun', url: '/#mutiara', cta: 'Ke Toko Mutiara',
    body: 'Diskon 20% untuk barang Mutiara sampai 31 Desember (kecuali Edisi Spesial). Barang set lebih hemat lagi saat Flash Malam Natal (24–25 Desember) dan Flash Malam Tahun Baru (31 Desember): diskon 30%. Ada Set Natal Hangat & Set Malam Tahun Baru yang baru tiba!',
    from: '2026-12-13T00:00:00+07:00', to: '2027-01-01T00:00:00+07:00',
  },
  {
    key: 'natal', title: 'Natal di Kampung: Kado di Bawah Pohon', url: '/#event', cta: 'Buka Kalender Kado',
    body: 'Lampu kelap-kelip sudah menyala! Berkunjunglah ke rumah teman dan taruh kado di bawah pohon cemaranya (satu kado per teman). Kado baru bisa dibuka 25 Desember pukul 06.00 WIB. Buka juga satu kotak Kalender Kado tiap hari sampai 31 Desember.',
    from: '2026-12-20T00:00:00+07:00', to: '2026-12-25T06:00:00+07:00',
  },
  {
    key: 'kado', title: 'Kado sudah bisa dibuka!', url: '/#kado', cta: 'Lihat kado',
    body: 'Selamat Natal bagi yang merayakan! Kado di bawah pohonmu sudah bisa dibuka. Kotak Kalender Kado hari ini juga menunggu.',
    from: '2026-12-25T06:00:00+07:00', to: '2026-12-28T00:00:00+07:00',
  },
  {
    key: 'tahunbaru', title: 'Malam Tahun Baru di alun-alun', url: '/#alun', cta: 'Ke alun-alun',
    body: 'Tiup terompet dan jajan jagung bakar di alun-alun. Malam 31 Desember, hitung mundur 2027 mulai pukul 23.55 WIB. Yang hadir di alun-alun tepat pukul 00.00 dapat lencana Saksi Kembang Api 2027!',
    from: '2026-12-28T00:00:00+07:00', to: '2027-01-01T00:10:00+07:00',
  },
  {
    key: 'selamat', title: 'Selamat Tahun Baru 2027!', url: '/#badges', cta: 'Lihat lencanaku',
    body: 'Terima kasih sudah main bareng di Kampung Bupi sepanjang 2026. Semoga tahun ini penuh tawa, panen melimpah, dan teman baru. Sampai jumpa di alun-alun!',
    from: '2027-01-01T00:00:00+07:00', to: '2027-01-04T00:00:00+07:00',
  },
];

/** pengumuman rilis yang dipasang sekali saat paketnya terpasang; tampil `days` hari sejak dipasang */
export interface KabarRilis { key: string; title: string; body: string; days: number; url?: string; cta?: string; needs: string[] }
/** Paket Rumah Besar (paket konten 28–31): dipasang setelah keenam ruangan barunya ada di katalog */
export const KABAR_RUMAH_BESAR: KabarRilis = {
  key: 'pack_kabar_rumahbesar',
  title: 'Rumah makin besar: 6 ruangan baru!',
  body: 'Enam ruangan baru di Toko Bangunan, semuanya dibeli dengan koin: Teras Depan, Ruang Makan, Ruang Belajar, Ruang Olahraga, Garasi & Bengkel, dan Taman Belakang. Ada puluhan perabot baru di Toko Mebel & Toko Bangunan dan pakaian baru di Butik Benang. Rumahmu kini bisa sampai 18 ruangan!',
  days: 14,
  url: '/#bangunan',
  cta: 'Ke Toko Bangunan',
  needs: ['teras-depan', 'taman-belakang', 'ruang-makan', 'ruang-belajar', 'ruang-olahraga', 'garasi-bengkel'],
};
/** Dapur & Kedai-ku (paket konten 32): dipasang setelah masakan & bahan dasarnya ada di katalog */
export const KABAR_KEDAI: KabarRilis = {
  key: 'pack_kabar_kedai',
  title: 'Baru: Dapur & Kedai-ku!',
  body: 'Masak hasil kebun dan ikan jadi 22 masakan Nusantara, lalu jual di gerobak depan rumahmu. Warga datang membeli juga saat kamu pergi, tinggal ambil uangnya di laci. Makin laris, gerobakmu naik jadi kedai dengan rak dan resep baru. Teman yang berkunjung bisa jajan di kedaimu! Terbuka mulai pet Lv 3.',
  days: 14,
  url: '/#kedai',
  cta: 'Buka Kedai-ku',
  needs: ['tumis-kangkung', 'jagung-rebus', 'bahan-bumbu'],
};

/** v0.55.0 Pesanan Warga: dipasang sekali, setelah resep rahasianya (paket 33) terpasang */
export const KABAR_PESANAN: KabarRilis = {
  key: 'pack_kabar_pesanan',
  title: 'Baru: Pesanan Warga & resep rahasia',
  body: 'Bu Serabi, Pak Jati, dan penjaga toko lain kini menitip pesanan masakan tiap hari. Antar pesanannya untuk koin lebih banyak dari harga kedai. Makin sering kamu mengantar, makin akrab: mereka bercerita tentang kampung dan mengajarimu resep rahasianya. Pesanan baru datang tiap pukul 06.00 WIB di Kedai-ku.',
  days: 10,
  url: '/#pesanan',
  cta: 'Lihat pesanan warga',
  needs: ['serabi-kinca', 'nasi-liwet', 'tumis-kangkung'],
};
