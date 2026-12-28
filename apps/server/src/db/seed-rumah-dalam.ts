// Paket konten 29 (Rumah Dalam): dua ruangan dalam rumah yang dibeli dengan koin, beserta mebel koinnya.
// - Toko Bangunan (koin): Ruang Makan 6×6 (800) dan Ruang Belajar 5×5 (650). Tiap ruangan punya dinding & lantai khusus
//   (dinding/lantai awal ruangan itu) dan satu mebel khas kecil; ketiganya tidak dijual di toko mana pun dan masuk Tas
//   saat ruangan dibeli (data.bonusItems, lihat /api/shop/buy), seperti ruangan Mutiara paket 22.
// - Mebel Jati (koin): 9 mebel ruang makan, 10 mebel ruang belajar, 5 mebel umum dalam rumah. Harga jual kembali 40%.
// - Aktivitas untuk sebagian besar mebel baru (duduk, baca, lihat, kopi, siram): semua memakai animasi yang sudah ada.
// Gambar orisinal di @kb/shared art-rumah-dalam.ts. Item, aktivitas, dan ubahan admin yang sudah ada tidak ditimpa
// (on conflict do nothing). Label "Baru!" muncul sendiri dari created_at.
import type { Db } from './index';

type Kind = 'furniture' | 'wallpaper' | 'floor' | 'room';
type SeedItem = {
  id: string; kind: Kind; name: string; description: string; price_coin: number; price_pearl: number; sell_coin: number;
  shop: 'mebel' | 'bangunan' | null; art: { type: 'builtin'; key: string; colors?: Record<string, string> }; data: Record<string, unknown>;
};
/** mebel koin Mebel Jati (harga jual kembali 40%) */
const C = (id: string, name: string, description: string, price: number, key: string, w = 1, d = 1, data: Record<string, unknown> = {}): SeedItem =>
  ({ id, kind: 'furniture', name, description, price_coin: price, price_pearl: 0, sell_coin: Math.round(price * 0.4), shop: 'mebel', art: { type: 'builtin', key }, data: { w, d, ...data } });
/** barang khusus ruangan: tidak dijual di toko (tanpa harga, tidak bisa dijual kembali) */
const X = (id: string, kind: Kind, name: string, description: string, key: string, room: string, data: Record<string, unknown> = {}): SeedItem =>
  ({ id, kind, name, description, price_coin: 0, price_pearl: 0, sell_coin: 0, shop: null, art: { type: 'builtin', key }, data: { ...data, room } });

/** dua ruangan koin: ukuran, harga, dinding & lantai khusus, mebel khas */
export const RUMAH_DALAM_ROOMS = [
  { id: 'ruang-makan', name: 'Ruang Makan', size: 6, price: 800, key: 'ruangmakan', wall: 'wp-piringhias', floor: 'fl-tegelterakota', bonus: 'makan-tumpeng-mini', colors: { main: '#F6E7C9', accent: '#D98E5F' },
    description: 'Ruangan 6×6 untuk makan bersama: dinding lambri hijau berhias piring, lantai tegel terakota, dan Tumpeng Mini untuk merayakan ruangan baru.' },
  { id: 'ruang-belajar', name: 'Ruang Belajar', size: 5, price: 650, key: 'ruangbelajar', wall: 'wp-papankapur', floor: 'fl-parketsirip', bonus: 'belajar-meja-lipat', colors: { main: '#DCE9EE', accent: '#D2A56E' },
    description: 'Ruangan 5×5 yang tenang untuk membaca dan belajar: dinding papan kapur, lantai parket sirip ikan, dan Meja Lipat Lesehan untuk mengerjakan PR.' },
] as const;

export const RUMAH_DALAM_ITEMS: SeedItem[] = [
  // Toko Bangunan: dua ruangan koin (dinding & lantai awal = dinding & lantai khususnya)
  ...RUMAH_DALAM_ROOMS.map((r): SeedItem => ({
    id: r.id, kind: 'room', name: r.name, description: r.description, price_coin: r.price, price_pearl: 0, sell_coin: 0, shop: 'bangunan',
    art: { type: 'builtin', key: r.key, colors: { ...r.colors } }, data: { size: r.size, theme: 'dalam', wall: r.wall, floor: r.floor, bonusItems: [r.bonus, r.wall, r.floor] },
  })),
  // khusus ruangan: dinding, lantai & mebel khas (tidak dijual)
  X('wp-piringhias', 'wallpaper', 'Dinding Piring Hias', 'Lambri hijau di bawah, dinding krem di atas, dan rak kayu berisi piring hias. Khusus Ruang Makan.', 'makanpiring', 'ruang-makan'),
  X('fl-tegelterakota', 'floor', 'Lantai Tegel Terakota', 'Tegel terakota hangat dengan kotak kecil krem di tiap pertemuan nat. Khusus Ruang Makan.', 'makantegel', 'ruang-makan'),
  X('makan-tumpeng-mini', 'furniture', 'Tumpeng Mini', 'Nasi kuning kerucut di atas tampah, dikelilingi telur, perkedel, tempe, dan urap. Bonus Ruang Makan.', 'makantumpeng', 'ruang-makan', { w: 1, d: 1 }),
  X('wp-papankapur', 'wallpaper', 'Dinding Papan Kapur', 'Papan kapur hijau penuh coretan, bintang kecil, dan kartu huruf bergantung. Khusus Ruang Belajar.', 'belajarkapur', 'ruang-belajar'),
  X('fl-parketsirip', 'floor', 'Lantai Parket Sirip Ikan', 'Bilah kayu tersusun zig-zag seperti sirip ikan. Khusus Ruang Belajar.', 'belajarparket', 'ruang-belajar'),
  X('belajar-meja-lipat', 'furniture', 'Meja Lipat Lesehan', 'Meja lipat pendek dengan buku tulis, pensil, penghapus, dan segelas susu. Bonus Ruang Belajar.', 'belajarlipat', 'ruang-belajar', { w: 1, d: 1 }),
  // Mebel Jati: ruang makan
  C('makan-meja-bundar', 'Meja Makan Bundar Putar', 'Meja bundar besar dengan meja putar di tengahnya: ikan goreng, sayur berkuah, sambal, dan lalapan untuk berempat, 2×2.', 420, 'makanmeja', 2, 2),
  C('makan-kursi', 'Kursi Makan Jati', 'Kursi kayu bersandaran bilah dengan bantalan merah. Pas mengelilingi meja makan.', 60, 'makankursi'),
  C('makan-lemari-kasa', 'Lemari Makan Kasa', 'Lemari hijau gaya lama berpintu kawat kasa. Piring, gelas, dan toples kue aman dari lalat, 2×1.', 350, 'makanlemari', 2, 1),
  C('makan-tudung-saji', 'Tudung Saji Anyaman', 'Lauk di meja kecil tertutup tudung saji anyaman warna-warni. Intip dulu, baru makan!', 90, 'makantudung'),
  C('makan-bakul-nasi', 'Bakul Nasi Hangat', 'Bakul bambu beralas daun pisang berisi nasi putih mengepul, lengkap dengan centong kayu.', 65, 'makanbakul'),
  C('makan-teko-blirik', 'Teko Blirik & Gelas', 'Teko enamel hijau berbintik putih dan tiga gelas teh hangat di meja bundar kecil.', 80, 'makanteko'),
  C('makan-bufet', 'Bufet Jati', 'Bufet rendah berlaci dengan vas sedap malam, bingkai foto, dan toples kerupuk di atasnya, 2×1.', 240, 'makanbufet', 2, 1),
  C('makan-tatakan-buah', 'Tatakan Buah Bertingkat', 'Pisang, jeruk, apel, dan anggur tersusun di tatakan keramik dua tingkat.', 85, 'makanbuah'),
  C('makan-troli-saji', 'Troli Saji', 'Troli beroda dua susun berisi bolu pandan, sirup merah muda, dan tumpukan piring.', 130, 'makantroli'),
  // Mebel Jati: ruang belajar
  C('belajar-rak-tinggi', 'Rak Buku Tinggi Bertangga', 'Rak buku tinggi penuh buku cerita, dengan tangga kayu untuk meraih rak teratas, 2×1.', 380, 'belajarrak', 2, 1),
  C('belajar-meja-komputer', 'Meja Komputer', 'Meja kayu dengan komputer tabung, papan ketik, tetikus, dan menara komputer di kolongnya, 2×1.', 260, 'belajarmeja', 2, 1),
  C('belajar-kursi-putar', 'Kursi Belajar Putar', 'Kursi beroda berbantalan biru yang bisa berputar. Wiii!', 70, 'belajarkursi'),
  C('belajar-bola-dunia', 'Bola Dunia Berdiri', 'Bola dunia besar di kaki kayu. Putar, tunjuk, lalu tebak nama tempatnya!', 140, 'belajarglobe'),
  C('belajar-papan-tulis', 'Papan Tulis Beroda', 'Papan kapur hijau berbingkai kayu di atas roda, lengkap dengan kapur warna dan penghapus, 2×1.', 170, 'belajarpapan', 2, 1),
  C('belajar-kursi-baca', 'Kursi Baca Empuk', 'Kursi berlengan yang empuk dengan bantal bergaris dan buku yang sedang dibaca.', 160, 'belajarsofa'),
  C('belajar-tumpukan-buku', 'Tumpukan Buku', 'Buku-buku bertumpuk tinggi dengan apel di puncaknya, dan satu buku yang masih terbuka.', 40, 'belajarbuku'),
  C('belajar-rak-piala', 'Rak Piala', 'Rak terbuka berisi piala emas, perak, dan perunggu, medali berpita, dan plakat juara.', 150, 'belajarpiala'),
  C('belajar-lampu-baca', 'Lampu Baca Berdiri', 'Lampu berdiri berkap hijau yang menunduk. Cahayanya hangat, pas untuk membaca malam hari.', 75, 'belajarlampu'),
  C('belajar-meja-sains', 'Meja Sains Mini', 'Mikroskop, labu kaca bergelembung, tabung warna-warni, dan kaca pembesar untuk ilmuwan cilik.', 180, 'belajarsains'),
  // Mebel Jati: mebel umum dalam rumah
  C('dalam-lampu-lengkung', 'Lampu Lantai Lengkung', 'Lampu bertiang melengkung dengan kap bola kertas yang bercahaya lembut.', 110, 'dalamlampu'),
  C('dalam-tikar-pandan', 'Tikar Pandan Anyam', 'Tikar pandan anyaman tangan bertepi merah dengan motif belah ketupat, 2×2.', 70, 'dalamtikar', 2, 2, { flat: true }),
  C('dalam-rak-sudut', 'Rak Sudut', 'Rak kayu empat susun yang pas di pojok ruangan, berisi keranjang, jam weker, pot kecil, dan vas.', 120, 'dalamraksudut'),
  C('dalam-meja-pot', 'Meja Pot Sirih Gading', 'Sirih gading berdaun hati yang menjuntai dari pot tanah liat di dudukan kayu ramping.', 55, 'dalampot'),
  C('dalam-sekat-rotan', 'Sekat Rotan Lipat', 'Sekat tiga daun beranyaman rotan untuk membagi ruangan atau menutup pojok, 2×1.', 150, 'dalamsekat', 2, 1),
];

type SeedActivity = {
  id: string; name: string; targets: string[]; anim: string; effects: Record<string, number>;
  xp: number; coins?: number; reward_item?: string; cooldown_sec: number; daily_limit?: number; message: string;
};
export const RUMAH_DALAM_ACTIVITIES: SeedActivity[] = [
  // ruang makan
  { id: 'santap-meja-bundar', name: 'Makan bersama', targets: ['art:makanmeja'], anim: 'lihat', effects: { kenyang: 8, ceria: 6 }, xp: 2, cooldown_sec: 1200, message: '{pet} memutar meja dan mengambil lauk kesukaannya. Nyam!' },
  { id: 'duduk-kursi-makan', name: 'Duduk manis', targets: ['art:makankursi'], anim: 'duduk', effects: { ceria: 5, energi: 6 }, xp: 1, cooldown_sec: 300, message: '{pet} duduk manis di kursi makan, menunggu hidangan datang.' },
  { id: 'ambil-kue-lemari-kasa', name: 'Ambil kue kering', targets: ['art:makanlemari'], anim: 'lihat', effects: { kenyang: 5, ceria: 4 }, xp: 1, cooldown_sec: 1200, message: '{pet} membuka pintu kasa dan mengambil kue kering dari toples.' },
  { id: 'intip-tudung-saji', name: 'Intip lauk', targets: ['art:makantudung'], anim: 'lihat', effects: { ceria: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} mengintip di balik tudung saji. Wah, lauknya banyak!' },
  { id: 'ambil-nasi-bakul', name: 'Ambil nasi hangat', targets: ['art:makanbakul'], anim: 'lihat', effects: { kenyang: 6, ceria: 2 }, xp: 1, cooldown_sec: 1800, message: '{pet} menyendok nasi hangat dari bakul. Masih mengepul!' },
  { id: 'minum-teh-blirik', name: 'Minum teh hangat', targets: ['art:makanteko'], anim: 'kopi', effects: { ceria: 5, energi: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} menuang teh dari teko blirik. Hangat dan manis.' },
  { id: 'ambil-buah-tatakan', name: 'Ambil buah', targets: ['art:makanbuah'], anim: 'lihat', effects: { kenyang: 5, ceria: 4 }, xp: 1, cooldown_sec: 1800, message: '{pet} memilih buah dari tatakan. Jeruknya manis sekali!' },
  { id: 'sajikan-troli-saji', name: 'Sajikan kue', targets: ['art:makantroli'], anim: 'lihat', effects: { ceria: 7 }, xp: 2, cooldown_sec: 900, message: '{pet} mendorong troli dan menyajikan bolu pandan. Silakan!' },
  { id: 'cicip-tumpeng-mini', name: 'Cicip tumpeng', targets: ['art:makantumpeng'], anim: 'lihat', effects: { kenyang: 6, ceria: 8 }, xp: 2, cooldown_sec: 1800, message: '{pet} mencicipi nasi kuning dan lauk tumpeng. Selamat menempati ruangan baru!' },
  // ruang belajar
  { id: 'baca-rak-tinggi', name: 'Pilih buku', targets: ['art:belajarrak'], anim: 'baca', effects: { ceria: 9 }, xp: 3, cooldown_sec: 300, message: '{pet} naik tangga, memilih buku, lalu asyik membaca.' },
  { id: 'ketik-meja-komputer', name: 'Main komputer', targets: ['art:belajarmeja'], anim: 'lihat', effects: { ceria: 10, energi: -3 }, xp: 2, cooldown_sec: 600, message: '{pet} mengetik cerita di komputer. Tik, tik, tik!' },
  { id: 'putar-kursi-belajar', name: 'Duduk berputar', targets: ['art:belajarkursi'], anim: 'duduk', effects: { ceria: 7, energi: 3 }, xp: 1, cooldown_sec: 300, message: '{pet} duduk dan berputar-putar di kursi. Wiii, pusing!' },
  { id: 'putar-bola-dunia', name: 'Putar bola dunia', targets: ['art:belajarglobe'], anim: 'lihat', effects: { ceria: 7 }, xp: 2, cooldown_sec: 600, message: '{pet} memutar bola dunia dan menunjuk satu tempat. Suatu hari ke sana, ya!' },
  { id: 'hitung-papan-tulis', name: 'Belajar berhitung', targets: ['art:belajarpapan'], anim: 'baca', effects: { ceria: 6, energi: -3 }, xp: 4, cooldown_sec: 600, message: '{pet} mengerjakan soal di papan tulis. Dua tambah tiga sama dengan lima!' },
  { id: 'baca-kursi-empuk', name: 'Baca sambil duduk', targets: ['art:belajarsofa'], anim: 'duduk', effects: { ceria: 7, energi: 6 }, xp: 2, cooldown_sec: 600, message: '{pet} tenggelam di kursi empuk sambil membaca buku kesayangannya.' },
  { id: 'baca-tumpukan-buku', name: 'Baca buku cerita', targets: ['art:belajarbuku'], anim: 'baca', effects: { ceria: 7 }, xp: 2, cooldown_sec: 300, message: '{pet} mengambil buku dari tumpukan dan membaca cerita seru.' },
  { id: 'kagumi-rak-piala', name: 'Kagumi piala', targets: ['art:belajarpiala'], anim: 'lihat', effects: { ceria: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} mengelap piala sampai mengilap. Bangganya!' },
  { id: 'amati-meja-sains', name: 'Amati lewat mikroskop', targets: ['art:belajarsains'], anim: 'lihat', effects: { ceria: 8 }, xp: 3, cooldown_sec: 900, message: '{pet} mengintip lewat mikroskop. Ada makhluk kecil yang menari!' },
  { id: 'kerjakan-pr-meja-lipat', name: 'Kerjakan PR', targets: ['art:belajarlipat'], anim: 'baca', effects: { ceria: 5, energi: -2 }, xp: 4, cooldown_sec: 600, message: '{pet} mengerjakan PR di meja lipat sampai selesai. Hebat!' },
  // mebel umum
  { id: 'siram-sirih-gading', name: 'Siram', targets: ['art:dalampot'], anim: 'siram', effects: { ceria: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} menyiram sirih gading. Daunnya makin rimbun!' },
];

export async function seedPackV29(db: Db) {
  // penanda sendiri per paket, seperti paket 11–27
  if (await db.one(`select 1 from settings where key = 'pack_rumahdalam29'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of RUMAH_DALAM_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    let asort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from activities'))!.m;
    for (const a of RUMAH_DALAM_ACTIVITIES) {
      await t.query(
        `insert into activities (id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message, sort)
         values ($1,$2,$3::text::jsonb,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11,$12) on conflict (id) do nothing`,
        [a.id, a.name, JSON.stringify(a.targets), a.anim, JSON.stringify(a.effects), a.xp, a.coins ?? 0, a.reward_item ?? null, a.cooldown_sec, a.daily_limit ?? 0, a.message, (asort += 10)],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_rumahdalam29', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '29'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 29))`);
  });
  return true;
}
