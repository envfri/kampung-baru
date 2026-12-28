// Paket konten 28 "Rumah Luar": dua ruangan luar yang dibeli dengan KOIN di Toko Bangunan, dan mebel koin untuknya.
// - Teras Depan (5×5, 500 koin) & Taman Belakang (7×7, 1500 koin): ruangan terbuka (theme 'luar', tanpa dinding).
//   Tiap ruangan punya lantai khusus (lantai awalnya; tidak dijual di toko mana pun) dan satu mebel kecil sebagai
//   bonus supaya tidak kosong saat dibeli; keduanya masuk Tas saat ruangan dibeli (data.bonusItems, lihat /api/shop/buy).
// - 25 mebel koin di Toko Bangunan: 10 untuk teras, 10 untuk taman, 5 tanaman & lampu untuk semua halaman. Harga jual
//   kembali ±40% seperti mebel koin lain. Mebel bonus (Keset Selamat Datang, Tempayan Teratai) juga dijual biasa.
// - 21 aktivitas (animasi yang sudah ada: duduk, tidur, kopi, siram, lihat, musik, masak).
// Gambar orisinal di @kb/shared art-rumah-luar.ts. Item, aktivitas, dan ubahan admin yang sudah ada tidak ditimpa
// (on conflict do nothing). Label "Baru!" muncul sendiri dari created_at.
import type { Db } from './index';

type Kind = 'furniture' | 'floor' | 'room';
type SeedItem = {
  id: string; kind: Kind; name: string; description: string; price_coin: number; price_pearl: number; sell_coin: number;
  shop: 'bangunan' | null; art: { type: 'builtin'; key: string; colors?: Record<string, string> }; data: Record<string, unknown>;
};
/** mebel koin Toko Bangunan (harga jual ±40%) */
const F = (id: string, name: string, description: string, price: number, key: string, data: Record<string, unknown> = { w: 1, d: 1 }): SeedItem =>
  ({ id, kind: 'furniture', name, description, price_coin: price, price_pearl: 0, sell_coin: Math.round(price * 0.4), shop: 'bangunan', art: { type: 'builtin', key }, data });

/** dua ruangan luar: ukuran, harga koin, lantai khusus, mebel bonus, warna ikon (accent = warna lantai) */
export const RUMAH_LUAR_ROOMS = [
  { id: 'teras-depan', name: 'Teras Depan', size: 5, price: 500, floor: 'fl-tegelteras', bonus: 'teras-keset', icon: 'terasdepan', colors: { main: '#D9B26A', accent: '#C9764E' },
    description: 'Teras terbuka 5×5 berlantai tegel terakota, tempat duduk sore dan menyambut tamu. Sudah termasuk Keset Selamat Datang.' },
  { id: 'taman-belakang', name: 'Taman Belakang', size: 7, price: 1500, floor: 'fl-rumputtaman', bonus: 'taman-tempayan', icon: 'tamanbelakang', colors: { main: '#D9B26A', accent: '#7FC06A' },
    description: 'Taman terbuka 7×7 berumput pangkas rapi, lapang untuk gazebo dan kolam koi. Sudah termasuk Tempayan Teratai.' },
] as const;

export const RUMAH_LUAR_ITEMS: SeedItem[] = [
  // ruangan luar (koin): lantai awal = lantai khususnya
  ...RUMAH_LUAR_ROOMS.map((r): SeedItem => ({
    id: r.id, kind: 'room', name: r.name, description: r.description, price_coin: r.price, price_pearl: 0, sell_coin: 0, shop: 'bangunan',
    art: { type: 'builtin', key: r.icon, colors: { ...r.colors } }, data: { size: r.size, theme: 'luar', floor: r.floor, bonusItems: [r.bonus, r.floor] },
  })),
  // Teras Depan
  F('teras-ayunan-sofa', 'Ayunan Sofa Kanopi', 'Ayunan sofa berbantal dengan kanopi kain bergaris merah. Pet bisa duduk berayun pelan.', 420, 'terasayunan', { w: 2, d: 1 }),
  F('teras-lincak', 'Lincak Bambu', 'Bangku panjang dari bambu dengan guling dan kain batik terlipat. Enak untuk rebahan siang.', 130, 'teraslincak', { w: 2, d: 1 }),
  F('teras-kursi-rotan', 'Kursi Rotan Teras', 'Kursi rotan bundar bersandaran lengkung dengan bantal hijau toska. Pas untuk duduk sore.', 95, 'teraskursi'),
  F('teras-meja-teh', 'Meja Teh Rotan', 'Meja rotan bundar berlapis kaca dengan teko blirik, dua cangkir teh, dan pisang goreng hangat.', 80, 'terasmeja'),
  F('teras-lampu-bola', 'Lampu Teras Bola', 'Lampu tiang besi tempa dengan bola kaca susu yang menyala hangat.', 90, 'teraslampu'),
  F('teras-pot-gantung', 'Tiang Pot Gantung', 'Tiang kayu dengan dua pot gantung: sirih gading yang menjuntai dan pakis yang rimbun.', 85, 'teraspotgantung'),
  F('teras-lonceng-angin', 'Lonceng Angin Bambu', 'Tabung-tabung bambu di tiang gantungan. Berdenting merdu setiap angin lewat.', 70, 'teraslonceng'),
  F('teras-pot-keladi', 'Pot Keladi Besar', 'Keladi berdaun lebar hijau bersemburat merah muda di pot keramik biru.', 65, 'teraskeladi'),
  F('teras-rak-sepatu', 'Rak Sepatu Teras', 'Rak kayu tiga susun berisi sepatu bot kuning, sandal jepit, dan kaktus mungil.', 60, 'terasraksepatu'),
  F('teras-keset', 'Keset Selamat Datang', 'Keset sabut lebar bertuliskan SELAMAT DATANG. Bisa dilewati, pasang di depan pintu!', 30, 'teraskeset', { w: 2, d: 1, flat: true }),
  // Taman Belakang
  F('taman-kolam-koi', 'Kolam Koi Air Terjun', 'Kolam batu alam dengan air terjun bertingkat, ikan koi yang berenang, dan teratai mekar.', 1200, 'tamankolam', { w: 2, d: 2 }),
  F('taman-gazebo', 'Gazebo Joglo', 'Gazebo kayu beratap joglo bergenteng dengan bangku siku berbantal dan lampion. Tempat ngaso paling teduh.', 900, 'tamangazebo', { w: 2, d: 2 }),
  F('taman-panggangan', 'Panggangan Bata', 'Panggangan dari bata merah dengan arang membara, jagung bakar, dan sate.', 180, 'tamanpanggangan'),
  F('taman-api-unggun', 'Api Unggun', 'Api unggun di lingkaran batu kali. Hangat untuk malam di taman.', 150, 'tamanapiunggun'),
  F('taman-kursi-malas', 'Kursi Malas Kayu', 'Kursi malas kayu berkasur garis-garis dengan bantal kepala. Rebahan sambil melihat awan.', 140, 'tamankursimalas', { w: 2, d: 1 }),
  F('taman-bangku-batu', 'Bangku Batu Berlumut', 'Bangku dari lempeng batu kali yang sejuk, berlumut di tepinya.', 100, 'tamanbangkubatu', { w: 2, d: 1 }),
  F('taman-rak-pot', 'Rak Pot Bertingkat', 'Rak kayu tiga tingkat penuh pot bunga, lidah buaya, dan kaktus.', 95, 'tamanrakpot'),
  F('taman-tempayan', 'Tempayan Teratai', 'Tempayan tanah liat berglasir berisi air jernih, daun teratai, dan bunga teratai merah muda.', 85, 'tamantempayan'),
  F('taman-lampu-bambu', 'Lampu Taman Bambu', 'Lampu taman bertiang bambu dengan kap anyaman dan tudung ijuk.', 60, 'tamanlampubambu'),
  F('taman-pijakan-kayu', 'Pijakan Kayu Bundar', 'Tiga potong kayu gelondong untuk jalan setapak. Bisa dilewati, pasang berderet!', 20, 'tamanpijakan', { w: 1, d: 1, flat: true }),
  // tanaman & lampu untuk semua halaman
  F('halaman-pucuk-merah', 'Pohon Pucuk Merah', 'Pohon pucuk merah berbentuk kerucut rapi di pot semen. Pucuknya merah menyala.', 120, 'luarpucukmerah'),
  F('halaman-palem-kuning', 'Pot Palem Kuning', 'Palem kuning berbatang ramping dengan pelepah yang melambai, di keranjang anyam.', 110, 'luarpalem'),
  F('halaman-bunga-kertas', 'Pot Bunga Kertas', 'Bunga kertas merah muda yang rimbun di pot gerabah. Tahan panas, rajin berbunga.', 70, 'luarbugenvil'),
  F('halaman-lampu-jamur', 'Lampu Taman Jamur', 'Dua lampu taman berbentuk jamur merah berbintik. Menyala lembut di malam hari.', 55, 'luarjamur'),
  F('halaman-gerabah-trio', 'Trio Pot Gerabah', 'Tiga pot gerabah berisi lidah buaya, bunga merah, dan kaktus bulat.', 45, 'luargerabah'),
  // lantai khusus ruangan (tidak dijual, tanpa harga, tidak bisa dijual kembali)
  { id: 'fl-tegelteras', kind: 'floor', name: 'Lantai Tegel Teras', description: 'Tegel terakota bernat krem dengan belah ketupat di tiap pertemuan. Khusus Teras Depan.', price_coin: 0, price_pearl: 0, sell_coin: 0, shop: null, art: { type: 'builtin', key: 'terastegel' }, data: { room: 'teras-depan' } },
  { id: 'fl-rumputtaman', kind: 'floor', name: 'Lantai Rumput Taman', description: 'Rumput pangkas bergaris dengan semanggi dan bunga aster kecil. Khusus Taman Belakang.', price_coin: 0, price_pearl: 0, sell_coin: 0, shop: null, art: { type: 'builtin', key: 'tamanrumput' }, data: { room: 'taman-belakang' } },
];

type SeedActivity = {
  id: string; name: string; targets: string[]; anim: string; effects: Record<string, number>;
  xp: number; coins?: number; reward_item?: string; cooldown_sec: number; daily_limit?: number; message: string;
};
export const RUMAH_LUAR_ACTIVITIES: SeedActivity[] = [
  // Teras Depan
  { id: 'duduk-ayunan-sofa', name: 'Duduk berayun', targets: ['art:terasayunan'], anim: 'duduk', effects: { ceria: 9, energi: 8 }, xp: 2, cooldown_sec: 600, message: '{pet} duduk di ayunan sofa, berayun pelan di bawah kanopi.' },
  { id: 'rebahan-lincak', name: 'Rebahan di lincak', targets: ['art:teraslincak'], anim: 'tidur', effects: { ceria: 4, energi: 12 }, xp: 2, cooldown_sec: 900, message: '{pet} rebahan di lincak bambu sambil memeluk guling. Anginnya semilir.' },
  { id: 'duduk-kursi-rotan-teras', name: 'Duduk santai', targets: ['art:teraskursi'], anim: 'duduk', effects: { ceria: 6, energi: 6 }, xp: 1, cooldown_sec: 300, message: '{pet} duduk santai di kursi rotan sambil melihat jalan kampung.' },
  { id: 'ngeteh-teras', name: 'Ngeteh sore', targets: ['art:terasmeja'], anim: 'kopi', effects: { ceria: 8, energi: 5 }, xp: 2, cooldown_sec: 900, message: '{pet} ngeteh sore ditemani pisang goreng. Nikmatnya!' },
  { id: 'siram-pot-gantung', name: 'Siram', targets: ['art:teraspotgantung'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram pot gantung. Sulurnya makin panjang!' },
  { id: 'dengar-lonceng-angin', name: 'Bunyikan lonceng angin', targets: ['art:teraslonceng'], anim: 'musik', effects: { ceria: 8 }, xp: 2, cooldown_sec: 600, message: '{pet} menggoyang lonceng angin. Klonteng-klonteng, merdu!' },
  { id: 'siram-keladi', name: 'Siram', targets: ['art:teraskeladi'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram keladi. Daunnya lebar dan berkilau!' },
  { id: 'rapikan-rak-sepatu', name: 'Rapikan sandal', targets: ['art:terasraksepatu'], anim: 'lihat', effects: { ceria: 3, bersih: 4 }, xp: 2, cooldown_sec: 900, message: '{pet} merapikan sandal dan sepatu di rak. Teras jadi rapi!' },
  { id: 'lap-kaki-keset-datang', name: 'Lap kaki', targets: ['art:teraskeset'], anim: 'lihat', effects: { bersih: 3 }, xp: 1, cooldown_sec: 300, message: '{pet} mengelap kaki di keset. Selamat datang di rumah!' },
  // Taman Belakang
  { id: 'kasih-makan-koi-terjun', name: 'Kasih makan koi', targets: ['art:tamankolam'], anim: 'lihat', effects: { ceria: 10 }, xp: 3, cooldown_sec: 900, message: '{pet} menabur pelet. Ikan koi berebut di dekat air terjun!' },
  { id: 'ngaso-gazebo', name: 'Ngaso di gazebo', targets: ['art:tamangazebo'], anim: 'duduk', effects: { ceria: 8, energi: 10 }, xp: 2, cooldown_sec: 600, message: '{pet} ngaso di gazebo joglo. Teduh dan sejuk!' },
  { id: 'bakar-jagung-taman', name: 'Bakar jagung', targets: ['art:tamanpanggangan'], anim: 'masak', effects: { kenyang: 12, ceria: 5 }, xp: 3, cooldown_sec: 1800, message: '{pet} membakar jagung lalu memakannya hangat-hangat. Manis gurih!' },
  { id: 'hangat-api-unggun', name: 'Hangatkan badan', targets: ['art:tamanapiunggun'], anim: 'lihat', effects: { ceria: 6, energi: 4 }, xp: 1, cooldown_sec: 600, message: '{pet} menghangatkan badan di dekat api unggun. Hangatnya!' },
  { id: 'rebahan-kursi-malas', name: 'Rebahan santai', targets: ['art:tamankursimalas'], anim: 'tidur', effects: { ceria: 5, energi: 12 }, xp: 2, cooldown_sec: 900, message: '{pet} rebahan di kursi malas sambil melihat awan lewat.' },
  { id: 'duduk-bangku-batu', name: 'Duduk di bangku batu', targets: ['art:tamanbangkubatu'], anim: 'duduk', effects: { ceria: 6, energi: 6 }, xp: 1, cooldown_sec: 300, message: '{pet} duduk di bangku batu. Adem!' },
  { id: 'siram-rak-pot', name: 'Siram', targets: ['art:tamanrakpot'], anim: 'siram', effects: { ceria: 6 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram pot-pot di rak satu per satu. Bunganya mekar!' },
  { id: 'lihat-teratai-tempayan', name: 'Lihat teratai', targets: ['art:tamantempayan'], anim: 'lihat', effects: { ceria: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} memandangi teratai di tempayan. Airnya bening sekali.' },
  // tanaman halaman
  { id: 'siram-pucuk-merah', name: 'Siram', targets: ['art:luarpucukmerah'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram pucuk merah. Pucuk barunya merah menyala!' },
  { id: 'siram-palem-kuning', name: 'Siram', targets: ['art:luarpalem'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram palem kuning. Pelepahnya melambai senang.' },
  { id: 'siram-bunga-kertas', name: 'Siram', targets: ['art:luarbugenvil'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram bunga kertas. Bunganya makin lebat!' },
  { id: 'siram-gerabah-trio', name: 'Siram', targets: ['art:luargerabah'], anim: 'siram', effects: { ceria: 5 }, xp: 2, cooldown_sec: 600, message: '{pet} menyiram tiga pot gerabah. Lidah buayanya gemuk-gemuk!' },
];

export async function seedPackV28(db: Db) {
  // penanda paket: pack_rumahluar28 (penanda sendiri per paket, seperti paket 11–27)
  if (await db.one(`select 1 from settings where key = 'pack_rumahluar28'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of RUMAH_LUAR_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    let asort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from activities'))!.m;
    for (const a of RUMAH_LUAR_ACTIVITIES) {
      await t.query(
        `insert into activities (id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message, sort)
         values ($1,$2,$3::text::jsonb,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11,$12) on conflict (id) do nothing`,
        [a.id, a.name, JSON.stringify(a.targets), a.anim, JSON.stringify(a.effects), a.xp, a.coins ?? 0, a.reward_item ?? null, a.cooldown_sec, a.daily_limit ?? 0, a.message, (asort += 10)],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_rumahluar28', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '28'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 28))`);
  });
  return true;
}
