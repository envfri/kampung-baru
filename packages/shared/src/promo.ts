// Promo diskon barang Mutiara: jadwal diatur admin (Pengaturan › promo, halaman admin "Promo Mutiara").
// Satu-satunya tempat menghitung harga Mutiara setelah promo: server memakainya untuk memotong Mutiara,
// game memakainya untuk menampilkan harga coret, jadi harga di layar selalu sama dengan yang dipotong.
import { isEdisi } from './premium';

export type PromoScope = 'semua' | 'set' | 'pilih';
export interface Promo {
  /** huruf kecil, angka, tanda minus (unik) */
  id: string;
  /** nama di spanduk toko, mis. "Diskon Akhir Tahun" */
  name: string;
  /** ISO, mis. 2026-12-13T00:00:00+07:00 (berlaku mulai) */
  from: string;
  /** ISO (berakhir; tidak termasuk) */
  to: string;
  /** potongan dalam persen, 1–90 */
  pct: number;
  /** semua barang Mutiara | hanya barang set premium | hanya barang yang dipilih */
  scope: PromoScope;
  /** ID barang untuk scope "pilih" */
  items?: string[];
  /** barang Edisi Spesial/Edisi Natal ikut didiskon (bawaan tidak) */
  edisi?: boolean;
  /** dimatikan sementara tanpa dihapus */
  off?: boolean;
}

export const PROMO_SCOPE_LABEL: Record<PromoScope, string> = { semua: 'Semua barang Mutiara', set: 'Barang set premium', pilih: 'Barang pilihan' };
export const PROMO_MAX_PCT = 90;

/** jadwal promo Natal & Tahun Baru 2026 (dipasang sekali ke pengaturan oleh paket program; setelah itu diatur admin) */
export const PROMO_AKHIR_TAHUN_2026: Promo[] = [
  { id: 'promo-1212', name: 'Promo 12.12', from: '2026-12-12T00:00:00+07:00', to: '2026-12-13T00:00:00+07:00', pct: 30, scope: 'semua' },
  { id: 'diskon-akhir-tahun', name: 'Diskon Akhir Tahun', from: '2026-12-13T00:00:00+07:00', to: '2027-01-01T00:00:00+07:00', pct: 20, scope: 'semua' },
  { id: 'flash-malam-natal', name: 'Flash Malam Natal', from: '2026-12-24T00:00:00+07:00', to: '2026-12-26T00:00:00+07:00', pct: 30, scope: 'set' },
  { id: 'flash-tahun-baru', name: 'Flash Malam Tahun Baru', from: '2026-12-31T00:00:00+07:00', to: '2027-01-01T00:00:00+07:00', pct: 30, scope: 'set' },
];

type PricedItem = { id: string; price_pearl: number; data?: any };
const ms = (s: string) => new Date(s).getTime();

/** promo yang sedang berjalan pada waktu `now` */
export const activePromos = (list: Promo[] | undefined, now = Date.now()) =>
  (Array.isArray(list) ? list : []).filter((p) => p && !p.off && ms(p.from) <= now && now < ms(p.to) && p.pct > 0);

/** promo terdekat yang akan datang (untuk "segera" di admin/spanduk) */
export const nextPromo = (list: Promo[] | undefined, now = Date.now()) =>
  (Array.isArray(list) ? list : []).filter((p) => p && !p.off && ms(p.from) > now).sort((a, b) => ms(a.from) - ms(b.from))[0] ?? null;

/** apakah promo ini mencakup barang tsb (barang harus berharga Mutiara) */
export function promoCovers(p: Promo, it: PricedItem | null | undefined) {
  if (!it || !(it.price_pearl > 0)) return false;
  if (isEdisi(it) && !p.edisi) return false;
  if (p.scope === 'set') return typeof it.data?.set === 'string' && it.data.set.length > 0;
  if (p.scope === 'pilih') return Array.isArray(p.items) && p.items.includes(it.id);
  return true;
}

/** promo terbaik (persen terbesar) untuk satu barang saat ini, atau null */
export function promoFor(it: PricedItem | null | undefined, list: Promo[] | undefined, now = Date.now()): Promo | null {
  let best: Promo | null = null;
  for (const p of activePromos(list, now)) if (promoCovers(p, it) && (!best || p.pct > best.pct)) best = p;
  return best;
}

/** harga setelah potongan persen: dibulatkan, minimal 1 Mutiara */
export const discounted = (price: number, pct: number) => (price > 0 ? Math.max(1, Math.round(price * (1 - Math.max(0, Math.min(PROMO_MAX_PCT, pct)) / 100))) : 0);

/** harga Mutiara barang saat ini (setelah promo bila ada) + harga asli & promo yang dipakai */
export function pearlPrice(it: PricedItem | null | undefined, list: Promo[] | undefined, now = Date.now()) {
  const base = Math.max(0, Number(it?.price_pearl) || 0);
  const p = promoFor(it, list, now);
  return { price: p ? discounted(base, p.pct) : base, base, promo: p };
}

/**
 * Harga paket set: diskon paket dan diskon promo TIDAK ditumpuk; pemain mendapat yang lebih murah dari
 * (a) jumlah harga asli dipotong diskon paket, atau (b) jumlah harga promo per barang.
 */
export function setPrice(items: PricedItem[], bundlePct: number, list: Promo[] | undefined, now = Date.now()) {
  const total = items.reduce((t, i) => t + Math.max(0, Number(i.price_pearl) || 0), 0);
  const bundle = Math.max(0, Math.round(total * (1 - Math.max(0, Math.min(90, bundlePct)) / 100)));
  const promo = items.reduce((t, i) => t + pearlPrice(i, list, now).price, 0);
  const usePromo = promo < bundle;
  return { total, price: usePromo ? promo : bundle, via: usePromo ? ('promo' as const) : ('paket' as const), bundle, promoTotal: promo };
}

/** Periksa & rapikan daftar promo dari admin. Melempar pesan berbahasa Indonesia bila ada yang salah. */
export function cleanPromos(raw: unknown, itemIds?: Set<string>): Promo[] {
  if (!Array.isArray(raw)) throw new Error('Daftar promo harus berupa daftar.');
  if (raw.length > 30) throw new Error('Paling banyak 30 promo.');
  const seen = new Set<string>();
  return raw.map((r: any, i) => {
    const tag = `Promo #${i + 1}`;
    if (!r || typeof r !== 'object') throw new Error(`${tag} harus berupa objek.`);
    const id = String(r.id ?? '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)) throw new Error(`${tag}: ID hanya huruf kecil, angka, dan tanda minus (2–40 karakter).`);
    if (seen.has(id)) throw new Error(`${tag}: ID "${id}" dipakai dua kali.`);
    seen.add(id);
    const name = String(r.name ?? '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > 40) throw new Error(`${tag}: nama wajib diisi, paling panjang 40 karakter.`);
    const from = String(r.from ?? ''), to = String(r.to ?? '');
    if (!Number.isFinite(ms(from)) || !Number.isFinite(ms(to))) throw new Error(`${tag} (${name}): tanggal mulai dan berakhir wajib diisi.`);
    if (ms(to) <= ms(from)) throw new Error(`${tag} (${name}): waktu berakhir harus setelah waktu mulai.`);
    const pct = Math.round(Number(r.pct));
    if (!(pct >= 1 && pct <= PROMO_MAX_PCT)) throw new Error(`${tag} (${name}): diskon harus 1–${PROMO_MAX_PCT} %.`);
    const scope: PromoScope = r.scope === 'set' || r.scope === 'pilih' ? r.scope : 'semua';
    const out: Promo = { id, name, from: new Date(ms(from)).toISOString(), to: new Date(ms(to)).toISOString(), pct, scope };
    if (scope === 'pilih') {
      const items = [...new Set((Array.isArray(r.items) ? r.items : []).map((x: unknown) => String(x ?? '').trim()).filter(Boolean))] as string[];
      if (!items.length) throw new Error(`${tag} (${name}): pilih minimal satu barang.`);
      const bad = itemIds ? items.filter((x) => !itemIds.has(x)) : [];
      if (bad.length) throw new Error(`${tag} (${name}): barang tidak dikenal: ${bad.slice(0, 5).join(', ')}.`);
      out.items = items.slice(0, 200);
    }
    if (r.edisi === true) out.edisi = true;
    if (r.off === true) out.off = true;
    return out;
  });
}

/** label status untuk admin */
export function promoStatus(p: Promo, now = Date.now()): 'mati' | 'segera' | 'berjalan' | 'selesai' {
  if (p.off) return 'mati';
  if (now < ms(p.from)) return 'segera';
  if (now < ms(p.to)) return 'berjalan';
  return 'selesai';
}

/** daftar promo dari pengaturan (kosong bila promo dimatikan) */
export const promosOf = (s: any): Promo[] => (s?.promo?.on === false ? [] : Array.isArray(s?.promo?.list) ? s.promo.list : []);
