// Paket konten 33 "Pesanan Warga":
// - 6 resep rahasia, satu per penjaga toko (data.resep.rahasia = id warga). Resepnya baru terbuka setelah pemain
//   "Akrab" dengan warga itu (mengantar pesanannya; lihat @kb/shared warga.ts). Tidak dijual di toko.
//   Harga kedai ≈ 1,45 × nilai bahan + 12: sedikit lebih untung daripada resep biasa (1,3 ×), itulah hadiah keakrabannya.
//   Nilai bahan paling banyak 55, jadi untung bersih per hari tetap di bawah batas yang dijaga uji dapur.test.ts.
// - 4 lencana (antar pesanan, resep rahasia pertama, sahabat semua warga).
// Gambar di @kb/shared art-warga.ts. Item & tugas yang sudah ada (termasuk yang sudah diubah admin) tidak ditimpa.
import type { Db } from './index';

type Bahan = [string, number];
type SeedItem = {
  id: string; kind: 'food'; name: string; description: string;
  price_coin: number; price_pearl: number; sell_coin: number; shop: null;
  art: { type: 'builtin'; key: string }; data: Record<string, unknown>;
};
/** resep rahasia milik seorang warga; lv 1 = bisa dimasak di kedai tingkat berapa pun begitu terbuka */
const R = (id: string, name: string, description: string, rahasia: string, harga: number, bahan: Bahan[], effects: Record<string, number>, key: string): SeedItem =>
  ({ id, kind: 'food', name, description, price_coin: 0, price_pearl: 0, sell_coin: Math.round(harga * 0.4), shop: null, art: { type: 'builtin', key }, data: { effects, resep: { bahan, harga, lv: 1, rahasia } } });

const BERAS = 'bahan-beras', TELUR = 'bahan-telur', TEPUNG = 'bahan-tepung', SANTAN = 'bahan-santan', GULA = 'bahan-gula-aren', BUMBU = 'bahan-bumbu';

export const WARGA_MASAKAN: SeedItem[] = [
  R('serabi-kinca', 'Serabi Jagung Kuah Kinca', 'Serabi mungil bertabur jagung manis, disiram kuah gula aren. Resep rahasia Bu Serabi.', 'pasar', 58,
    [['jagung', 2], [TEPUNG, 2], [SANTAN, 1], [GULA, 2]], { kenyang: 30, ceria: 14 }, 'wgserabikinca'),
  R('nasi-liwet', 'Nasi Liwet Pak Jati', 'Nasi gurih dimasak di kastrol bersama ikan dan cabai. Bekal Pak Jati tiap ke bengkel. Ikan biasa apa saja bisa.', 'mebel', 68,
    [[BERAS, 3], ['@ikan-biasa', 2], ['cabai', 3], [SANTAN, 1], [BUMBU, 1]], { kenyang: 44, energi: 8 }, 'wgnasiliwet'),
  R('puding-stroberi', 'Puding Stroberi', 'Puding merah muda yang bergoyang lembut dengan saus santan. Resep rahasia Mbak Benang.', 'butik', 67,
    [['stroberi', 4], [SANTAN, 1], [GULA, 1], [TELUR, 1]], { ceria: 30, kenyang: 14 }, 'wgpudingstroberi'),
  R('es-mutiara-melati', 'Es Mutiara Melati', 'Minuman santan wangi melati dengan butiran mutiara singkong merah muda. Resep rahasia Nyai Mutiara.', 'mutiara', 83,
    [['melati', 2], ['singkong', 1], [SANTAN, 2], [GULA, 1]], { ceria: 34, energi: 10 }, 'wgesmutiara'),
  R('jus-sehat', 'Jus Sehat Wortel Tomat', 'Sari wortel dan tomat kebun dengan sedikit gula aren. Racikan penyegar Mbok Jamu.', 'jamu', 64,
    [['wortel', 3], ['tomat', 2], [GULA, 1]], { energi: 26, ceria: 10, kenyang: 8 }, 'wgjussehat'),
  R('nasi-bungkus', 'Nasi Bungkus Pak Tukang', 'Nasi, telur, terong balado, dan tumis kangkung dibungkus daun pisang. Bekal makan siang Pak Tukang.', 'bangunan', 63,
    [[BERAS, 2], [TELUR, 1], ['terong', 1], ['cabai', 3], ['kangkung', 2], [BUMBU, 1]], { kenyang: 42, energi: 6 }, 'wgnasibungkus'),
];

type Q = { id: string; title: string; description: string; event: string; filter: Record<string, string>; target: number; coin: number; pearl: number; xp: number; url: string; sort: number };
export const WARGA_QUESTS: Q[] = [
  { id: 'b-kurir-kampung', title: 'Kurir Kampung', description: 'Antar 10 pesanan warga.', event: 'pesanan', filter: {}, target: 10, coin: 80, pearl: 0, xp: 10, url: '/#pesanan', sort: 800 },
  { id: 'b-andalan-warga', title: 'Andalan Warga', description: 'Antar 75 pesanan warga.', event: 'pesanan', filter: {}, target: 75, coin: 250, pearl: 2, xp: 30, url: '/#pesanan', sort: 801 },
  { id: 'b-pewaris-resep', title: 'Pewaris Resep', description: 'Jadi akrab dengan seorang warga sampai diajari resep rahasianya.', event: 'warga_akrab', filter: { tier: '2' }, target: 1, coin: 100, pearl: 0, xp: 15, url: '/#pesanan', sort: 802 },
  { id: 'b-sahabat-sekampung', title: 'Sahabat Sekampung', description: 'Jadi sahabat keenam penjaga toko.', event: 'warga_akrab', filter: { tier: '3' }, target: 6, coin: 0, pearl: 5, xp: 40, url: '/#pesanan', sort: 803 },
];

export async function seedPackV33(db: Db) {
  // penanda sendiri per paket, seperti paket 11–32
  if (await db.one(`select 1 from settings where key = 'pack_warga33'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of WARGA_MASAKAN) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    for (const q of WARGA_QUESTS) {
      await t.query(
        `insert into quests (id, kind, title, description, event, filter, target, reward_coin, reward_pearl, reward_xp, url, sort)
         values ($1,'badge',$2,$3,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11) on conflict (id) do nothing`,
        [q.id, q.title, q.description, q.event, JSON.stringify(q.filter), q.target, q.coin, q.pearl, q.xp, q.url, q.sort],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_warga33', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '33'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 33))`);
  });
  return true;
}
