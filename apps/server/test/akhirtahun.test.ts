// Event akhir tahun (paket konten 26): Kado di Bawah Pohon (belum bisa dibuka sebelum waktunya, satu kado per teman,
// batas harian, isi rahasia sampai dibuka, dihitung "kirim hadiah"), Kalender Kado (hanya kotak hari ini, satu kotak
// per hari walau diminta bersamaan, hadiah besar hari ke-7 & ke-12), Hitung Mundur Tahun Baru (lencana hanya untuk yang
// hadir di alun-alun saat detik pergantian, dicek server), pilihan dekorasi event yang tetap (deterministik), benda event
// alun-alun tidak menutupi petak bermain, validasi admin, dan isi paket (barang, event, lencana).
// Semua tanggal datang dari pengaturan; jam modul diganti lewat setAkhirClock (seperti setKuisClock).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { invalidateCaches } = await import('../src/lib/core');
const { setAkhirClock } = await import('../src/lib/akhirtahun');
const { resetSquares, resetSquareActGap, hitungMundurTick } = await import('../src/routes/square');
const { seedPackV26, AKHIR_ITEMS } = await import('../src/db/seed-akhirtahun');
const {
  DEFAULT_SETTINGS, EVENT_TEMPLATES, ALUN_ITEMS, ALUN_LAYOUT, SQUARE_ACTS, SQUARE_EVENT_SNACKS, alunEventItems, houseIso, occupied,
  pickDecorEvent, PARADE_ROUTE, wibMs, wibLabel, wibJam, kadoWindow, kalenderToday, kalenderReward, hitungPhase, checkAkhirTahun,
  eventDropSVG, kadoSVG, kalenderBoxSVG, natalTreeSVG, houseYardSVG, houseLayout, renderMap,
} = await import('@kb/shared');

let app: any;
let db: any;
before(async () => {
  ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false }));
  // tanpa event berpengali koin supaya angka hadiah pasti
  await db.query(`update events set active = false`);
  invalidateCaches();
});
after(async () => { setAkhirClock(() => Date.now()); await app?.close(); });
let now = wibMs('2026-12-21 10:00');
setAkhirClock(() => now);
const at = (s: string) => { now = wibMs(s); };

function client() {
  let cookie = '';
  const call = async (method: string, url: string, body?: unknown) => {
    const res = await app.inject({ method, url, payload: body as any, headers: cookie ? { cookie } : {} });
    const set = res.headers['set-cookie'];
    if (set) {
      const jar = new Map(cookie ? cookie.split('; ').map((c: string) => c.split('=') as [string, string]) : []);
      for (const c of Array.isArray(set) ? set : [set]) { const [kv] = c.split(';'); const [k, v] = kv.split('='); if (v) jar.set(k, v); else jar.delete(k); }
      cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    }
    return { status: res.statusCode, body: res.body ? (() => { try { return JSON.parse(res.body); } catch { return res.body; } })() : null };
  };
  return { call, get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}) };
}
type P = { c: ReturnType<typeof client>; id: string; code: string; name: string };
async function player(name: string): Promise<P> {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  return { c, id: p.body.state.user.id as string, code: p.body.state.user.friend_code, name };
}
async function owner() {
  const c = client();
  assert.equal((await c.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  return c;
}
/** ubah satu bagian pengaturan (kado / kalender / hitungMundur) langsung di database */
async function setSec(sec: 'kado' | 'kalender' | 'hitungMundur', patch: Record<string, unknown>) {
  const row = await db.one(`select value from settings where key = 'game'`);
  const v = row?.value ?? {};
  v[sec] = { ...structuredClone((DEFAULT_SETTINGS as any)[sec]), ...patch };
  await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(v)]);
  invalidateCaches();
}
const give = async (p: P, item: string, qty = 3) =>
  db.query(`insert into inventory (user_id, item_id, qty) values ($1,$2,$3) on conflict (user_id, item_id) do update set qty = inventory.qty + excluded.qty`, [p.id, item, qty]);
const qtyOf = async (p: P, item: string) => Number((await db.one(`select qty from inventory where user_id = $1 and item_id = $2`, [p.id, item]))?.qty ?? 0);
const coins = async (p: P) => (await db.one(`select coin from wallets where user_id = $1`, [p.id])).coin as number;
const pearls = async (p: P) => (await db.one(`select pearl from wallets where user_id = $1`, [p.id])).pearl as number;
const FOOD = 'toples-nastar';

/* ---------------- fungsi murni ---------------- */

test('tanggal WIB dari pengaturan: format, tanggal mustahil ditolak, label Indonesia', () => {
  assert.equal(wibMs('2026-12-25 06:00'), Date.UTC(2026, 11, 24, 23, 0));
  assert.equal(wibMs('2026-12-20'), Date.UTC(2026, 11, 19, 17, 0));
  for (const bad of ['2026-02-31 10:00', '2026-13-01', '25-12-2026', '', null, '2026-12-25 24:00']) assert.ok(Number.isNaN(wibMs(bad)), String(bad));
  assert.equal(wibLabel(wibMs('2026-12-25 06:00')), '25 Des, 06.00');
  assert.equal(wibJam(wibMs('2026-12-31 23:55')), '23.55');
  const w = kadoWindow(DEFAULT_SETTINGS.kado, wibMs('2026-12-24 23:00'));
  assert.deepEqual([w.on, w.canPlace, w.canOpen, w.season], [true, true, false, '2026']);
  const w2 = kadoWindow(DEFAULT_SETTINGS.kado, wibMs('2026-12-25 06:00'));
  assert.deepEqual([w2.canPlace, w2.canOpen], [false, true], 'tepat 25 Des 06.00: menaruh ditutup, membuka dimulai');
  assert.equal(kadoWindow(DEFAULT_SETTINGS.kado, wibMs('2026-12-19 23:59')).canPlace, false);
});

test('Kalender Kado: 12 kotak 20–31 Des, kotak hari ini menurut tanggal WIB, hari ke-7 & ke-12 lebih besar', () => {
  const k = DEFAULT_SETTINGS.kalender;
  assert.equal(k.rewards.length, 12);
  assert.equal(kalenderToday(k, wibMs('2026-12-19 23:59')).box, 0);
  assert.equal(kalenderToday(k, wibMs('2026-12-20 00:00')).box, 1);
  // 21 Des 00.30 WIB masih 20 Des di UTC: tetap kotak ke-2
  assert.equal(kalenderToday(k, wibMs('2026-12-21 00:30')).box, 2);
  assert.equal(kalenderToday(k, wibMs('2026-12-31 23:59')).box, 12);
  assert.equal(kalenderToday(k, wibMs('2027-01-01 00:00')).box, 0);
  assert.equal(kalenderToday(k, wibMs('2027-01-01 00:00')).after, true);
  const r = (b: number) => kalenderReward(k, b);
  const plain = Math.max(...[1, 2, 3, 4, 5, 6, 8, 9, 10, 11].map((b) => r(b).coin));
  assert.ok(r(7).coin > plain && r(7).items.length > 0, 'hari ke-7 lebih besar & ada barang');
  assert.ok(r(12).coin > r(7).coin);
  assert.equal(r(12).pearl, 2, 'hari ke-12: 2 Mutiara');
  assert.deepEqual(r(12).items, [{ item: 'toples-nastar', qty: 3 }]);
});

test('Hitung Mundur: fase nanti → hitung (5 mnt) → pesta (5 mnt) → selesai, dari pengaturan', () => {
  const h = DEFAULT_SETTINGS.hitungMundur;
  assert.equal(h.tahun, 2027);
  assert.equal(hitungPhase(h, wibMs('2026-12-31 23:54')).phase, 'nanti');
  assert.equal(hitungPhase(h, wibMs('2026-12-31 23:55')).phase, 'hitung');
  assert.equal(hitungPhase(h, wibMs('2027-01-01 00:00')).phase, 'pesta');
  assert.equal(hitungPhase(h, wibMs('2027-01-01 00:05')).phase, 'selesai');
  assert.equal(hitungPhase({ ...h, on: false }, wibMs('2027-01-01 00:00')).phase, 'off');
  assert.equal(hitungPhase({ ...h, at: '2026-06-01 20:00' }, wibMs('2026-06-01 19:57')).phase, 'hitung', 'waktu bisa diatur');
});

test('dekorasi event: pilihan tetap apa pun urutan datanya (mulai paling akhir, lalu id terkecil)', () => {
  const evs = [
    { id: 'tahunbaru-2026', decor: 'kembangapi', starts_at: '2026-12-28T00:00:00+07:00' },
    { id: 'natal-2026', decor: 'natal', starts_at: '2026-12-20T00:00:00+07:00' },
    { id: 'promo', decor: '', starts_at: '2026-12-30T00:00:00+07:00' },
    { id: 'b-sama', decor: 'hujan', starts_at: '2026-12-28T00:00:00+07:00' },
  ];
  const seen = new Set<string>();
  for (let k = 0; k < 24; k++) {
    const arr = [...evs];
    for (let i = arr.length - 1; i > 0; i--) { const j = (k * 7 + i * 3) % (i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    seen.add(pickDecorEvent(arr)!.id);
  }
  assert.deepEqual([...seen], ['b-sama'], 'mulai sama: id terkecil; event tanpa dekorasi dilewati');
  assert.equal(pickDecorEvent(evs.filter((e) => e.id !== 'b-sama'))!.decor, 'kembangapi');
  assert.equal(pickDecorEvent([]), null);
});

test('gambar: kado, kalender, cemara, salju di peta, cemara & kado di pekarangan', () => {
  assert.match(eventDropSVG('natal'), /#D64545/, 'benda event Natal = kotak kado');
  for (let i = 0; i < 6; i++) assert.match(kadoSVG(i), /^<svg[^>]+viewBox/);
  for (const st of ['open', 'today', 'missed', 'locked'] as const) assert.match(kalenderBoxSVG(7, st, true), /<svg/);
  assert.match(natalTreeSVG(3), /kb-kelip/);
  assert.match(renderMap([], 'natal'), /kb-salju/);
  assert.doesNotMatch(renderMap([], ''), /kb-salju/);
  const plan = houseLayout([{ id: 'r', size: 6 } as any], () => undefined as any);
  const plain = houseYardSVG(plan, false), xmas = houseYardSVG(plan, false, { tree: true, kado: 3 });
  assert.notEqual(plain, xmas);
  assert.match(xmas, /kb-kelip/);
  // tidak ada sosok bertopi merah atau hidung merah menyala; hanya gambar SVG
  for (const s of [xmas, natalTreeSVG(9), renderMap([], 'natal')]) assert.doesNotMatch(s, /<image|<script|href=/);
});

test('benda event alun-alun: cemara (Natal) & gerobak jagung (Tahun Baru) tidak menutupi petak bermain', () => {
  const ev = alunEventItems(['natal', 'kembangapi']);
  const items: any = { ...ALUN_ITEMS, ...ev };
  assert.equal(items['alun-airmancur'].art.key, 'cemaraalun');
  assert.equal(items['alun-jagung'].art.key, 'gerobakjagung');
  assert.equal((ALUN_ITEMS as any)['alun-jagung'].data.flat, true, 'tanpa event: gerobak jagung tidak ada (datar, tanpa petak)');
  assert.equal(occupied(ALUN_LAYOUT, ALUN_ITEMS).has('18,15'), false);
  // gerobak jagung (2×1 di 18,15) tidak menimpa benda lain, jalan, atau rute arak-arakan
  const jg = ALUN_LAYOUT.find((p) => p.i === 'alun-jagung')!;
  assert.deepEqual([jg.x, jg.y], [18, 15]);
  const others = occupied(ALUN_LAYOUT.filter((p) => p !== jg), items);
  for (const k of ['18,15', '19,15']) assert.ok(!others.has(k), `petak ${k} kosong`);
  for (const p of ALUN_LAYOUT) if (p.i.startsWith('alun-jalan')) { const [w, d] = p.i.split('-').pop()!.split('x').map(Number); assert.ok(!(jg.y >= p.y && jg.y < p.y + d && jg.x + 1 >= p.x && jg.x < p.x + w), `bukan di jalan ${p.x},${p.y}`); }
  for (const [, y] of PARADE_ROUTE) assert.notEqual(Math.floor(y), jg.y, 'bukan di rute arak-arakan');
  assert.ok(SQUARE_ACTS.cemaraalun?.length && SQUARE_ACTS.gerobakjagung?.length);
  assert.ok(SQUARE_EVENT_SNACKS['alun-jagung']);
  // ukuran gambar pada skala 1 (getBBox di Chromium, cara ukur sama dengan alun.test.ts): l / r dari pusat tapak, h di atas sudut depan
  const M: Record<string, { l: number; r: number; h: number }> = {
    cemaraalun: { l: -62, r: 63, h: 233 }, gerobakjagung: { l: -46, r: 41, h: 128 },
    // benda tinggi lama (alun.test.ts) yang bisa menutupi gerobak jagung
    bianglala: { l: -122, r: 122, h: 333 }, ondel: { l: -58, r: 61, h: 303 }, panggung: { l: -102, r: 105, h: 276 }, posronda: { l: -85, r: 85, h: 232 },
    komidi: { l: -102, r: 102, h: 225 }, layartancap: { l: -88, r: 50, h: 225 }, halte: { l: -65, r: 65, h: 217 }, beringin: { l: -72, r: 72, h: 213 }, gapura: { l: -70, r: 69, h: 212 },
  };
  const CANOPY = new Set(['beringin', 'pohon', 'cemaraalun']);
  const hits: string[] = [];
  for (const t of ALUN_LAYOUT) {
    const ti: any = items[t.i], m = M[ti?.art?.key];
    if (!m || ti.data.flat || m.h < 200) continue;
    const [cx] = houseIso(t.x + ti.data.w / 2, t.y + ti.data.d / 2), [, base] = houseIso(t.x + ti.data.w, t.y + ti.data.d);
    const depth = t.x + ti.data.w / 2 + t.y + ti.data.d / 2;
    for (const p of ALUN_LAYOUT) {
      const it: any = items[p.i], key = it?.art?.key;
      if (p === t || !key || !SQUARE_ACTS[key]) continue;
      // hanya pasangan yang melibatkan benda event
      if (!ev[t.i] && !ev[p.i]) continue;
      if (CANOPY.has(ti.art.key) && !it.data.flat) continue;
      for (let a = 0; a < (it.data.w ?? 1); a++) for (let b = 0; b < (it.data.d ?? 1); b++) {
        const [x, y] = houseIso(p.x + a + 0.5, p.y + b + 0.5);
        const covered = x - cx > m.l && x - cx < m.r && y < base && y > base - m.h && p.x + a + 0.5 + p.y + b + 0.5 < depth;
        if (covered) hits.push(`${t.i} menutupi ${p.i} petak ${p.x + a},${p.y + b}`);
      }
    }
  }
  assert.deepEqual(hits, []);
});

test('pengaturan bawaan & validasi admin (tanggal, batas, hadiah)', async () => {
  const s = DEFAULT_SETTINGS;
  assert.deepEqual(s.kado, { on: true, from: '2026-12-20 00:00', until: '2026-12-25 06:00', openAt: '2026-12-25 06:00', perPair: 1, perDay: 5 });
  assert.equal(s.kalender.start, '2026-12-20');
  assert.equal(s.hitungMundur.at, '2027-01-01 00:00');
  const errs: string[] = [];
  checkAkhirTahun(s, (m) => errs.push(m), () => true);
  assert.deepEqual(errs, []);
  const adm = await owner();
  const cur = (await adm.get('/api/admin/settings')).body.value;
  const put = (v: any) => adm.call('PUT', '/api/admin/settings', { value: v });
  assert.equal((await put({ ...cur, kado: { ...cur.kado, openAt: '25-12-2026' } })).status, 400);
  assert.equal((await put({ ...cur, kado: { ...cur.kado, until: '2026-12-19 00:00' } })).status, 400);
  assert.equal((await put({ ...cur, kado: { ...cur.kado, perPair: 0 } })).status, 400);
  assert.equal((await put({ ...cur, kalender: { ...cur.kalender, items: ['7 barang-tidak-ada 1'] } })).status, 400);
  assert.equal((await put({ ...cur, kalender: { ...cur.kalender, items: ['14 toples-nastar 1'] } })).status, 400, 'hari di luar kalender');
  assert.equal((await put({ ...cur, kalender: { ...cur.kalender, rewards: [{ coin: 10, xp: 1, pearl: 99 }] } })).status, 400);
  assert.equal((await put({ ...cur, hitungMundur: { ...cur.hitungMundur, beforeMin: 0 } })).status, 400);
  const ok = await put({ ...cur, kado: { ...cur.kado, openAt: ' 2026-12-25 07:30 ', perDay: 3 }, hitungMundur: { ...cur.hitungMundur, at: '2027-01-01 00:01' } });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.value.kado.openAt, '2026-12-25 07:30');
  assert.equal(ok.body.value.kado.perDay, 3);
  // katalog publik membawa tanggal untuk HP
  const pub = await client().get('/api/catalog');
  assert.equal(pub.body.settings?.kado?.openAt, '2026-12-25 07:30');
  assert.equal(pub.body.settings?.hitungMundur?.at, '2027-01-01 00:01');
  await put(cur);
});

/* ---------------- Kado di Bawah Pohon ---------------- */

test('Kado di Bawah Pohon: hanya teman, satu kado per teman, isi rahasia, tidak bisa dibuka sebelum waktunya', async () => {
  await setSec('kado', {});
  at('2026-12-21 10:00');
  const a = await player('Ayu'), b = await player('Bima'), c = await player('Citra');
  await b.c.post('/api/friends', { code: a.code });
  await give(a, FOOD); await give(c, FOOD);
  // bukan teman
  assert.equal((await c.c.post('/api/kado', { to: b.id, itemId: FOOD })).status, 403);
  // wallpaper / lantai tidak bisa
  const wp = (await db.one(`select id from items where kind = 'wallpaper' and active limit 1`))?.id;
  if (wp) { await give(a, wp, 1); assert.equal((await a.c.post('/api/kado', { to: b.id, itemId: wp })).body.error.code, 'invalid_item'); }
  const before = await a.c.get(`/api/kado/for/${b.id}`);
  assert.deepEqual([before.body.canPlace, before.body.friend, before.body.placed, before.body.under], [true, true, 0, 0]);
  const r = await a.c.post('/api/kado', { to: b.id, itemId: FOOD, message: 'Selamat Natal, Bima!' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(await qtyOf(a, FOOD), 2, 'barang keluar dari tas pengirim');
  // dihitung sebagai kirim hadiah (poin event & tugas)
  assert.ok(await db.one(`select 1 from analytics_events where user_id = $1 and name = 'gift_sent' and props->>'kado' = 'true'`, [a.id]));
  // satu kado per teman per musim
  const again = await a.c.post('/api/kado', { to: b.id, itemId: FOOD });
  assert.equal(again.status, 400); assert.equal(again.body.error.code, 'kado_pair');
  assert.equal(await qtyOf(a, FOOD), 2, 'kado yang ditolak tidak mengambil barang');
  // bersamaan: tetap satu
  const d = await player('Dewi');
  await d.c.post('/api/friends', { code: a.code });
  const both = await Promise.all([a.c.post('/api/kado', { to: d.id, itemId: FOOD }), a.c.post('/api/kado', { to: d.id, itemId: FOOD })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  assert.equal(Number((await db.one(`select count(*)::int c from gifts where kind = 'kado' and from_id = $1 and to_id = $2`, [a.id, d.id])).c), 1);
  // penerima: jumlah & pengirim terlihat, isinya belum
  const mine = await b.c.get('/api/kado');
  assert.equal(mine.body.kado.length, 1);
  assert.equal(mine.body.kado[0].from, 'Ayu');
  assert.equal(mine.body.kado[0].openable, false);
  assert.equal(mine.body.kado[0].itemId, undefined, 'isi kado rahasia');
  assert.equal(mine.body.kado[0].message, undefined);
  const st = await b.c.get('/api/me');
  assert.equal(st.body.akhir.kado.unopened, 1);
  assert.equal(st.body.akhir.kado.openable, 0);
  // tidak muncul di kotak hadiah biasa
  assert.equal(((await b.c.get('/api/gifts')).body.gifts ?? []).length, 0);
  // belum waktunya
  const id = mine.body.kado[0].id;
  at('2026-12-25 05:59');
  const early = await b.c.post(`/api/kado/${id}/open`);
  assert.equal(early.status, 400); assert.equal(early.body.error.code, 'not_yet');
  // waktu menaruh juga sudah hampir habis; sesudah 06.00 ditutup
  at('2026-12-25 06:00');
  assert.equal((await c.c.post('/api/kado', { to: a.id, itemId: FOOD })).status, 403, 'tetap hanya teman');
  await a.c.post('/api/friends', { code: c.code });
  const late = await c.c.post('/api/kado', { to: a.id, itemId: FOOD });
  assert.equal(late.status, 400); assert.equal(late.body.error.code, 'closed');
  // dibuka oleh orang lain: tidak bisa
  assert.equal((await a.c.post(`/api/kado/${id}/open`)).status, 400);
  const b0 = await qtyOf(b, FOOD);
  const open = await b.c.post(`/api/kado/${id}/open`);
  assert.equal(open.status, 200, JSON.stringify(open.body));
  assert.deepEqual([open.body.itemId, open.body.from, open.body.message], [FOOD, 'Ayu', 'Selamat Natal, Bima!']);
  assert.equal(await qtyOf(b, FOOD), b0 + 1);
  assert.equal((await b.c.post(`/api/kado/${id}/open`)).body.error.code, 'opened', 'sekali saja');
  const after = await b.c.get('/api/kado');
  assert.equal(after.body.kado[0].opened, true); assert.equal(after.body.kado[0].itemId, FOOD);
  assert.equal((await b.c.get('/api/me')).body.akhir.kado.unopened, 0);
});

test('Kado di Bawah Pohon: batas per hari & waktu buka dari pengaturan', async () => {
  await setSec('kado', { perDay: 2, perPair: 1, openAt: '2026-12-24 18:00' });
  at('2026-12-22 09:00');
  const a = await player('Eka'), fr = await Promise.all(['Fani', 'Gilang', 'Hadi'].map(player));
  for (const f of fr) await f.c.post('/api/friends', { code: a.code });
  await give(a, FOOD, 10);
  assert.equal((await a.c.post('/api/kado', { to: fr[0].id, itemId: FOOD })).status, 200);
  assert.equal((await a.c.post('/api/kado', { to: fr[1].id, itemId: FOOD })).status, 200);
  const third = await a.c.post('/api/kado', { to: fr[2].id, itemId: FOOD });
  assert.equal(third.status, 400); assert.equal(third.body.error.code, 'daily_limit');
  assert.equal((await a.c.get(`/api/kado/for/${fr[2].id}`)).body.usedToday, 2);
  at('2026-12-23 09:00');
  assert.equal((await a.c.post('/api/kado', { to: fr[2].id, itemId: FOOD })).status, 200, 'besok boleh lagi');
  // waktu buka diatur admin: 24 Des 18.00
  const id = (await fr[0].c.get('/api/kado')).body.kado[0].id;
  at('2026-12-24 17:59');
  assert.equal((await fr[0].c.post(`/api/kado/${id}/open`)).body.error.code, 'not_yet');
  at('2026-12-24 18:00');
  assert.equal((await fr[0].c.post(`/api/kado/${id}/open`)).status, 200);
  // dimatikan admin
  await setSec('kado', { on: false });
  assert.equal((await fr[1].c.post('/api/kado', { to: a.id, itemId: FOOD })).body.error.code, 'closed');
  await setSec('kado', {});
});

/* ---------------- Kalender Kado ---------------- */

test('Kalender Kado: hanya kotak hari ini, satu kotak per hari (juga bila diminta bersamaan), yang terlewat tetap tertutup', async () => {
  await setSec('kalender', {});
  const a = await player('Indah');
  at('2026-12-19 12:00');
  assert.equal((await a.c.post('/api/kalender/buka', { box: 1 })).body.error.code, 'closed', 'belum mulai');
  at('2026-12-22 10:00');
  const v = await a.c.get('/api/kalender');
  assert.deepEqual([v.body.today, v.body.n, v.body.claimedToday], [3, 12, false]);
  assert.deepEqual(v.body.boxes.slice(0, 4).map((b: any) => b.state), ['missed', 'missed', 'today', 'locked']);
  assert.equal((await a.c.get('/api/me')).body.akhir.kalender.claimed, false);
  assert.equal((await a.c.post('/api/kalender/buka', { box: 2 })).body.error.code, 'not_today', 'kotak kemarin tidak bisa');
  assert.equal((await a.c.post('/api/kalender/buka', { box: 4 })).body.error.code, 'not_today', 'kotak besok tidak bisa');
  const c0 = await coins(a);
  const both = await Promise.all([a.c.post('/api/kalender/buka', { box: 3 }), a.c.post('/api/kalender/buka', { box: 3 })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  const ok = both.find((x) => x.status === 200)!;
  assert.deepEqual(ok.body.reward, { coin: 40, xp: 12, pearl: 0, items: [] });
  assert.equal(await coins(a), c0 + 40, 'hadiah sekali saja');
  assert.equal(both.find((x) => x.status === 400)!.body.error.code, 'claimed');
  assert.equal((await a.c.get('/api/me')).body.akhir.kalender.claimed, true);
  // hari berikutnya: kotak 4; kotak 3 terbuka, 1–2 tetap tertutup
  at('2026-12-23 00:05');
  assert.equal((await a.c.post('/api/kalender/buka', { box: 4 })).status, 200);
  const v2 = await a.c.get('/api/kalender');
  assert.deepEqual(v2.body.boxes.slice(0, 5).map((b: any) => b.state), ['missed', 'missed', 'open', 'open', 'locked']);
  assert.equal(v2.body.boxes[2].reward.coin, 40);
  // hari ke-7 (26 Des): barang; hari ke-12 (31 Des): 2 Mutiara + barang
  at('2026-12-26 20:00');
  const q0 = await qtyOf(a, 'toples-nastar');
  const d7 = await a.c.post('/api/kalender/buka', { box: 7 });
  assert.equal(d7.status, 200); assert.equal(d7.body.reward.coin, 120);
  assert.equal(await qtyOf(a, 'toples-nastar'), q0 + 2);
  at('2026-12-31 23:59');
  const p0 = await pearls(a);
  const d12 = await a.c.post('/api/kalender/buka', { box: 12 });
  assert.equal(d12.status, 200); assert.equal(d12.body.reward.pearl, 2);
  assert.equal(await pearls(a), p0 + 2);
  at('2027-01-01 00:00');
  assert.equal((await a.c.post('/api/kalender/buka', { box: 12 })).body.error.code, 'closed', 'kalender selesai');
  // hadiah diatur admin: kotak 1 jadi 5 Mutiara
  await setSec('kalender', { start: '2027-01-01', rewards: [{ coin: 1, xp: 0, pearl: 5 }], items: [] });
  const b = await player('Joko');
  const p1 = await pearls(b);
  assert.equal((await b.c.post('/api/kalender/buka', { box: 1 })).status, 200);
  assert.equal(await pearls(b), p1 + 5);
  await setSec('kalender', {});
});

/* ---------------- Hitung Mundur Tahun Baru ---------------- */

test('Hitung Mundur 2027: lencana Saksi Kembang Api hanya untuk yang hadir di alun-alun saat pergantian (dicek server)', async () => {
  // jam dimundurkan DULU: uji sebelumnya berhenti di 1 Jan 00:00, dan pewaktu 1 detik di server bisa menandai
  // pergantian itu "sudah dicatat" (tanpa saksi) sebelum uji ini sempat menyiapkan pemain
  at('2026-12-31 18:00');
  resetSquares();
  await setSec('hitungMundur', {});
  const a = await player('Kiki'), b = await player('Lala'), c = await player('Mira'), d = await player('Nana');
  // jauh sebelumnya: belum tampil di sinkron
  at('2026-12-31 18:00');
  const s0 = await a.c.post('/api/square/sync', { x: 10, y: 18 });
  assert.equal(s0.status, 200, JSON.stringify(s0.body));
  assert.equal(s0.body.hitung, null);
  at('2026-12-31 23:56');
  for (const p of [a, b, c]) assert.equal((await p.c.post('/api/square/sync', { x: 10, y: 18 })).status, 200);
  const s1 = await a.c.post('/api/square/sync', { x: 10, y: 18 });
  assert.equal(s1.body.hitung.phase, 'hitung');
  assert.equal(s1.body.hitung.tahun, 2027);
  assert.equal(s1.body.hitung.at, wibMs('2027-01-01 00:00'));
  // sebelum detik pergantian: belum ada saksi
  assert.deepEqual(await hitungMundurTick(), []);
  // Mira pulang sebelum pukul 00.00; Nana tidak pernah datang (HP tidak bisa mengaku hadir)
  await c.c.post('/api/square/leave');
  at('2027-01-01 00:00');
  await hitungMundurTick();
  const rows = await db.query(`select user_id from countdown_witness where year = 2027`);
  assert.deepEqual(new Set(rows.map((r: any) => r.user_id)), new Set([a.id, b.id]));
  for (const [p, has] of [[a, true], [b, true], [c, false], [d, false]] as const) {
    const q = await db.one(`select completed_at from quest_progress where user_id = $1 and quest_id = 'b-saksi-2027'`, [p.id]);
    assert.equal(!!q?.completed_at, has, `${p.name} ${has ? 'dapat' : 'tidak dapat'} lencana`);
  }
  // sinkron saat pesta: tanda saksi
  assert.equal((await a.c.post('/api/square/sync', { x: 10, y: 18 })).body.hitung.saksi, true);
  // datang terlambat: tidak dapat
  assert.equal((await d.c.post('/api/square/sync', { x: 10, y: 18 })).body.hitung.saksi, false);
  at('2027-01-01 00:00');
  assert.deepEqual(await hitungMundurTick(), [], 'sekali saja');
  assert.equal(Number((await db.one(`select count(*)::int c from countdown_witness where year = 2027`)).c), 2);
  // server yang telat (> 30 detik sesudah pergantian) tidak memberi lencana ke yang datang belakangan
  resetSquares();
  await setSec('hitungMundur', { at: '2027-01-01 00:10', tahun: 2099 });
  at('2027-01-01 00:11');
  await d.c.post('/api/square/sync', { x: 10, y: 18 });
  assert.deepEqual(await hitungMundurTick(), []);
  assert.equal(Number((await db.one(`select count(*)::int c from countdown_witness where year = 2099`)).c), 0);
  at('2027-01-01 00:20');
  assert.equal((await d.c.post('/api/square/sync', { x: 10, y: 18 })).body.hitung, null, 'selesai: tidak tampil lagi');
  await setSec('hitungMundur', {});
  resetSquares();
});

test('Malam Tahun Baru di alun-alun: terompet & jagung bakar hanya selama event', async () => {
  resetSquares();
  const a = await player('Oki');
  at('2026-12-20 10:00');
  await a.c.post('/api/square/sync', { x: 10, y: 18 });
  const jagung = ALUN_LAYOUT.findIndex((p) => p.i === 'alun-jagung');
  assert.equal((await a.c.post('/api/square/act', { kind: 'terompet' })).body.error.code, 'not_now');
  assert.equal((await a.c.post('/api/square/act', { kind: 'jajan', item: 'alun-jagung', index: jagung })).status, 400);
  // event Malam Tahun Baru berjalan (jam modul)
  await db.query(`update events set active = true where id = 'tahunbaru-2026'`);
  invalidateCaches();
  at('2026-12-30 20:00');
  const t1 = await a.c.post('/api/square/act', { kind: 'terompet' });
  assert.equal(t1.status, 200, JSON.stringify(t1.body));
  assert.equal(t1.body.rewarded, true);
  resetSquareActGap();
  const j = await a.c.post('/api/square/act', { kind: 'jajan', item: 'alun-jagung', index: jagung });
  assert.equal(j.status, 200, JSON.stringify(j.body));
  await db.query(`update events set active = false`);
  invalidateCaches();
  resetSquares();
});

/* ---------------- isi paket ---------------- */

test('paket 26: barang hadiah, event Natal & Tahun Baru 2026, lencana; seed aman diulang', async () => {
  for (const it of AKHIR_ITEMS) assert.ok(await db.one(`select 1 from items where id = $1`, [it.id]), it.id);
  const syal = await db.one(`select kind, data from items where id = 'syal-rajut-natal'`);
  assert.equal(syal.kind, 'wear'); assert.equal(syal.data.slot, 'neck');
  assert.equal((await db.one(`select data from items where id = 'terompet-kertas'`)).data.slot, 'hand');
  const nat = await db.one(`select starts_at, ends_at, decor, token_name, points, repeat_yearly from events where id = 'natal-2026'`);
  assert.equal(new Date(nat.starts_at).getTime(), wibMs('2026-12-20 00:00'));
  assert.equal(new Date(nat.ends_at).getTime(), wibMs('2026-12-28 00:00'));
  assert.deepEqual([nat.decor, nat.token_name, nat.repeat_yearly], ['natal', 'Kado', true]);
  for (const k of ['gift_sent', 'visit', 'daily_claim', 'bareng_finish', 'kuis_harian']) assert.ok(nat.points[k] > 0, k);
  assert.ok(nat.points.gift_sent >= Math.max(nat.points.visit, nat.points.daily_claim), 'kirim hadiah paling tinggi');
  const tb = await db.one(`select starts_at, ends_at, decor, milestones from events where id = 'tahunbaru-2026'`);
  assert.equal(new Date(tb.starts_at).getTime(), wibMs('2026-12-28 00:00'));
  assert.equal(new Date(tb.ends_at).getTime(), wibMs('2027-01-04 00:00'));
  assert.ok(tb.milestones.some((m: any) => m.item === 'terompet-kertas'));
  const tpl = EVENT_TEMPLATES.find((t) => t.key === 'natal')!;
  assert.deepEqual([tpl.start, tpl.days, tpl.repeatYearly], [[12, 20], 8, true]);
  assert.deepEqual(tpl.milestones.map((m: any) => m.item ?? (m.pearl ? `pearl${m.pearl}` : 'coin')), ['coin', 'syal-rajut-natal', 'pohon-cemara-hias', 'toples-nastar', 'pearl5']);
  const saksi = await db.one(`select kind, event, filter, reward_pearl from quests where id = 'b-saksi-2027'`);
  assert.deepEqual([saksi.kind, saksi.event, saksi.filter.year], ['badge', 'saksi_kembangapi', '2027']);
  // admin mengubah tanggal event: seed ulang tidak menimpa
  await db.query(`update events set starts_at = '2026-12-21T00:00:00+07:00' where id = 'natal-2026'`);
  await db.query(`delete from settings where key = 'pack_akhirtahun'`).catch(() => {});
  await seedPackV26(db);
  assert.equal(new Date((await db.one(`select starts_at from events where id = 'natal-2026'`)).starts_at).getTime(), wibMs('2026-12-21 00:00'));
});
