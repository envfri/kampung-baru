import type { FastifyInstance } from 'fastify';
import { forgetMute } from './square';
import { checkCaturSettings } from '../lib/catur-game';
import { forgetMediaInfo } from '../lib/site';
import { randomBytes, randomUUID } from 'node:crypto';
import { KABAR_LINKS, resepOf, isGrup, RESEP_BAHAN_MAX, checkKedai, checkPesanan, isWarga, checkUndang, cleanPromos, UNDANG_STATUS, WEAR_SLOTS, ACTIVITY_ANIMS, ACTIVITY_EFFECTS, ACTIVITY_SPOTS, builtinCatalog, DEFAULT_SETTINGS, diffPaths, PREMIUM_SET_BY_KEY, mergeSettings, SETTINGS_HELP, QUEST_EVENTS, QUEST_LINKS, EVENT_DECOR, EVENT_POINT_SOURCES, EVENT_TEMPLATES, FISH_TIER_KEYS, POND_FINDS, KEBUN_CROPS, checkAjakAlun, checkKerja, checkSahabat, checkKuis, isSahabatSp, checkAkhirTahun } from '@kb/shared';
import { invalidateQuests } from '../lib/quests';
import type { Db } from '../db/index';
import { config } from '../config';
import {
  addItem, bad, bumpCatalog, credit, forbidden, getCatalog, getSettings, hashPassword, HttpError, invalidateBanned,
  invalidateCaches, notFound, today, verifyPassword,
} from '../lib/core';
import { audit, createAdminSession, destroyAdminSession, requireAdmin } from '../lib/auth';
import { J, petView } from '../lib/state';
import { bool, email as vEmail, int, isoDate, obj, oneOf, str } from '../lib/validate';
import { markPaid } from './payments';
import { applyZepay, pick, syncZepay } from '../lib/payments';
import { zepay, zepayConfigured, zepayMode, zepayWebhookUrl, ZePayError, type ZePayment } from '../lib/zepay';

const zErr = (e: unknown) => (e instanceof ZePayError ? `${e.message} (${e.code})` : String((e as any)?.message ?? e));

const KINDS = ['food', 'furniture', 'wear', 'wallpaper', 'floor', 'seed', 'fish', 'material', 'room', 'sahabat'] as const;
const LOC_KINDS = ['home', 'shop', 'social', 'garden', 'race', 'pond', 'pearl', 'games', 'square', 'jobs', 'ronda', 'sahabat'] as const;
const ID = /^[a-z0-9][a-z0-9-]{1,47}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const MIME = ['image/png', 'image/webp', 'image/jpeg', 'image/svg+xml'];

function slug(v: unknown, name = 'ID') {
  const s = str(v, name, { max: 48 })!.toLowerCase();
  if (!ID.test(s)) throw bad('invalid_id', `${name} hanya boleh huruf kecil, angka, dan tanda hubung (2–48 karakter).`);
  return s;
}

function cleanArt(v: any) {
  const a = obj(v, 'Gambar');
  if (a.type === 'image') {
    const url = str(a.url, 'URL gambar', { max: 500 })!;
    if (!/^(\/media\/[\w.-]+|https:\/\/[^\s"'<>]+)$/.test(url)) throw bad('invalid_art', 'URL gambar harus dari Media atau https://');
    const out: any = { type: 'image', url };
    if (a.w !== undefined && a.w !== '') out.w = int(a.w, 'Lebar gambar', { min: 8, max: 400 });
    if (a.h !== undefined && a.h !== '') out.h = int(a.h, 'Tinggi gambar', { min: 8, max: 400 });
    return out;
  }
  const key = str(a.key, 'Bentuk bawaan', { max: 40 })!;
  const colors: Record<string, string> = {};
  for (const [k, c] of Object.entries(obj(a.colors, 'Warna'))) if (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) colors[k] = c;
  const params: Record<string, number> = {};
  for (const [k, n] of Object.entries(obj(a.params, 'Parameter'))) if (typeof n === 'number' && Number.isFinite(n)) params[k] = n;
  return { type: 'builtin', key, colors, ...(Object.keys(params).length ? { params } : {}) };
}

/**
 * Data Kolam Pancing (semua jenis item): bobot peluang, lalu untuk ikan: ukuran, tingkat, tarikan, pengali waktu
 * & jarak, rahasia/dilepas/petunjuk, ngicip, licin/menyentak; untuk temuan: jenis temuan & pengali jarak.
 */
function cleanPond(kind: string, d: any) {
  const out: any = {};
  if (d.fishWeight === undefined || d.fishWeight === '' || d.fishWeight === null || !(Number(d.fishWeight) > 0)) return out;
  const dec = (x: any, name: string, min: number, max: number) => {
    const n = Number(x);
    if (!Number.isFinite(n) || n < min || n > max) throw bad('invalid_data', `${name} harus ${min}–${max}.`);
    return Math.round(n * 100) / 100;
  };
  const opt = (x: any) => x !== undefined && x !== null && x !== '';
  const whole = (x: any, name: string, min: number, max: number, def?: number) => (opt(x) ? int(Math.round(Number(x)), name, { min, max }) : def);
  out.fishWeight = dec(d.fishWeight, 'Peluang di kolam', 0.1, 1000);
  if (opt(d.near)) out.near = dec(d.near, 'Pengali lempar dekat', 0, 10);
  if (opt(d.far)) out.far = dec(d.far, 'Pengali lempar jauh', 0, 10);
  if (kind !== 'fish') {
    out.find = oneOf(opt(d.find) ? d.find : kind === 'furniture' ? 'decor' : kind === 'wear' ? 'wear' : 'junk', 'Jenis temuan', POND_FINDS);
    return out;
  }
  out.minCm = whole(d.minCm, 'Ukuran min', 1, 500, 10);
  out.maxCm = Math.max(out.minCm, whole(d.maxCm, 'Ukuran maks', 1, 500, 20)!);
  out.tier = oneOf(opt(d.tier) ? d.tier : 'biasa', 'Tingkat', FISH_TIER_KEYS);
  out.pull = whole(d.pull, 'Tarikan', 1, 5, 1);
  const time: Record<string, number> = {};
  for (const k of ['pagi', 'siang', 'sore', 'malam']) if (d.time && opt(d.time[k])) time[k] = dec(d.time[k], `Pengali ${k}`, 0, 10);
  if (Object.keys(time).length) {
    if (Object.values(time).length === 4 && Object.values(time).every((x) => x === 0)) throw bad('invalid_data', 'Ikan harus bisa muncul setidaknya di satu waktu.');
    out.time = time;
  }
  if (opt(d.nibbleMin)) out.nibbleMin = whole(d.nibbleMin, 'Ngicip min', 0, 6);
  if (opt(d.nibbleMax)) out.nibbleMax = Math.max(out.nibbleMin ?? 0, whole(d.nibbleMax, 'Ngicip maks', 0, 6)!);
  if (bool(d.slick)) out.slick = true;
  if (bool(d.jerk)) out.jerk = true;
  if (bool(d.release)) out.release = true;
  if (bool(d.secret)) {
    out.secret = true;
    const h = str(d.hint, 'Petunjuk', { max: 160, optional: true });
    if (h) out.hint = h;
  }
  return out;
}

/** Data item per jenis + set premium (dipakai efek suasana di rumah) yang berlaku untuk semua jenis. */
function cleanItemData(kind: string, v: any) {
  const out: any = { ...cleanKindData(kind, v), ...cleanPond(kind, v && typeof v === 'object' ? v : {}) };
  const set = v && typeof v === 'object' ? v.set : undefined;
  if (set !== undefined && set !== null && set !== '') {
    if (!PREMIUM_SET_BY_KEY[String(set)]) throw bad('invalid_set', 'Set premium tidak dikenal.');
    out.set = String(set);
  }
  // Edisi Spesial (tab khusus Toko Mutiara + efek bergerak): nomor edisi 1–99; centang di admin = true → edisi 1
  const ed = v && typeof v === 'object' ? v.edisi : undefined;
  if (ed !== undefined && ed !== null && ed !== '' && ed !== false && ed !== 0 && ed !== '0') {
    out.edisi = ed === true || ed === 'true' ? 1 : int(Math.round(Number(ed)), 'Edisi Spesial', { min: 1, max: 99 });
    // nama edisi di pita kartu (mis. "Edisi Natal"); kosong = "Edisi Spesial"
    const nm = str(v.edisiNama, 'Nama edisi', { max: 24, optional: true });
    if (nm && nm.trim()) out.edisiNama = nm.trim();
  }
  return out;
}
function cleanKindData(kind: string, v: any) {
  const d = obj(v, 'Data');
  const num = (x: any, name: string, min: number, max: number, def?: number) => (x === undefined || x === '' ? def : int(Math.round(Number(x)), name, { min, max }));
  switch (kind) {
    case 'food': {
      const e = obj(d.effects, 'Efek');
      const effects: Record<string, number> = {};
      for (const k of ['kenyang', 'bersih', 'ceria', 'energi']) if (e[k] !== undefined && e[k] !== '' && Number(e[k]) !== 0) effects[k] = num(e[k], `Efek ${k}`, -100, 100)!;
      // masakan Dapur: resep { bahan: [[id | @kelompok, jumlah], ...], harga (jual di kedai), lv (tingkat kedai) }; kosong = bukan masakan
      let resep: any;
      if (d.resep !== undefined && d.resep !== null && d.resep !== '') {
        const r = obj(d.resep, 'Resep');
        if (Array.isArray(r.bahan) && r.bahan.length) {
          resep = { bahan: r.bahan.map((b: any) => [String(Array.isArray(b) ? b[0] : '').trim(), Math.round(Number(Array.isArray(b) ? b[1] : NaN))]), harga: num(r.harga, 'Harga di kedai', 1, 100_000)!, lv: num(r.lv, 'Tingkat kedai', 1, 10, 1)! };
          // resep rahasia: milik seorang warga (id toko), terbuka lewat keakraban di Pesanan Warga
          const rahasia = String(r.rahasia ?? '').trim();
          if (rahasia) { if (!isWarga(rahasia)) throw bad('invalid_resep', 'Resep rahasia: pemiliknya harus salah satu penjaga toko (pasar, mebel, butik, mutiara, jamu, bangunan).'); resep.rahasia = rahasia; }
          if (!resepOf({ data: { resep } })) throw bad('invalid_resep', `Resep tidak sah: paling banyak ${RESEP_BAHAN_MAX} bahan berbeda, tiap baris "id-barang jumlah" dengan jumlah 1–99.`);
        }
      }
      return { effects, ...(bool(d.cure) ? { cure: true } : {}), ...(resep ? { resep } : {}) };
    }
    case 'furniture':
      return { w: num(d.w, 'Lebar', 1, 4, 1), d: num(d.d, 'Panjang', 1, 4, 1), ...(bool(d.flat) ? { flat: true } : {}), ...(bool(d.noRotate) ? { noRotate: true } : {}), ...(bool(d.noBack) ? { noBack: true } : {}) };
    case 'wear': {
      // outfit: nama set padu-padan (label di kartu toko), opsional
      const outfit = str(d.outfit, 'Set padu-padan', { max: 32, optional: true });
      return { slot: oneOf(d.slot ?? 'head', 'Bagian', WEAR_SLOTS), ...(outfit ? { outfit } : {}) };
    }
    case 'room': {
      const out: any = { size: num(d.size, 'Ukuran ruangan', 4, 10, 6), theme: oneOf(d.theme ?? 'dalam', 'Tema', ['dalam', 'luar'] as const) };
      if (d.wall) out.wall = slug(d.wall, 'Dinding awal');
      if (d.floor) out.floor = slug(d.floor, 'Lantai awal');
      // barang bonus: masuk Tas sekali saat ruangan dibeli (mebel khas, dinding & lantai khusus)
      const bonus = Array.isArray(d.bonusItems) ? d.bonusItems : typeof d.bonusItems === 'string' ? d.bonusItems.split(',') : [];
      const ids = [...new Set(bonus.map((x: unknown) => String(x ?? '').trim()).filter(Boolean))];
      if (ids.length > 8) throw bad('invalid_data', 'Barang bonus paling banyak 8.');
      if (ids.length) out.bonusItems = ids.map((x) => slug(x, 'Barang bonus'));
      return out;
    }
    case 'seed': {
      const out: any = { growMinutes: num(d.growMinutes, 'Lama tumbuh', 1, 10080, 30), yieldItem: slug(d.yieldItem, 'Hasil panen'), yieldQty: num(d.yieldQty, 'Jumlah panen', 1, 50, 1) };
      // gambar tanaman per jenis (kosong = tanaman umum), syarat level pet, XP panen, kelompok di Pilih bibit
      if (d.crop) out.crop = oneOf(d.crop, 'Gambar tanaman', Object.keys(KEBUN_CROPS));
      const lv = num(d.minLevel, 'Level pet minimal', 1, 100);
      if (lv && lv > 1) out.minLevel = lv;
      const xp = num(d.harvestXp, 'XP panen', 0, 100);
      if (xp !== undefined) out.harvestXp = xp;
      if (d.cat) out.cat = oneOf(d.cat, 'Kelompok bibit', ['sayur', 'buah', 'bunga', 'event'] as const);
      return out;
    }
    // Sahabat Mungil: jenis hewannya tetap (dari id item), cara mendapatnya diatur kode (gratis / beli / syarat khusus)
    case 'sahabat':
      return isSahabatSp(d.sp) ? { sp: d.sp, ...(typeof d.how === 'string' ? { how: d.how.slice(0, 12) } : {}) } : {};
    // ikan & bahan: data kolam diisi cleanPond (berlaku juga untuk mebel/pakaian temuan kolam)
    default:
      return {};
  }
}

/** Tingkat kebun: 1–6 tingkat, petak kelipatan 3 (maks 18) dan makin banyak; tingkat 1 gratis tanpa syarat. */
function cleanGardenLevels(v: unknown) {
  if (!Array.isArray(v) || v.length < 1 || v.length > 6) throw bad('invalid_settings', 'Tingkat kebun harus 1–6 baris.');
  let prev = 0;
  return v.map((x: any, i) => {
    const n = (k: string, def: number) => (x?.[k] === undefined || x?.[k] === '' ? def : Number(x[k]));
    const slots = n('slots', NaN), coins = n('coins', 0), petLevel = n('petLevel', 1);
    if (!Number.isInteger(slots) || slots < 3 || slots > 18 || slots % 3) throw bad('invalid_settings', `Kebun Lv ${i + 1}: jumlah petak harus kelipatan 3, antara 3–18.`);
    if (slots <= prev) throw bad('invalid_settings', `Kebun Lv ${i + 1}: jumlah petak harus lebih banyak dari tingkat sebelumnya.`);
    if (!Number.isInteger(coins) || coins < 0 || coins > 1_000_000) throw bad('invalid_settings', `Kebun Lv ${i + 1}: harga harus 0–1.000.000 koin.`);
    if (!Number.isInteger(petLevel) || petLevel < 1 || petLevel > 100) throw bad('invalid_settings', `Kebun Lv ${i + 1}: level pet harus 1–100.`);
    prev = slots;
    return i === 0 ? { slots, coins: 0, petLevel: 1 } : { slots, coins, petLevel };
  });
}

/** Batas wajar pengaturan Ludo (angka dibulatkan). */
function checkLudo(l: any) {
  const no = (msg: string) => { throw bad('invalid_settings', `Ludo: ${msg}`); };
  for (const n of ['2', '3', '4']) { const v = Math.round(l.tokensByPlayers[n]); if (!(v >= 1 && v <= 4)) no(`bidak untuk ${n} pemain harus 1–4.`); l.tokensByPlayers[n] = v; }
  const r = (k: string, lo: number, hi: number, name: string) => { const v = Math.round(l[k]); if (!(v >= lo && v <= hi)) no(`${name} harus ${lo}–${hi}.`); l[k] = v; };
  r('rollMs', 3000, 60_000, 'waktu lempar dadu (ms)');
  r('pickMs', 3000, 60_000, 'waktu pilih bidak (ms)');
  r('maxMs', 300_000, 3_600_000, 'batas lama permainan (ms)');
  r('minMs', 0, l.maxMs, 'lama main minimal berhadiah (ms)');
  r('stepMs', 80, 600, 'tempo langkah (ms)');
}

/** Batas wajar pengaturan Kolam Pancing (angka sudah dipastikan angka oleh sanitizeSettings). */
function checkFishing(f: any) {
  const no = (msg: string) => { throw bad('invalid_settings', `Kolam Pancing: ${msg}`); };
  const range = (v: any, name: string, lo: number, hi: number) => {
    if (!Array.isArray(v) || v.length !== 2 || v[0] < lo || v[1] > hi || v[1] < v[0]) no(`${name} harus 2 angka (min ≤ maks) antara ${lo}–${hi}.`);
  };
  if (f.castsPerDay < 0 || f.castsPerDay > 500) no('jatah lempar per hari 0–500.');
  for (const d of ['dekat', 'sedang', 'jauh']) {
    if (f.energi[d] < 0 || f.energi[d] > 50) no(`energi ${d} harus 0–50.`);
    range(f.waitMs[d], `waitMs ${d}`, 500, 30_000);
    for (const t of ['biasa', 'jarang', 'langka', 'legenda']) if (f.tierMult[d][t] < 0 || f.tierMult[d][t] > 20) no(`tierMult ${d} ${t} harus 0–20.`);
  }
  for (const t of ['biasa', 'jarang', 'langka', 'legenda']) {
    if (f.windowMs[t] < 400 || f.windowMs[t] > 5000) no(`windowMs ${t} harus 400–5000.`);
    if (f.xp[t] < 0 || f.xp[t] > 100) no(`xp ${t} harus 0–100.`);
  }
  for (const k of Object.keys(f.fightMs)) range(f.fightMs[k], `fightMs ${k}`, 1000, 30_000);
  if (f.nibbleMax < 0 || f.nibbleMax > 6) no('nibbleMax harus 0–6.');
  range(f.nibbleGapMs, 'nibbleGapMs', 300, 4000);
  const tr = f.treasure;
  if (!tr.bandMax.length || tr.bandMax.length !== tr.bandOdds.length) no('treasure bandMax & bandOdds harus sama panjang.');
  if (tr.bandMax.some((x: number, i: number) => x < (i ? tr.bandMax[i - 1] : tr.coinMin)) || tr.bandMax[tr.bandMax.length - 1] > 10_000) no('treasure bandMax harus naik dari coinMin (maks 10000).');
  if (tr.bandOdds.some((x: number) => x < 0) || tr.bandOdds.reduce((a: number, b: number) => a + b, 0) <= 0) no('treasure bandOdds harus ≥ 0 dan tidak semua 0.');
  if (tr.pearlChance < 0 || tr.pearlChance > 100) no('treasure pearlChance harus 0–100 (%).');
  if (tr.pearlMin < 0 || tr.pearlMax < tr.pearlMin || tr.pearlMax > 20) no('treasure pearlMin–pearlMax harus 0–20 (min ≤ maks).');
  if (f.pearlDailyCap < 0 || f.pearlDailyCap > 50) no('pearlDailyCap harus 0–50.');
  if (f.bottle.coinMin < 0 || f.bottle.coinMax < f.bottle.coinMin || f.bottle.coinMax > 1000) no('bottle coinMin–coinMax harus 0–1000 (min ≤ maks).');
  if (f.release.pearl < 0 || f.release.pearl > 10 || f.release.ceria < 0 || f.release.ceria > 100) no('release pearl 0–10, ceria 0–100.');
}

/** Pastikan nilai pengaturan tetap bertipe sama dengan default (angka tetap angka, dst). */
function sanitizeSettings(def: any, v: any, path = ''): any {
  if (Array.isArray(def)) {
    if (!Array.isArray(v)) throw bad('invalid_settings', `${path} harus berupa daftar.`);
    if (def.length && typeof def[0] === 'number') return v.map((x, i) => { const n = Number(x); if (!Number.isFinite(n)) throw bad('invalid_settings', `${path}[${i}] harus angka.`); return n; });
    if (def.length && typeof def[0] === 'string') return v.map((x) => String(x ?? '').trim().slice(0, 160)).filter(Boolean).slice(0, 40);
    return v;
  }
  if (def && typeof def === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw bad('invalid_settings', `${path || 'Pengaturan'} harus objek.`);
    const out: any = {};
    const keys = path.endsWith('inventory') ? Object.keys(v) : Object.keys(def);
    for (const k of keys) out[k] = k in v ? (k in def ? sanitizeSettings(def[k], v[k], path ? `${path}.${k}` : k) : v[k]) : def[k];
    if (path.endsWith('inventory')) for (const k of Object.keys(out)) out[k] = Math.max(0, Math.round(Number(out[k]) || 0));
    return out;
  }
  if (typeof def === 'number') { const n = Number(v); if (!Number.isFinite(n)) throw bad('invalid_settings', `${path} harus angka.`); return n; }
  if (typeof def === 'boolean') return v === true || v === 'true';
  if (typeof def === 'string') return String(v ?? '');
  return v;
}

export async function ensureAdmin(db: Db, log: { info: (...a: any[]) => void; warn: (...a: any[]) => void }) {
  const n = (await db.one<{ c: number }>('select count(*)::int as c from admins'))!.c;
  if (n > 0) return;
  let mail = config.adminEmail, pw = config.adminPassword;
  if (!mail || !pw) {
    if (config.isProd) {
      log.warn('Belum ada admin. Isi ADMIN_EMAIL dan ADMIN_PASSWORD lalu restart server.');
      return;
    }
    mail = 'admin@bupi.local';
    pw = randomBytes(9).toString('base64url');
    log.warn({ email: mail, password: pw }, 'Admin pengembangan dibuat. Simpan password ini.');
  }
  await db.query(`insert into admins (email, name, password_hash, role) values ($1,$2,$3,'owner')`, [mail.toLowerCase(), 'Pemilik', await hashPassword(pw)]);
  log.info({ email: mail }, 'Admin pemilik dibuat');
}

export default async function adminRoutes(app: FastifyInstance, { db }: { db: Db }) {
  const mod = { preHandler: requireAdmin(db, 'moderator') };
  const adm = { preHandler: requireAdmin(db, 'admin') };
  const own = { preHandler: requireAdmin(db, 'owner') };

  /* ---------------- sesi ---------------- */

  app.post('/api/admin/login', { config: { rateLimit: { max: 10, timeWindow: '10 minutes' } } }, async (req: any, reply) => {
    const mail = vEmail(req.body?.email);
    const pw = str(req.body?.password, 'Password', { max: 200 })!;
    const a = await db.one<{ id: string; password_hash: string }>(`select id, password_hash from admins where email = $1`, [mail]);
    if (!a || !(await verifyPassword(pw, a.password_hash))) throw new HttpError(401, 'bad_login', 'Email atau password salah.');
    await db.query(`update admins set last_login_at = now() where id = $1`, [a.id]);
    await createAdminSession(db, reply, a.id);
    await db.query(`insert into admin_audit (admin_id, admin_email, action) values ($1,$2,'login')`, [a.id, mail]);
    return { ok: true };
  });

  app.post('/api/admin/logout', async (req, reply) => {
    await destroyAdminSession(db, req, reply);
    return { ok: true };
  });

  app.get('/api/admin/me', mod, async (req) => ({
    admin: req.admin,
    builtins: builtinCatalog(),
    kinds: KINDS,
    locationKinds: LOC_KINDS,
    settingsHelp: SETTINGS_HELP,
    paymentProvider: config.paymentProvider,
  }));

  app.post('/api/admin/password', mod, async (req: any) => {
    const cur = str(req.body?.current, 'Password lama', { max: 200 })!;
    const next = str(req.body?.next, 'Password baru', { min: 10, max: 200 })!;
    const a = await db.one<{ password_hash: string }>(`select password_hash from admins where id = $1`, [req.admin!.id]);
    if (!a || !(await verifyPassword(cur, a.password_hash))) throw bad('bad_password', 'Password lama salah.');
    await db.query(`update admins set password_hash = $2 where id = $1`, [req.admin!.id, await hashPassword(next)]);
    await audit(db, req, 'password_change');
    return { ok: true };
  });

  /* ---------------- dasbor ---------------- */

  app.get('/api/admin/stats', mod, async () => {
    const d = today();
    const one = async (sql: string, p: unknown[] = []) => (await db.one<{ v: number }>(sql, p))?.v ?? 0;
    const [users, guests, newToday, new7, dau, wau, coins, pearls, revenue, revenue30, paidCount] = await Promise.all([
      one(`select count(*)::int v from users`),
      one(`select count(*)::int v from users where is_guest`),
      one(`select count(*)::int v from users where created_at > now() - interval '1 day'`),
      one(`select count(*)::int v from users where created_at > now() - interval '7 days'`),
      one(`select count(distinct user_id)::int v from analytics_events where name = 'active' and props->>'day' = $1`, [d]),
      one(`select count(distinct user_id)::int v from analytics_events where name = 'active' and created_at > now() - interval '7 days'`),
      one(`select coalesce(sum(coin),0)::bigint::float8 v from wallets`),
      one(`select coalesce(sum(pearl),0)::bigint::float8 v from wallets`),
      one(`select coalesce(sum(amount_idr),0)::bigint::float8 v from payments where status = 'paid'`),
      one(`select coalesce(sum(amount_idr),0)::bigint::float8 v from payments where status = 'paid' and paid_at > now() - interval '30 days'`),
      one(`select count(*)::int v from payments where status = 'paid'`),
    ]);
    const d1 = await db.one<{ cohort: number; back: number }>(
      `with c as (select id from users where created_at >= date_trunc('day', now() - interval '1 day') and created_at < date_trunc('day', now()))
       select (select count(*)::int from c) cohort,
              (select count(distinct a.user_id)::int from analytics_events a join c on c.id = a.user_id where a.name = 'active' and a.props->>'day' = $1) back`,
      [d],
    );
    const funnel = await db.query<{ name: string; users: number }>(
      `select name, count(distinct user_id)::int users from analytics_events
        where created_at > now() - interval '30 days' and name in ('signup','pet_created','action','purchase','visit','race','fish','payment_paid')
        group by name`,
    );
    const series = await db.query(
      `select to_char(day, 'YYYY-MM-DD') as day,
              (select count(distinct user_id)::int from analytics_events a where a.name = 'active' and a.props->>'day' = to_char(day, 'YYYY-MM-DD')) dau,
              (select count(*)::int from users u where u.created_at >= day and u.created_at < day + interval '1 day') signups,
              (select coalesce(sum(amount_idr),0)::bigint::float8 from payments p where p.status = 'paid' and p.paid_at >= day and p.paid_at < day + interval '1 day') revenue
         from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') day order by day`,
    );
    const topItems = await db.query(
      `select props->>'itemId' item, count(*)::int n from analytics_events where name = 'purchase' and created_at > now() - interval '7 days' group by 1 order by 2 desc limit 8`,
    );
    return {
      users, guests, newToday, new7, dau, wau, coins, pearls, revenue, revenue30, paidCount,
      d1: { cohort: d1?.cohort ?? 0, back: d1?.back ?? 0 },
      funnel: Object.fromEntries(funnel.map((f) => [f.name, f.users])),
      series, topItems,
    };
  });

  /* ---------------- item ---------------- */

  app.get('/api/admin/items', mod, async () => ({
    items: await db.query(
      `select i.*, ((select coalesce(sum(qty),0)::int from inventory v where v.item_id = i.id) + (select count(*)::int from rooms r where r.room_item = i.id)) as owned from items i order by i.sort, i.id`,
    ),
  }));

  async function writeItem(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    const kind = oneOf(b.kind, 'Jenis', KINDS);
    const shop = b.shop ? slug(b.shop, 'Toko') : null;
    if (shop && !(await db.one('select 1 from locations where id = $1', [shop]))) throw bad('invalid_shop', 'Toko tidak ditemukan.');
    const eventId = b.event_id ? slug(b.event_id, 'Event') : null;
    if (eventId && !(await db.one('select 1 from events where id = $1', [eventId]))) throw bad('invalid_event', 'Event tidak ditemukan.');
    const data = cleanItemData(kind, b.data);
    if (kind === 'seed' && !(await db.one('select 1 from items where id = $1', [data.yieldItem]))) throw bad('invalid_yield', 'Item hasil panen tidak ditemukan.');
    if (kind === 'food' && data.resep) {
      for (const [bid] of data.resep.bahan as [string, number][]) {
        if (isGrup(bid)) continue;
        if (bid === id) throw bad('invalid_resep', 'Masakan tidak bisa menjadi bahan untuk dirinya sendiri.');
        if (!(await db.one(`select 1 from items where id = $1 and kind in ('food', 'fish', 'material')`, [bid]))) throw bad('invalid_resep', `Bahan "${bid}" tidak ditemukan (harus item Makanan, Ikan, atau Lainnya; atau @ikan-biasa / @ikan-jarang / @ikan-langka).`);
      }
    }
    if (kind === 'room') {
      if (data.wall && !(await db.one(`select 1 from items where id = $1 and kind = 'wallpaper'`, [data.wall]))) throw bad('invalid_wall', 'Dinding awal harus item jenis Dinding.');
      if (data.floor && !(await db.one(`select 1 from items where id = $1 and kind = 'floor'`, [data.floor]))) throw bad('invalid_floor', 'Lantai awal harus item jenis Lantai.');
      for (const bid of data.bonusItems ?? []) if (!(await db.one(`select 1 from items where id = $1 and kind <> 'room'`, [bid]))) throw bad('invalid_bonus', `Barang bonus "${bid}" tidak ditemukan (ruangan tidak bisa jadi bonus).`);
    }
    const vals = [
      id, kind, str(b.name, 'Nama', { min: 2, max: 60 }), str(b.description, 'Deskripsi', { max: 200, optional: true }) ?? '',
      int(b.price_coin, 'Harga koin', { min: 0, max: 1_000_000, def: 0 }), int(b.price_pearl, 'Harga Mutiara', { min: 0, max: 100_000, def: 0 }),
      int(b.sell_coin, 'Harga jual', { min: 0, max: 1_000_000, def: 0 }), shop, J(cleanArt(b.art)), J(data), eventId,
      isoDate(b.available_from, 'Mulai dijual', true), isoDate(b.available_to, 'Selesai dijual', true), bool(b.active, true), int(b.sort, 'Urutan', { min: -100000, max: 100000, def: 0 }),
    ];
    // jadwal jual: "Berhenti dijual" harus sesudah "Mulai dijual" (dipakai juga untuk hitung mundur Edisi Spesial)
    if (vals[11] && vals[12] && (vals[12] as Date).getTime() <= (vals[11] as Date).getTime()) throw bad('invalid_schedule', 'Berhenti dijual harus sesudah Mulai dijual.');
    if (creating) {
      if (await db.one('select 1 from items where id = $1', [id])) throw bad('exists', 'ID item sudah dipakai.');
      await db.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, event_id, available_from, available_to, active, sort)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9::text::jsonb,$10::text::jsonb,$11,$12,$13,$14,$15)`, vals);
    } else {
      const r = await db.one(
        `update items set kind=$2, name=$3, description=$4, price_coin=$5, price_pearl=$6, sell_coin=$7, shop=$8, art=$9::text::jsonb, data=$10::text::jsonb,
                event_id=$11, available_from=$12, available_to=$13, active=$14, sort=$15, updated_at=now() where id=$1 returning id`, vals);
      if (!r) throw notFound('Item tidak ditemukan.');
    }
    await bumpCatalog(db);
    await audit(db, req, creating ? 'item_create' : 'item_update', id, b);
    return { ok: true, item: await db.one('select * from items where id = $1', [id]) };
  }
  app.post('/api/admin/items', adm, async (req: any) => writeItem(req, slug(req.body?.id), true));
  app.put('/api/admin/items/:id', adm, async (req: any) => writeItem(req, slug(req.params.id), false));
  app.delete('/api/admin/items/:id', adm, async (req: any) => {
    const id = slug(req.params.id);
    const used = await db.one<{ c: number }>(
      `select ((select count(*) from inventory where item_id = $1 and qty > 0) + (select count(*) from rooms where room_item = $1 or layout @> jsonb_build_array(jsonb_build_object('i', $1::text))))::int c`,
      [id],
    );
    if (used && used.c > 0) {
      await db.query(`update items set active = false, updated_at = now() where id = $1`, [id]);
      await bumpCatalog(db);
      await audit(db, req, 'item_deactivate', id);
      return { ok: true, deactivated: true, message: 'Item sudah dimiliki pemain, jadi dinonaktifkan (tidak dihapus).' };
    }
    await db.query(`delete from items where id = $1`, [id]);
    await bumpCatalog(db);
    await audit(db, req, 'item_delete', id);
    return { ok: true, deleted: true };
  });

  /* ---------------- media ---------------- */

  app.get('/api/admin/media', mod, async () => ({ media: await db.query(`select id, filename, mime, size, created_at from media order by created_at desc limit 300`) }));
  app.post('/api/admin/media', { ...adm, bodyLimit: 2_000_000 }, async (req: any) => {
    const filename = str(req.body?.filename, 'Nama file', { max: 120 })!.replace(/[^\w.-]/g, '_');
    const mime = oneOf(req.body?.mime, 'Tipe file', MIME);
    const bytes = Buffer.from(String(req.body?.data ?? ''), 'base64');
    if (!bytes.length) throw bad('empty', 'File kosong.');
    if (bytes.length > 512 * 1024) throw bad('too_big', 'Ukuran file maksimal 512 KB.');
    if (mime === 'image/svg+xml' && /<script|on\w+=|javascript:/i.test(bytes.toString('utf8'))) throw bad('unsafe_svg', 'SVG berisi script tidak diizinkan.');
    const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[mime];
    const id = `${randomBytes(8).toString('hex')}.${ext}`;
    await db.query(`insert into media (id, filename, mime, bytes, size) values ($1,$2,$3,$4,$5)`, [id, filename, mime, bytes, bytes.length]);
    await audit(db, req, 'media_upload', id, { filename, size: bytes.length });
    return { ok: true, id, url: `/media/${id}` };
  });
  app.delete('/api/admin/media/:id', adm, async (req: any) => {
    await db.query(`delete from media where id = $1`, [String(req.params.id)]);
    forgetMediaInfo(String(req.params.id));
    await audit(db, req, 'media_delete', String(req.params.id));
    return { ok: true };
  });

  /* ---------------- event ---------------- */

  app.get('/api/admin/events', mod, async () => ({
    events: await db.query(
      `select e.*,
              (select count(*)::int from event_progress p where p.event_id = e.id and p.season = to_char(e.starts_at, 'YYYY-MM-DD')) as participants,
              (select coalesce(sum(points),0)::int from event_progress p where p.event_id = e.id and p.season = to_char(e.starts_at, 'YYYY-MM-DD')) as total_points,
              (select coalesce(sum(jsonb_array_length(claimed)),0)::int from event_progress p where p.event_id = e.id and p.season = to_char(e.starts_at, 'YYYY-MM-DD')) as claims
         from events e order by e.starts_at desc`,
    ),
    decor: EVENT_DECOR,
    sources: EVENT_POINT_SOURCES,
    templates: EVENT_TEMPLATES,
    items: await db.query(`select id, name, kind from items where active order by kind, name`),
  }));
  async function writeEvent(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    const starts = isoDate(b.starts_at, 'Mulai')!, ends = isoDate(b.ends_at, 'Selesai')!;
    if (ends <= starts) throw bad('invalid_dates', 'Tanggal selesai harus setelah tanggal mulai.');
    const theme = obj(b.theme, 'Tema');
    const bonus = obj(b.bonus, 'Bonus');
    const mult = Number(bonus.coinMultiplier ?? 1);
    if (!(mult >= 1 && mult <= 5)) throw bad('invalid_bonus', 'Pengali koin harus 1–5.');
    const decor = oneOf(b.decor ?? '', 'Dekorasi', EVENT_DECOR.map((d) => d[0]));
    const points: Record<string, number> = {};
    for (const [k, v] of Object.entries(obj(b.points, 'Poin'))) {
      if (!/^[a-z_]{2,30}(:[a-z]{2,20})?$/.test(k)) throw bad('invalid_points', 'Sumber poin tidak dikenal.');
      const n = Number(v);
      if (Number.isFinite(n) && n > 0) points[k] = Math.min(1000, Math.round(n));
    }
    if (!Array.isArray(b.milestones ?? [])) throw bad('invalid_milestones', 'Hadiah bertingkat harus berupa daftar.');
    const itemIds = new Set((await db.query<{ id: string }>('select id from items')).map((r) => r.id));
    const milestones = (b.milestones ?? []).slice(0, 20).map((m: any, i: number) => {
      const out: Record<string, unknown> = { points: int(Number(m?.points), `Poin hadiah #${i + 1}`, { min: 1, max: 1_000_000 }) };
      if (Number(m?.coin) > 0) out.coin = int(Number(m.coin), `Koin hadiah #${i + 1}`, { min: 1, max: 1_000_000 });
      if (Number(m?.pearl) > 0) out.pearl = int(Number(m.pearl), `Mutiara hadiah #${i + 1}`, { min: 1, max: 10_000 });
      if (m?.item) {
        if (!itemIds.has(String(m.item))) throw bad('invalid_item', `Item hadiah #${i + 1} tidak ditemukan.`);
        out.item = String(m.item);
        out.qty = int(Number(m.qty ?? 1), `Jumlah item #${i + 1}`, { min: 1, max: 99 });
      }
      if (!out.coin && !out.pearl && !out.item) throw bad('invalid_milestones', `Hadiah #${i + 1} belum berisi koin, Mutiara, atau item.`);
      return out;
    }).sort((a: any, c: any) => a.points - c.points);
    const vals = [id, str(b.name, 'Nama', { min: 2, max: 60 }), str(b.description, 'Deskripsi', { max: 300, optional: true }) ?? '', starts, ends,
      J({ color: /^#[0-9a-fA-F]{6}$/.test(theme.color) ? theme.color : '#E0583F' }), J({ coinMultiplier: Math.round(mult * 100) / 100 }), bool(b.active, true),
      decor, J(points), J(milestones), str(b.token_name, 'Nama poin', { min: 2, max: 24, optional: true }) ?? 'Poin event', bool(b.repeat_yearly, false), bool(b.notify_start, true)];
    if (creating) {
      if (await db.one('select 1 from events where id = $1', [id])) throw bad('exists', 'ID event sudah dipakai.');
      await db.query(`insert into events (id, name, description, starts_at, ends_at, theme, bonus, active, decor, points, milestones, token_name, repeat_yearly, notify_start)
                      values ($1,$2,$3,$4,$5,$6::text::jsonb,$7::text::jsonb,$8,$9,$10::text::jsonb,$11::text::jsonb,$12,$13,$14)`, vals);
    } else {
      const r = await db.one(`update events set name=$2, description=$3, starts_at=$4, ends_at=$5, theme=$6::text::jsonb, bonus=$7::text::jsonb, active=$8,
                              decor=$9, points=$10::text::jsonb, milestones=$11::text::jsonb, token_name=$12, repeat_yearly=$13, notify_start=$14 where id=$1 returning id`, vals);
      if (!r) throw notFound('Event tidak ditemukan.');
    }
    await bumpCatalog(db);
    await audit(db, req, creating ? 'event_create' : 'event_update', id, b);
    return { ok: true };
  }
  app.post('/api/admin/events', adm, async (req: any) => writeEvent(req, slug(req.body?.id), true));
  app.put('/api/admin/events/:id', adm, async (req: any) => writeEvent(req, slug(req.params.id), false));
  app.delete('/api/admin/events/:id', adm, async (req: any) => {
    const id = slug(req.params.id);
    await db.query(`update items set event_id = null where event_id = $1`, [id]);
    await db.query(`delete from events where id = $1`, [id]);
    await bumpCatalog(db);
    await audit(db, req, 'event_delete', id);
    return { ok: true };
  });

  /* ---------------- lokasi peta ---------------- */

  app.get('/api/admin/locations', mod, async () => ({ locations: await db.query(`select * from locations order by sort, id`) }));
  async function writeLocation(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    const st = obj(b.style, 'Gaya');
    const style: any = {};
    for (const k of ['body', 'roof']) if (typeof st[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(st[k])) style[k] = st[k];
    if (st.w !== undefined && st.w !== '') style.w = int(Number(st.w), 'Lebar bangunan', { min: 70, max: 140 });
    const kind = oneOf(b.kind, 'Jenis lokasi', LOC_KINDS);
    const vals = [id, str(b.name, 'Nama', { min: 2, max: 30 }), kind, int(Number(b.x), 'Posisi X', { min: 40, max: 1220 }), int(Number(b.y), 'Posisi Y', { min: 120, max: 420 }),
      J(style), bool(b.enabled, true), int(Number(b.sort ?? 0), 'Urutan', { min: -1000, max: 1000 }), bool(b.sells_back, false)];
    if (creating) {
      if (await db.one('select 1 from locations where id = $1', [id])) throw bad('exists', 'ID lokasi sudah dipakai.');
      await db.query(`insert into locations (id, name, kind, x, y, style, enabled, sort, sells_back) values ($1,$2,$3,$4,$5,$6::text::jsonb,$7,$8,$9)`, vals);
    } else {
      if (id === 'rumah' && (kind !== 'home' || !bool(b.enabled, true))) throw bad('locked', 'Lokasi Rumahku harus tetap aktif.');
      const r = await db.one(`update locations set name=$2, kind=$3, x=$4, y=$5, style=$6::text::jsonb, enabled=$7, sort=$8, sells_back=$9 where id=$1 returning id`, vals);
      if (!r) throw notFound('Lokasi tidak ditemukan.');
    }
    await bumpCatalog(db);
    await audit(db, req, creating ? 'location_create' : 'location_update', id, b);
    return { ok: true };
  }
  app.post('/api/admin/locations', adm, async (req: any) => writeLocation(req, slug(req.body?.id), true));
  app.put('/api/admin/locations/:id', adm, async (req: any) => writeLocation(req, slug(req.params.id), false));
  app.delete('/api/admin/locations/:id', adm, async (req: any) => {
    const id = slug(req.params.id);
    if (id === 'rumah') throw bad('locked', 'Lokasi Rumahku tidak bisa dihapus.');
    await db.query(`update items set shop = null where shop = $1`, [id]);
    await db.query(`delete from locations where id = $1`, [id]);
    await bumpCatalog(db);
    await audit(db, req, 'location_delete', id);
    return { ok: true };
  });

  /* ---------------- pengaturan ---------------- */

  app.get('/api/admin/settings', mod, async () => ({ value: await getSettings(db), defaults: DEFAULT_SETTINGS, help: SETTINGS_HELP }));
  app.put('/api/admin/settings', adm, async (req: any) => {
    const before = await getSettings(db);
    const value = sanitizeSettings(DEFAULT_SETTINGS, mergeSettings(DEFAULT_SETTINGS, obj(req.body?.value, 'Pengaturan')));
    if (value.room.size < 4 || value.room.size > 10) throw bad('invalid_settings', 'Ukuran ruangan harus 4–10.');
    value.garden.levels = cleanGardenLevels(value.garden.levels);
    const gp = (k: string, min: number, max: number, name: string) => { const n = Math.round(Number((value.garden as any)[k])); if (!(n >= min && n <= max)) throw bad('invalid_settings', `${name} harus ${min}–${max}.`); (value.garden as any)[k] = n; };
    gp('waterPct', 0, 90, 'Kebun: efek siram (%)');
    gp('fertilizerPct', 0, 90, 'Kebun: efek pupuk (%)');
    gp('scarecrowPct', 0, 100, 'Kebun: peluang orang-orangan sawah (%)');
    gp('fertileSoilPct', 0, 50, 'Kebun: tanah subur (%)');
    gp('harvestXp', 0, 100, 'Kebun: XP panen');
    gp('xpCapPerDay', 0, 100000, 'Kebun: batas XP panen per hari');
    gp('plantsPerDay', 1, 100000, 'Kebun: batas tanam per hari');
    checkFishing(value.fishing);
    // promo Mutiara & Ajak Teman Baru (daftar promo berisi objek, jadi diperiksa sendiri)
    {
      const cat = await getCatalog(db);
      try { (value as any).promo.list = cleanPromos((value as any).promo.list, new Set(cat.items.map((i) => i.id))); }
      catch (e: any) { throw bad('invalid_settings', e?.message ?? 'Daftar promo tidak valid.'); }
      try { checkUndang((value as any).undang); } catch (e: any) { throw bad('invalid_settings', e?.message ?? 'Pengaturan Ajak Teman tidak valid.'); }
      const wi = (value as any).undang.welcomeItem;
      if (wi && !cat.byId.has(wi)) throw bad('invalid_settings', `Ajak Teman: barang sambutan "${wi}" tidak ada di katalog.`);
    }
    const sq = value.square;
    if (sq.actsPerDay < 0 || sq.actsPerDay > 100) throw bad('invalid_settings', 'Jatah main alun-alun per hari harus 0–100.');
    for (const k of ['actCoins', 'actXp', 'ceria', 'rideCoins', 'rideXp', 'rideCeria', 'gelangBonus', 'fireworkCeria'] as const) if (sq[k] < 0 || sq[k] > 200) throw bad('invalid_settings', `Alun-alun › ${k} harus 0–200.`);
    const lb = sq.lomba;
    if (lb.castsPerDay < 0 || lb.castsPerDay > 100) throw bad('invalid_settings', 'Lomba Mancing: jatah lempar per hari harus 0–100.');
    if (lb.entryEnergi < 0 || lb.entryEnergi > 50) throw bad('invalid_settings', 'Lomba Mancing: energi masuk harus 0–50.');
    if (lb.perDay < 0 || lb.perDay > 72) throw bad('invalid_settings', 'Lomba Mancing: lomba berhadiah per hari harus 0–72.');
    if (lb.prizes.length !== 3 || lb.prizeXp.length !== 3) throw bad('invalid_settings', 'Lomba Mancing: hadiah & XP juara harus 3 angka (juara 1, 2, 3).');
    if ([...lb.prizes, lb.joinCoins].some((n) => n < 0 || n > 1000)) throw bad('invalid_settings', 'Lomba Mancing: hadiah koin harus 0–1000.');
    if ([...lb.prizeXp, lb.joinXp].some((n) => n < 0 || n > 200)) throw bad('invalid_settings', 'Lomba Mancing: XP harus 0–200.');
    const rm = sq.ramai;
    if (!(rm.anglers >= 2 && rm.anglers <= 6)) throw bad('invalid_settings', 'Ramai-ramai: jumlah pemancing harus 2–6.');
    if (!(rm.waitPct >= 30 && rm.waitPct <= 100)) throw bad('invalid_settings', 'Ramai-ramai: waktu tunggu harus 30–100 %.');
    if (!(rm.xp >= 0 && rm.xp <= 20)) throw bad('invalid_settings', 'Ramai-ramai: XP tambahan harus 0–20.');
    checkCaturSettings(value, (msg) => { throw bad('invalid_settings', msg); });
    checkLudo(value.ludo);
    checkAjakAlun(value.ajakAlun, (msg) => { throw bad('invalid_settings', msg); });
    const catK = await getCatalog(db);
    checkKerja(value.kerja, (msg) => { throw bad('invalid_settings', msg); }, (id) => !!catK.byId.get(id));
    checkSahabat(value.sahabat, (msg) => { throw bad('invalid_settings', msg); }, (id) => !!catK.byId.get(id) && catK.byId.get(id)!.kind !== 'sahabat');
    checkKuis(value.kuis, (msg) => { throw bad('invalid_settings', msg); });
    // event akhir tahun: tanggal WIB, batas kado, hadiah Kalender Kado (barang harus ada di katalog), hitung mundur
    value.kalender.rewards = (Array.isArray(value.kalender.rewards) ? value.kalender.rewards : []).map((r: any) => (r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Number(v)])) : r));
    for (const k of ['from', 'until', 'openAt'] as const) value.kado[k] = String(value.kado[k]).trim();
    value.kalender.start = String(value.kalender.start).trim();
    value.hitungMundur.at = String(value.hitungMundur.at).trim();
    checkAkhirTahun(value, (msg) => { throw bad('invalid_settings', msg); }, (id) => !!catK.byId.get(id));
    checkKedai((value as any).kedai, (msg) => { throw bad('invalid_settings', msg); });
    checkPesanan((value as any).pesanan, (msg) => { throw bad('invalid_settings', msg); });
    const fac = value.visit.facility;
    if (!(Number.isInteger(fac.hostCoins) && fac.hostCoins >= 0 && fac.hostCoins <= 100)) throw bad('invalid_settings', 'Kunjungan bareng › facility: tip koin tuan rumah harus bilangan bulat 0–100.');
    if (!(Number.isInteger(fac.hostMaxPerDay) && fac.hostMaxPerDay >= 0 && fac.hostMaxPerDay <= 1000)) throw bad('invalid_settings', 'Kunjungan bareng › facility: batas tip per hari harus bilangan bulat 0–1000.');
    const jp = value.jepret;
    if (!(Number.isInteger(jp.shareEventsPerDay) && jp.shareEventsPerDay >= 0 && jp.shareEventsPerDay <= 50)) throw bad('invalid_settings', 'Jepret: batas catatan bagikan per hari harus bilangan bulat 0–50.');
    await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`, [J(value)]);
    // kuis.badgeAt = target 8 lencana Si Pintar <Kategori>
    if ((before as any).kuis?.badgeAt !== value.kuis.badgeAt) {
      await db.query(`update quests set target = $1, description = regexp_replace(description, '^Jawab benar [0-9]+ soal', $2) where kind = 'badge' and event = 'kuis_benar'`, [value.kuis.badgeAt, `Jawab benar ${value.kuis.badgeAt} soal`]);
      invalidateQuests();
    }
    await bumpCatalog(db);
    const changes = diffPaths(before, value);
    await audit(db, req, 'settings_update', changes.map((c) => c.path.split('.')[0]).filter((x, i, a) => a.indexOf(x) === i).join(', ') || 'game', { changes });
    return { ok: true, value };
  });

  /* ---------------- paket Mutiara ---------------- */

  app.get('/api/admin/packages', mod, async () => ({ packages: await db.query(`select * from pearl_packages order by sort, id`) }));
  async function writePackage(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    const vals = [id, str(b.name, 'Nama', { min: 2, max: 50 }), int(Number(b.pearls), 'Jumlah Mutiara', { min: 1, max: 100000 }), int(Number(b.bonus ?? 0), 'Bonus', { min: 0, max: 100000 }),
      int(Number(b.price_idr), 'Harga (Rp)', { min: 1000, max: 10_000_000 }), bool(b.active, true), int(Number(b.sort ?? 0), 'Urutan', { min: -1000, max: 1000 })];
    if (creating) {
      if (await db.one('select 1 from pearl_packages where id = $1', [id])) throw bad('exists', 'ID paket sudah dipakai.');
      await db.query(`insert into pearl_packages (id, name, pearls, bonus, price_idr, active, sort) values ($1,$2,$3,$4,$5,$6,$7)`, vals);
    } else {
      const r = await db.one(`update pearl_packages set name=$2, pearls=$3, bonus=$4, price_idr=$5, active=$6, sort=$7 where id=$1 returning id`, vals);
      if (!r) throw notFound('Paket tidak ditemukan.');
    }
    await bumpCatalog(db);
    await audit(db, req, creating ? 'package_create' : 'package_update', id, b);
    return { ok: true };
  }
  app.post('/api/admin/packages', own, async (req: any) => writePackage(req, slug(req.body?.id), true));
  app.put('/api/admin/packages/:id', own, async (req: any) => writePackage(req, slug(req.params.id), false));
  app.delete('/api/admin/packages/:id', own, async (req: any) => {
    const id = slug(req.params.id);
    await db.query(`update pearl_packages set active = false where id = $1`, [id]);
    await bumpCatalog(db);
    await audit(db, req, 'package_deactivate', id);
    return { ok: true };
  });

  /* ---------------- pengumuman ---------------- */

  app.get('/api/admin/announcements', mod, async () => ({ announcements: await db.query(`select * from announcements order by starts_at desc`) }));
  async function writeAnn(req: any, id: number | null) {
    const b = obj(req.body, 'body');
    // tombol (opsional): tujuan dari daftar KABAR_LINKS, teks tombol bebas (kosong = label bawaan tujuannya)
    const url = oneOf(b.url ?? '', 'Tujuan tombol', KABAR_LINKS.map((l) => l[0])) || null;
    const cta = url ? str(b.cta, 'Teks tombol', { max: 24, optional: true }) || null : null;
    const startsAt = isoDate(b.starts_at, 'Mulai', true) ?? new Date(), endsAt = isoDate(b.ends_at, 'Selesai', true);
    if (endsAt && endsAt.getTime() <= startsAt.getTime()) throw bad('invalid', 'Waktu berhenti tampil harus sesudah waktu mulai.');
    const vals = [str(b.title, 'Judul', { min: 2, max: 80 }), str(b.body, 'Isi', { min: 2, max: 600 }), startsAt, endsAt, bool(b.active, true), url, cta];
    if (id === null) await db.query(`insert into announcements (title, body, starts_at, ends_at, active, url, cta) values ($1,$2,$3,$4,$5,$6,$7)`, vals);
    else if (!(await db.one(`update announcements set title=$2, body=$3, starts_at=$4, ends_at=$5, active=$6, url=$7, cta=$8 where id=$1 returning id`, [id, ...vals]))) throw notFound();
    await audit(db, req, id === null ? 'announcement_create' : 'announcement_update', String(id ?? ''), b);
    return { ok: true };
  }
  app.post('/api/admin/announcements', adm, async (req: any) => writeAnn(req, null));
  app.put('/api/admin/announcements/:id', adm, async (req: any) => writeAnn(req, int(Number(req.params.id), 'ID')));
  app.delete('/api/admin/announcements/:id', adm, async (req: any) => {
    await db.query(`delete from announcements where id = $1`, [int(Number(req.params.id), 'ID')]);
    await audit(db, req, 'announcement_delete', String(req.params.id));
    return { ok: true };
  });

  /* ---------------- pemain ---------------- */

  app.get('/api/admin/players/:id', mod, async (req: any) => {
    const id = String(req.params.id);
    if (!UUID.test(id)) throw bad('invalid', 'ID tidak valid.');
    const s = await getSettings(db);
    const user = await db.one(`select * from users where id = $1`, [id]);
    if (!user) throw notFound('Pemain tidak ditemukan.');
    const [ids, pet, wallet, ledger, inventory, rooms, payments, friends, gifts] = await Promise.all([
      db.query(`select provider, email, created_at from auth_identities where user_id = $1`, [id]),
      db.one(`select * from pets where user_id = $1`, [id]),
      db.one(`select coin, pearl from wallets where user_id = $1`, [id]),
      db.query(`select id, currency, delta, balance_after, reason, ref, created_at from wallet_ledger where user_id = $1 order by id desc limit 60`, [id]),
      db.query(`select item_id, qty from inventory where user_id = $1 and qty > 0 order by item_id`, [id]),
      db.query(`select id, room_item, name, layout, wall, floor, version, updated_at from rooms where user_id = $1 order by sort, id`, [id]),
      db.query(`select id, package_id, pearls, amount_idr, status, provider, created_at, paid_at from payments where user_id = $1 order by created_at desc limit 20`, [id]),
      db.one<{ c: number }>(`select count(*)::int c from friendships where user_id = $1`, [id]),
      db.one<{ c: number }>(`select count(*)::int c from gifts where from_id = $1`, [id]),
    ]);
    return { user, identities: ids, pet: pet ? petView(pet, s) : null, wallet, ledger, inventory, rooms, room: rooms[0], payments, friends: friends?.c ?? 0, giftsSent: gifts?.c ?? 0 };
  });

  app.post('/api/admin/players/:id/ban', mod, async (req: any) => {
    const id = String(req.params.id);
    const reason = str(req.body?.reason, 'Alasan', { min: 3, max: 200 })!;
    await db.query(`update users set banned_at = now(), ban_reason = $2 where id = $1`, [id, reason]);
    await db.query(`delete from sessions where user_id = $1`, [id]);
    await audit(db, req, 'player_ban', id, { reason });
    return { ok: true };
  });
  app.post('/api/admin/players/:id/unban', mod, async (req: any) => {
    const id = String(req.params.id);
    await db.query(`update users set banned_at = null, ban_reason = null where id = $1`, [id]);
    await audit(db, req, 'player_unban', id);
    return { ok: true };
  });
  app.post('/api/admin/players/:id/rename', mod, async (req: any) => {
    const id = String(req.params.id);
    const petName = str(req.body?.petName, 'Nama pet', { min: 2, max: 16, optional: true });
    const displayName = str(req.body?.displayName, 'Nama pemain', { min: 2, max: 24, optional: true });
    if (petName) await db.query(`update pets set name = $2 where user_id = $1`, [id, petName]);
    if (displayName) await db.query(`update users set display_name = $2 where id = $1`, [id, displayName]);
    await audit(db, req, 'player_rename', id, { petName, displayName });
    return { ok: true };
  });
  app.post('/api/admin/players/:id/wallet', adm, async (req: any) => {
    const id = String(req.params.id);
    const currency = oneOf(req.body?.currency, 'Mata uang', ['coin', 'pearl'] as const);
    const delta = int(Number(req.body?.delta), 'Jumlah', { min: -1_000_000, max: 1_000_000 });
    if (delta === 0) throw bad('invalid', 'Jumlah tidak boleh 0.');
    const reason = str(req.body?.reason, 'Alasan', { min: 3, max: 120 })!;
    const bal = await db.tx((t) => credit(t, id, currency, delta, 'admin', `${req.admin!.email}: ${reason}`));
    await audit(db, req, 'player_wallet', id, { currency, delta, reason });
    return { ok: true, balance: bal };
  });
  app.post('/api/admin/players/:id/items', adm, async (req: any) => {
    const id = String(req.params.id);
    const itemId = slug(req.body?.itemId, 'Item');
    const qty = int(Number(req.body?.qty), 'Jumlah', { min: -999, max: 999 });
    const it = await db.one<{ kind: string }>('select kind from items where id = $1', [itemId]);
    if (!it) throw notFound('Item tidak ditemukan.');
    if (it.kind === 'room') throw bad('invalid_item', 'Ruangan tidak masuk tas. Pemain membelinya di Toko Bangunan.');
    if (it.kind === 'sahabat') throw bad('invalid_item', 'Sahabat tidak masuk tas. Pemain mengadopsinya di Pondok Sahabat.');
    await db.tx((t) => addItem(t, id, itemId, qty));
    await audit(db, req, 'player_items', id, { itemId, qty });
    return { ok: true };
  });
  app.post('/api/admin/players/:id/logout', mod, async (req: any) => {
    const id = String(req.params.id);
    await db.query(`delete from sessions where user_id = $1`, [id]);
    await audit(db, req, 'player_logout', id);
    return { ok: true };
  });

  /* ---------------- pembayaran ---------------- */

  app.post('/api/admin/payments/:id/mark-paid', own, async (req: any) => {
    const id = String(req.params.id);
    const reason = str(req.body?.reason, 'Alasan', { min: 3, max: 200 })!;
    const done = await markPaid(db, id, { manual: true, by: req.admin!.email, reason });
    await audit(db, req, 'payment_mark_paid', id, { reason, done });
    return { ok: true, credited: done };
  });

  /* ---------------- ZePay (QRIS) ---------------- */

  app.get('/api/admin/zepay', adm, async () => {
    const hook = await db.one<{ value: any }>(`select value from settings where key = 'zepay_webhook'`);
    const seen = await db.one<{ value: any }>(`select value from settings where key = 'zepay_seen'`);
    const out: any = {
      active: config.paymentProvider === 'zepay',
      configured: zepayConfigured(),
      mode: zepayMode(),
      baseUrl: config.zepayBaseUrl,
      webhookUrl: zepayWebhookUrl(),
      secretSource: config.zepayWebhookSecret ? 'env' : hook?.value?.secret ? 'db' : null,
      lastEvent: seen?.value ?? null,
      expiresMinutes: config.zepayExpiresMinutes,
    };
    if (!out.configured) return out;
    const [m, eps] = await Promise.allSettled([zepay('GET', '/merchant'), zepay('GET', '/webhook-endpoints')]);
    if (m.status === 'fulfilled') {
      const v: any = m.value;
      const q = v.payment_methods?.find((x: any) => x.method === 'QRIS');
      out.merchant = { name: v.name, code: v.code, status: v.status, livemode: v.livemode, qris: q ? { enabled: !!q.enabled, channel: q.channels?.[0] ?? null } : null };
    } else out.error = zErr(m.reason);
    if (eps.status === 'fulfilled') {
      out.endpoints = ((eps.value as any).data ?? []).map((e: any) => ({
        id: e.id, url: e.url, status: e.status, events: e.events, secret_last4: e.secret_last4, ours: e.url === out.webhookUrl,
      }));
    } else out.endpointsError = zErr(eps.reason);
    return out;
  });

  /* Daftarkan URL webhook game ke ZePay; secret disimpan di database (env ZEPAY_WEBHOOK_SECRET tetap diterima). */
  app.post('/api/admin/zepay/webhook', own, async (req: any) => {
    if (!zepayConfigured()) throw bad('zepay_off', 'Isi ZEPAY_KEY_ID dan ZEPAY_SECRET di .env lalu restart server.');
    const url = zepayWebhookUrl();
    if (!url.startsWith('https://')) throw bad('zepay_url', 'PUBLIC_URL harus https:// supaya ZePay bisa mengirim webhook.');
    let ep: any, rotated = false;
    try {
      const list: any = await zepay('GET', '/webhook-endpoints');
      const found = (list.data ?? []).find((e: any) => e.url === url);
      if (found) {
        // secret lama tidak bisa dibaca lagi: rotasi supaya kita memegang secret yang baru
        ep = await zepay('POST', `/webhook-endpoints/${found.id}/rotate-secret`, { previous_secret_valid_hours: 24 }, `kb-rotate-${randomUUID()}`);
        rotated = true;
        const covers = (found.events ?? []).some((e: string) => e === '*' || e.startsWith('payment.'));
        if (found.status !== 'enabled' || !covers) {
          await zepay('PATCH', `/webhook-endpoints/${found.id}`, { status: 'enabled', ...(covers ? {} : { events: [...(found.events ?? []), 'payment.*'] }) });
        }
      } else {
        ep = await zepay('POST', '/webhook-endpoints', { url, events: ['payment.*'], description: 'BUPI' }, `kb-hook-${randomUUID()}`);
      }
    } catch (e) {
      throw bad('zepay_error', 'ZePay menolak: ' + zErr(e));
    }
    if (!ep?.secret) throw bad('zepay_error', 'ZePay tidak mengembalikan secret webhook.');
    await db.query(
      `insert into settings (key, value) values ('zepay_webhook', $1::text::jsonb) on conflict (key) do update set value = excluded.value`,
      [JSON.stringify({ endpointId: ep.id, secret: ep.secret, url, mode: zepayMode(), at: new Date().toISOString() })],
    );
    let testEvent: string | null = null;
    try { testEvent = ((await zepay('POST', `/webhook-endpoints/${ep.id}/test`)) as any)?.event_id ?? null; } catch { /* tidak wajib */ }
    await audit(db, req, 'zepay_webhook', ep.id, { url, rotated });
    return { ok: true, endpointId: ep.id, rotated, testEvent };
  });

  app.post('/api/admin/zepay/test', adm, async (req: any) => {
    const hook = await db.one<{ value: any }>(`select value from settings where key = 'zepay_webhook'`);
    let id: string | undefined = hook?.value?.endpointId;
    try {
      if (!id) id = ((await zepay('GET', '/webhook-endpoints')) as any).data?.find((e: any) => e.url === zepayWebhookUrl())?.id;
      if (!id) throw bad('zepay_hook', 'Webhook belum didaftarkan.');
      const r: any = await zepay('POST', `/webhook-endpoints/${id}/test`);
      await audit(db, req, 'zepay_webhook_test', id);
      return { ok: true, eventId: r?.event_id ?? null };
    } catch (e) {
      if (e instanceof HttpError) throw e;
      throw bad('zepay_error', 'ZePay menolak: ' + zErr(e));
    }
  });

  app.post('/api/admin/payments/:id/sync', adm, async (req: any) => {
    const id = String(req.params.id);
    if (!UUID.test(id)) throw bad('invalid', 'Pembayaran tidak valid.');
    let result: string | null;
    try { result = await syncZepay(db, id, req.log); } catch (e) { throw bad('zepay_error', 'Cek status gagal: ' + zErr(e)); }
    if (result === null) throw bad('not_zepay', 'Hanya pembayaran QRIS (ZePay) yang bisa dicek ke gateway.');
    await audit(db, req, 'payment_sync', id, { result });
    return { ok: true, result };
  });

  /* Mode uji (kunci zpk_test_…): tiru hasil pembayaran dari ZePay. */
  app.post('/api/admin/payments/:id/simulate', own, async (req: any) => {
    if (zepayMode() !== 'test') throw forbidden('Simulasi hanya bisa dengan kunci uji ZePay (zpk_test_…).');
    const id = String(req.params.id);
    if (!UUID.test(id)) throw bad('invalid', 'Pembayaran tidak valid.');
    const status = oneOf(req.body?.status ?? 'SUCCESS', 'Status', ['SUCCESS', 'FAILED', 'EXPIRED'] as const);
    const p = await db.one<{ id: string; amount_idr: number; provider: string; provider_ref: string | null }>(
      `select id, amount_idr, provider, provider_ref from payments where id = $1`,
      [id],
    );
    if (!p || p.provider !== 'zepay' || !p.provider_ref) throw bad('not_zepay', 'Hanya pembayaran QRIS (ZePay) yang bisa disimulasikan.');
    let zp: ZePayment;
    try { zp = await zepay<ZePayment>('POST', `/payments/${encodeURIComponent(p.provider_ref)}/simulate`, { status }); }
    catch (e) { throw bad('zepay_error', 'Simulasi gagal: ' + zErr(e)); }
    const result = await applyZepay(db, p, zp, { source: 'simulate', payment: pick(zp) }, req.log);
    await audit(db, req, 'payment_simulate', id, { status, result });
    return { ok: true, result };
  });

  /* ---------------- moderasi kata ---------------- */

  app.post('/api/admin/players/:id/unmute', mod, async (req: any) => {
    const id = String(req.params.id);
    if (!UUID.test(id)) throw bad('invalid', 'ID tidak valid.');
    await db.query(`update users set chat_muted_until = null where id = $1`, [id]);
    forgetMute(id);
    await audit(db, req, 'player_unmute', id, {});
    return { ok: true };
  });
  app.post('/api/admin/reports/:id/handle', mod, async (req: any) => {
    const id = int(Number(req.params.id), 'Laporan', { min: 1 });
    const r = await db.one(`update reports set handled_at = now(), handled_by = $2 where id = $1 and handled_at is null returning target_id`, [id, req.admin!.email]);
    if (!r) throw notFound('Laporan tidak ditemukan atau sudah ditangani.');
    await audit(db, req, 'report_handle', String(id), {});
    return { ok: true };
  });
  app.get('/api/admin/banned-words', mod, async () => ({ words: (await db.query<{ word: string }>(`select word from banned_words order by word`)).map((r) => r.word) }));
  app.post('/api/admin/banned-words', mod, async (req: any) => {
    const w = str(req.body?.word, 'Kata', { min: 2, max: 40 })!.toLowerCase();
    await db.query(`insert into banned_words (word) values ($1) on conflict do nothing`, [w]);
    invalidateBanned();
    await audit(db, req, 'banned_add', w);
    return { ok: true };
  });
  app.delete('/api/admin/banned-words/:word', mod, async (req: any) => {
    const w = String(req.params.word).toLowerCase();
    await db.query(`delete from banned_words where word = $1`, [w]);
    invalidateBanned();
    await audit(db, req, 'banned_remove', w);
    return { ok: true };
  });

  /* ---------------- audit & admin ---------------- */


  app.get('/api/admin/admins', own, async () => ({ admins: await db.query(`select id, email, name, role, created_at, last_login_at from admins order by created_at`) }));
  app.post('/api/admin/admins', own, async (req: any) => {
    const mail = vEmail(req.body?.email);
    const role = oneOf(req.body?.role, 'Peran', ['owner', 'admin', 'moderator'] as const);
    const pw = str(req.body?.password, 'Password', { min: 10, max: 200 })!;
    if (await db.one('select 1 from admins where email = $1', [mail])) throw bad('exists', 'Email admin sudah terdaftar.');
    await db.query(`insert into admins (email, name, password_hash, role) values ($1,$2,$3,$4)`, [mail, str(req.body?.name, 'Nama', { max: 60, optional: true }) ?? '', await hashPassword(pw), role]);
    await audit(db, req, 'admin_create', mail, { role });
    return { ok: true };
  });
  app.put('/api/admin/admins/:id', own, async (req: any) => {
    const id = String(req.params.id);
    const role = oneOf(req.body?.role, 'Peran', ['owner', 'admin', 'moderator'] as const);
    if (id === req.admin!.id && role !== 'owner') throw bad('self', 'Kamu tidak bisa menurunkan peranmu sendiri.');
    await db.query(`update admins set role = $2, name = coalesce($3, name) where id = $1`, [id, role, str(req.body?.name, 'Nama', { max: 60, optional: true }) ?? null]);
    if (req.body?.password) await db.query(`update admins set password_hash = $2 where id = $1`, [id, await hashPassword(str(req.body.password, 'Password', { min: 10, max: 200 })!)]);
    await audit(db, req, 'admin_update', id, { role });
    return { ok: true };
  });
  app.delete('/api/admin/admins/:id', own, async (req: any) => {
    const id = String(req.params.id);
    if (id === req.admin!.id) throw bad('self', 'Kamu tidak bisa menghapus akunmu sendiri.');
    await db.query(`delete from admins where id = $1`, [id]);
    await audit(db, req, 'admin_delete', id);
    return { ok: true };
  });

  /* ---------------- tugas ---------------- */

  app.get('/api/admin/quests', mod, async () => ({
    quests: await db.query(
      `select q.*, (select count(*)::int from quest_progress p where p.quest_id = q.id and p.claimed_at is not null) as claimed_total
         from quests q order by q.kind desc, q.sort, q.id`,
    ),
    events: QUEST_EVENTS,
    links: QUEST_LINKS,
  }));
  async function writeQuest(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    const event = oneOf(b.event, 'Peristiwa', Object.keys(QUEST_EVENTS));
    const filter: Record<string, string> = {};
    for (const [k, v] of Object.entries(obj(b.filter, 'Filter'))) {
      if (!/^[a-zA-Z]{1,20}$/.test(k) || v === '' || v === null || typeof v === 'object') throw bad('invalid_filter', 'Filter harus berupa pasangan nama: nilai sederhana.');
      filter[k] = String(v).slice(0, 48);
    }
    const vals = [
      id, oneOf(b.kind, 'Jenis', ['starter', 'daily', 'badge'] as const), str(b.title, 'Judul', { min: 2, max: 50 }), str(b.description, 'Deskripsi', { max: 160, optional: true }) ?? '',
      event, J(filter), int(Number(b.target), 'Target', { min: 1, max: 1000 }),
      int(Number(b.reward_coin ?? 0), 'Hadiah koin', { min: 0, max: 100000 }), int(Number(b.reward_pearl ?? 0), 'Hadiah Mutiara', { min: 0, max: 1000 }), int(Number(b.reward_xp ?? 0), 'Hadiah XP', { min: 0, max: 10000 }),
      oneOf(b.url ?? '/', 'Tujuan', QUEST_LINKS.map((l) => l[0])), int(Number(b.sort ?? 0), 'Urutan', { min: -10000, max: 10000 }), bool(b.active, true),
    ];
    if (creating) {
      if (await db.one('select 1 from quests where id = $1', [id])) throw bad('exists', 'ID tugas sudah dipakai.');
      await db.query(`insert into quests (id, kind, title, description, event, filter, target, reward_coin, reward_pearl, reward_xp, url, sort, active) values ($1,$2,$3,$4,$5,$6::text::jsonb,$7,$8,$9,$10,$11,$12,$13)`, vals);
    } else {
      const r = await db.one(`update quests set kind=$2, title=$3, description=$4, event=$5, filter=$6::text::jsonb, target=$7, reward_coin=$8, reward_pearl=$9, reward_xp=$10, url=$11, sort=$12, active=$13 where id=$1 returning id`, vals);
      if (!r) throw notFound('Tugas tidak ditemukan.');
    }
    invalidateQuests();
    await audit(db, req, creating ? 'quest_create' : 'quest_update', id, b);
    return { ok: true };
  }
  app.post('/api/admin/quests', adm, async (req: any) => writeQuest(req, slug(req.body?.id), true));
  app.put('/api/admin/quests/:id', adm, async (req: any) => writeQuest(req, slug(req.params.id), false));
  app.delete('/api/admin/quests/:id', adm, async (req: any) => {
    const id = slug(req.params.id);
    await db.query(`update quests set active = false where id = $1`, [id]);
    invalidateQuests();
    await audit(db, req, 'quest_deactivate', id);
    return { ok: true, message: 'Tugas dinonaktifkan (riwayat progres pemain tetap tersimpan).' };
  });

  /* ---------------- aktivitas di rumah ---------------- */

  app.get('/api/admin/activities', mod, async () => ({
    activities: await db.query(`select * from activities order by sort, id`),
    anims: Object.fromEntries(Object.entries(ACTIVITY_ANIMS).map(([k, v]) => [k, v.label])),
    spots: ACTIVITY_SPOTS,
  }));
  async function writeActivity(req: any, id: string, creating: boolean) {
    const b = obj(req.body, 'body');
    if (!Array.isArray(b.targets) || !b.targets.length) throw bad('invalid_targets', 'Pilih minimal satu mebel/bagian ruangan.');
    const targets = [...new Set(b.targets.map((x: unknown) => String(x)))] as string[];
    for (const t of targets) {
      const [kind, key] = t.split(':');
      if (!key || !/^[a-z0-9-]{1,48}$/.test(key)) throw bad('invalid_targets', `Target tidak valid: ${t}`);
      if (kind === 'spot' && !(key in ACTIVITY_SPOTS)) throw bad('invalid_targets', `Bagian ruangan tidak dikenal: ${key}`);
      if (kind === 'item' && !(await db.one(`select 1 from items where id = $1 and kind = 'furniture'`, [key]))) throw bad('invalid_targets', `Mebel tidak ditemukan: ${key}`);
      if (!['spot', 'item', 'art'].includes(kind)) throw bad('invalid_targets', `Target tidak valid: ${t}`);
    }
    const e = obj(b.effects, 'Efek');
    const effects: Record<string, number> = {};
    for (const k of ACTIVITY_EFFECTS) if (e[k] !== undefined && e[k] !== '' && Number(e[k]) !== 0) effects[k] = int(Math.round(Number(e[k])), `Efek ${k}`, { min: -100, max: 100 });
    const reward = b.reward_item ? slug(b.reward_item, 'Hadiah barang') : null;
    if (reward && !(await db.one('select 1 from items where id = $1', [reward]))) throw bad('invalid_reward', 'Hadiah barang tidak ditemukan.');
    const vals = [
      id, str(b.name, 'Nama', { min: 2, max: 30 }), str(b.description, 'Deskripsi', { max: 160, optional: true }) ?? '', J(targets),
      oneOf(b.anim, 'Animasi', Object.keys(ACTIVITY_ANIMS)), J(effects),
      int(Number(b.xp ?? 0), 'XP', { min: 0, max: 1000 }), int(Number(b.coins ?? 0), 'Koin', { min: 0, max: 10000 }), reward,
      int(Number(b.cooldown_sec ?? 0), 'Jeda', { min: 0, max: 7 * 86400 }), int(Number(b.daily_limit ?? 0), 'Batas harian', { min: 0, max: 1000 }),
      int(Number(b.min_level ?? 1), 'Level minimal', { min: 1, max: 999 }), str(b.message, 'Pesan', { max: 120, optional: true }) ?? '',
      bool(b.active, true), int(Number(b.sort ?? 0), 'Urutan', { min: -10000, max: 10000 }),
    ];
    if (creating) {
      if (await db.one('select 1 from activities where id = $1', [id])) throw bad('exists', 'ID aktivitas sudah dipakai.');
      await db.query(`insert into activities (id, name, description, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, min_level, message, active, sort)
        values ($1,$2,$3,$4::text::jsonb,$5,$6::text::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15)`, vals);
    } else {
      const r = await db.one(`update activities set name=$2, description=$3, targets=$4::text::jsonb, anim=$5, effects=$6::text::jsonb, xp=$7, coins=$8, reward_item=$9,
        cooldown_sec=$10, daily_limit=$11, min_level=$12, message=$13, active=$14, sort=$15 where id=$1 returning id`, vals);
      if (!r) throw notFound('Aktivitas tidak ditemukan.');
    }
    await bumpCatalog(db);
    await audit(db, req, creating ? 'activity_create' : 'activity_update', id, b);
    return { ok: true };
  }
  app.post('/api/admin/activities', adm, async (req: any) => writeActivity(req, slug(req.body?.id), true));
  app.put('/api/admin/activities/:id', adm, async (req: any) => writeActivity(req, slug(req.params.id), false));
  app.delete('/api/admin/activities/:id', adm, async (req: any) => {
    const id = slug(req.params.id);
    await db.query(`delete from activities where id = $1`, [id]);
    await bumpCatalog(db);
    await audit(db, req, 'activity_delete', id);
    return { ok: true };
  });

  app.post('/api/admin/cache/clear', adm, async (req) => {
    invalidateCaches();
    invalidateQuests();
    await bumpCatalog(db);
    await audit(db, req, 'cache_clear');
    return { ok: true };
  });
  void forbidden;
}
