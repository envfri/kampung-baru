// Dapur & Kedai-ku: keadaan kedai di database, hitung pembeli (kedaiSettle dari @kb/shared), tampilan untuk game.
// Jam modul bisa diganti di uji (setKedaiClock), seperti modul kerja & akhir tahun.
import {
  KEDAI_DEFAULT, KEDAI_TAHAP_NAMA, kedaiCaps, kedaiDay, kedaiHabisAt, kedaiLevel, kedaiSettle, kedaiStokTotal, kedaiTahap, mergeSettings, resepOf,
  type KedaiCfg, type KedaiSale, type KedaiState, type KedaiStok, type Resep,
} from '@kb/shared';
import type { Db } from '../db/index';
import type { Catalog, CatalogItem } from './core';

let clock = () => Date.now();
export const kedaiClock = () => clock();
export function setKedaiClock(fn: () => number) { clock = fn; }

export const kedaiCfg = (s: any): KedaiCfg => mergeSettings(KEDAI_DEFAULT, s?.kedai ?? {}) as KedaiCfg;

/** masakan = item Makanan aktif yang punya resep sah dan semua bahannya dikenal */
export function dishOf(cat: Catalog, id: string): { item: CatalogItem; resep: Resep } | null {
  const item = cat.byId.get(id);
  if (!item || !item.active || item.kind !== 'food') return null;
  const resep = resepOf(item);
  return resep ? { item, resep } : null;
}
export const hargaOf = (cat: Catalog) => (dish: string) => dishOf(cat, dish)?.resep.harga ?? 0;

export interface KedaiRow {
  user_id: string; level: number; stock: any; next_sale_at: Date | string | null; sold_day: string; sold_today: number;
  till: number; pending: number; sold_total: number; earned_total: number | string; empty_at: Date | string | null; empty_notified: boolean;
}
const ms = (d: Date | string | null | undefined) => (d ? new Date(d).getTime() : null);

export function rowState(r: KedaiRow | null | undefined): KedaiState {
  const raw: any[] = Array.isArray(r?.stock) ? r!.stock : [];
  const stock: (KedaiStok | null)[] = raw.map((x) => (x && typeof x.dish === 'string' && Number(x.qty) > 0 ? { dish: x.dish, qty: Math.floor(Number(x.qty)) } : null));
  return { stock, nextSaleAt: ms(r?.next_sale_at), soldDay: r?.sold_day ?? '', soldToday: r?.sold_today ?? 0, till: r?.till ?? 0, pending: r?.pending ?? 0, soldTotal: r?.sold_total ?? 0 };
}
const simOpt = (k: KedaiCfg, level: number, cat: Catalog) => ({ intervalMs: k.intervalMin * 60_000, pembeli: kedaiCaps(level, k).pembeli, harga: hargaOf(cat) });

/** baris kedai pemain, dikunci (dibuat bila belum ada) */
export async function lockKedai(t: Db, uid: string): Promise<KedaiRow> {
  await t.query(`insert into kedai (user_id) values ($1) on conflict (user_id) do nothing`, [uid]);
  return (await t.one<KedaiRow>(`select * from kedai where user_id = $1 for update`, [uid]))!;
}
/** simpan keadaan; empty_at = perkiraan stok habis (notifikasi sekali, hanya bila masih ada stok yang akan terjual nanti) */
export async function saveKedai(t: Db, uid: string, st: KedaiState, o: { level?: number; earned?: number; k: KedaiCfg; cat: Catalog; levelNow: number }) {
  const now = clock();
  const habis = kedaiHabisAt(st, now, simOpt(o.k, o.levelNow, o.cat));
  await t.query(
    `update kedai set stock = $2::text::jsonb, next_sale_at = $3, sold_day = $4, sold_today = $5, till = $6, pending = $7, sold_total = $8,
            level = coalesce($9, level), earned_total = earned_total + $10, empty_at = $11, empty_notified = $12, updated_at = now()
      where user_id = $1`,
    [uid, JSON.stringify(st.stock), st.nextSaleAt === null ? null : new Date(st.nextSaleAt), st.soldDay, st.soldToday, st.till, st.pending, st.soldTotal,
      o.level ?? null, o.earned ?? 0, habis === null ? null : new Date(habis), habis === null],
  );
}
/** kunci + hitung pembeli sampai sekarang (belum disimpan: pemanggil menyimpan setelah perubahannya sendiri) */
export async function settleKedai(t: Db, uid: string, s: any, cat: Catalog): Promise<{ row: KedaiRow; state: KedaiState; sales: KedaiSale[]; k: KedaiCfg }> {
  const k = kedaiCfg(s);
  const row = await lockKedai(t, uid);
  const { state, sales } = kedaiSettle(rowState(row), clock(), simOpt(k, row.level, cat));
  return { row, state, sales, k };
}

/** tampilan kedai untuk pemiliknya */
export function kedaiView(st: KedaiState, level: number, k: KedaiCfg, cat: Catalog, jajanToday = 0) {
  const now = clock();
  const caps = kedaiCaps(level, k);
  const lv = kedaiLevel(st.soldTotal, k);
  const today = kedaiDay(now) === st.soldDay ? st.soldToday : 0;
  return {
    level, tahap: kedaiTahap(level), nama: KEDAI_TAHAP_NAMA[kedaiTahap(level) - 1], maxLevel: k.levelAt.length,
    slots: caps.slots, stack: caps.stack, pembeli: caps.pembeli, intervalMin: k.intervalMin,
    stock: Array.from({ length: caps.slots }, (_, i) => { const x = st.stock[i]; return x ? { dish: x.dish, qty: x.qty, harga: hargaOf(cat)(x.dish) } : null; }),
    stok: kedaiStokTotal(st), till: st.till, pending: st.pending, soldToday: today, soldTotal: st.soldTotal,
    // tingkat yang sudah dicapai dari porsi terjual (naik tingkat dirayakan saat laci diambil)
    levelReady: lv.level > level ? lv.level : null, next: lv.next, pct: lv.pct,
    nextSaleAt: st.nextSaleAt, habisAt: kedaiHabisAt(st, now, simOpt(k, level, cat)),
    penuh: today >= caps.pembeli, jajanToday, jajanMax: k.jajan.on ? k.jajan.perDay : 0,
  };
}

/** ringkasan untuk state pemain (tombol Kedai & gerobak di pekarangan); tidak menulis ke database */
export async function kedaiSummary(db: Db, uid: string, s: any, cat: Catalog, petLevel: number, pesanan?: (db: Db, uid: string, s: any) => Promise<number>) {
  const k = kedaiCfg(s);
  if (!k.on) return { on: false };
  if (petLevel < k.minLevel) return { on: true, open: false, minLevel: k.minLevel };
  const row = await db.one<KedaiRow>(`select * from kedai where user_id = $1`, [uid]);
  const level = row?.level ?? 1;
  const { state } = kedaiSettle(rowState(row), clock(), simOpt(k, level, cat));
  const today = kedaiDay(clock()) === state.soldDay ? state.soldToday : 0;
  return {
    on: true, open: true, level, tahap: kedaiTahap(level), till: state.till, pending: state.pending, stok: kedaiStokTotal(state),
    penuh: today >= kedaiCaps(level, k).pembeli, baru: !row,
    /** pesanan warga hari ini yang belum diantar */
    pesanan: pesanan ? await pesanan(db, uid, s) : 0,
  };
}

/**
 * Pekerja latar: kedai yang stoknya (menurut perkiraan) sudah habis terjual saat pemiliknya tidak membuka game →
 * hitung penjualannya, simpan, dan kirim notifikasi "kedai kehabisan stok" sekali.
 */
export async function kedaiReminders(db: Db, s: any, cat: Catalog, notify: (uid: string, vars: Record<string, string | number>) => Promise<unknown>, log?: any) {
  const k = kedaiCfg(s);
  if (!k.on) return 0;
  const due = await db.query<{ user_id: string }>(`select user_id from kedai where empty_notified = false and empty_at is not null and empty_at <= $1 order by empty_at limit 200`, [new Date(clock())]);
  let n = 0;
  for (const r of due) {
    try {
      const out = await db.tx(async (t) => {
        const { row, state } = await settleKedai(t, r.user_id, s, cat);
        if (row.empty_notified) return null;
        await saveKedai(t, r.user_id, state, { k, cat, levelNow: row.level });
        // masih ada stok (mis. batas pembeli bergeser): saveKedai sudah menjadwalkan ulang, belum dikabari
        if (kedaiStokTotal(state)) return null;
        return { porsi: state.pending, koin: state.till };
      });
      if (out && out.porsi > 0) { await notify(r.user_id, out); n++; }
    } catch (e) { log?.warn?.({ err: String(e), user: r.user_id }, 'pengingat kedai gagal'); }
  }
  return n;
}
