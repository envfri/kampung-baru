// Pesanan Warga: pesanan harian dari penjaga toko, keakraban, cerita & resep rahasia (aturan di @kb/shared warga.ts).
import { AKRAB_RESEP, PESANAN_DEFAULT, WARGA, akrabTier, isWarga, kedaiDay, mergeSettings, pesananHari, resepOf, type PesananCfg } from '@kb/shared';
import type { Db } from '../db/index';
import type { Catalog } from './core';
import { kedaiClock } from './kedai';

export const pesananCfg = (s: any): PesananCfg => mergeSettings(PESANAN_DEFAULT, s?.pesanan ?? {}) as PesananCfg;
export interface PesananRow { slot: number; npc: string; dish: string; qty: number; coin: number; line: number; done_at: Date | string | null }

/** warga yang tokonya ada & buka di peta */
export const wargaAktif = (cat: Catalog) => WARGA.filter((w) => cat.locations.some((l: any) => l.id === w.id && l.enabled !== false)).map((w) => w.id);

/** keakraban pemain dengan tiap warga */
export async function akrabOf(t: Db, uid: string, cfg: PesananCfg) {
  const rows = await t.query<{ npc: string; orders: number; tier: number }>(`select npc, orders, tier from warga_akrab where user_id = $1`, [uid]);
  const by = new Map(rows.map((r) => [r.npc, r]));
  return Object.fromEntries(WARGA.map((w) => { const r = by.get(w.id); const a = akrabTier(r?.orders ?? 0, cfg); return [w.id, { orders: r?.orders ?? 0, tier: r?.tier ?? 0, next: a.next, pct: a.pct }]; }));
}
/** id warga yang resep rahasianya sudah terbuka */
export async function rahasiaTerbuka(t: Db, uid: string): Promise<string[]> {
  return (await t.query<{ npc: string }>(`select npc from warga_akrab where user_id = $1 and tier >= $2`, [uid, AKRAB_RESEP])).map((r) => r.npc);
}

/** pesanan hari ini (dibuat bila belum ada): dari masakan yang resepnya terbuka di tingkat kedai pemain, tanpa resep rahasia */
export async function ensurePesanan(t: Db, uid: string, s: any, cat: Catalog): Promise<PesananRow[]> {
  const cfg = pesananCfg(s);
  const day = kedaiDay(kedaiClock());
  const cur = await t.query<PesananRow>(`select slot, npc, dish, qty, coin, line, done_at from pesanan where user_id = $1 and day = $2 order by slot`, [uid, day]);
  if (cur.length || !cfg.on) return cur;
  const level = (await t.one<{ level: number }>(`select level from kedai where user_id = $1`, [uid]))?.level ?? 1;
  const dishes = cat.items.filter((i) => i.active && i.kind === 'food').map((i) => ({ id: i.id, r: resepOf(i) })).filter((x) => x.r && !x.r.rahasia && x.r.lv <= level).map((x) => ({ id: x.id, harga: x.r!.harga }));
  for (const p of pesananHari(uid, day, dishes, wargaAktif(cat), cfg)) {
    await t.query(`insert into pesanan (user_id, day, slot, npc, dish, qty, coin, line) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (user_id, day, slot) do nothing`, [uid, day, p.slot, p.npc, p.dish, p.qty, p.coin, p.line]);
  }
  return t.query<PesananRow>(`select slot, npc, dish, qty, coin, line, done_at from pesanan where user_id = $1 and day = $2 order by slot`, [uid, day]);
}
export const pesananView = (rows: PesananRow[]) => rows.filter((r) => isWarga(r.npc)).map((r) => ({ slot: r.slot, npc: r.npc, dish: r.dish, qty: r.qty, coin: r.coin, line: r.line, done: !!r.done_at }));

/** jumlah pesanan hari ini yang belum diantar (untuk lencana di tombol Kedai); belum dibuat = semua masih menunggu */
export async function pesananOpen(db: Db, uid: string, s: any) {
  const cfg = pesananCfg(s);
  if (!cfg.on) return 0;
  const r = await db.one<{ n: number; open: number }>(`select count(*)::int n, count(*) filter (where done_at is null)::int open from pesanan where user_id = $1 and day = $2`, [uid, kedaiDay(kedaiClock())]);
  return r && r.n > 0 ? r.open : cfg.perDay;
}
