// Paket konten 32 "Dapur & Kedai-ku":
// - 6 bahan dasar di Pasar Pagi (koin): beras, telur, tepung, santan, gula aren, bumbu dapur;
// - 22 masakan (jenis Makanan, tidak dijual di toko: hanya bisa dimasak). Resepnya ada di data.resep:
//   bahan dari kebun / kolam / Pasar, harga jual di kedai, dan tingkat kedai yang membukanya.
//   Tiap resep memakai paling sedikit satu hasil kebun atau ikan, jadi tidak bisa dibuat dari bahan Pasar saja.
//   Harga kedai ≈ 1,3 × nilai bahan + 12 (lihat uji dapur.test.ts); harga jual kembali di Pasar 40% dari harga kedai,
//   selalu di bawah nilai bahannya.
// - 6 lencana (masak, jual di kedai, jajan di kedai teman, kedai tingkat 5).
// Gambar di @kb/shared art-dapur.ts. Item & tugas yang sudah ada (termasuk yang sudah diubah admin) tidak ditimpa.
import type { Db } from './index';

type Bahan = [string, number];
type SeedItem = {
  id: string; kind: 'material' | 'food'; name: string; description: string;
  price_coin: number; price_pearl: number; sell_coin: number; shop: 'pasar' | null;
  art: { type: 'builtin'; key: string }; data: Record<string, unknown>;
};
const art = (key: string) => ({ type: 'builtin' as const, key });

/** bahan dasar: dibeli di Pasar Pagi, tidak bisa dimakan */
const B = (id: string, name: string, description: string, price: number, key: string): SeedItem =>
  ({ id, kind: 'material', name, description, price_coin: price, price_pearl: 0, sell_coin: price >= 3 ? 1 : 0, shop: 'pasar', art: art(key), data: { bahan: true } });
/** masakan: lv = tingkat kedai yang membuka resepnya, harga = harga jual di kedai */
const M = (id: string, name: string, description: string, lv: number, harga: number, bahan: Bahan[], effects: Record<string, number>, key: string): SeedItem =>
  ({ id, kind: 'food', name, description, price_coin: 0, price_pearl: 0, sell_coin: Math.round(harga * 0.4), shop: null, art: art(key), data: { effects, resep: { bahan, harga, lv } } });

const BERAS = 'bahan-beras', TELUR = 'bahan-telur', TEPUNG = 'bahan-tepung', SANTAN = 'bahan-santan', GULA = 'bahan-gula-aren', BUMBU = 'bahan-bumbu';

export const DAPUR_BAHAN: SeedItem[] = [
  B(BERAS, 'Beras', 'Beras putih pulen sekantong kecil. Bahan nasi goreng, tumpeng, dan masakan lain di Dapur.', 4, 'dpberas'),
  B(TELUR, 'Telur Ayam', 'Telur ayam kampung segar. Bahan dadar, nasi goreng, dan tumpeng.', 3, 'dptelur'),
  B(TEPUNG, 'Tepung Terigu', 'Tepung serbaguna untuk gorengan yang renyah.', 3, 'dptepung'),
  B(SANTAN, 'Santan Kelapa', 'Santan kental perasan kelapa tua. Bahan kolak, lodeh, dan jajanan manis.', 4, 'dpsantan'),
  B(GULA, 'Gula Aren', 'Gula merah dari nira aren, wangi dan legit. Bahan minuman dan jajanan manis.', 3, 'dpgulaaren'),
  B(BUMBU, 'Bumbu Dapur', 'Bawang merah, bawang putih, dan cabai siap ulek. Hampir semua lauk memakainya.', 2, 'dpbumbu'),
];

export const DAPUR_MASAKAN: SeedItem[] = [
  // kedai tingkat 1
  M('tumis-kangkung', 'Tumis Kangkung', 'Kangkung segar ditumis cepat dengan bumbu dapur. Sederhana tapi selalu laku.', 1, 26, [['kangkung', 3], [BUMBU, 1]], { kenyang: 18, ceria: 2 }, 'dptumiskangkung'),
  M('jagung-rebus', 'Jagung Rebus', 'Jagung manis direbus sampai empuk, hangat mengepul di atas daun pisang.', 1, 35, [['jagung', 2], [BUMBU, 1]], { kenyang: 24 }, 'dpjagungrebus'),
  M('dadar-tomat', 'Dadar Tomat', 'Telur dadar tebal dengan irisan tomat kebun. Lauk favorit anak kampung.', 1, 35, [['tomat', 2], [TELUR, 2]], { kenyang: 26, energi: 2 }, 'dpdadartomat'),
  M('es-stroberi', 'Es Stroberi Segar', 'Stroberi kebun diblender dengan es dan gula aren. Segar di siang yang terik.', 1, 34, [['stroberi', 2], [GULA, 1]], { ceria: 22, kenyang: 6 }, 'dpesstroberi'),
  M('ikan-goreng', 'Ikan Goreng Kriuk', 'Ikan kolam dibalur tepung lalu digoreng garing. Ikan biasa apa saja bisa.', 1, 35, [['@ikan-biasa', 2], [TEPUNG, 1]], { kenyang: 28, energi: 3 }, 'dpikangoreng'),
  // kedai tingkat 2
  M('bakwan-sayur', 'Bakwan Sayur', 'Gorengan wortel dan kangkung yang renyah di luar, lembut di dalam.', 2, 37, [['wortel', 1], ['kangkung', 2], [TEPUNG, 2]], { kenyang: 24, ceria: 6 }, 'dpbakwansayur'),
  M('nasi-goreng', 'Nasi Goreng Kampung', 'Nasi goreng pedas dengan telur ceplok dan tomat. Wanginya sampai ke jalan.', 2, 45, [[BERAS, 2], [TELUR, 1], ['cabai', 4], ['tomat', 1]], { kenyang: 38, energi: 4 }, 'dpnasigoreng'),
  M('sayur-asem', 'Sayur Asem', 'Kuah segar asam-manis berisi jagung, terong, dan tomat.', 2, 46, [['jagung', 1], ['terong', 1], ['tomat', 1], [BUMBU, 1]], { kenyang: 30, ceria: 6 }, 'dpsayurasem'),
  M('pepes-ikan', 'Pepes Ikan', 'Ikan berbumbu tomat dan cabai dikukus dalam daun pisang. Ikan biasa apa saja bisa.', 2, 46, [['@ikan-biasa', 2], ['tomat', 1], ['cabai', 2], [BUMBU, 1]], { kenyang: 32, energi: 5 }, 'dppepesikan'),
  M('es-teh-melati', 'Es Teh Melati', 'Teh wangi bunga melati dengan gula aren dan es batu.', 2, 32, [['melati', 1], [GULA, 1]], { ceria: 18, energi: 6 }, 'dptehmelati'),
  // kedai tingkat 3
  M('terong-balado', 'Terong Balado', 'Terong ungu goreng disiram sambal balado merah menyala.', 3, 48, [['terong', 2], ['cabai', 3], [BUMBU, 1]], { kenyang: 30, energi: 8 }, 'dpterongbalado'),
  M('getuk-lindri', 'Getuk Lindri', 'Singkong tumbuk manis berwarna-warni dengan parutan kelapa.', 3, 58, [['singkong', 2], [GULA, 1], [SANTAN, 1]], { kenyang: 30, ceria: 12 }, 'dpgetuk'),
  M('ikan-bakar', 'Ikan Bakar Sambal', 'Ikan bakar arang dengan sambal tomat. Butuh ikan jarang, apa saja.', 3, 57, [['@ikan-jarang', 1], ['cabai', 2], ['tomat', 1], [BUMBU, 1]], { kenyang: 40, energi: 6 }, 'dpikanbakar'),
  // kedai tingkat 4
  M('kolak-labu', 'Kolak Labu', 'Labu kuning dimasak dengan santan dan gula aren. Manis, hangat, mengenyangkan.', 4, 99, [['labu', 1], [SANTAN, 1], [GULA, 1]], { kenyang: 42, ceria: 16 }, 'dpkolaklabu'),
  M('lodeh-terong', 'Lodeh Terong', 'Sayur santan gurih berisi terong dan singkong.', 4, 72, [['terong', 2], ['singkong', 1], [SANTAN, 2], ['cabai', 2]], { kenyang: 42, ceria: 4 }, 'dplodeh'),
  M('pindang-ikan', 'Pindang Ikan', 'Ikan berkuah bening pedas-asam dalam mangkuk tanah liat. Butuh dua ikan jarang.', 4, 95, [['@ikan-jarang', 2], ['tomat', 2], ['cabai', 2], [BUMBU, 1]], { kenyang: 45, energi: 10 }, 'dppindangikan'),
  M('es-semangka', 'Es Semangka Serut', 'Es serut dengan bola-bola semangka merah. Paling dicari saat panas.', 4, 107, [['semangka', 1], [GULA, 1]], { ceria: 32, kenyang: 12 }, 'dpessemangka'),
  // kedai tingkat 5
  M('wajik-ketan', 'Wajik Ketan', 'Ketan manis gula aren dipotong belah ketupat. Jajanan hajatan kampung.', 5, 87, [['padi-ketan', 3], [GULA, 2], [SANTAN, 1]], { kenyang: 38, ceria: 14 }, 'dpwajik'),
  M('es-nanas', 'Es Nanas Madu', 'Sari nanas madu dingin dengan potongan nanas di bibir gelas.', 5, 126, [['nanas', 1], [GULA, 1]], { ceria: 34, kenyang: 12, energi: 4 }, 'dpesnanas'),
  M('ikan-bakar-istimewa', 'Ikan Bakar Istimewa', 'Ikan langka dibakar utuh, disajikan di piring saji besar. Menu andalan kedai.', 5, 115, [['@ikan-langka', 1], ['cabai', 3], ['tomat', 2], [BUMBU, 1]], { kenyang: 48, ceria: 12, energi: 8 }, 'dpikanistimewa'),
  M('sirup-mawar', 'Sirup Mawar', 'Minuman merah wangi dari kelopak mawar kebun.', 5, 64, [['mawar', 1], [GULA, 2]], { ceria: 28, energi: 4 }, 'dpsirupmawar'),
  M('tumpeng-kampung', 'Tumpeng Kampung', 'Nasi kuning kerucut dengan lauk lengkap di sekelilingnya. Hidangan syukuran kampung.', 5, 86, [[BERAS, 3], [TELUR, 2], ['wortel', 2], ['terong', 1], ['cabai', 3], ['@ikan-biasa', 1], [BUMBU, 1]], { kenyang: 50, ceria: 10 }, 'dptumpengkampung'),
];
export const DAPUR_ITEMS: SeedItem[] = [...DAPUR_BAHAN, ...DAPUR_MASAKAN];

type Q = { id: string; title: string; description: string; event: string; filter: Record<string, string>; target: number; coin: number; pearl: number; xp: number; url: string; sort: number };
export const DAPUR_QUESTS: Q[] = [
  { id: 'b-juru-masak', title: 'Juru Masak', description: 'Masak 30 porsi di Dapur.', event: 'masak', filter: {}, target: 30, coin: 80, pearl: 0, xp: 15, url: '/#kedai', sort: 790 },
  { id: 'b-koki-andalan', title: 'Koki Andalan', description: 'Masak 150 porsi di Dapur.', event: 'masak', filter: {}, target: 150, coin: 200, pearl: 2, xp: 30, url: '/#kedai', sort: 791 },
  { id: 'b-buka-lapak', title: 'Buka Lapak', description: 'Jual 10 porsi di Kedai-ku.', event: 'kedai_jual', filter: {}, target: 10, coin: 60, pearl: 0, xp: 10, url: '/#kedai', sort: 792 },
  { id: 'b-juragan-kedai', title: 'Juragan Kedai', description: 'Jual 200 porsi di Kedai-ku.', event: 'kedai_jual', filter: {}, target: 200, coin: 200, pearl: 3, xp: 30, url: '/#kedai', sort: 793 },
  { id: 'b-langganan', title: 'Langganan Setia', description: 'Jajan 10 kali di kedai teman.', event: 'jajan', filter: {}, target: 10, coin: 100, pearl: 0, xp: 15, url: '/#friends', sort: 794 },
  { id: 'b-kedai-kecil', title: 'Punya Kedai Sendiri', description: 'Naikkan Kedai-ku sampai tingkat 5: gerobakmu menjadi kedai kecil.', event: 'kedai_naik', filter: { level: '5' }, target: 1, coin: 0, pearl: 5, xp: 40, url: '/#kedai', sort: 795 },
];

export async function seedPackV32(db: Db) {
  // penanda sendiri per paket, seperti paket 11–31
  if (await db.one(`select 1 from settings where key = 'pack_dapur32'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of DAPUR_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    for (const q of DAPUR_QUESTS) {
      await t.query(
        `insert into quests (id, kind, title, description, event, filter, target, reward_coin, reward_pearl, reward_xp, url, sort)
         values ($1,'badge',$2,$3,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11) on conflict (id) do nothing`,
        [q.id, q.title, q.description, q.event, JSON.stringify(q.filter), q.target, q.coin, q.pearl, q.xp, q.url, q.sort],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_dapur32', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '32'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 32))`);
  });
  return true;
}
