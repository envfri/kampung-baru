// Dapur & Kedai-ku (paket konten 32): resep & bahan (kelompok ikan, yang termurah dulu), simulasi pembeli yang
// deterministik (jeda, batas pembeli per hari kedai, ganti hari 06.00 WIB), memasak (bahan pas, resep terkunci tingkat
// kedai, XP harian, aman diulang & bersamaan), rak kedai, laci (koin masuk sekali), naik tingkat, jajan di kedai teman
// (sekali per hari per kedai, hanya teman), notifikasi stok habis (sekali), keseimbangan harga (tanpa celah untung dari
// Pasar), validasi admin. Jam modul diganti lewat setKedaiClock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { invalidateCaches, getSettings, getCatalog } = await import('../src/lib/core');
const { setKedaiClock, kedaiReminders } = await import('../src/lib/kedai');
const { seedPackV32, DAPUR_ITEMS, DAPUR_MASAKAN, DAPUR_BAHAN, DAPUR_QUESTS } = await import('../src/db/seed-dapur');
const {
  DEFAULT_SETTINGS, KEDAI_DEFAULT, QUEST_EVENTS, NOTIFY_EVENTS, resepOf, isGrup, grupItems, punyaBahan, bahanPakai, maksPorsi, nilaiBahan,
  kedaiLevel, kedaiCaps, kedaiTahap, kedaiSettle, kedaiHabisAt, kedaiKosong, kedaiDay, kedaiBukaBerikut, checkKedai, wibMs,
} = await import('@kb/shared');

let app: any;
let db: any;
let cat: any;
before(async () => {
  ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false }));
  await db.query(`update events set active = false`);
  invalidateCaches();
  cat = await getCatalog(db);
});
after(async () => { setKedaiClock(() => Date.now()); await app?.close(); });
let now = wibMs('2027-01-12 08:00');
setKedaiClock(() => now);
const at = (s: string) => { now = wibMs(s); };
const plus = (min: number) => { now += min * 60_000; };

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
  return { call, get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}), put: (u: string, b?: unknown) => call('PUT', u, b ?? {}) };
}
type P = { c: ReturnType<typeof client>; id: string; code: string; name: string };
async function player(name: string, level = 3): Promise<P> {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const id = p.body.state.user.id as string;
  await db.query(`update pets set level = $2 where user_id = $1`, [id, level]);
  return { c, id, code: p.body.state.user.friend_code, name };
}
async function owner() {
  const c = client();
  assert.equal((await c.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  return c;
}
const give = async (p: P, item: string, qty: number) =>
  db.query(`insert into inventory (user_id, item_id, qty) values ($1,$2,$3) on conflict (user_id, item_id) do update set qty = inventory.qty + excluded.qty`, [p.id, item, qty]);
const qtyOf = async (p: P, item: string) => Number((await db.one(`select qty from inventory where user_id = $1 and item_id = $2`, [p.id, item]))?.qty ?? 0);
const coins = async (p: P) => (await db.one(`select coin from wallets where user_id = $1`, [p.id])).coin as number;
const setKedai = async (patch: Record<string, unknown>) => {
  const row = await db.one(`select value from settings where key = 'game'`);
  const v = row?.value ?? {};
  v.kedai = { ...structuredClone(KEDAI_DEFAULT), ...patch };
  await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(v)]);
  invalidateCaches();
};
const K = DEFAULT_SETTINGS.kedai as any;
const byId = () => new Map<string, any>(cat.items.map((i: any) => [i.id, i]));
const harga = (id: string) => resepOf(byId().get(id))!.harga;

/* ---------------- fungsi murni ---------------- */

test('resep: bentuk sah, kelompok ikan memakai yang termurah dulu, porsi maksimum', () => {
  assert.equal(resepOf({ data: {} }), null);
  assert.equal(resepOf({ data: { resep: { bahan: [], harga: 10 } } }), null);
  assert.equal(resepOf({ data: { resep: { bahan: [['tomat', 0]], harga: 10 } } }), null, 'jumlah harus ≥ 1');
  assert.equal(resepOf({ data: { resep: { bahan: [['tomat', 1], ['tomat', 2]], harga: 10 } } }), null, 'bahan tidak boleh dobel');
  assert.equal(resepOf({ data: { resep: { bahan: [['tomat', 1]], harga: 0 } } }), null);
  assert.deepEqual(resepOf({ data: { resep: { bahan: [['tomat', 2]], harga: 30 } } }), { bahan: [['tomat', 2]], harga: 30, lv: 1 });
  assert.ok(isGrup('@ikan-biasa') && !isGrup('tomat') && !isGrup('constructor'));
  const items = cat.items;
  const biasa = grupItems('@ikan-biasa', items);
  assert.ok(biasa.length >= 8 && biasa.every((i: any) => i.kind === 'fish'), 'ikan biasa');
  assert.deepEqual(biasa.map((i: any) => i.sell_coin), [...biasa.map((i: any) => i.sell_coin)].sort((a, b) => a - b), 'urut dari yang termurah');
  assert.ok(grupItems('@ikan-langka', items).length >= 3 && grupItems('@tidak-ada', items).length === 0);
  const r = resepOf(byId().get('ikan-goreng'))!;
  const [murah, mahal] = [biasa[0].id, biasa[biasa.length - 1].id];
  const inv = { [mahal]: 5, [murah]: 3, 'bahan-tepung': 4 };
  assert.equal(punyaBahan('@ikan-biasa', inv, items), 8);
  assert.deepEqual(bahanPakai(r, 1, inv, items), [{ id: murah, n: 2 }, { id: 'bahan-tepung', n: 1 }], 'ikan termurah dipakai dulu');
  assert.deepEqual(bahanPakai(r, 2, inv, items), [{ id: murah, n: 3 }, { id: mahal, n: 1 }, { id: 'bahan-tepung', n: 2 }]);
  assert.equal(maksPorsi(r, inv, items), 4, 'dibatasi tepung & ikan');
  assert.equal(bahanPakai(r, 5, inv, items), null);
  assert.equal(maksPorsi(r, {}, items), 0);
  assert.equal(maksPorsi(resepOf(byId().get('tumis-kangkung'))!, { kangkung: 999, 'bahan-bumbu': 999 }, items), 20, 'paling banyak 20 porsi sekali masak');
});

test('tingkat kedai: dari porsi terjual; rak, isi rak & pembeli per tingkat; tahap gambar', () => {
  assert.deepEqual([0, 29, 30, 99, 100, 250, 499, 500, 9999].map((n) => kedaiLevel(n, K).level), [1, 1, 2, 2, 3, 4, 4, 5, 5]);
  assert.deepEqual(kedaiLevel(15, K), { level: 1, from: 0, next: 30, pct: 50 });
  assert.deepEqual(kedaiLevel(600, K), { level: 5, from: 500, next: null, pct: 100 });
  assert.deepEqual(kedaiCaps(1, K), { slots: 3, stack: 4, pembeli: 16 });
  assert.deepEqual(kedaiCaps(5, K), { slots: 6, stack: 8, pembeli: 32 });
  assert.deepEqual(kedaiCaps(9, K), kedaiCaps(5, K), 'di atas tingkat tertinggi memakai angka terakhir');
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(kedaiTahap), [1, 1, 2, 2, 3, 3]);
});

test('simulasi pembeli: satu porsi per jeda, rak bergiliran, sama saja dihitung sekali atau berkali-kali', () => {
  const o = { intervalMs: 10 * 60_000, pembeli: 16, harga: (d: string) => (d === 'a' ? 26 : d === 'b' ? 35 : 34) };
  const t0 = wibMs('2027-01-12 08:00');
  const awal = { ...kedaiKosong(), stock: [{ dish: 'a', qty: 4 }, { dish: 'b', qty: 3 }, null, { dish: 'c', qty: 2 }], nextSaleAt: t0 + o.intervalMs };
  // belum waktunya
  assert.equal(kedaiSettle(awal, t0 + 9 * 60_000, o).sales.length, 0);
  const sekali = kedaiSettle(awal, t0 + 65 * 60_000, o);
  assert.deepEqual(sekali.sales.map((s) => s.dish), ['a', 'b', 'c', 'a', 'b', 'c'], 'rak dilayani bergiliran');
  assert.deepEqual(sekali.sales.map((s) => (s.at - t0) / 60_000), [10, 20, 30, 40, 50, 60]);
  assert.equal(sekali.state.till, 26 + 35 + 34 + 26 + 35 + 34);
  assert.deepEqual([sekali.state.pending, sekali.state.soldTotal, sekali.state.soldToday], [6, 6, 6]);
  assert.deepEqual(sekali.state.stock, [{ dish: 'a', qty: 2 }, { dish: 'b', qty: 1 }, null, null]);
  // dihitung tiap 7 menit: hasil akhirnya sama persis
  let st = awal; const semua: string[] = [];
  for (let t = t0; t <= t0 + 65 * 60_000; t += 7 * 60_000) { const r = kedaiSettle(st, t, o); st = r.state; semua.push(...r.sales.map((s) => s.dish)); }
  const akhir = kedaiSettle(st, t0 + 65 * 60_000, o);
  assert.deepEqual([...semua, ...akhir.sales.map((s) => s.dish)], sekali.sales.map((s) => s.dish));
  assert.deepEqual(akhir.state, sekali.state);
  // stok habis: tidak ada pembeli berikutnya, perkiraan habis = penjualan terakhir
  const habis = kedaiSettle(awal, t0 + 10 * 3_600_000, o);
  assert.equal(habis.sales.length, 9);
  assert.equal(habis.state.nextSaleAt, null);
  assert.equal(kedaiHabisAt(awal, t0, o), t0 + 90 * 60_000);
  assert.equal(kedaiHabisAt(kedaiKosong(), t0, o), null);
  // asli tidak berubah (fungsi murni)
  assert.deepEqual(awal.stock[0], { dish: 'a', qty: 4 });
});

test('simulasi pembeli: batas pembeli per hari, lanjut lagi pukul 06.00 WIB; hari kedai berganti 06.00', () => {
  assert.equal(kedaiDay(wibMs('2027-01-12 05:59')), '2027-01-11');
  assert.equal(kedaiDay(wibMs('2027-01-12 06:00')), '2027-01-12');
  assert.equal(kedaiBukaBerikut(wibMs('2027-01-12 05:00')), wibMs('2027-01-12 06:00'));
  assert.equal(kedaiBukaBerikut(wibMs('2027-01-12 06:00')), wibMs('2027-01-13 06:00'));
  assert.equal(kedaiBukaBerikut(wibMs('2027-01-12 23:30')), wibMs('2027-01-13 06:00'));
  const o = { intervalMs: 10 * 60_000, pembeli: 4, harga: () => 30 };
  const t0 = wibMs('2027-01-12 20:00');
  const awal = { ...kedaiKosong(), stock: [{ dish: 'a', qty: 8 }, { dish: 'b', qty: 3 }], nextSaleAt: t0 + o.intervalMs };
  const malam = kedaiSettle(awal, wibMs('2027-01-13 05:59'), o);
  assert.equal(malam.sales.length, 4, 'berhenti di batas pembeli');
  assert.equal(malam.state.soldToday, 4);
  assert.equal(malam.state.nextSaleAt, wibMs('2027-01-13 06:00') + o.intervalMs, 'pembeli berikutnya besok pagi');
  const pagi = kedaiSettle(malam.state, wibMs('2027-01-13 06:35'), o);
  assert.deepEqual(pagi.sales.map((s) => (s.at - wibMs('2027-01-13 06:00')) / 60_000), [10, 20, 30]);
  assert.deepEqual([pagi.state.soldDay, pagi.state.soldToday], ['2027-01-13', 3]);
  // dua hari tidak dibuka: tiap hari kedai tetap hanya 4 pembeli
  const lama = kedaiSettle(awal, wibMs('2027-01-15 05:00'), o);
  assert.equal(lama.sales.length, 11, '4 + 4 + 3 porsi tersisa');
  assert.deepEqual(lama.sales.map((s) => kedaiDay(s.at)).filter((d, i, a) => a.indexOf(d) === i), ['2027-01-12', '2027-01-13', '2027-01-14']);
  assert.equal(kedaiHabisAt(awal, t0, o), lama.sales[10].at);
  // hari berganti tanpa stok: hitungan pembeli hari ini kembali nol
  const kosong = kedaiSettle({ ...kedaiKosong(), soldDay: '2027-01-12', soldToday: 4 }, wibMs('2027-01-13 09:00'), o);
  assert.deepEqual([kosong.state.soldDay, kosong.state.soldToday], ['2027-01-13', 0]);
});

test('pengaturan kedai: bawaan sah, validasi admin menolak angka aneh', () => {
  const errs = (k: any) => { const out: string[] = []; checkKedai(k, (m) => out.push(m)); return out; };
  assert.deepEqual(errs(structuredClone(KEDAI_DEFAULT)), []);
  assert.ok(errs({ ...KEDAI_DEFAULT, intervalMin: 0 }).length);
  assert.ok(errs({ ...KEDAI_DEFAULT, levelAt: [5, 30] }).length, 'levelAt harus mulai dari 0');
  assert.ok(errs({ ...KEDAI_DEFAULT, levelAt: [0, 30, 30] }).length, 'levelAt harus naik');
  assert.ok(errs({ ...KEDAI_DEFAULT, slots: [3, 9] }).length, 'rak paling banyak 8');
  assert.ok(errs({ ...KEDAI_DEFAULT, pembeli: [16, 10] }).length, 'tidak boleh turun');
  assert.ok(errs({ ...KEDAI_DEFAULT, jajan: { on: true, perDay: -1, tipPct: 20 } }).length);
  for (const ev of ['masak', 'kedai_jual', 'kedai_naik', 'jajan']) assert.ok(QUEST_EVENTS[ev], `peristiwa tugas ${ev}`);
  for (const key of ['kedai_habis', 'kedai_jajan']) assert.ok(NOTIFY_EVENTS.find((e: any) => e.key === key), `templat ${key}`);
});

/* ---------------- isi paket & keseimbangan ---------------- */

test('paket 32: 6 bahan di Pasar, 22 masakan beresep; tiap resep butuh hasil kebun / ikan; harga tanpa celah untung', async () => {
  assert.equal(DAPUR_BAHAN.length, 6);
  assert.equal(DAPUR_MASAKAN.length, 22);
  const items = byId();
  for (const it of DAPUR_ITEMS) {
    const row = items.get(it.id);
    assert.ok(row, `${it.id} terpasang`);
    assert.deepEqual([row.name, row.kind, row.shop, row.price_coin, row.sell_coin], [it.name, it.kind, it.shop, it.price_coin, it.sell_coin], it.id);
  }
  for (const b of DAPUR_BAHAN) assert.ok(b.shop === 'pasar' && b.kind === 'material' && b.price_coin >= 2 && b.price_coin <= 5 && b.sell_coin < b.price_coin, b.id);
  // hasil kebun = hasil panen sebuah bibit; bahan Pasar = barang yang dijual di toko
  const panen = new Set(cat.items.filter((i: any) => i.kind === 'seed').map((i: any) => i.data?.yieldItem));
  const perLv: Record<number, number> = {};
  for (const m of DAPUR_MASAKAN) {
    const row = items.get(m.id), r = resepOf(row)!;
    assert.ok(r, `${m.id}: resep sah`);
    assert.ok(row.kind === 'food' && row.shop === null && row.price_coin === 0 && row.price_pearl === 0, `${m.id}: tidak dijual di toko`);
    perLv[r.lv] = (perLv[r.lv] ?? 0) + 1;
    assert.ok(r.lv >= 1 && r.lv <= K.levelAt.length, `${m.id}: tingkat ${r.lv}`);
    let alam = 0, pasar = 0;
    for (const [id, n] of r.bahan) {
      if (isGrup(id)) { assert.ok(grupItems(id, cat.items).length > 0, `${m.id}: kelompok ${id}`); alam++; continue; }
      const b = items.get(id);
      assert.ok(b && b.active, `${m.id}: bahan ${id} ada`);
      assert.ok(n >= 1 && n <= 5, `${m.id}: jumlah ${id}`);
      if (panen.has(id) || b.kind === 'fish') alam++;
      else { assert.ok(b.shop && b.price_coin > 0, `${m.id}: ${id} bisa dibeli`); pasar += b.price_coin * n; }
    }
    assert.ok(alam >= 1, `${m.id}: butuh paling sedikit satu hasil kebun / ikan`);
    // harga kedai ≈ 1,3 × nilai bahan + 12
    const V = nilaiBahan(r, cat.items);
    assert.ok(Math.abs(r.harga - (1.3 * V + 12)) <= 2, `${m.id}: harga ${r.harga} vs rumus ${(1.3 * V + 12).toFixed(1)} (nilai bahan ${V.toFixed(1)})`);
    // menjual masakan ke Pasar selalu lebih rugi daripada menjual bahannya; bahan Pasar saja tidak pernah menutup harga
    assert.equal(row.sell_coin, Math.round(r.harga * 0.4));
    assert.ok(row.sell_coin < V, `${m.id}: jual Pasar ${row.sell_coin} < nilai bahan ${V.toFixed(1)}`);
    assert.ok(pasar < r.harga * 0.45, `${m.id}: bahan Pasar ${pasar} jauh di bawah harga ${r.harga}`);
    // efek makan wajar (masakan bisa dimakan pet)
    const e = row.data.effects ?? {};
    assert.ok(Object.values(e).every((v: any) => v > 0 && v <= 50) && Object.keys(e).length >= 1, `${m.id}: efek`);
  }
  assert.deepEqual(perLv, { 1: 5, 2: 5, 3: 3, 4: 4, 5: 5 });
  // resep tingkat 1 bisa dimasak pet Lv 3 (level buka kedai): bibitnya tidak butuh level lebih tinggi
  const seedLv = new Map<string, number>(cat.items.filter((i: any) => i.kind === 'seed').map((i: any) => [i.data?.yieldItem, Number(i.data?.minLevel ?? i.data?.level ?? 1)]));
  for (const m of DAPUR_MASAKAN.filter((x) => (x.data as any).resep.lv === 1))
    for (const [id] of (m.data as any).resep.bahan) if (seedLv.has(id)) assert.ok(seedLv.get(id)! <= K.minLevel, `${m.id}: ${id} bisa ditanam di Lv ${seedLv.get(id)}`);
  // pemasukan kedai per hari terbatas: (pembeli × harga termahal tingkat itu) dan untung bersihnya di atas menjual bahan mentah
  const maxAt = (lv: number) => Math.max(...DAPUR_MASAKAN.map((m) => (m.data as any).resep).filter((r: any) => r.lv <= lv).map((r: any) => r.harga));
  const bruto = [1, 2, 3, 4, 5].map((lv) => kedaiCaps(lv, K).pembeli * maxAt(lv));
  assert.deepEqual(bruto, [16 * 35, 20 * 46, 24 * 58, 28 * 107, 32 * 126]);
  const untung = Math.max(...DAPUR_MASAKAN.map((m) => { const r = resepOf(items.get(m.id))!; return (r.harga - nilaiBahan(r, cat.items)) * kedaiCaps(r.lv, K).pembeli; }));
  assert.ok(untung <= 1300, `untung bersih terbesar per hari ${untung.toFixed(0)} koin`);
  // lencana
  for (const q of DAPUR_QUESTS) assert.ok(await db.one(`select 1 from quests where id = $1 and kind = 'badge' and event = $2`, [q.id, q.event]), q.id);
  // seed aman diulang & tidak menimpa ubahan admin
  await db.query(`update items set name = 'Tumis Kangkung Bu Admin' where id = 'tumis-kangkung'`);
  await db.query(`delete from settings where key = 'pack_dapur32'`);
  assert.equal(await seedPackV32(db), true);
  assert.equal(await seedPackV32(db), false);
  assert.equal((await db.one(`select name from items where id = 'tumis-kangkung'`)).name, 'Tumis Kangkung Bu Admin');
  await db.query(`update items set name = 'Tumis Kangkung' where id = 'tumis-kangkung'`);
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 32);
  invalidateCaches();
});

/* ---------------- memasak ---------------- */

test('Dapur: terkunci sebelum Lv 3; memasak memakai bahan pas, resep terkunci tingkat kedai, XP harian, aman diulang', async () => {
  at('2027-01-12 08:00');
  const baru = await player('Lv Dua', 2);
  assert.deepEqual((await baru.c.get('/api/me')).body.kedai, { on: true, open: false, minLevel: 3 });
  assert.equal((await baru.c.get('/api/kedai')).body.error.code, 'locked');
  assert.equal((await baru.c.post('/api/dapur/masak', { dish: 'tumis-kangkung' })).body.error.code, 'locked');

  const a = await player('Koki');
  const me0 = (await a.c.get('/api/me')).body;
  assert.deepEqual([me0.kedai.on, me0.kedai.open, me0.kedai.level, me0.kedai.tahap, me0.kedai.stok, me0.kedai.till, me0.kedai.baru], [true, true, 1, 1, 0, 0, true]);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'pisang-goreng' })).body.error.code, 'invalid', 'makanan Pasar bukan masakan');
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung', qty: 0 })).status, 400);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung', qty: 21 })).status, 400);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung' })).body.error.code, 'bahan_kurang');
  await give(a, 'kangkung', 7); await give(a, 'bahan-bumbu', 5);
  const xp0 = (await db.one(`select xp, level from pets where user_id = $1`, [a.id]));
  const r = await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung', qty: 2, requestId: 'masak-ulang-0001' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.dish, r.body.qty, r.body.baru, r.body.cooked, r.body.xp], ['tumis-kangkung', 2, true, 2, 2]);
  assert.deepEqual([r.body.inventory.kangkung, r.body.inventory['bahan-bumbu'], r.body.inventory['tumis-kangkung']], [1, 3, 2]);
  // permintaan yang sama terkirim dua kali (sinyal jelek): tidak dimasak dua kali
  const lagi = await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung', qty: 2, requestId: 'masak-ulang-0001' });
  assert.deepEqual(lagi.body.inventory, r.body.inventory);
  assert.equal(await qtyOf(a, 'tumis-kangkung'), 2);
  // bahan tinggal untuk 0 porsi (kangkung 1)
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung' })).body.error.code, 'bahan_kurang');
  assert.equal(await qtyOf(a, 'bahan-bumbu'), 3, 'yang ditolak tidak memakai bahan');
  // resep tingkat 2 terkunci di kedai tingkat 1
  await give(a, 'wortel', 2); await give(a, 'kangkung', 5); await give(a, 'bahan-tepung', 6);
  const kunci = await a.c.post('/api/dapur/masak', { dish: 'bakwan-sayur' });
  assert.equal(kunci.body.error.code, 'resep_locked');
  assert.match(kunci.body.error.message, /tingkat 2/);
  // kelompok ikan: yang termurah dipakai dulu
  const biasa = grupItems('@ikan-biasa', cat.items);
  await give(a, biasa[0].id, 1); await give(a, biasa[3].id, 2);
  const ig = await a.c.post('/api/dapur/masak', { dish: 'ikan-goreng', qty: 1 });
  assert.equal(ig.status, 200, JSON.stringify(ig.body));
  assert.deepEqual(ig.body.used, [{ id: biasa[0].id, n: 1 }, { id: biasa[3].id, n: 1 }, { id: 'bahan-tepung', n: 1 }]);
  assert.equal(await qtyOf(a, biasa[3].id), 1);
  // Buku Resep & lencana menghitung porsi
  const k = (await a.c.get('/api/kedai')).body;
  assert.deepEqual(k.resep, { 'tumis-kangkung': 2, 'ikan-goreng': 1 });
  assert.equal(Number((await db.one(`select count(*)::int n from analytics_events where user_id = $1 and name = 'masak'`, [a.id])).n), 3);
  // XP pet: 1 per porsi, paling banyak 30 per hari
  const xp1 = await db.one(`select xp, level from pets where user_id = $1`, [a.id]);
  assert.ok(xp1.level > xp0.level || xp1.xp === xp0.xp + 3, 'XP +3');
  await give(a, 'kangkung', 200); await give(a, 'bahan-bumbu', 80);
  let total = 3;
  for (let i = 0; i < 2; i++) total += (await a.c.post('/api/dapur/masak', { dish: 'tumis-kangkung', qty: 20 })).body.xp;
  assert.equal(total, 30, 'XP masak berhenti di batas harian');
  // dua permintaan bersamaan dengan bahan untuk satu porsi saja: hanya satu yang jadi
  const b = await player('Dobel');
  await give(b, 'jagung', 2); await give(b, 'bahan-bumbu', 1);
  const both = await Promise.all([b.c.post('/api/dapur/masak', { dish: 'jagung-rebus' }), b.c.post('/api/dapur/masak', { dish: 'jagung-rebus' })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  assert.deepEqual([await qtyOf(b, 'jagung-rebus'), await qtyOf(b, 'jagung'), await qtyOf(b, 'bahan-bumbu')], [1, 0, 0]);
  // masakan bisa dimakan pet
  await db.query(`update pets set kenyang = 20 where user_id = $1`, [b.id]);
  const makan = await b.c.post('/api/action', { type: 'makan', itemId: 'jagung-rebus' });
  assert.equal(makan.status, 200, JSON.stringify(makan.body));
  assert.equal(await qtyOf(b, 'jagung-rebus'), 0);
});

/* ---------------- kedai ---------------- */

test('Kedai-ku: isi rak, pembeli datang tiap jeda, laci diambil sekali, batas pembeli per hari', async () => {
  at('2027-01-12 08:00');
  const a = await player('Juragan');
  for (const [id, n] of [['tumis-kangkung', 10], ['jagung-rebus', 10], ['dadar-tomat', 10], ['es-stroberi', 10], ['pisang-goreng', 3]] as const) await give(a, id, n);
  let k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.level, k.tahap, k.nama, k.slots, k.stack, k.pembeli, k.stok, k.till, k.stock], [1, 1, 'Gerobak Dorong', 3, 4, 16, 0, 0, [null, null, null]]);
  // validasi
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'pisang-goreng', qty: 1 })).body.error.code, 'invalid', 'hanya masakan Dapur');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 3, dish: 'tumis-kangkung', qty: 1 })).status, 400, 'rak ke-4 belum ada');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'tumis-kangkung', qty: 5 })).body.error.code, 'rak_penuh');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'ikan-goreng', qty: 1 })).body.error.code, 'not_owned');
  assert.equal((await a.c.post('/api/kedai/ambil')).body.error.code, 'laci_kosong');
  let r = await a.c.post('/api/kedai/stok', { slot: 0, dish: 'tumis-kangkung', qty: 4, requestId: 'stok-ulang-00001' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.kedai.stock[0], { dish: 'tumis-kangkung', qty: 4, harga: 26 });
  assert.equal(r.body.inventory['tumis-kangkung'], 6);
  assert.equal(r.body.kedai.nextSaleAt, now + 10 * 60_000, 'pembeli pertama satu jeda lagi');
  await a.c.post('/api/kedai/stok', { slot: 0, dish: 'tumis-kangkung', qty: 4, requestId: 'stok-ulang-00001' });
  assert.equal(await qtyOf(a, 'tumis-kangkung'), 6, 'permintaan ulang tidak mengisi dua kali');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 1, dish: 'tumis-kangkung', qty: 1 })).body.error.code, 'sudah_ada');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus', qty: 1 })).body.error.code, 'slot_isi');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 1, dish: 'jagung-rebus', qty: 4 })).status, 200);
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 2, dish: 'dadar-tomat' })).status, 200, 'tanpa jumlah = isi sampai penuh');
  assert.equal(await qtyOf(a, 'dadar-tomat'), 6);
  // tanpa jumlah & masakan di Tas lebih sedikit dari isi rak: semua yang ada ditaruh
  { const sedikit = await player('Stok Sedikit');
    await give(sedikit, 'jagung-rebus', 3);
    const rs = await sedikit.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus' });
    assert.equal(rs.status, 200, JSON.stringify(rs.body));
    assert.deepEqual([rs.body.kedai.stock[0].qty, rs.body.inventory['jagung-rebus'] ?? 0], [3, 0]);
    assert.equal((await sedikit.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus' })).body.error.code, 'not_owned'); }
  // tarik lagi satu rak
  r = await a.c.post('/api/kedai/tarik', { slot: 2 });
  assert.deepEqual([r.body.kedai.stock[2], r.body.inventory['dadar-tomat']], [null, 10]);
  assert.equal((await a.c.post('/api/kedai/tarik', { slot: 2 })).body.error.code, 'kosong');
  await a.c.post('/api/kedai/stok', { slot: 2, dish: 'dadar-tomat', qty: 4 });
  // 35 menit kemudian: 3 pembeli (menit 10, 20, 30), bergiliran rak
  plus(35);
  const me = (await a.c.get('/api/me')).body;
  assert.deepEqual([me.kedai.till, me.kedai.pending, me.kedai.stok], [26 + 35 + 35, 3, 9], 'ringkasan di state tanpa menulis ke database');
  k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.till, k.pending, k.soldToday, k.soldTotal, k.stok], [96, 3, 3, 3, 9]);
  const c0 = await coins(a);
  r = await a.c.post('/api/kedai/ambil', { requestId: 'ambil-ulang-00001' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.coin, r.body.porsi, r.body.levelUp, r.body.wallet.coin], [96, 3, null, c0 + 96]);
  assert.deepEqual([r.body.kedai.till, r.body.kedai.pending, r.body.kedai.soldTotal], [0, 0, 3]);
  await a.c.post('/api/kedai/ambil', { requestId: 'ambil-ulang-00001' });
  assert.equal(await coins(a), c0 + 96, 'koin laci hanya masuk sekali');
  assert.equal((await a.c.post('/api/kedai/ambil')).body.error.code, 'laci_kosong');
  assert.ok(await db.one(`select 1 from wallet_ledger where user_id = $1 and reason = 'kedai' and delta = 96`, [a.id]));
  assert.equal(Number((await db.one(`select count(*)::int n from analytics_events where user_id = $1 and name = 'kedai_jual'`, [a.id])).n), 3);
  // stok habis setelah 9 pembeli lagi; isi ulang → batas 16 pembeli per hari kedai
  plus(120);
  k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.stok, k.soldToday, k.nextSaleAt, k.habisAt], [0, 12, null, null]);
  for (const [slot, dish] of [[0, 'tumis-kangkung'], [1, 'jagung-rebus'], [2, 'es-stroberi']] as const) assert.equal((await a.c.post('/api/kedai/stok', { slot, dish, qty: 4 })).status, 200);
  plus(600);
  k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.soldToday, k.penuh, k.stok], [16, true, 8], 'berhenti di 16 pembeli');
  assert.equal(k.nextSaleAt, wibMs('2027-01-13 06:00') + 10 * 60_000);
  at('2027-01-13 06:25');
  k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.soldToday, k.penuh, k.stok, k.soldTotal], [2, false, 6, 18]);
});

test('Kedai-ku: naik tingkat dirayakan saat laci diambil; rak, isi rak & resep baru terbuka', async () => {
  at('2027-01-14 08:00');
  const a = await player('Naik Kelas');
  await db.query(`insert into kedai (user_id, sold_total, till, pending) values ($1, 29, 800, 29)`, [a.id]);
  await give(a, 'tumis-kangkung', 8);
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'tumis-kangkung', qty: 4 })).status, 200);
  plus(25);
  let k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.level, k.soldTotal, k.levelReady, k.slots], [1, 31, 2, 3], 'tingkat baru menunggu laci diambil');
  await give(a, 'wortel', 1); await give(a, 'kangkung', 2); await give(a, 'bahan-tepung', 2);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'bakwan-sayur' })).body.error.code, 'resep_locked');
  const r = await a.c.post('/api/kedai/ambil');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.coin, r.body.porsi, r.body.levelUp.level, r.body.levelUp.tahap, r.body.levelUp.tahapBaru], [800 + 52, 31, 2, 1, false]);
  assert.deepEqual(r.body.levelUp.caps, { slots: 4, stack: 5, pembeli: 20 });
  assert.deepEqual([...r.body.levelUp.resep].sort(), ['bakwan-sayur', 'es-teh-melati', 'nasi-goreng', 'pepes-ikan', 'sayur-asem']);
  assert.deepEqual([r.body.kedai.level, r.body.kedai.slots, r.body.kedai.stack, r.body.kedai.levelReady, r.body.kedai.next], [2, 4, 5, null, 100]);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'bakwan-sayur' })).status, 200, 'resep tingkat 2 terbuka');
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 3, dish: 'bakwan-sayur', qty: 1 })).status, 200, 'rak ke-4 terbuka');
  assert.equal((await a.c.get('/api/me')).body.kedai.level, 2);
  // loncat beberapa tingkat sekaligus & lencana kedai tingkat 5
  await db.query(`update kedai set sold_total = 520, pending = 1, till = 30 where user_id = $1`, [a.id]);
  const r5 = await a.c.post('/api/kedai/ambil');
  assert.deepEqual([r5.body.levelUp.level, r5.body.levelUp.tahap, r5.body.levelUp.tahapBaru, r5.body.kedai.nama, r5.body.kedai.next, r5.body.kedai.pct], [5, 3, true, 'Kedai Kecil', null, 100]);
  assert.ok(await db.one(`select 1 from analytics_events where user_id = $1 and name = 'kedai_naik' and props->>'level' = '5'`, [a.id]));
});

/* ---------------- jajan ---------------- */

test('jajan di kedai teman: hanya teman, satu porsi per kedai per hari, pemilik dapat harga + tip, pembeli dapat masakannya', async () => {
  at('2027-01-15 09:00');
  const a = await player('Pemilik'), b = await player('Tamu'), c = await player('Orang Lain'), d = await player('Tamu Dua', 1);
  for (const x of [b, d]) await x.c.post('/api/friends', { code: a.code });
  assert.deepEqual((await b.c.get(`/api/kedai/of/${a.id}`)).body, { on: true, ada: false }, 'teman belum membuka kedai');
  await give(a, 'jagung-rebus', 4); await give(a, 'tumis-kangkung', 1);
  await a.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus', qty: 4 });
  await a.c.post('/api/kedai/stok', { slot: 2, dish: 'tumis-kangkung', qty: 1 });
  const lihat = (await b.c.get(`/api/kedai/of/${a.id}`)).body;
  assert.deepEqual(lihat.stock, [{ slot: 0, dish: 'jagung-rebus', qty: 4, harga: 35 }, { slot: 2, dish: 'tumis-kangkung', qty: 1, harga: 26 }]);
  assert.deepEqual(lihat.jajan, { on: true, friend: true, sudah: false, penuh: false, boleh: true });
  assert.equal((await c.c.get(`/api/kedai/of/${a.id}`)).body.jajan.boleh, false, 'bukan teman hanya bisa melihat');
  assert.equal((await c.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).status, 403);
  assert.equal((await a.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).body.error.code, 'invalid', 'tidak bisa jajan di kedai sendiri');
  assert.equal((await b.c.post('/api/kedai/jajan', { owner: a.id, slot: 1 })).body.error.code, 'kosong');
  await db.query(`update wallets set coin = 20 where user_id = $1`, [b.id]);
  assert.equal((await b.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).body.error.code, 'insufficient_funds');
  assert.equal((await a.c.get('/api/kedai')).body.kedai.stock[0].qty, 4, 'jajan yang gagal tidak mengurangi stok');
  await db.query(`update wallets set coin = 100 where user_id = $1`, [b.id]);
  // dua ketukan bersamaan: hanya satu porsi
  const both = await Promise.all([b.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 }), b.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  const ok = both.find((x) => x.status === 200)!.body;
  assert.deepEqual([ok.dish, ok.harga, ok.tip, ok.wallet.coin, ok.inventory['jagung-rebus']], ['jagung-rebus', 35, 7, 65, 1]);
  assert.equal(both.find((x) => x.status === 400)!.body.error.code, 'jajan_sudah');
  let k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.stock[0].qty, k.till, k.pending, k.soldTotal, k.soldToday, k.jajanToday], [3, 42, 1, 1, 0, 1], 'jajan tidak memakai jatah pembeli harian');
  // pemilik dikabari lewat kotak masuk (tamu pet Lv 1 pun boleh jajan)
  await new Promise((r) => setTimeout(r, 150));
  const note = await db.one(`select title, body, url from notifications where user_id = $1 and title like '%jajan di kedaimu%'`, [a.id]);
  assert.match(note.body, /Jagung Rebus.*\+42 koin/);
  assert.equal(note.url, '/#kedai');
  { const rj = await d.c.post('/api/kedai/jajan', { owner: a.id, slot: 2 }); assert.equal(rj.status, 200, JSON.stringify(rj.body)); }
  assert.equal((await a.c.get('/api/kedai')).body.kedai.stock[2], null);
  // besok (hari kedai baru) boleh jajan lagi; batas jajan per kedai per hari
  at('2027-01-16 06:01');
  // (stok kemarin sudah habis dibeli warga semalaman: pemilik mengisi rak lagi)
  assert.equal((await b.c.get(`/api/kedai/of/${a.id}`)).body.stok, 0);
  await give(a, 'jagung-rebus', 4);
  assert.equal((await a.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus', qty: 4 })).status, 200);
  assert.equal((await b.c.get(`/api/kedai/of/${a.id}`)).body.jajan.boleh, true);
  await setKedai({ jajan: { on: true, perDay: 1, tipPct: 20 } });
  assert.equal((await b.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).status, 200);
  const e = await player('Tamu Tiga');
  await e.c.post('/api/friends', { code: a.code });
  assert.equal((await e.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).body.error.code, 'jajan_penuh');
  await setKedai({ jajan: { on: false, perDay: 10, tipPct: 20 } });
  assert.equal((await e.c.post('/api/kedai/jajan', { owner: a.id, slot: 0 })).body.error.code, 'kedai_off');
  await setKedai({});
  assert.equal(Number((await db.one(`select count(*)::int n from analytics_events where user_id = $1 and name = 'jajan'`, [b.id])).n), 2);
});

/* ---------------- notifikasi & admin ---------------- */

test('notifikasi "kedai kehabisan stok": sekali, hanya bila habis saat pemilik tidak membuka game', async () => {
  at('2027-01-17 08:00');
  const a = await player('Sibuk');
  await give(a, 'jagung-rebus', 3);
  await a.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus', qty: 3 });
  const s = await getSettings(db), ct = await getCatalog(db);
  const sent: any[] = [];
  const run = () => kedaiReminders(db, s, ct, async (uid, vars) => { sent.push({ uid, ...vars }); });
  // kedai dari uji-uji sebelumnya yang stoknya sudah habis menurut jam uji: dikabari dulu, lalu dikosongkan catatannya
  await run(); sent.length = 0;
  plus(20);
  assert.equal(await run(), 0, 'belum habis');
  plus(15);
  assert.equal(await run(), 1);
  assert.deepEqual(sent, [{ uid: a.id, porsi: 3, koin: 105 }]);
  assert.equal(await run(), 0, 'tidak dikabari dua kali');
  const k = (await a.c.get('/api/kedai')).body.kedai;
  assert.deepEqual([k.till, k.pending, k.stok], [105, 3, 0], 'penjualannya sudah tercatat');
  // pemilik sendiri yang melihat stoknya habis: tidak perlu notifikasi
  await give(a, 'jagung-rebus', 1);
  await a.c.post('/api/kedai/stok', { slot: 0, dish: 'jagung-rebus', qty: 1 });
  plus(15);
  await a.c.get('/api/kedai');
  assert.equal(await run(), 0);
  assert.equal(sent.length, 1);
});

test('admin: resep di item Makanan divalidasi; pengaturan kedai divalidasi; kedai bisa ditutup', async () => {
  const o = await owner();
  const base = { kind: 'food', name: 'Sup Uji', description: '', price_coin: 0, shop: '', art: { type: 'builtin', key: 'gelas' }, sell_coin: 5 };
  const bad1 = await o.call('POST', '/api/admin/items', { ...base, id: 'sup-uji', data: { effects: { kenyang: 10 }, resep: { bahan: [['barang-tidak-ada', 1]], harga: 30, lv: 1 } } });
  assert.equal(bad1.body.error.code, 'invalid_resep');
  const bad2 = await o.call('POST', '/api/admin/items', { ...base, id: 'sup-uji', data: { effects: { kenyang: 10 }, resep: { bahan: [['tomat', 0]], harga: 30 } } });
  assert.equal(bad2.body.error.code, 'invalid_resep');
  const ok = await o.call('POST', '/api/admin/items', { ...base, id: 'sup-uji', data: { effects: { kenyang: 10 }, resep: { bahan: [['tomat', 2], ['@ikan-biasa', 1], ['bahan-bumbu', 1]], harga: 40, lv: 2 } } });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual((await db.one(`select data from items where id = 'sup-uji'`)).data.resep, { bahan: [['tomat', 2], ['@ikan-biasa', 1], ['bahan-bumbu', 1]], harga: 40, lv: 2 });
  // mengubah item tanpa resep menghapus resepnya (bukan masakan lagi); makanan biasa tetap tanpa resep
  assert.equal((await o.put('/api/admin/items/sup-uji', { ...base, data: { effects: { kenyang: 12 } } })).status, 200);
  assert.equal((await db.one(`select data from items where id = 'sup-uji'`)).data.resep, undefined);
  await db.query(`delete from items where id = 'sup-uji'`);
  // pengaturan
  const cur = (await o.get('/api/admin/settings')).body.value;
  const r1 = await o.put('/api/admin/settings', { value: { ...cur, kedai: { ...cur.kedai, levelAt: [3, 30] } } });
  assert.equal(r1.body.error.code, 'invalid_settings');
  assert.match(r1.body.error.message, /levelAt/);
  assert.equal((await o.put('/api/admin/settings', { value: { ...cur, kedai: { ...cur.kedai, on: false } } })).status, 200);
  const a = await player('Tutup');
  assert.deepEqual((await a.c.get('/api/me')).body.kedai, { on: false });
  assert.equal((await a.c.get('/api/kedai')).body.error.code, 'kedai_off');
  assert.equal((await o.put('/api/admin/settings', { value: cur })).status, 200);
  assert.equal((await a.c.get('/api/kedai')).status, 200);
  await db.query(`delete from settings where key = 'game'`);
  invalidateCaches();
});
