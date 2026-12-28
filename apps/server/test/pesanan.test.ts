// Pesanan Warga (paket konten 33): pesanan harian yang tetap per pemain & hari kedai (berganti 06.00 WIB), mengantar
// (masakan dari Tas, koin & XP sekali, aman diulang), keakraban bertahap (cerita, koin, resep rahasia, Mutiara),
// resep rahasia terkunci sampai Akrab, lencana, keseimbangan harga resep rahasia, validasi admin.
// Jam modul diganti lewat setKedaiClock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { invalidateCaches, getCatalog } = await import('../src/lib/core');
const { setKedaiClock } = await import('../src/lib/kedai');
const { seedPackV33, WARGA_MASAKAN, WARGA_QUESTS } = await import('../src/db/seed-warga');
const {
  DEFAULT_SETTINGS, PESANAN_DEFAULT, WARGA, WARGA_BY_ID, isWarga, AKRAB_NAMA, AKRAB_RESEP, QUEST_EVENTS, KABAR_LINKS, KABAR_PESANAN, WARGA_ICON_KEYS,
  akrabTier, pesananHari, pesananPorsi, pesananCoin, pesananTeks, checkPesanan, resepOf, nilaiBahan, isGrup, grupItems, kedaiCaps, kedaiDay, wibMs,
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
type P = { c: ReturnType<typeof client>; id: string; name: string };
async function player(name: string, level = 3): Promise<P> {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const id = p.body.state.user.id as string;
  await db.query(`update pets set level = $2 where user_id = $1`, [id, level]);
  return { c, id, name };
}
async function owner() {
  const c = client();
  assert.equal((await c.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  return c;
}
const give = async (p: P, item: string, qty: number) =>
  db.query(`insert into inventory (user_id, item_id, qty) values ($1,$2,$3) on conflict (user_id, item_id) do update set qty = inventory.qty + excluded.qty`, [p.id, item, qty]);
const qtyOf = async (p: P, item: string) => Number((await db.one(`select qty from inventory where user_id = $1 and item_id = $2`, [p.id, item]))?.qty ?? 0);
const wallet = async (p: P) => (await db.one(`select coin, pearl from wallets where user_id = $1`, [p.id])) as { coin: number; pearl: number };
const setPesanan = async (patch: Record<string, unknown> | null) => {
  const row = await db.one(`select value from settings where key = 'game'`);
  const v = row?.value ?? {};
  if (patch) v.pesanan = { ...structuredClone(PESANAN_DEFAULT), ...patch }; else delete v.pesanan;
  await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(v)]);
  invalidateCaches();
};
const byId = () => new Map<string, any>(cat.items.map((i: any) => [i.id, i]));
const W_IDS = WARGA.map((w: any) => w.id);

/* ---------------- fungsi murni ---------------- */

test('warga: enam penjaga toko, tiap warga punya kalimat pesanan & tiga cerita', () => {
  assert.deepEqual(W_IDS, ['pasar', 'mebel', 'butik', 'mutiara', 'jamu', 'bangunan']);
  for (const w of WARGA as any[]) {
    assert.ok(w.name && w.peran && w.look?.color && w.look?.ear && w.terima, w.id);
    assert.ok(w.minta.length >= 2 && w.minta.every((t: string) => t.includes('{n}') && t.includes('{m}') && t.length <= 90), `${w.id}: kalimat pesanan`);
    assert.equal(w.cerita.length, 3);
    assert.ok(w.cerita.every((c: string) => c.length >= 60 && c.length <= 260), `${w.id}: panjang cerita`);
    assert.ok(isWarga(w.id) && WARGA_BY_ID[w.id] === w);
  }
  assert.ok(!isWarga('balai') && !isWarga('toString') && !isWarga(undefined));
  assert.equal(AKRAB_NAMA.length, 4);
  assert.equal(pesananTeks('pasar', 0, 2, 'Jagung Rebus'), 'Daganganku laris, belum sempat makan. Buatkan 2 Jagung Rebus, ya?');
  assert.ok(pesananTeks('tidak-ada', 5, 1, 'Kolak').includes('1 Kolak'));
});

test('keakraban: tahap dari jumlah pesanan terantar', () => {
  const c = PESANAN_DEFAULT;
  assert.deepEqual(c.akrabAt, [3, 8, 15]);
  assert.deepEqual([0, 2, 3, 7, 8, 14, 15, 99].map((n) => akrabTier(n, c).tier), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(akrabTier(0, c), { tier: 0, from: 0, next: 3, pct: 0 });
  assert.deepEqual(akrabTier(5, c), { tier: 1, from: 3, next: 8, pct: 40 });
  assert.deepEqual(akrabTier(20, c), { tier: 3, from: 15, next: null, pct: 100 });
  assert.equal(AKRAB_RESEP, 2);
});

test('pesanan harian: tetap per pemain & hari, warga berbeda, masakan berbeda, hadiah di atas harga kedai', () => {
  const dishes = [{ id: 'a', harga: 26 }, { id: 'b', harga: 35 }, { id: 'c', harga: 46 }, { id: 'd', harga: 99 }, { id: 'e', harga: 40 }];
  const c = PESANAN_DEFAULT;
  const p1 = pesananHari('u1', '2027-01-12', dishes, W_IDS, c);
  assert.deepEqual(p1, pesananHari('u1', '2027-01-12', [...dishes].reverse(), [...W_IDS].reverse(), c), 'tidak bergantung urutan masukan');
  assert.equal(p1.length, 3);
  assert.equal(new Set(p1.map((p: any) => p.npc)).size, 3);
  assert.equal(new Set(p1.map((p: any) => p.dish)).size, 3);
  assert.deepEqual(p1.map((p: any) => p.slot), [0, 1, 2]);
  for (const p of p1 as any[]) {
    const h = dishes.find((d) => d.id === p.dish)!.harga;
    assert.equal(p.qty, h <= 40 ? 2 : 1);
    assert.equal(p.coin, Math.round(h * p.qty * 1.3));
    assert.ok(p.coin > h * p.qty, 'lebih untung daripada dijual di kedai');
    assert.ok(p.line >= 0 && p.line < WARGA_BY_ID[p.npc].minta.length);
  }
  // hari & pemain lain: susunan berbeda (di antara beberapa hari pasti ada yang beda)
  const key = (x: any[]) => x.map((p) => `${p.npc}:${p.dish}`).join(',');
  const hari = ['2027-01-13', '2027-01-14', '2027-01-15', '2027-01-16'].map((d) => key(pesananHari('u1', d, dishes, W_IDS, c)));
  assert.ok(new Set([key(p1), ...hari]).size >= 4);
  assert.notEqual(key(p1), key(pesananHari('u2', '2027-01-12', dishes, W_IDS, c)));
  // dalam 60 hari tiap warga kebagian memesan (tidak ada yang terlupa)
  const hit: Record<string, number> = {};
  for (let d = 1; d <= 60; d++) for (const p of pesananHari('u1', `hari-${d}`, dishes, W_IDS, c) as any[]) hit[p.npc] = (hit[p.npc] ?? 0) + 1;
  for (const w of W_IDS) assert.ok(hit[w] >= 15 && hit[w] <= 45, `${w}: ${hit[w]} pesanan dalam 60 hari`);
  // batas: masakan lebih sedikit dari pesanan → masakan boleh berulang; tanpa masakan / warga → kosong; perDay dibatasi jumlah warga
  assert.equal(pesananHari('u1', 'x', dishes.slice(0, 1), W_IDS, c).length, 3);
  assert.deepEqual(pesananHari('u1', 'x', [], W_IDS, c), []);
  assert.deepEqual(pesananHari('u1', 'x', dishes, [], c), []);
  assert.equal(pesananHari('u1', 'x', dishes, W_IDS, { ...c, perDay: 99 }).length, 6);
  assert.deepEqual(pesananHari('u1', 'x', dishes, W_IDS, { ...c, perDay: 0 }), []);
  assert.equal(pesananPorsi(40), 2); assert.equal(pesananPorsi(41), 1);
  assert.equal(pesananCoin(1, 1, { rewardPct: 50 }), 1);
});

test('pengaturan pesanan: bawaan sah, validasi admin menolak angka aneh', () => {
  const ok = (p: any) => { const e: string[] = []; checkPesanan(p, (m) => e.push(m)); return e; };
  assert.deepEqual((DEFAULT_SETTINGS as any).pesanan, PESANAN_DEFAULT);
  assert.deepEqual(ok(PESANAN_DEFAULT), []);
  assert.deepEqual(ok(undefined), []);
  for (const bad of [{ perDay: 7 }, { perDay: -1 }, { rewardPct: 40 }, { rewardPct: 501 }, { xp: 51 }, { akrabAt: [3, 8] }, { akrabAt: [3, 3, 9] }, { akrabAt: [0, 2, 3] }, { akrabCoin: -1 }, { akrabPearl: 1001 }])
    assert.equal(ok({ ...PESANAN_DEFAULT, ...bad }).length, 1, JSON.stringify(bad));
  assert.ok(QUEST_EVENTS.pesanan && QUEST_EVENTS.warga_akrab);
  assert.ok(KABAR_LINKS.some(([u]: [string, string]) => u === '/#pesanan'));
  assert.equal(KABAR_PESANAN.url, '/#pesanan');
});

/* ---------------- paket konten 33 ---------------- */

test('paket 33: enam resep rahasia (satu per warga), harga 1,45 × nilai bahan + 12 tanpa celah untung, 4 lencana', async () => {
  assert.equal(WARGA_MASAKAN.length, 6);
  assert.deepEqual(WARGA_MASAKAN.map((m: any) => m.data.resep.rahasia).sort(), [...W_IDS].sort());
  assert.deepEqual(WARGA_MASAKAN.map((m: any) => m.art.key), [...WARGA_ICON_KEYS]);
  const items = byId();
  const panen = new Set(cat.items.filter((i: any) => i.kind === 'seed').map((i: any) => i.data?.yieldItem));
  const K = (DEFAULT_SETTINGS as any).kedai;
  for (const m of WARGA_MASAKAN as any[]) {
    const row = items.get(m.id), r = resepOf(row)!;
    assert.ok(row && r, `${m.id} terpasang dengan resep sah`);
    assert.ok(row.kind === 'food' && row.shop === null && row.price_coin === 0 && row.price_pearl === 0, `${m.id}: tidak dijual di toko`);
    assert.ok(isWarga(r.rahasia) && r.lv === 1, `${m.id}: resep rahasia`);
    assert.ok(row.description.includes(WARGA_BY_ID[r.rahasia!].name), `${m.id}: deskripsi menyebut pemilik resep`);
    let alam = 0, pasar = 0;
    for (const [id, n] of r.bahan) {
      if (isGrup(id)) { assert.ok(grupItems(id, cat.items).length > 0); alam++; continue; }
      const b = items.get(id);
      assert.ok(b && b.active && n >= 1 && n <= 5, `${m.id}: bahan ${id}`);
      if (panen.has(id) || b.kind === 'fish') alam++; else { assert.ok(b.shop && b.price_coin > 0, `${m.id}: ${id} bisa dibeli`); pasar += b.price_coin * n; }
    }
    assert.ok(alam >= 1, `${m.id}: butuh paling sedikit satu hasil kebun / ikan`);
    const V = nilaiBahan(r, cat.items);
    assert.ok(V <= 55, `${m.id}: nilai bahan ${V.toFixed(1)} ≤ 55`);
    assert.ok(Math.abs(r.harga - (1.45 * V + 12)) <= 2, `${m.id}: harga ${r.harga} vs rumus ${(1.45 * V + 12).toFixed(1)} (nilai bahan ${V.toFixed(1)})`);
    assert.equal(row.sell_coin, Math.round(r.harga * 0.4));
    assert.ok(row.sell_coin < V, `${m.id}: jual Pasar ${row.sell_coin} < nilai bahan ${V.toFixed(1)}`);
    assert.ok(pasar < r.harga * 0.45, `${m.id}: bahan Pasar ${pasar} jauh di bawah harga ${r.harga}`);
    // untung bersih per hari (bila semua pembeli membeli masakan ini) tetap di bawah batas kedai, di tingkat berapa pun
    assert.ok((r.harga - V) * kedaiCaps(5, K).pembeli <= 1300, `${m.id}: untung bersih per hari`);
    const e = row.data.effects ?? {};
    assert.ok(Object.values(e).every((v: any) => v > 0 && v <= 50) && Object.keys(e).length >= 1, `${m.id}: efek`);
  }
  for (const q of WARGA_QUESTS as any[]) assert.ok(await db.one(`select 1 from quests where id = $1 and kind = 'badge' and event = $2`, [q.id, q.event]), q.id);
  // seed aman diulang & tidak menimpa ubahan admin
  await db.query(`update items set name = 'Serabi Bu Admin' where id = 'serabi-kinca'`);
  await db.query(`delete from settings where key = 'pack_warga33'`);
  assert.equal(await seedPackV33(db), true);
  assert.equal(await seedPackV33(db), false);
  assert.equal((await db.one(`select name from items where id = 'serabi-kinca'`)).name, 'Serabi Bu Admin');
  await db.query(`update items set name = 'Serabi Jagung Kuah Kinca' where id = 'serabi-kinca'`);
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 33);
  invalidateCaches();
});

/* ---------------- pesanan & antar ---------------- */

test('pesanan: terkunci sebelum Lv 3; tiga pesanan dari resep tingkat kedai (tanpa resep rahasia), tetap seharian, berganti 06.00', async () => {
  at('2027-01-12 08:00');
  const baru = await player('Belum Tiga', 2);
  assert.equal((await baru.c.get('/api/pesanan')).body.error.code, 'locked');
  assert.equal((await baru.c.post('/api/pesanan/antar', { slot: 0 })).body.error.code, 'locked');

  const a = await player('Kurir');
  assert.equal((await a.c.get('/api/me')).body.kedai.pesanan, 3, 'belum dibuka: semua pesanan menunggu');
  const r = await a.c.get('/api/pesanan');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.on, true);
  assert.equal(r.body.pesanan.length, 3);
  const items = byId();
  for (const p of r.body.pesanan) {
    const rs = resepOf(items.get(p.dish))!;
    assert.ok(rs && rs.lv === 1 && !rs.rahasia, `${p.dish}: resep tingkat 1, bukan resep rahasia`);
    assert.ok(isWarga(p.npc) && p.done === false && p.qty === pesananPorsi(rs.harga) && p.coin === pesananCoin(rs.harga, p.qty, PESANAN_DEFAULT));
  }
  assert.equal(new Set(r.body.pesanan.map((p: any) => p.npc)).size, 3);
  assert.deepEqual(Object.keys(r.body.akrab).sort(), [...W_IDS].sort());
  assert.deepEqual(r.body.akrab.pasar, { orders: 0, tier: 0, next: 3, pct: 0 });
  // dibuka lagi (juga setelah tingkat kedai naik di tengah hari): pesanan hari ini tidak berubah
  await db.query(`update kedai set level = 5 where user_id = $1`, [a.id]);
  at('2027-01-13 05:59');
  assert.deepEqual((await a.c.get('/api/pesanan')).body.pesanan, r.body.pesanan);
  // pukul 06.00: pesanan baru, kali ini boleh dari resep tingkat lebih tinggi
  at('2027-01-13 06:00');
  const besok = (await a.c.get('/api/pesanan')).body.pesanan;
  assert.equal(besok.length, 3);
  assert.equal((await db.one(`select count(*)::int c from pesanan where user_id = $1`, [a.id])).c, 6);
  assert.equal(kedaiDay(now), '2027-01-13');
  for (const p of besok) assert.ok(!resepOf(items.get(p.dish))!.rahasia);
});

test('antar pesanan: masakan dari Tas, koin & XP sekali, aman diulang & bersamaan; keakraban naik', async () => {
  at('2027-01-20 09:00');
  const a = await player('Pengantar');
  const list = (await a.c.get('/api/pesanan')).body.pesanan as any[];
  const o = list[0], nama = byId().get(o.dish).name, w = WARGA_BY_ID[o.npc];
  assert.equal((await a.c.post('/api/pesanan/antar', { slot: 9 })).body.error.code, 'invalid');
  assert.equal((await a.c.post('/api/pesanan/antar', { slot: -1 })).status, 400);
  const kurang = await a.c.post('/api/pesanan/antar', { slot: o.slot });
  assert.equal(kurang.body.error.code, 'belum_cukup');
  assert.ok(kurang.body.error.message.includes(w.name) && kurang.body.error.message.includes(nama));
  await give(a, o.dish, o.qty + 1);
  const w0 = await wallet(a), xp0 = (await db.one(`select xp from pets where user_id = $1`, [a.id])).xp;
  const r = await a.c.post('/api/pesanan/antar', { slot: o.slot, requestId: 'antar-ulang-00001' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.ok, r.body.npc, r.body.coin, r.body.xp, r.body.naik], [true, o.npc, o.coin, 3, null]);
  assert.equal(r.body.inventory[o.dish], 1);
  assert.equal(r.body.wallet.coin, w0.coin + o.coin);
  assert.equal(r.body.pesanan.find((p: any) => p.slot === o.slot).done, true);
  assert.deepEqual(r.body.akrab[o.npc], { orders: 1, tier: 0, next: 3, pct: 33 });
  assert.equal((await db.one(`select xp from pets where user_id = $1`, [a.id])).xp, xp0 + 3);
  // permintaan yang sama terkirim dua kali: tidak dibayar dua kali
  const lagi = await a.c.post('/api/pesanan/antar', { slot: o.slot, requestId: 'antar-ulang-00001' });
  assert.equal(lagi.body.wallet.coin, w0.coin + o.coin);
  assert.equal(await qtyOf(a, o.dish), 1);
  // diketuk lagi (permintaan baru): sudah diantar
  assert.equal((await a.c.post('/api/pesanan/antar', { slot: o.slot })).body.error.code, 'sudah_diantar');
  assert.equal((await wallet(a)).coin, w0.coin + o.coin);
  assert.equal((await a.c.get('/api/me')).body.kedai.pesanan, 2);
  // dua ketukan bersamaan untuk pesanan lain: hanya satu yang dibayar
  const o2 = list[1];
  await give(a, o2.dish, o2.qty * 2);
  const q0 = await qtyOf(a, o2.dish);
  const dua = await Promise.all([a.c.post('/api/pesanan/antar', { slot: o2.slot }), a.c.post('/api/pesanan/antar', { slot: o2.slot })]);
  assert.deepEqual(dua.map((x) => x.status).sort(), [200, 400]);
  assert.equal((await wallet(a)).coin, w0.coin + o.coin + o2.coin);
  assert.equal(await qtyOf(a, o2.dish), q0 - o2.qty);
  // catatan dompet & lencana
  assert.equal((await db.one(`select count(*)::int c from wallet_ledger where user_id = $1 and reason = 'pesanan'`, [a.id])).c, 2);
  assert.equal((await db.one(`select progress from quest_progress where user_id = $1 and quest_id = 'b-kurir-kampung'`, [a.id])).progress, 2);
});

test('keakraban: Kenal → cerita + koin, Akrab → resep rahasia terbuka, Sahabat → Mutiara; resep rahasia terkunci sebelum Akrab', async () => {
  at('2027-02-01 09:00');
  const a = await player('Sahabat Warga');
  // resep rahasia Bu Serabi belum bisa dimasak walau bahannya ada
  for (const [id, n] of [['jagung', 20], ['bahan-tepung', 20], ['bahan-santan', 20], ['bahan-gula-aren', 20]] as [string, number][]) await give(a, id, n);
  const kunci = await a.c.post('/api/dapur/masak', { dish: 'serabi-kinca' });
  assert.equal(kunci.body.error.code, 'resep_rahasia');
  assert.ok(kunci.body.error.message.includes('Bu Serabi'));
  assert.deepEqual((await a.c.get('/api/kedai')).body.rahasia, []);

  // antar pesanan Bu Serabi berhari-hari: pesanan hari itu dibuat lalu diarahkan ke Bu Serabi supaya uji tidak bergantung acakan
  const antar = async (hari: number) => {
    now = wibMs('2027-02-01 09:00') + hari * 86_400_000;
    const list = (await a.c.get('/api/pesanan')).body.pesanan as any[];
    const o = list.find((p) => p.npc === 'pasar') ?? list[0];
    await db.query(`update pesanan set npc = 'pasar' where user_id = $1 and day = $2 and slot = $3`, [a.id, kedaiDay(now), o.slot]);
    await give(a, o.dish, o.qty);
    const r = await a.c.post('/api/pesanan/antar', { slot: o.slot });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };
  const w0 = await wallet(a);
  let dapat = 0;
  for (let i = 0; i < 2; i++) { const r = await antar(i); dapat += r.coin; assert.equal(r.naik, null); }
  // pesanan ke-3: Kenal
  const k1 = await antar(2); dapat += k1.coin;
  assert.deepEqual([k1.naik.npc, k1.naik.tier, k1.naik.coin, k1.naik.pearl, k1.naik.resep], ['pasar', 1, 60, 0, []]);
  assert.deepEqual(k1.naik.cerita, [WARGA_BY_ID.pasar.cerita[0]]);
  assert.equal(k1.akrab.pasar.tier, 1);
  assert.equal((await wallet(a)).coin, w0.coin + dapat + 60);
  assert.deepEqual(k1.rahasia, []);
  for (let i = 3; i < 7; i++) assert.equal((await antar(i)).naik, null);
  // pesanan ke-8: Akrab → resep rahasia
  const k2 = await antar(7);
  assert.deepEqual([k2.naik.tier, k2.naik.coin, k2.naik.pearl, k2.naik.resep], [2, 0, 0, ['serabi-kinca']]);
  assert.deepEqual(k2.naik.cerita, [WARGA_BY_ID.pasar.cerita[1]]);
  assert.deepEqual(k2.rahasia, ['pasar']);
  assert.deepEqual((await a.c.get('/api/kedai')).body.rahasia, ['pasar']);
  const masak = await a.c.post('/api/dapur/masak', { dish: 'serabi-kinca', qty: 2 });
  assert.equal(masak.status, 200, JSON.stringify(masak.body));
  assert.equal(masak.body.inventory['serabi-kinca'], 2);
  // resep rahasia warga lain tetap terkunci
  for (const [id, n] of [['stroberi', 8], ['bahan-telur', 4]] as [string, number][]) await give(a, id, n);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'puding-stroberi' })).body.error.code, 'resep_rahasia');
  // resep rahasia bisa dijual di kedai seperti masakan lain
  const stok = await a.c.post('/api/kedai/stok', { slot: 0, dish: 'serabi-kinca' });
  assert.equal(stok.status, 200, JSON.stringify(stok.body));
  for (let i = 8; i < 14; i++) assert.equal((await antar(i)).naik, null);
  // pesanan ke-15: Sahabat → Mutiara
  const p0 = (await wallet(a)).pearl;
  const k3 = await antar(14);
  assert.deepEqual([k3.naik.tier, k3.naik.coin, k3.naik.pearl, k3.naik.resep], [3, 0, 2, []]);
  assert.deepEqual(k3.naik.cerita, [WARGA_BY_ID.pasar.cerita[2]]);
  assert.equal((await wallet(a)).pearl, p0 + 2);
  assert.deepEqual(k3.akrab.pasar, { orders: 15, tier: 3, next: null, pct: 100 });
  assert.equal((await antar(15)).naik, null, 'sesudah Sahabat tidak ada tahap lagi');
  // lencana: resep rahasia pertama selesai, sahabat sekampung 1/6
  const q = async (id: string) => (await db.one(`select progress, completed_at from quest_progress where user_id = $1 and quest_id = $2`, [a.id, id]));
  assert.ok((await q('b-pewaris-resep')).completed_at);
  assert.equal((await q('b-sahabat-sekampung')).progress, 1);
  assert.ok((await q('b-kurir-kampung')).completed_at);
  // ambang diturunkan admin: tahap yang terlewat dirayakan sekaligus pada antaran berikutnya (warga lain, dari nol)
  await setPesanan({ akrabAt: [1, 2, 3] });
  now += 86_400_000;
  const list = (await a.c.get('/api/pesanan')).body.pesanan as any[];
  const o = list.find((p) => p.npc !== 'pasar')!;
  await db.query(`update warga_akrab set orders = 1 where user_id = $1 and npc = $2`, [a.id, o.npc]);
  await db.query(`insert into warga_akrab (user_id, npc, orders, tier) values ($1,$2,1,0) on conflict (user_id, npc) do update set orders = 1, tier = 0`, [a.id, o.npc]);
  await give(a, o.dish, o.qty);
  const lompat = (await a.c.post('/api/pesanan/antar', { slot: o.slot })).body;
  assert.deepEqual([lompat.naik.tier, lompat.naik.cerita.length, lompat.naik.coin], [2, 2, 60]);
  assert.equal(lompat.naik.resep.length, 1);
  await setPesanan(null);
});

test('pesanan dimatikan / kedai ditutup: pesanan libur, keakraban & resep yang sudah terbuka tetap', async () => {
  at('2027-03-01 09:00');
  const a = await player('Libur');
  await db.query(`insert into warga_akrab (user_id, npc, orders, tier) values ($1,'jamu',8,2)`, [a.id]);
  await setPesanan({ on: false });
  const r = (await a.c.get('/api/pesanan')).body;
  assert.deepEqual([r.on, r.pesanan], [false, []]);
  assert.equal(r.akrab.jamu.tier, 2);
  assert.equal((await a.c.post('/api/pesanan/antar', { slot: 0 })).body.error.code, 'pesanan_off');
  assert.equal((await a.c.get('/api/me')).body.kedai.pesanan, 0);
  for (const [id, n] of [['wortel', 3], ['tomat', 2], ['bahan-gula-aren', 1]] as [string, number][]) await give(a, id, n);
  assert.equal((await a.c.post('/api/dapur/masak', { dish: 'jus-sehat' })).status, 200, 'resep rahasia yang sudah terbuka tetap bisa dimasak');
  await setPesanan(null);
  assert.equal((await a.c.get('/api/pesanan')).body.pesanan.length, 3);
});

test('admin: pengaturan pesanan divalidasi; resep rahasia hanya boleh milik penjaga toko', async () => {
  const o = await owner();
  const cur = (await o.get('/api/admin/settings')).body;
  const value = cur.value ?? cur.settings ?? cur;
  const kirim = (p: any) => o.put('/api/admin/settings', { value: { ...value, pesanan: { ...PESANAN_DEFAULT, ...p } } });
  const bad = await kirim({ akrabAt: [5, 5, 9] });
  assert.equal(bad.status, 400, JSON.stringify(bad.body).slice(0, 200));
  assert.equal(bad.body.error.code, 'invalid_settings');
  assert.equal((await kirim({ perDay: 2 })).status, 200);
  invalidateCaches();
  at('2027-03-05 09:00');
  const a = await player('Dua Pesanan');
  assert.equal((await a.c.get('/api/pesanan')).body.pesanan.length, 2);
  assert.equal((await kirim({})).status, 200);
  invalidateCaches();
  // item: resep rahasia milik warga tersimpan; pemilik yang bukan warga ditolak
  const base = { kind: 'food', name: 'Wedang Uji', description: 'uji', price_coin: 0, sell_coin: 10, shop: null, art: { type: 'builtin', key: 'gelas' } };
  const resep = { bahan: [['melati', 1], ['bahan-gula-aren', 1]], harga: 30, lv: 1 };
  const salah = await o.post('/api/admin/items', { ...base, id: 'wedang-uji', data: { effects: { ceria: 5 }, resep: { ...resep, rahasia: 'balai' } } });
  assert.equal(salah.status, 400);
  assert.equal(salah.body.error.code, 'invalid_resep');
  const benar = await o.post('/api/admin/items', { ...base, id: 'wedang-uji', data: { effects: { ceria: 5 }, resep: { ...resep, rahasia: 'jamu' } } });
  assert.equal(benar.status, 200, JSON.stringify(benar.body).slice(0, 300));
  assert.equal((await db.one(`select data from items where id = 'wedang-uji'`)).data.resep.rahasia, 'jamu');
  await db.query(`delete from items where id = 'wedang-uji'`);
  invalidateCaches();
});
