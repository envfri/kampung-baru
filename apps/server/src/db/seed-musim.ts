// Paket konten 27: suasana akhir tahun yang dijual tetap (tanpa batas waktu, bukan Edisi Spesial).
// - Dua set premium Toko Mutiara (6 item): Set Natal Hangat (5 mebel + dinding) dan Set Malam Tahun Baru (5 mebel + lantai).
//   Efek suasana (≥ 3 item set di satu ruangan) digambar premiumMoodSVG di @kb/shared premium.ts.
// - Barang koin: kupluk pompom, sweter kepingan salju, topi kerucut, & kacamata kembang api di Butik Benang;
//   Kue Putri Salju di Pasar Pagi.
// - Gambar orisinal di @kb/shared art-musim.ts. Item & aktivitas yang sudah ada (termasuk yang sudah diubah admin)
//   tidak ditimpa (on conflict do nothing). Label "Baru!" muncul sendiri dari created_at.
import type { Db } from './index';

type SeedItem = {
  id: string; kind: 'furniture' | 'wallpaper' | 'floor' | 'wear' | 'food'; name: string; description: string;
  price_coin: number; price_pearl: number; sell_coin: number; shop: 'mutiara' | 'butik' | 'pasar';
  art: { type: 'builtin'; key: string }; data: Record<string, unknown>;
};
const art = (key: string) => ({ type: 'builtin' as const, key });
/** item set premium (Mutiara, tanpa harga jual koin) */
const P = (id: string, kind: 'furniture' | 'wallpaper' | 'floor', name: string, description: string, pearl: number, key: string, set: string, data: Record<string, unknown> = {}): SeedItem =>
  ({ id, kind, name, description, price_coin: 0, price_pearl: pearl, sell_coin: 0, shop: 'mutiara', art: art(key), data: { ...data, set } });
/** pakaian Butik Benang (harga jual ±40%) */
const W = (id: string, name: string, description: string, coin: number, key: string, slot: string, outfit: string): SeedItem =>
  ({ id, kind: 'wear', name, description, price_coin: coin, price_pearl: 0, sell_coin: Math.round(coin * 0.4), shop: 'butik', art: art(key), data: { slot, outfit } });

export const MUSIM_ITEMS: SeedItem[] = [
  // Set Natal Hangat — total 58 Mutiara
  P('nh-cemarabesar', 'furniture', 'Pohon Cemara Besar', 'Cemara tinggi berlampu kelap-kelip dengan bintang anyaman bambu dan kado di bawahnya, 2×2.', 16, 'cemarabesar', 'natalhangat', { w: 2, d: 2 }),
  P('nh-sofarajut', 'furniture', 'Sofa Rajut', 'Sofa hijau empuk dengan selimut rajut dan bantal bermotif salju. Pet bisa duduk berselimut.', 12, 'sofarajut', 'natalhangat', { w: 2, d: 1 }),
  P('nh-mejakue', 'furniture', 'Meja Kue Natal', 'Meja bertaplak renda dengan toples nastar, kue putri salju, lapis legit, dan teh hangat.', 10, 'mejakue', 'natalhangat', { w: 2, d: 1 }),
  P('nh-karpetsalju', 'furniture', 'Karpet Rajut Kepingan Salju', 'Karpet bundar rajutan tangan bermotif kepingan salju, berpompom di tepinya, 2×2.', 7, 'karpetsalju', 'natalhangat', { w: 2, d: 2, flat: true }),
  P('nh-lentera', 'furniture', 'Lentera Salju', 'Lentera kaca bercahaya hangat dengan atap bersalju dan ranting cemara.', 5, 'lenterasalju', 'natalhangat', { w: 1, d: 1 }),
  P('wp-kepingsalju', 'wallpaper', 'Dinding Kepingan Salju', 'Dinding biru es dengan pita rajut merah dan untaian cemara berlampu.', 8, 'kepingsalju', 'natalhangat'),
  // Set Malam Tahun Baru — total 56 Mutiara
  P('tb-jamhitung', 'furniture', 'Jam Hitung Mundur', 'Jam lantai kayu berbandul. Jarumnya hampir tepat di angka dua belas!', 14, 'jamhitung', 'malamtahunbaru', { w: 1, d: 1 }),
  P('tb-mejapesta', 'furniture', 'Meja Pesta Tahun Baru', 'Meja bertaplak konfeti dengan terompet kertas, jagung bakar, sirup merah, dan kacang.', 12, 'mejapesta', 'malamtahunbaru', { w: 2, d: 1 }),
  P('tb-balonemas', 'furniture', 'Rangkaian Balon Emas', 'Balon emas dan ungu dengan balon bintang di puncaknya.', 5, 'balonemas', 'malamtahunbaru', { w: 1, d: 1 }),
  P('tb-disko', 'furniture', 'Bola Disko Kampung', 'Bola cermin di tiang bambu dan pengeras suara kayu. Ayo joget!', 10, 'diskokampung', 'malamtahunbaru', { w: 1, d: 1 }),
  P('tb-tirailampu', 'furniture', 'Tirai Lampu Bintang', 'Tirai tipis berhias untaian lampu dan bintang emas di antara dua tiang bambu.', 8, 'tirailampu', 'malamtahunbaru', { w: 2, d: 1 }),
  P('fl-konfeti', 'floor', 'Lantai Konfeti Emas', 'Lantai ungu malam bertabur konfeti dan pita kertas emas.', 7, 'konfeti', 'malamtahunbaru'),
  // Butik Benang
  W('kupluk-pompom-salju', 'Kupluk Pompom Salju', 'Kupluk rajut krem berpompom merah dengan penutup telinga dan kepang kecil.', 45, 'kuplukpompom', 'head', 'Rajut Salju'),
  W('sweter-kepingan-salju', 'Sweter Kepingan Salju', 'Sweter rajut merah bermotif kepingan salju dan zig-zag cemara. Hangat sekali!', 95, 'swetersalju', 'body', 'Rajut Salju'),
  W('topi-kerucut-rumbai', 'Topi Kerucut Rumbai', 'Topi pesta kerucut bertabur bintang dengan rumbai perak dan pita kertas di puncaknya.', 35, 'topikerucut', 'head', 'Pesta Kembang Api'),
  W('kacamata-kembang-api', 'Kacamata Kembang Api', 'Kacamata pesta berbingkai kembang api warna-warni.', 35, 'kacamatakembangapi', 'face', 'Pesta Kembang Api'),
  // Pasar Pagi
  { id: 'kue-putri-salju', kind: 'food', name: 'Kue Putri Salju', description: 'Kue kacang berbentuk bulan sabit bertabur gula halus. Lumer di mulut!', price_coin: 9, price_pearl: 0, sell_coin: 4, shop: 'pasar', art: art('putrisalju'), data: { effects: { kenyang: 10, ceria: 8 } } },
];

type SeedActivity = {
  id: string; name: string; targets: string[]; anim: string; effects: Record<string, number>;
  xp: number; coins?: number; reward_item?: string; cooldown_sec: number; daily_limit?: number; message: string;
};
export const MUSIM_ACTIVITIES: SeedActivity[] = [
  // Set Natal Hangat
  { id: 'duduk-sofarajut', name: 'Duduk berselimut', targets: ['art:sofarajut'], anim: 'duduk', effects: { energi: 6, ceria: 4 }, xp: 2, cooldown_sec: 900, message: '{pet} duduk berselimut rajut. Hangat dan nyaman!' },
  { id: 'hias-cemara', name: 'Lihat lampu cemara', targets: ['art:cemarabesar'], anim: 'lihat', effects: { ceria: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} memandangi lampu cemara yang kelap-kelip.' },
  { id: 'cicip-kue-natal', name: 'Ambil kue', targets: ['art:mejakue'], anim: 'lihat', effects: { ceria: 4 }, xp: 2, reward_item: 'kue-putri-salju', cooldown_sec: 1800, daily_limit: 2, message: '{pet} mengambil sepotong kue putri salju dari toples.' },
  { id: 'lihat-lentera-salju', name: 'Hangatkan tangan', targets: ['art:lenterasalju'], anim: 'lihat', effects: { ceria: 4, energi: 2 }, xp: 1, cooldown_sec: 600, message: '{pet} menghangatkan tangan di dekat lentera.' },
  // Set Malam Tahun Baru
  { id: 'hitung-mundur', name: 'Hitung mundur', targets: ['art:jamhitung'], anim: 'lihat', effects: { ceria: 6 }, xp: 1, cooldown_sec: 600, message: '{pet} ikut menghitung mundur: tiga, dua, satu... Selamat tahun baru!' },
  { id: 'tiup-terompet-pesta', name: 'Tiup terompet', targets: ['art:mejapesta'], anim: 'musik', effects: { ceria: 8 }, xp: 2, cooldown_sec: 900, message: '{pet} meniup terompet kertas. Tet-teret!' },
  { id: 'main-balon-emas', name: 'Main balon', targets: ['art:balonemas'], anim: 'main', effects: { ceria: 6, energi: -2 }, xp: 1, cooldown_sec: 600, message: '{pet} menepuk-nepuk balon emas. Jangan sampai meletus!' },
  { id: 'joget-disko', name: 'Joget', targets: ['art:diskokampung'], anim: 'musik', effects: { ceria: 8, energi: -3, berat: -1 }, xp: 2, cooldown_sec: 900, message: '{pet} berjoget di bawah bola disko. Asyik!' },
  { id: 'lihat-tirai-lampu', name: 'Lihat lampu bintang', targets: ['art:tirailampu'], anim: 'lihat', effects: { ceria: 5 }, xp: 1, cooldown_sec: 600, message: '{pet} memandangi lampu bintang di tirai.' },
];

export async function seedPackV27(db: Db) {
  // penanda sendiri per paket, seperti paket 11–26
  if (await db.one(`select 1 from settings where key = 'pack_musim27'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of MUSIM_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    let asort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from activities'))!.m;
    for (const a of MUSIM_ACTIVITIES) {
      await t.query(
        `insert into activities (id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message, sort)
         values ($1,$2,$3::text::jsonb,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11,$12) on conflict (id) do nothing`,
        [a.id, a.name, JSON.stringify(a.targets), a.anim, JSON.stringify(a.effects), a.xp, a.coins ?? 0, a.reward_item ?? null, a.cooldown_sec, a.daily_limit ?? 0, a.message, (asort += 10)],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_musim27', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '27'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 27))`);
  });
  return true;
}
