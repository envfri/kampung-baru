// Kabar kampung (pengumuman di dalam game): tujuan tombol yang boleh dipakai & jadwal pengumuman akhir tahun 2026.
// Pengumuman tampil di menu Kabar kampung (HUD), dengan titik merah bila ada yang belum dibaca. Admin mengatur di menu Pengumuman.

/** Tujuan tombol pengumuman: [url, label tombol bawaan]. '' = tanpa tombol. */
export const KABAR_LINKS: [string, string][] = [
  ['', 'Tanpa tombol'],
  ['/#friends', 'Buka menu Teman'],
  ['/#event', 'Lihat event'],
  ['/#kado', 'Lihat kado'],
  ['/#mutiara', 'Ke Toko Mutiara'],
  ['/#shop', 'Ke toko'],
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
