// Paket konten 31 "Busana": 16 pakaian koin baru di Butik Benang (tanpa barang Mutiara, dijual tetap).
// - Tiga setel padu-padan (data.outfit, hanya label di kartu toko & celetukan Kaca Pas, tanpa bonus) yang senada dengan
//   ruangan baru: Senam Pagi (Ruang Olahraga), Montir Cilik (Garasi Bengkel), Kutu Buku (Ruang Belajar). Tiap setel
//   berisi empat barang di empat bagian tubuh berbeda, jadi bisa dipakai lengkap sekaligus.
// - Empat aksesori lepas (tanpa label set) untuk teras, taman & ruang makan.
// - Harga sekelas barang Butik sejenis (15–200 koin, baju paling mahal), harga jual ±40% seperti paket 12 & 27.
// - Gambar orisinal di @kb/shared art-busana.ts. Item yang sudah ada (termasuk yang sudah diubah admin) tidak ditimpa
//   (on conflict do nothing). Label "Baru!" muncul sendiri dari created_at.
import type { Db } from './index';

type Slot = 'body' | 'head' | 'face' | 'neck' | 'hand';
type SeedItem = {
  id: string; kind: 'wear'; name: string; description: string;
  price_coin: number; price_pearl: 0; sell_coin: number; shop: 'butik';
  art: { type: 'builtin'; key: string }; data: { slot: Slot; outfit?: string };
};

/** nama setel padu-padan paket ini */
export const BUSANA_OUTFITS = { senam: 'Senam Pagi', montir: 'Montir Cilik', kutubuku: 'Kutu Buku' } as const;
type OutfitKey = keyof typeof BUSANA_OUTFITS;

/** pakaian Butik Benang (harga jual ±40%); tanpa set = aksesori lepas */
const W = (id: string, name: string, slot: Slot, key: string, coin: number, description: string, set?: OutfitKey): SeedItem =>
  ({ id, kind: 'wear', name, description, price_coin: coin, price_pearl: 0, sell_coin: Math.round(coin * 0.4), shop: 'butik', art: { type: 'builtin', key }, data: { slot, ...(set ? { outfit: BUSANA_OUTFITS[set] } : {}) } });

export const BUSANA_ITEMS: SeedItem[] = [
  // Setel Senam Pagi — 175 koin
  W('jaket-training', 'Jaket Training', 'body', 'jakettraining', 90, 'Jaket olahraga bergaris dua dengan lambang matahari terbit. Siap senam pagi!', 'senam'),
  W('ikat-kepala-senam', 'Ikat Kepala Senam', 'head', 'ikatsenam', 25, 'Pita handuk penahan keringat. Satu, dua, tiga, empat!', 'senam'),
  W('handuk-leher', 'Handuk Leher', 'neck', 'handukleher', 25, 'Handuk kecil bergaris untuk menyeka keringat sehabis olahraga.', 'senam'),
  W('barbel-mini', 'Barbel Mini', 'hand', 'barbelgenggam', 35, 'Barbel ringan untuk melatih otot. Angkat, tahan, turunkan!', 'senam'),
  // Setel Montir Cilik — 215 koin
  W('wearpack-montir', 'Wearpack Montir', 'body', 'wearpackmontir', 110, 'Baju bengkel berkerah dengan label nama dan kain lap di pinggang. Sedikit noda oli tidak apa-apa.', 'montir'),
  W('topi-montir', 'Topi Montir', 'head', 'topimontir', 40, 'Topi kerja berlencana roda gigi.', 'montir'),
  W('kacamata-bengkel', 'Kacamata Bengkel', 'face', 'kacamatabengkel', 35, 'Kacamata pelindung bening bertali karet. Aman dari percikan.', 'montir'),
  W('kunci-inggris', 'Kunci Inggris', 'hand', 'kunciinggris', 30, 'Kunci yang rahangnya bisa disetel. Baut longgar? Beres!', 'montir'),
  // Setel Kutu Buku — 195 koin
  W('kardigan-kutu-buku', 'Kardigan Kutu Buku', 'body', 'kardiganbuku', 100, 'Kardigan rajut di atas kemeja berdasi pita. Pensil selalu siap di saku.', 'kutubuku'),
  W('kacamata-baca', 'Kacamata Baca', 'face', 'kacamatabaca', 35, 'Bingkai kotak bertali manik supaya tidak hilang.', 'kutubuku'),
  W('tudung-buku', 'Tudung Buku', 'head', 'tudungbuku', 30, 'Buku cerita ditelungkupkan di kepala. Ketiduran waktu membaca, ya?', 'kutubuku'),
  W('setumpuk-buku', 'Setumpuk Buku', 'hand', 'bukujinjing', 30, 'Empat buku diikat sabuk, dengan apel merah untuk bekal.', 'kutubuku'),
  // Aksesori lepas: teras, taman, ruang makan
  W('topi-anyam-pandan', 'Topi Anyaman Pandan', 'head', 'topipandan', 45, 'Topi lebar berpita dengan bunga kamboja. Teduh untuk duduk di teras.'),
  W('celemek-berkebun', 'Celemek Berkebun', 'body', 'celemekkebun', 60, 'Celemek kanvas bersaku kulit untuk sekop kecil dan bibit.'),
  W('serbet-makan', 'Serbet Makan', 'neck', 'serbetmakan', 25, 'Serbet kotak-kotak bersulam sendok garpu. Makan jadi rapi.'),
  W('gembor-mini', 'Gembor Mini', 'hand', 'gemborjinjing', 35, 'Penyiram tanaman mungil bergambar bunga. Siram pagi dan sore, ya.'),
];

export async function seedPackV31(db: Db) {
  // penanda sendiri per paket, seperti paket 11–27
  if (await db.one(`select 1 from settings where key = 'pack_busana31'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of BUSANA_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.price_coin, it.price_pearl, it.sell_coin, it.shop, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    // katalog berubah: PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_busana31', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '31'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 31))`);
  });
  return true;
}
