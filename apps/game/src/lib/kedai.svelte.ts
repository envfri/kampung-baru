// Dapur & Kedai-ku (sisi game): keadaan panel Kedai, memasak, mengisi rak, mengambil uang laci, jajan di kedai teman.
// Aturan mainnya di @kb/shared dapur.ts; semua angka dihitung server, di sini hanya menampilkan & mengirim permintaan.
import { resepOf, type Resep } from '@kb/shared';
import { api, rid } from './api';
import { G, items, run, toast, fx, fail } from './game.svelte';
import { sfx } from './sfx';

export interface KedaiView {
  level: number; tahap: number; nama: string; maxLevel: number; slots: number; stack: number; pembeli: number; intervalMin: number;
  stock: ({ dish: string; qty: number; harga: number } | null)[]; stok: number; till: number; pending: number; soldToday: number; soldTotal: number;
  levelReady: number | null; next: number | null; pct: number; nextSaleAt: number | null; habisAt: number | null; penuh: boolean; jajanToday: number; jajanMax: number;
}
export const KD = $state<{
  view: KedaiView | null;
  /** Buku Resep: porsi yang pernah dimasak per masakan */
  resep: Record<string, number>;
  /** hasil "Ambil" terakhir (untuk kartu naik tingkat) */
  naik: null | { level: number; tahap: number; tahapBaru: boolean; caps: { slots: number; stack: number; pembeli: number }; resep: string[] };
  tab: 'kedai' | 'dapur' | 'buku';
}>({ view: null, resep: {}, naik: null, tab: 'kedai' });

/** fitur menyala & pet sudah cukup level */
export const kedaiOn = () => !!G.me?.kedai?.on && !!G.me?.kedai?.open;
/** semua masakan (item Makanan beresep), urut tingkat kedai lalu harga */
export function masakan(): { item: any; resep: Resep }[] {
  const out: { item: any; resep: Resep }[] = [];
  for (const it of items().values()) { if (it.kind !== 'food') continue; const r = resepOf(it); if (r) out.push({ item: it, resep: r }); }
  return out.sort((a, b) => a.resep.lv - b.resep.lv || a.resep.harga - b.resep.harga || (a.item.name < b.item.name ? -1 : 1));
}

/** ringkasan di state pemain (tombol Kedai & gerobak di pekarangan) ikut tampilan terbaru */
function sync() {
  const v = KD.view;
  if (!v || !G.me?.kedai) return;
  Object.assign(G.me.kedai, { level: v.level, tahap: v.tahap, till: v.till, pending: v.pending, stok: v.stok, penuh: v.penuh, baru: false });
}
const take = (r: any) => { if (r?.kedai) { KD.view = r.kedai; sync(); } };

export async function loadKedai() {
  try {
    const r: any = await api.get('/api/kedai');
    KD.view = r.kedai; KD.resep = r.resep ?? {};
    if (r.serverNow) G.offset = r.serverNow - Date.now();
    sync();
  } catch (e) { fail(e); }
}

export async function masak(dish: string, qty: number) {
  const r: any = await run(() => api.post('/api/dapur/masak', { dish, qty, requestId: rid() }));
  if (!r) return null;
  KD.resep[dish] = r.cooked;
  sfx.pop(); fx('sparkle');
  const name = items().get(dish)?.name ?? 'Masakan';
  toast(r.baru ? `Resep baru: ${name}! ${qty} porsi masuk Tas.` : `${qty} porsi ${name} matang, masuk Tas.`, 'good');
  return r;
}
export async function isiRak(slot: number, dish: string, qty?: number) {
  const r: any = await run(() => api.post('/api/kedai/stok', { slot, dish, ...(qty ? { qty } : {}), requestId: rid() }));
  if (r) { take(r); sfx.pop(); }
  return r;
}
export async function tarikRak(slot: number) {
  const r: any = await run(() => api.post('/api/kedai/tarik', { slot, requestId: rid() }));
  if (r) { take(r); sfx.tap(); }
  return r;
}
export async function ambilLaci() {
  const r: any = await run(() => api.post('/api/kedai/ambil', { requestId: rid() }));
  if (!r) return null;
  take(r);
  sfx.coin();
  fx('coins');
  toast(`${r.porsi} porsi terjual: +${r.coin} koin!`, 'good');
  if (r.levelUp) { KD.naik = r.levelUp; sfx.level(); }
  return r;
}

/* ---------------- jajan di kedai teman ---------------- */

export async function loadKedaiTeman(id: string) {
  try { return await api.get(`/api/kedai/of/${id}`); } catch { return null; }
}
export async function jajan(owner: string, slot: number) {
  const r: any = await run(() => api.post('/api/kedai/jajan', { owner, slot, requestId: rid() }));
  if (!r) return null;
  sfx.pop(); fx('hearts');
  toast(`${items().get(r.dish)?.name ?? 'Jajanan'} masuk Tas. Selamat jajan!`, 'good');
  return r;
}
