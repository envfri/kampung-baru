// Event akhir tahun: Kado di Bawah Pohon, Kalender Kado, dan Hitung Mundur Tahun Baru.
// Semua tanggal datang dari pengaturan (admin bisa menggesernya); di sini hanya hitungan murni
// yang dipakai bersama oleh server & aplikasi.
import { dayKey } from './economy';

const DAY = 86_400_000;

/** 'YYYY-MM-DD HH:MM' atau 'YYYY-MM-DD' dalam WIB → milidetik (NaN bila format salah). */
export function wibMs(s: unknown): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/.exec(String(s ?? '').trim());
  if (!m) return NaN;
  const [y, mo, d, h = '00', mi = '00'] = m.slice(1);
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31 || +h > 23 || +mi > 59) return NaN;
  const ms = Date.parse(`${y}-${mo}-${d}T${h}:${mi}:00+07:00`);
  // tolak tanggal yang "melompat" (mis. 31 Februari)
  return Number.isFinite(ms) && dayKey(ms) === `${y}-${mo}-${d}` ? ms : NaN;
}

/** tampilan tanggal WIB singkat untuk pemain: "25 Des, 06.00" */
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function wibLabel(ms: number, withTime = true): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms + 7 * 3_600_000);
  return `${d.getUTCDate()} ${BULAN[d.getUTCMonth()]}${withTime ? `, ${wibJam(ms)}` : ''}`;
}
/** jam WIB saja: "23.55" */
export function wibJam(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms + 7 * 3_600_000);
  return `${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

/* ---------------- Kado di Bawah Pohon ---------------- */

export interface KadoCfg { on: boolean; from: string; until: string; openAt: string; perPair: number; perDay: number }

/** status jendela kado saat `now` */
export function kadoWindow(k: KadoCfg | undefined, now: number) {
  const from = wibMs(k?.from), until = wibMs(k?.until), openAt = wibMs(k?.openAt);
  const on = !!k?.on && Number.isFinite(from) && Number.isFinite(until) && Number.isFinite(openAt);
  return {
    on, from, until, openAt,
    /** musim kado = tahun WIB dari `from` (batas per teman dihitung per musim) */
    season: Number.isFinite(from) ? dayKey(from).slice(0, 4) : '',
    canPlace: on && now >= from && now < until,
    canOpen: Number.isFinite(openAt) && now >= openAt,
  };
}

/* ---------------- Kalender Kado ---------------- */

export interface KalenderReward { coin?: number; xp?: number; pearl?: number }
export interface KalenderCfg { on: boolean; start: string; rewards: KalenderReward[]; items: string[] }

/** baris items "hari id-item jumlah" → peta hari → barang */
export function kalenderItems(lines: readonly string[] | undefined): Map<number, { item: string; qty: number }[]> {
  const out = new Map<number, { item: string; qty: number }[]>();
  for (const raw of lines ?? []) {
    const m = /^(\d{1,2})\s+([a-z0-9-]+)(?:\s+(\d{1,3}))?$/.exec(String(raw).trim());
    if (!m) continue;
    const day = +m[1], qty = m[3] ? +m[3] : 1;
    if (qty < 1) continue;
    out.set(day, [...(out.get(day) ?? []), { item: m[2], qty }]);
  }
  return out;
}

/** hari kalender saat `now`: box = 1..n (0 bila di luar kalender), juga tanggal WIB hari ini */
export function kalenderToday(k: KalenderCfg | undefined, now: number) {
  const n = k?.rewards?.length ?? 0;
  const startMs = wibMs(k?.start);
  const day = dayKey(now);
  if (!k?.on || !n || !Number.isFinite(startMs)) return { box: 0, n, day, season: '', start: k?.start ?? '' };
  const idx = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${dayKey(startMs)}T00:00:00Z`)) / DAY);
  return { box: idx >= 0 && idx < n ? idx + 1 : 0, n, day, season: dayKey(startMs).slice(0, 4), start: dayKey(startMs), before: idx < 0, after: idx >= n };
}

/** hadiah kotak ke-`box` (1-based) */
export function kalenderReward(k: KalenderCfg, box: number) {
  const r = k.rewards[box - 1] ?? {};
  return { coin: Math.max(0, Math.round(r.coin ?? 0)), xp: Math.max(0, Math.round(r.xp ?? 0)), pearl: Math.max(0, Math.round(r.pearl ?? 0)), items: kalenderItems(k.items).get(box) ?? [] };
}

/* ---------------- Hitung Mundur Tahun Baru ---------------- */

export interface HitungMundurCfg { on: boolean; at: string; beforeMin: number; afterMin: number; tahun: number; ceria: number }
export type HitungPhase = 'off' | 'nanti' | 'hitung' | 'pesta' | 'selesai';

/** fase hitung mundur saat `now`: nanti → hitung (layar hitung mundur) → pesta (kembang api besar) → selesai */
export function hitungPhase(h: HitungMundurCfg | undefined, now: number): { phase: HitungPhase; at: number; from: number; until: number } {
  const at = wibMs(h?.at);
  if (!h?.on || !Number.isFinite(at)) return { phase: 'off', at: NaN, from: NaN, until: NaN };
  const from = at - Math.max(0, h.beforeMin) * 60_000, until = at + Math.max(0, h.afterMin) * 60_000;
  const phase: HitungPhase = now < from ? 'nanti' : now < at ? 'hitung' : now < until ? 'pesta' : 'selesai';
  return { phase, at, from, until };
}

/* ---------------- validasi admin ---------------- */

export function checkAkhirTahun(v: { kado: KadoCfg; kalender: KalenderCfg; hitungMundur: HitungMundurCfg }, fail: (msg: string) => void, itemOk: (id: string) => boolean) {
  const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
  const k = v.kado;
  for (const key of ['from', 'until', 'openAt'] as const) if (!Number.isFinite(wibMs(k[key]))) fail(`Kado: ${key} harus tanggal WIB "YYYY-MM-DD HH:MM", mis. 2026-12-25 06:00.`);
  if (wibMs(k.until) <= wibMs(k.from)) fail('Kado: until harus setelah from.');
  if (wibMs(k.openAt) < wibMs(k.from)) fail('Kado: openAt tidak boleh sebelum from.');
  if (!int(k.perPair, 1, 10)) fail('Kado: perPair harus 1–10.');
  if (!int(k.perDay, 0, 50)) fail('Kado: perDay harus 0–50.');
  const c = v.kalender;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.start)) || !Number.isFinite(wibMs(c.start))) fail('Kalender Kado: start harus tanggal "YYYY-MM-DD", mis. 2026-12-20.');
  if (!Array.isArray(c.rewards) || c.rewards.length < 1 || c.rewards.length > 31) fail('Kalender Kado: rewards harus 1–31 baris (satu baris satu kotak).');
  (c.rewards ?? []).forEach((r: any, i: number) => {
    if (!r || typeof r !== 'object') return fail(`Kalender Kado: baris #${i + 1} tidak valid.`);
    for (const key of Object.keys(r)) if (!['coin', 'xp', 'pearl'].includes(key)) fail(`Kalender Kado: kolom "${key}" tidak dikenal (pakai coin, xp, pearl).`);
    if (!int(r.coin ?? 0, 0, 5000)) fail(`Kalender Kado: koin kotak #${i + 1} harus 0–5000.`);
    if (!int(r.xp ?? 0, 0, 500)) fail(`Kalender Kado: XP kotak #${i + 1} harus 0–500.`);
    if (!int(r.pearl ?? 0, 0, 20)) fail(`Kalender Kado: Mutiara kotak #${i + 1} harus 0–20.`);
  });
  for (const line of c.items ?? []) {
    const m = /^(\d{1,2})\s+([a-z0-9-]+)(?:\s+(\d{1,3}))?$/.exec(String(line).trim());
    if (!m) { fail(`Kalender Kado: baris items "${line}" harus berformat "hari id-item jumlah", mis. "7 toples-nastar 2".`); continue; }
    if (+m[1] < 1 || +m[1] > (c.rewards?.length ?? 0)) fail(`Kalender Kado: hari ${m[1]} di items tidak ada di kalender (1–${c.rewards?.length ?? 0}).`);
    if (!itemOk(m[2])) fail(`Kalender Kado: barang "${m[2]}" tidak ada di katalog.`);
    if (m[3] && !int(+m[3], 1, 99)) fail(`Kalender Kado: jumlah "${m[2]}" harus 1–99.`);
  }
  const h = v.hitungMundur;
  if (!Number.isFinite(wibMs(h.at))) fail('Hitung Mundur: at harus tanggal WIB "YYYY-MM-DD HH:MM", mis. 2027-01-01 00:00.');
  if (!int(h.beforeMin, 1, 60)) fail('Hitung Mundur: beforeMin harus 1–60 menit.');
  if (!int(h.afterMin, 1, 60)) fail('Hitung Mundur: afterMin harus 1–60 menit.');
  if (!int(h.tahun, 2000, 2999)) fail('Hitung Mundur: tahun harus 2000–2999.');
  if (!int(h.ceria, 0, 100)) fail('Hitung Mundur: ceria harus 0–100.');
}
