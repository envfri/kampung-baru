// Dapur & Kedai-ku (paket konten 32): aturan main yang dipakai server & game.
//  - Dapur: masakan = item jenis Makanan yang punya data.resep { bahan: [[idBarang | @kelompok, jumlah], ...], harga, lv }.
//    Bahan dari kebun, kolam, dan Pasar; "@ikan-biasa" dkk. = ikan apa saja dari tingkat itu (yang termurah dipakai dulu).
//    Memasak langsung jadi: bahan terpakai, masakan masuk Tas (bisa dimakan pet atau ditaruh di kedai).
//  - Kedai-ku: gerobak di pekarangan dengan beberapa rak. Warga membeli satu porsi tiap `intervalMin` menit, juga saat
//    pemain tidak membuka game (dihitung saat dibuka lagi, hasilnya selalu sama untuk waktu yang sama). Pembeli per hari
//    dibatasi menurut tingkat kedai; "hari kedai" berganti pukul 06.00 WIB. Uang menumpuk di laci sampai diambil.
//  - Tingkat kedai naik dari jumlah porsi terjual: rak, isi rak, pembeli per hari & resep baru. Semua angka dari Pengaturan.
import { dayKey } from './economy';
import { fishTier, type FishTier } from './art-ikan';

/** rahasia = id warga (penjaga toko) pemilik resep: baru terbuka setelah akrab dengannya (lihat warga.ts) */
export interface Resep { bahan: [string, number][]; harga: number; lv: number; rahasia?: string }
export interface DapurItem { id: string; kind: string; name?: string; sell_coin?: number; price_coin?: number; data?: any }

/** kelompok bahan: ikan apa saja dari satu tingkat */
export const BAHAN_GRUP: Record<string, { label: string; tier: FishTier }> = {
  '@ikan-biasa': { label: 'Ikan biasa (apa saja)', tier: 'biasa' },
  '@ikan-jarang': { label: 'Ikan jarang (apa saja)', tier: 'jarang' },
  '@ikan-langka': { label: 'Ikan langka (apa saja)', tier: 'langka' },
};
export const isGrup = (id: string) => Object.prototype.hasOwnProperty.call(BAHAN_GRUP, id);
/** paling banyak porsi sekali masak */
export const MASAK_MAX = 20;
export const RESEP_BAHAN_MAX = 8;

/** resep sebuah masakan (null bila item itu bukan masakan atau datanya rusak) */
export function resepOf(item: { data?: any } | null | undefined): Resep | null {
  const r = item?.data?.resep;
  if (!r || !Array.isArray(r.bahan) || !r.bahan.length || r.bahan.length > RESEP_BAHAN_MAX) return null;
  const bahan: [string, number][] = [];
  for (const b of r.bahan) {
    if (!Array.isArray(b) || typeof b[0] !== 'string' || !b[0] || !Number.isInteger(b[1]) || b[1] < 1 || b[1] > 99) return null;
    bahan.push([b[0], b[1]]);
  }
  if (new Set(bahan.map((b) => b[0])).size !== bahan.length) return null;
  const harga = Number(r.harga), lv = Number(r.lv ?? 1);
  if (!Number.isInteger(harga) || harga < 1 || harga > 100_000) return null;
  const rahasia = typeof r.rahasia === 'string' && /^[a-z0-9-]{1,32}$/.test(r.rahasia) ? r.rahasia : '';
  return { bahan, harga, lv: Number.isInteger(lv) && lv >= 1 ? lv : 1, ...(rahasia ? { rahasia } : {}) };
}

/** barang yang cocok untuk satu kelompok ikan, yang termurah dulu (itu yang dipakai lebih dulu) */
export function grupItems(key: string, items: Iterable<DapurItem>): DapurItem[] {
  const g = BAHAN_GRUP[key];
  if (!g) return [];
  return [...items].filter((i) => i.kind === 'fish' && fishTier(i.data) === g.tier && Number(i.data?.fishWeight) > 0)
    .sort((a, b) => (a.sell_coin ?? 0) - (b.sell_coin ?? 0) || (a.id < b.id ? -1 : 1));
}
/** jumlah yang dimiliki untuk satu bahan (kelompok = jumlah semua ikan tingkat itu) */
export function punyaBahan(key: string, inv: Record<string, number>, items: Iterable<DapurItem>): number {
  return isGrup(key) ? grupItems(key, items).reduce((n, i) => n + Math.max(0, inv[i.id] ?? 0), 0) : Math.max(0, inv[key] ?? 0);
}
/** barang dari Tas yang terpakai untuk `n` porsi; null bila ada bahan yang kurang */
export function bahanPakai(resep: Resep, n: number, inv: Record<string, number>, items: Iterable<DapurItem>): { id: string; n: number }[] | null {
  if (!Number.isInteger(n) || n < 1) return null;
  const list = [...items];
  const left: Record<string, number> = { ...inv };
  const out = new Map<string, number>();
  for (const [key, q] of resep.bahan) {
    let need = q * n;
    for (const id of isGrup(key) ? grupItems(key, list).map((i) => i.id) : [key]) {
      const take = Math.min(need, Math.max(0, left[id] ?? 0));
      if (take > 0) { left[id] -= take; out.set(id, (out.get(id) ?? 0) + take); need -= take; }
      if (!need) break;
    }
    if (need > 0) return null;
  }
  return [...out].map(([id, k]) => ({ id, n: k }));
}
/** paling banyak porsi yang bisa dimasak sekarang (maks MASAK_MAX) */
export function maksPorsi(resep: Resep, inv: Record<string, number>, items: Iterable<DapurItem>): number {
  const list = [...items];
  let n = Infinity;
  for (const [key, q] of resep.bahan) n = Math.min(n, Math.floor(punyaBahan(key, inv, list) / q));
  n = Math.min(MASAK_MAX, Number.isFinite(n) ? n : 0);
  // dua bahan bisa berbagi ikan yang sama (kelompok + ikan tertentu): turunkan sampai benar-benar cukup
  while (n > 0 && !bahanPakai(resep, n, inv, list)) n--;
  return n;
}
/** nilai bahan satu porsi: harga jual hasil kebun / ikan (kelompok = rata-rata tingkatnya), harga beli bahan Pasar */
export function nilaiBahan(resep: Resep, items: Iterable<DapurItem>): number {
  const list = [...items], by = new Map(list.map((i) => [i.id, i]));
  let v = 0;
  for (const [key, q] of resep.bahan) {
    if (isGrup(key)) { const g = grupItems(key, list); v += q * (g.length ? g.reduce((n, i) => n + (i.sell_coin ?? 0), 0) / g.length : 0); }
    else { const it = by.get(key); v += q * (it ? (Number(it.price_coin) > 0 ? Number(it.price_coin) : Number(it.sell_coin) || 0) : 0); }
  }
  return v;
}

/* ---------------- Kedai-ku ---------------- */

export interface KedaiCfg {
  on: boolean; minLevel: number; intervalMin: number;
  /** per tingkat kedai (indeks 0 = tingkat 1) */
  levelAt: number[]; slots: number[]; stack: number[]; pembeli: number[];
  jajan: { on: boolean; perDay: number; tipPct: number };
  masakXp: number; masakXpPerDay: number;
}
export const KEDAI_SLOT_MAX = 8;
export const KEDAI_TAHAP_NAMA = ['Gerobak Dorong', 'Gerobak Beratap', 'Kedai Kecil'] as const;
/** tahap gambar gerobak (1–3) menurut tingkat kedai */
export const kedaiTahap = (level: number): 1 | 2 | 3 => (level >= 5 ? 3 : level >= 3 ? 2 : 1);

export const kedaiMaxLevel = (cfg: Pick<KedaiCfg, 'levelAt'>) => Math.max(1, cfg.levelAt?.length ?? 1);
/** tingkat kedai dari jumlah porsi terjual */
export function kedaiLevel(sold: number, cfg: Pick<KedaiCfg, 'levelAt'>): { level: number; from: number; next: number | null; pct: number } {
  const at = cfg.levelAt?.length ? cfg.levelAt : [0];
  let level = 1;
  for (let i = 1; i < at.length; i++) if (sold >= at[i]) level = i + 1;
  const from = at[level - 1] ?? 0, next = level < at.length ? at[level] : null;
  return { level, from, next, pct: next === null ? 100 : Math.max(0, Math.min(100, Math.floor(((sold - from) / Math.max(1, next - from)) * 100))) };
}
const at = (list: number[] | undefined, level: number, def: number) => { const l = list?.length ? list : [def]; return l[Math.min(l.length, Math.max(1, level)) - 1] ?? def; };
/** rak, isi tiap rak, dan pembeli per hari untuk satu tingkat kedai */
export function kedaiCaps(level: number, cfg: Pick<KedaiCfg, 'slots' | 'stack' | 'pembeli'>) {
  return { slots: Math.min(KEDAI_SLOT_MAX, at(cfg.slots, level, 3)), stack: at(cfg.stack, level, 4), pembeli: at(cfg.pembeli, level, 16) };
}

export interface KedaiStok { dish: string; qty: number }
export interface KedaiState {
  stock: (KedaiStok | null)[];
  /** waktu pembeli berikutnya (ms); null = tidak ada stok */
  nextSaleAt: number | null;
  /** hari kedai (berganti 06.00 WIB) & pembeli hari itu */
  soldDay: string; soldToday: number;
  /** koin di laci, porsi terjual sejak laci terakhir diambil, porsi terjual seumur kedai */
  till: number; pending: number; soldTotal: number;
}
export const kedaiKosong = (): KedaiState => ({ stock: [], nextSaleAt: null, soldDay: '', soldToday: 0, till: 0, pending: 0, soldTotal: 0 });
const BUKA_MS = 6 * 3_600_000;
/** hari kedai: berganti pukul 06.00 WIB (pembeli pertama datang pagi, bukan tengah malam) */
export const kedaiDay = (ms: number) => dayKey(ms - BUKA_MS);
/** pukul 06.00 WIB berikutnya sesudah `ms` */
export function kedaiBukaBerikut(ms: number) {
  const WIB = 7 * 3_600_000, D = 86_400_000;
  return (Math.floor((ms + WIB - BUKA_MS) / D) + 1) * D - WIB + BUKA_MS;
}
export const kedaiStokTotal = (st: Pick<KedaiState, 'stock'>) => st.stock.reduce((n, s) => n + (s?.qty ?? 0), 0);

export interface KedaiSimOpt { intervalMs: number; pembeli: number; harga: (dish: string) => number }
export interface KedaiSale { dish: string; at: number; coin: number }
/**
 * Hitung pembeli sampai `now`. Murni & deterministik: hasilnya hanya bergantung pada keadaan, waktu, dan pengaturan,
 * jadi sama saja dihitung sekali sehari atau tiap menit. Rak dipilih bergiliran supaya semua masakan laku.
 */
export function kedaiSettle(st: KedaiState, now: number, o: KedaiSimOpt): { state: KedaiState; sales: KedaiSale[] } {
  const s: KedaiState = { ...st, stock: st.stock.map((x) => (x && x.qty > 0 ? { ...x } : null)) };
  const sales: KedaiSale[] = [];
  const step = Math.max(60_000, o.intervalMs);
  // hari kedai sudah berganti: hitungan pembeli hari ini mulai dari nol (juga bila rak kosong semalaman)
  const hariBaru = () => { if (kedaiDay(now) !== s.soldDay && (s.nextSaleAt === null || kedaiDay(s.nextSaleAt) !== s.soldDay)) { s.soldDay = kedaiDay(now); s.soldToday = 0; } };
  if (!kedaiStokTotal(s)) { s.nextSaleAt = null; hariBaru(); return { state: s, sales }; }
  if (s.nextSaleAt === null) s.nextSaleAt = now + step;
  for (let guard = 0; guard < 2000 && s.nextSaleAt !== null && s.nextSaleAt <= now; guard++) {
    const t: number = s.nextSaleAt;
    const day = kedaiDay(t);
    if (day !== s.soldDay) { s.soldDay = day; s.soldToday = 0; }
    if (s.soldToday >= o.pembeli) { s.nextSaleAt = kedaiBukaBerikut(t) + step; continue; }
    const filled = s.stock.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
    if (!filled.length) { s.nextSaleAt = null; break; }
    const idx = filled[s.soldTotal % filled.length];
    const slot = s.stock[idx]!;
    const coin = Math.max(0, Math.round(o.harga(slot.dish)));
    slot.qty--;
    if (slot.qty <= 0) s.stock[idx] = null;
    s.till += coin; s.pending++; s.soldTotal++; s.soldToday++;
    sales.push({ dish: slot.dish, at: t, coin });
    s.nextSaleAt = kedaiStokTotal(s) ? t + step : null;
  }
  hariBaru();
  return { state: s, sales };
}
/** perkiraan kapan stok habis terjual (ms), dengan batas pembeli per hari; null bila tidak ada stok */
export function kedaiHabisAt(st: KedaiState, now: number, o: KedaiSimOpt): number | null {
  if (!kedaiStokTotal(st)) return null;
  const { sales } = kedaiSettle(st.nextSaleAt === null ? { ...st, nextSaleAt: now + Math.max(60_000, o.intervalMs) } : st, now + 40 * 86_400_000, o);
  return sales.length ? sales[sales.length - 1].at : null;
}

/* ---------------- pengaturan & validasi admin ---------------- */

export const KEDAI_DEFAULT: KedaiCfg = {
  on: true,
  minLevel: 3,
  intervalMin: 10,
  levelAt: [0, 30, 100, 250, 500],
  slots: [3, 4, 4, 5, 6],
  stack: [4, 5, 6, 7, 8],
  pembeli: [16, 20, 24, 28, 32],
  jajan: { on: true, perDay: 10, tipPct: 20 },
  masakXp: 1,
  masakXpPerDay: 30,
};
export const KEDAI_HELP =
  'Dapur & Kedai-ku. on = buka/tutup fitur; minLevel = level pet untuk membuka kedai. Warga membeli satu porsi tiap intervalMin menit, juga saat pemain tidak membuka game. Angka per tingkat kedai (urut dari tingkat 1): levelAt = jumlah porsi terjual untuk mencapai tingkat itu (yang pertama harus 0), slots = jumlah rak (maks 8), stack = isi tiap rak, pembeli = batas pembeli per hari (hari kedai berganti pukul 06.00 WIB). Tahap gambar: tingkat 1–2 gerobak dorong, 3–4 gerobak beratap, 5 ke atas kedai kecil. jajan: teman yang berkunjung bisa membeli 1 porsi per kedai per hari (perDay = batas jajan per kedai per hari; tipPct = tip dari sistem untuk pemilik, persen dari harga). masakXp = XP pet per porsi dimasak, paling banyak masakXpPerDay per hari. Resep & harga jual tiap masakan diatur di Item › Makanan › Resep.';

export function checkKedai(k: KedaiCfg | undefined, fail: (msg: string) => void) {
  if (!k) return;
  const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
  if (!int(k.minLevel, 1, 99)) fail('Kedai: minLevel harus 1–99.');
  if (!int(k.intervalMin, 1, 720)) fail('Kedai: intervalMin harus 1–720 menit.');
  const n = k.levelAt?.length ?? 0;
  if (!Array.isArray(k.levelAt) || n < 1 || n > 10) fail('Kedai: levelAt harus berisi 1–10 angka.');
  else {
    if (k.levelAt[0] !== 0) fail('Kedai: levelAt harus mulai dari 0 (tingkat 1).');
    for (let i = 0; i < n; i++) if (!int(k.levelAt[i], 0, 1_000_000) || (i > 0 && k.levelAt[i] <= k.levelAt[i - 1])) fail('Kedai: levelAt harus bilangan bulat yang terus naik.');
  }
  for (const [key, lo, hi] of [['slots', 1, KEDAI_SLOT_MAX], ['stack', 1, 99], ['pembeli', 1, 500]] as const) {
    const list = k[key];
    if (!Array.isArray(list) || !list.length || list.length > 10 || list.some((x) => !int(x, lo, hi))) fail(`Kedai: ${key} harus daftar angka ${lo}–${hi} (satu per tingkat).`);
    else if (list.some((x, i) => i > 0 && x < list[i - 1])) fail(`Kedai: ${key} tidak boleh turun di tingkat yang lebih tinggi.`);
  }
  if (!k.jajan || !int(k.jajan.perDay, 0, 100) || !int(k.jajan.tipPct, 0, 100)) fail('Kedai: jajan.perDay harus 0–100 dan jajan.tipPct 0–100.');
  if (!int(k.masakXp, 0, 20) || !int(k.masakXpPerDay, 0, 1000)) fail('Kedai: masakXp harus 0–20 dan masakXpPerDay 0–1000.');
}
