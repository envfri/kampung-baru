// Paket konten 30 "Rumah Hobi": dua ruangan koin di Toko Bangunan beserta mebel koinnya, supaya pemain yang tidak
// membeli Mutiara punya lebih banyak hal untuk ditabung & dibeli dengan koin.
// - Ruang Olahraga (6×6, 950 koin) & Garasi & Bengkel (6×6, 1200 koin). Tiap ruangan punya dinding & lantai khusus
//   (dinding / lantai awal ruangan itu) dan satu mebel khas kecil; ketiganya tidak dijual di toko mana pun dan masuk
//   Tas saat ruangan dibeli (data.bonusItems, lihat /api/shop/buy), seperti ruangan Mutiara paket 22.
// - Mebel Jati: 9 mebel olahraga + 3 mebel hobi. Toko Bangunan: 9 mebel garasi + 2 mebel hobi.
// - Aktivitas untuk sebagian besar mebel, memakai animasi yang sudah ada (gowes, olahraga, duduk, main, musik, kopi, lihat).
// Gambar orisinal di @kb/shared art-rumah-hobi.ts. Item & aktivitas yang sudah ada (termasuk yang sudah diubah admin)
// tidak ditimpa (on conflict do nothing). Label "Baru!" muncul sendiri dari created_at.
import type { Db } from './index';

type Kind = 'furniture' | 'wallpaper' | 'floor' | 'room';
type Shop = 'mebel' | 'bangunan' | null;
type SeedItem = {
  id: string; kind: Kind; name: string; description: string; price_coin: number; price_pearl: number; sell_coin: number;
  shop: Shop; art: { type: 'builtin'; key: string; colors?: Record<string, string> }; data: Record<string, unknown>;
};
/** mebel koin (harga jual 40% seperti mebel koin lain) */
const C = (shop: 'mebel' | 'bangunan', id: string, name: string, description: string, price: number, key: string, data: Record<string, unknown> = { w: 1, d: 1 }): SeedItem =>
  ({ id, kind: 'furniture', name, description, price_coin: price, price_pearl: 0, sell_coin: Math.round(price * 0.4), shop, art: { type: 'builtin', key }, data });
/** barang khusus ruangan: tidak dijual di toko (tanpa harga, tidak bisa dijual kembali) */
const X = (id: string, kind: Kind, name: string, description: string, key: string, room: string, data: Record<string, unknown> = {}): SeedItem =>
  ({ id, kind, name, description, price_coin: 0, price_pearl: 0, sell_coin: 0, shop: null, art: { type: 'builtin', key }, data: { ...data, room } });

/** dua ruangan koin Toko Bangunan: ukuran, harga, dinding & lantai khusus, mebel khas */
export const RUMAH_HOBI_ROOMS = [
  { id: 'ruang-olahraga', name: 'Ruang Olahraga', size: 6, price: 950, key: 'ruangolahraga', wall: 'wp-cermingym', floor: 'fl-karetgym', bonus: 'olahraga-loker-atlet', colors: { main: '#EAF3EC', accent: '#7C9CB0' },
    description: 'Ruangan 6×6 berdinding cermin sanggar dan berlantai karet empuk. Loker Atlet berpiala sudah menunggu di dalam.' },
  { id: 'garasi-bengkel', name: 'Garasi & Bengkel', size: 6, price: 1200, key: 'garasibengkel', wall: 'wp-papanperkakas', floor: 'fl-semenbengkel', bonus: 'garasi-kerucut-parkir', colors: { main: '#D9D4C7', accent: '#BFC3C7' },
    description: 'Garasi 6×6 berdinding papan perkakas dan berlantai semen bergaris parkir. Dapat Kerucut & Palang Parkir untuk mulai menata.' },
] as const;

export const RUMAH_HOBI_ITEMS: SeedItem[] = [
  // Toko Bangunan: dua ruangan (dinding & lantai awal = dinding & lantai khususnya)
  ...RUMAH_HOBI_ROOMS.map((r): SeedItem => ({
    id: r.id, kind: 'room', name: r.name, description: r.description, price_coin: r.price, price_pearl: 0, sell_coin: 0, shop: 'bangunan',
    art: { type: 'builtin', key: r.key, colors: { ...r.colors } }, data: { size: r.size, theme: 'dalam', wall: r.wall, floor: r.floor, bonusItems: [r.bonus, r.wall, r.floor] },
  })),
  // khusus ruangan: dinding, lantai & mebel khas (tidak dijual)
  X('wp-cermingym', 'wallpaper', 'Dinding Cermin Sanggar', 'Deretan cermin besar, palang pegangan kayu, dan garis atlet oranye. Khusus Ruang Olahraga.', 'cermingym', 'ruang-olahraga'),
  X('fl-karetgym', 'floor', 'Lantai Karet Olahraga', 'Ubin karet empuk biru keabuan berserpih warna, aman untuk melompat. Khusus Ruang Olahraga.', 'karetgym', 'ruang-olahraga'),
  X('olahraga-loker-atlet', 'furniture', 'Loker Atlet', 'Loker besi dua pintu dengan handuk terselip, piala emas, dan bola di atasnya. Bonus Ruang Olahraga.', 'lokeratlet', 'ruang-olahraga', { w: 1, d: 1 }),
  X('wp-papanperkakas', 'wallpaper', 'Dinding Papan Perkakas', 'Papan berlubang penuh palu, kunci pas, obeng, dan gergaji, dengan pita kuning-hitam. Khusus Garasi & Bengkel.', 'papanperkakas', 'garasi-bengkel'),
  X('fl-semenbengkel', 'floor', 'Lantai Semen Bengkel', 'Lantai semen halus bergaris parkir kuning, dengan sedikit noda oli. Khusus Garasi & Bengkel.', 'semenbengkel', 'garasi-bengkel'),
  X('garasi-kerucut-parkir', 'furniture', 'Kerucut & Palang Parkir', 'Dua kerucut oranye dan palang bergaris untuk menandai tempat parkir. Bonus Garasi & Bengkel.', 'kerucutparkir', 'garasi-bengkel', { w: 1, d: 1 }),

  // Mebel Jati: Ruang Olahraga
  C('mebel', 'olahraga-sepeda-pro', 'Sepeda Statis Pro', 'Sepeda statis beroda gila besar dengan layar kecil di setangnya. Gowes kencang tanpa keluar rumah!', 450, 'sepedapro'),
  C('mebel', 'olahraga-rak-barbel', 'Rak Barbel', 'Rak dua tingkat berisi barbel warna-warni, dari yang ringan sampai yang berat.', 160, 'rakbarbel'),
  C('mebel', 'olahraga-bangku-angkat', 'Bangku Angkat Beban', 'Bangku empuk dengan barbel besar di penyangganya. Pet bisa duduk mengatur napas.', 260, 'bangkuangkat', { w: 2, d: 1 }),
  C('mebel', 'olahraga-samsak', 'Samsak Berdiri', 'Samsak merah di atas alas berat. Dipukul pun selalu tegak lagi.', 300, 'samsak'),
  C('mebel', 'olahraga-matras-yoga', 'Matras Yoga', 'Matras ungu bergambar teratai, ujungnya masih tergulung. Bisa dilewati.', 60, 'matrasyoga', { w: 2, d: 1, flat: true }),
  C('mebel', 'olahraga-trampolin', 'Trampolin Mini', 'Trampolin bundar berpegangan. Boing, boing, sampai lupa waktu!', 220, 'trampolin'),
  C('mebel', 'olahraga-bola-gym', 'Bola Gym', 'Bola besar yang kenyal di cincin penahan, ditemani bola beban kecil.', 80, 'bolagym'),
  C('mebel', 'olahraga-pojok-minum', 'Pojok Minum & Handuk', 'Meja kecil dengan teko air jeruk, gelas, botol minum, dan handuk gulung.', 110, 'pojokminum'),
  C('mebel', 'olahraga-podium', 'Podium Juara', 'Podium satu-dua-tiga berkarpet merah. Siapa yang berdiri paling tinggi?', 240, 'podium', { w: 2, d: 1 }),
  // Toko Bangunan: Garasi & Bengkel
  C('bangunan', 'garasi-sepeda-onthel', 'Sepeda Onthel', 'Sepeda tua hijau dengan sadel kulit, lampu depan, dan bel. Berdiri di standar tengah, bisa digowes di tempat.', 380, 'sepedaonthel', { w: 2, d: 1 }),
  C('bangunan', 'garasi-skuter-klasik', 'Skuter Klasik', 'Skuter mungil bergaya lama berwarna hijau toska, lengkap dengan spion bulat. Kebanggaan garasi!', 1500, 'skuterklasik', { w: 2, d: 1 }),
  C('bangunan', 'garasi-meja-bengkel', 'Meja Kerja Bengkel', 'Meja kayu kokoh dengan ragum, kaleng oli, dan papan perkakas di belakangnya.', 260, 'mejabengkel', { w: 2, d: 1 }),
  C('bangunan', 'garasi-lemari-perkakas', 'Lemari Perkakas Beroda', 'Lemari besi merah berlaci banyak. Semua kunci dan obeng punya tempatnya.', 240, 'lemariperkakas'),
  C('bangunan', 'garasi-tumpukan-ban', 'Tumpukan Ban', 'Dua ban bekas ditumpuk rapi. Enak juga untuk diduduki.', 70, 'tumpukanban'),
  C('bangunan', 'garasi-rak-helm', 'Rak Helm', 'Rak kayu tiga tingkat berisi helm warna-warni dan sarung tangan.', 150, 'rakhelm'),
  C('bangunan', 'garasi-kompresor', 'Kompresor Angin', 'Tangki angin oranye beroda dengan meter tekanan dan selang spiral.', 200, 'kompresor'),
  C('bangunan', 'garasi-jeriken-cat', 'Jeriken & Kaleng Cat', 'Jeriken hijau, kaleng cat bertumpuk, dan satu kaleng terbuka dengan kuasnya.', 55, 'jerikencat'),
  C('bangunan', 'garasi-drum-oli', 'Drum Oli', 'Drum biru bergelang dengan label tetes. Bunyinya nyaring kalau ditabuh.', 90, 'drumoli'),
  // hobi: cocok di ruangan mana pun
  C('mebel', 'hobi-rak-papan-luncur', 'Rak Papan Luncur', 'Rak kayu dengan dua papan luncur bercorak yang berdiri bersandar.', 140, 'rakskateboard'),
  C('mebel', 'hobi-rak-layangan', 'Rak Layang-layang', 'Keranjang bambu berisi dua layangan berekor pita dan segulung benang.', 95, 'raklayangan'),
  C('mebel', 'hobi-rak-joran', 'Rak Joran Pancing', 'Tiga joran berdiri rapi dengan pelampung di ujung senar, plus kotak umpan.', 120, 'rakpancing'),
  C('bangunan', 'hobi-bangku-perkakas', 'Bangku Kotak Perkakas', 'Kotak perkakas merah berjok empuk. Duduk sambil menyimpan kunci pas.', 75, 'bangkuperkakas'),
  C('bangunan', 'hobi-peti-kayu', 'Tumpukan Peti Kayu', 'Dua peti kayu bertumpuk berisi jerami, bola, dan pemukul.', 45, 'petikayu'),
];

type SeedActivity = {
  id: string; name: string; targets: string[]; anim: string; effects: Record<string, number>;
  xp: number; coins?: number; reward_item?: string; cooldown_sec: number; daily_limit?: number; message: string;
};
export const RUMAH_HOBI_ACTIVITIES: SeedActivity[] = [
  // Ruang Olahraga
  { id: 'gowes-sepeda-pro', name: 'Gowes kencang', targets: ['art:sepedapro'], anim: 'gowes', effects: { energi: -12, ceria: 9, berat: -10 }, xp: 3, cooldown_sec: 600, message: '{pet} gowes kencang di sepeda statis pro. Keringatnya bercucuran!' },
  { id: 'latihan-barbel', name: 'Latihan otot', targets: ['art:rakbarbel'], anim: 'olahraga', effects: { energi: -8, ceria: 6, berat: -5 }, xp: 2, cooldown_sec: 600, message: '{pet} pemanasan lompat tali, lalu mengangkat barbel kecil. Satu, dua, tiga!' },
  { id: 'duduk-bangku-angkat', name: 'Duduk atur napas', targets: ['art:bangkuangkat'], anim: 'duduk', effects: { energi: 6, ceria: 3 }, xp: 1, cooldown_sec: 600, message: '{pet} duduk di bangku angkat beban sambil mengatur napas.' },
  { id: 'tinju-samsak', name: 'Latihan tinju', targets: ['art:samsak'], anim: 'olahraga', effects: { energi: -10, ceria: 10, berat: -6 }, xp: 3, cooldown_sec: 600, message: '{pet} melompat-lompat lalu meninju samsak. Buk, buk, buk!' },
  { id: 'peregangan-yoga', name: 'Peregangan', targets: ['art:matrasyoga'], anim: 'lihat', effects: { ceria: 6, energi: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} melakukan peregangan di matras yoga. Badan jadi lentur!' },
  { id: 'lompat-trampolin', name: 'Memantul di trampolin', targets: ['art:trampolin'], anim: 'duduk', effects: { energi: -5, ceria: 10, berat: -3 }, xp: 2, cooldown_sec: 600, message: '{pet} memantul-mantul di trampolin. Boing, boing!' },
  { id: 'main-bola-gym', name: 'Main bola gym', targets: ['art:bolagym'], anim: 'main', effects: { energi: -4, ceria: 8, berat: -2 }, xp: 2, cooldown_sec: 600, message: '{pet} memantul-mantulkan bola gym. Kenyal sekali!' },
  { id: 'minum-pojok-olahraga', name: 'Minum air jeruk', targets: ['art:pojokminum'], anim: 'kopi', effects: { energi: 6, ceria: 3 }, xp: 1, cooldown_sec: 600, message: '{pet} minum segelas air jeruk dingin. Segar setelah olahraga!' },
  { id: 'naik-podium', name: 'Naik podium', targets: ['art:podium'], anim: 'duduk', effects: { ceria: 8 }, xp: 1, cooldown_sec: 600, message: '{pet} berdiri di podium juara satu. Hore!' },
  { id: 'lihat-piala-loker', name: 'Lihat piala', targets: ['art:lokeratlet'], anim: 'lihat', effects: { ceria: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} mengagumi piala emas di atas loker.' },
  // Garasi & Bengkel
  { id: 'gowes-onthel', name: 'Gowes onthel', targets: ['art:sepedaonthel'], anim: 'gowes', effects: { energi: -10, ceria: 8, berat: -6 }, xp: 3, cooldown_sec: 600, message: '{pet} menggowes sepeda onthel di standarnya. Kring, kring!' },
  { id: 'naik-skuter', name: 'Naik skuter', targets: ['art:skuterklasik'], anim: 'duduk', effects: { ceria: 12 }, xp: 2, cooldown_sec: 900, message: '{pet} naik skuter klasik dan pura-pura keliling kampung. Brum, brum!' },
  { id: 'utak-atik-bengkel', name: 'Utak-atik', targets: ['art:mejabengkel'], anim: 'lihat', effects: { ceria: 7 }, xp: 2, cooldown_sec: 900, message: '{pet} mengutak-atik roda gigi di meja bengkel. Sedikit oli, beres!' },
  { id: 'rapikan-perkakas', name: 'Rapikan perkakas', targets: ['art:lemariperkakas'], anim: 'lihat', effects: { ceria: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} merapikan kunci pas dan obeng ke lacinya.' },
  { id: 'duduk-tumpukan-ban', name: 'Duduk di ban', targets: ['art:tumpukanban'], anim: 'duduk', effects: { energi: 5, ceria: 3 }, xp: 1, cooldown_sec: 600, message: '{pet} duduk santai di atas tumpukan ban.' },
  { id: 'isi-angin-kompresor', name: 'Isi angin', targets: ['art:kompresor'], anim: 'lihat', effects: { ceria: 5 }, xp: 1, cooldown_sec: 600, message: '{pet} mengisi angin ban. Psssst, jarum meternya naik!' },
  { id: 'tabuh-drum-oli', name: 'Tabuh drum', targets: ['art:drumoli'], anim: 'musik', effects: { ceria: 8, energi: -2 }, xp: 2, cooldown_sec: 600, message: '{pet} menabuh drum oli. Dung, tak, dung!' },
  // hobi
  { id: 'main-papan-luncur', name: 'Latihan trik', targets: ['art:rakskateboard'], anim: 'main', effects: { energi: -5, ceria: 9, berat: -2 }, xp: 2, cooldown_sec: 600, message: '{pet} berlatih trik papan luncur. Hampir jatuh, tapi berhasil!' },
  { id: 'pilih-layangan', name: 'Pilih layangan', targets: ['art:raklayangan'], anim: 'lihat', effects: { ceria: 5 }, xp: 1, cooldown_sec: 600, message: '{pet} memilih layangan untuk diterbangkan sore nanti.' },
  { id: 'siapkan-joran', name: 'Siapkan joran', targets: ['art:rakpancing'], anim: 'lihat', effects: { ceria: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} memeriksa senar dan pelampung. Siap ke Kolam Pancing!' },
  { id: 'duduk-bangku-perkakas', name: 'Duduk istirahat', targets: ['art:bangkuperkakas'], anim: 'duduk', effects: { energi: 5, ceria: 2 }, xp: 1, cooldown_sec: 600, message: '{pet} duduk di bangku kotak perkakas. Istirahat sebentar.' },
];

export async function seedPackV30(db: Db) {
  // penanda sendiri per paket, seperti paket 11–27
  if (await db.one(`select 1 from settings where key = 'pack_rumahhobi30'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of RUMAH_HOBI_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    let asort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from activities'))!.m;
    for (const a of RUMAH_HOBI_ACTIVITIES) {
      await t.query(
        `insert into activities (id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message, sort)
         values ($1,$2,$3::text::jsonb,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11,$12) on conflict (id) do nothing`,
        [a.id, a.name, JSON.stringify(a.targets), a.anim, JSON.stringify(a.effects), a.xp, a.coins ?? 0, a.reward_item ?? null, a.cooldown_sec, a.daily_limit ?? 0, a.message, (asort += 10)],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_rumahhobi30', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '30'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 30))`);
  });
  return true;
}
