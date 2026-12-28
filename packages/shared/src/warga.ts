// Pesanan Warga (paket konten 33): para penjaga toko menitip pesanan masakan dari Dapur.
//  - Tiap hari kedai (berganti 06.00 WIB) pemain mendapat beberapa pesanan dari warga yang berbeda: "n porsi masakan X".
//    Pesanan dipilih acak tapi tetap untuk pemain & hari itu, dari masakan yang resepnya sudah terbuka. Mengantar pesanan
//    (masakan diambil dari Tas) memberi koin di atas harga kedai, XP, dan +1 keakraban dengan warga itu.
//  - Keakraban per warga naik tiga tahap (Kenal → Akrab → Sahabat). Tiap tahap membuka satu cerita pendek; tahap Akrab
//    membuka resep rahasia warga itu (masakan dengan data.resep.rahasia = id warga); tahap lain memberi koin / Mutiara.
//  - Warga = penjaga toko yang sudah ada di peta; id warga = id lokasi tokonya.
import type { ItemLike } from './art';

export interface Warga {
  /** id lokasi toko */
  id: string;
  name: string;
  /** peran singkat di kartu */
  peran: string;
  look: { color: string; ear: string; pattern?: string; eyes?: string };
  /** id item pakaian yang dipakai (dari katalog), opsional */
  wear?: string[];
  /** kalimat memesan: {n} = jumlah porsi, {m} = nama masakan */
  minta: string[];
  terima: string;
  /** cerita pendek: dibuka di tahap keakraban 1, 2, 3 */
  cerita: [string, string, string];
}

export const WARGA: Warga[] = [
  {
    id: 'pasar', name: 'Bu Serabi', peran: 'Penjual di Pasar Pagi', look: { color: '#F2EEE3', ear: 'kelinci', pattern: 'ujung', eyes: 'senyum' },
    minta: ['Daganganku laris, belum sempat makan. Buatkan {n} {m}, ya?', 'Pembeli titip pesan: {n} {m}. Bisa bantu?'],
    terima: 'Wah, masih hangat! Terima kasih, ya.',
    cerita: [
      'Dulu Bu Serabi berjualan sambil menggendong bakul dari rumah ke rumah. Lapak di Pasar Pagi ini dibangun warga bersama-sama waktu bakulnya mulai terlalu berat.',
      'Tiap subuh Bu Serabi menyisihkan tiga jajanan pertama: satu untuk Pak Tukang, satu untuk anak yang berangkat sekolah paling pagi, dan satu untuk siapa pun yang kelihatan lesu.',
      'Resep serabinya turun dari neneknya dan tidak pernah ditulis. "Takarannya pakai hati," katanya. Kamu orang pertama di luar keluarganya yang diajari.',
    ],
  },
  {
    id: 'mebel', name: 'Pak Jati', peran: 'Tukang kayu Mebel Jati', look: { color: '#B98A64', ear: 'anjing', pattern: 'totol', eyes: 'bulat' },
    minta: ['Habis menggergaji, perut keroncongan. {n} {m} pasti pas!', 'Ada lemari yang harus jadi sore ini. Titip {n} {m}, ya.'],
    terima: 'Mantap! Tenaga buat mengamplas kembali penuh.',
    cerita: [
      'Kursi pertama buatan Pak Jati miring sebelah. Kursi itu masih ia simpan di bengkel, katanya supaya ingat bahwa semua yang rapi dulunya pernah miring.',
      'Pak Jati tidak pernah menebang pohon kampung. Kayunya dari rumah tua yang dibongkar, dan tiap papan ia beri tanda dari rumah siapa asalnya.',
      'Bangku panjang di alun-alun itu buatannya, hadiah untuk kampung. Di bawahnya terukir kecil: "Untuk duduk bersama, bukan sendiri."',
    ],
  },
  {
    id: 'butik', name: 'Mbak Benang', peran: 'Penjahit Butik Benang', look: { color: '#C9B6E8', ear: 'kucing', pattern: 'bintang', eyes: 'berbinar' }, wear: ['kebaya-kutubaru', 'konde-melati'],
    minta: ['Jahitan menumpuk sampai malam. Tolong {n} {m} buat teman lembur.', 'Aku lupa makan lagi! Bisa antar {n} {m}?'],
    terima: 'Cantik sekali penyajiannya. Terima kasih!',
    cerita: [
      'Mbak Benang belajar menjahit dari menambal layangan adiknya. Layangan itu selalu putus, jadi ia cepat sekali mahir.',
      'Tiap baju di butik punya satu jahitan warna lain yang tersembunyi di dalam. Itu tanda tangannya, dan tidak ada dua baju yang warnanya sama.',
      'Baju pertama yang ia jual dibeli Bu Serabi, padahal kebesaran. Sampai sekarang Bu Serabi masih memakainya tiap hari pasar ramai.',
    ],
  },
  {
    id: 'mutiara', name: 'Nyai Mutiara', peran: 'Pemilik Toko Mutiara', look: { color: '#9FD0E8', ear: 'antena', pattern: 'polos', eyes: 'bintang' },
    minta: ['Ada tamu jauh mau datang. Aku butuh {n} {m} yang paling enak.', 'Kudengar masakanmu istimewa. Buatkan {n} {m} untukku.'],
    terima: 'Istimewa, seperti yang kudengar.',
    cerita: [
      'Nyai Mutiara datang ke kampung naik perahu kecil dengan satu peti. Isinya bukan mutiara, tapi kerang kosong yang ia kumpulkan sepanjang jalan.',
      'Ia percaya barang bagus harus punya cerita. Sebelum memajang sesuatu di tokonya, ia selalu bertanya dulu: siapa yang membuatnya, dan sedang senang atau tidak.',
      'Mutiara pertama di tokonya adalah hadiah dari kolam kampung, ditemukan pemancing yang tidak mau dibayar. Sejak itu tiap musim ia menitipkan bibit teratai di kolam.',
    ],
  },
  {
    id: 'jamu', name: 'Mbok Jamu', peran: 'Peracik di Warung Jamu', look: { color: '#F4D58D', ear: 'kelinci', pattern: 'ujung', eyes: 'senyum' },
    minta: ['Biar badan tetap bugar, aku mau {n} {m} buatanmu.', 'Jamu sudah, makan belum. Titip {n} {m}, ya, Nduk.'],
    terima: 'Enak dan menyehatkan. Matur nuwun!',
    cerita: [
      'Mbok Jamu hafal siapa suka jamu pahit dan siapa yang pura-pura suka. Untuk yang pura-pura, diam-diam ia tambahkan sedikit madu.',
      'Kebun kecil di belakang warungnya tidak berpagar. "Kalau ada yang butuh kunyit tengah malam, masa harus mengetuk dulu?" katanya.',
      'Waktu seluruh kampung kena flu, Mbok Jamu berkeliling tiga hari tanpa tidur. Hari keempat, giliran kampung yang bergantian memasak untuknya.',
    ],
  },
  {
    id: 'bangunan', name: 'Pak Tukang', peran: 'Tukang di Toko Bangunan', look: { color: '#F4D58D', ear: 'tunas', pattern: 'belang', eyes: 'bulat' },
    minta: ['Tukang-tukangku lapar. Bisa antar {n} {m} ke Toko Bangunan?', 'Atap baru selesai, saatnya makan. {n} {m}, ya!'],
    terima: 'Sip! Kerja jadi semangat lagi.',
    cerita: [
      'Rumah pertama yang dibangun Pak Tukang adalah kandang ayam. Ayamnya menolak masuk, jadi ia membangun ulang sampai tiga kali.',
      'Tiap rumah di kampung punya satu bata yang ia pasang terbalik dengan sengaja. "Supaya rumahnya ingat siapa yang membangun," katanya sambil tertawa.',
      'Pak Tukang menyimpan denah semua rumah kampung di kepalanya. Kalau ada yang kehilangan kunci, ia tahu jendela mana yang paling gampang dibuka.',
    ],
  },
];
export const WARGA_BY_ID: Record<string, Warga> = Object.fromEntries(WARGA.map((w) => [w.id, w]));
export const isWarga = (id: unknown): id is string => typeof id === 'string' && Object.prototype.hasOwnProperty.call(WARGA_BY_ID, id);

/** nama tahap keakraban (0 = baru kenal nama) */
export const AKRAB_NAMA = ['Tetangga', 'Kenal', 'Akrab', 'Sahabat'] as const;
/** tahap yang membuka resep rahasia */
export const AKRAB_RESEP = 2;

export interface PesananCfg {
  on: boolean; perDay: number;
  /** hadiah koin = harga kedai × porsi × rewardPct / 100 */
  rewardPct: number; xp: number;
  /** jumlah pesanan terantar untuk mencapai tahap 1, 2, 3 */
  akrabAt: number[];
  /** hadiah naik tahap: koin di tahap 1, Mutiara di tahap 3 (tahap 2 = resep rahasia) */
  akrabCoin: number; akrabPearl: number;
}
export const PESANAN_DEFAULT: PesananCfg = { on: true, perDay: 3, rewardPct: 130, xp: 3, akrabAt: [3, 8, 15], akrabCoin: 60, akrabPearl: 2 };
export const PESANAN_HELP =
  'Pesanan Warga (butuh Dapur & Kedai-ku menyala). perDay = jumlah pesanan per pemain per hari kedai (berganti 06.00 WIB), tiap pesanan dari penjaga toko yang berbeda. Hadiah koin = harga kedai × porsi × rewardPct / 100; xp = XP pet per pesanan. akrabAt = jumlah pesanan terantar ke satu warga untuk naik ke tahap Kenal, Akrab, Sahabat. Tiap tahap membuka satu cerita; tahap Kenal memberi akrabCoin koin, tahap Akrab membuka resep rahasia warga itu (Item › Makanan › Resep rahasia milik), tahap Sahabat memberi akrabPearl Mutiara.';

export function checkPesanan(p: PesananCfg | undefined, fail: (msg: string) => void) {
  if (!p) return;
  const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
  if (!int(p.perDay, 0, WARGA.length)) fail(`Pesanan: perDay harus 0–${WARGA.length} (satu pesanan per warga).`);
  if (!int(p.rewardPct, 50, 500)) fail('Pesanan: rewardPct harus 50–500.');
  if (!int(p.xp, 0, 50)) fail('Pesanan: xp harus 0–50.');
  if (!Array.isArray(p.akrabAt) || p.akrabAt.length !== 3 || p.akrabAt.some((x, i) => !int(x, 1, 10_000) || (i > 0 && x <= p.akrabAt[i - 1]))) fail('Pesanan: akrabAt harus tiga angka yang terus naik, mis. 3, 8, 15.');
  if (!int(p.akrabCoin, 0, 100_000) || !int(p.akrabPearl, 0, 1000)) fail('Pesanan: akrabCoin harus 0–100000 dan akrabPearl 0–1000.');
}

/** tahap keakraban dari jumlah pesanan terantar */
export function akrabTier(orders: number, cfg: Pick<PesananCfg, 'akrabAt'>): { tier: number; from: number; next: number | null; pct: number } {
  const at = cfg.akrabAt?.length ? cfg.akrabAt : [3, 8, 15];
  let tier = 0;
  for (let i = 0; i < at.length; i++) if (orders >= at[i]) tier = i + 1;
  const from = tier ? at[tier - 1] : 0, next = tier < at.length ? at[tier] : null;
  return { tier, from, next, pct: next === null ? 100 : Math.max(0, Math.min(100, Math.floor(((orders - from) / Math.max(1, next - from)) * 100))) };
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** porsi yang dipesan: masakan murah dipesan dua porsi */
export const pesananPorsi = (harga: number) => (harga <= 40 ? 2 : 1);
export const pesananCoin = (harga: number, qty: number, cfg: Pick<PesananCfg, 'rewardPct'>) => Math.max(1, Math.round((harga * qty * cfg.rewardPct) / 100));

export interface PesananBaru { slot: number; npc: string; dish: string; qty: number; coin: number; line: number }
/**
 * Pesanan satu pemain untuk satu hari kedai: acak tapi tetap (hanya bergantung pemain, hari, warga & masakan yang tersedia).
 * Tiap pesanan dari warga yang berbeda dan masakan yang berbeda (selama masakannya cukup).
 */
export function pesananHari(userId: string, day: string, dishes: { id: string; harga: number }[], warga: string[], cfg: Pick<PesananCfg, 'perDay' | 'rewardPct'>): PesananBaru[] {
  const n = Math.max(0, Math.min(cfg.perDay, warga.length));
  if (!n || !dishes.length) return [];
  const by = (seed: string) => <T extends { id: string } | string>(a: T, b: T) => hash(seed + (typeof a === 'string' ? a : a.id)) - hash(seed + (typeof b === 'string' ? b : b.id));
  const who = [...warga].sort(by(`${userId}|${day}|w|`)).slice(0, n);
  const menu = [...dishes].sort(by(`${userId}|${day}|d|`));
  return who.map((npc, slot) => {
    const d = menu[slot % menu.length], qty = pesananPorsi(d.harga);
    return { slot, npc, dish: d.id, qty, coin: pesananCoin(d.harga, qty, cfg), line: hash(`${userId}|${day}|l|${npc}`) % Math.max(1, WARGA_BY_ID[npc]?.minta.length ?? 1) };
  });
}
/** kalimat pesanan seorang warga */
export function pesananTeks(npc: string, line: number, qty: number, masakan: string) {
  const w = WARGA_BY_ID[npc];
  const t = w?.minta[line % Math.max(1, w.minta.length)] ?? 'Tolong buatkan {n} {m}, ya.';
  return t.replace('{n}', String(qty)).replace('{m}', masakan);
}
/** pakaian warga sebagai item (untuk gambar): hanya yang ada di katalog */
export function wargaWear(w: Warga, itemOf: (id: string) => ItemLike | undefined): ItemLike[] {
  return (w.wear ?? []).map((id) => itemOf(id)).filter(Boolean) as ItemLike[];
}
