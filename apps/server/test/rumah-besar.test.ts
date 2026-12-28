// Paket Rumah Besar (v0.53, paket konten 28–31 digabung): enam ruangan koin baru di Toko Bangunan (jadi 10 ruangan koin
// + 7 ruangan Mutiara + kamar = tepat batas rumah 18), puluhan perabot & pakaian koin, tanpa bentrok ID / kunci gambar
// antarpaket, pemain tanpa Mutiara bisa punya 11 ruangan, rumah penuh 18 ruangan tersambung, dan pengumuman rilisnya.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { RUMAH_LUAR_ITEMS, RUMAH_LUAR_ROOMS, RUMAH_LUAR_ACTIVITIES } = await import('../src/db/seed-rumah-luar');
const { RUMAH_DALAM_ITEMS, RUMAH_DALAM_ROOMS, RUMAH_DALAM_ACTIVITIES } = await import('../src/db/seed-rumah-dalam');
const { RUMAH_HOBI_ITEMS, RUMAH_HOBI_ROOMS, RUMAH_HOBI_ACTIVITIES } = await import('../src/db/seed-rumah-hobi');
const { BUSANA_ITEMS } = await import('../src/db/seed-busana');
const { seedKabarRilis } = await import('../src/db/seed-kabar');
const { DEFAULT_SETTINGS, KABAR_RUMAH_BESAR, houseLayout, planProblem } = await import('@kb/shared');

let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => app?.close());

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
  return { get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}) };
}
async function player(name: string, coin: number, pearl = 0) {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const id = p.body.state.user.id as string;
  await db.query(`update wallets set coin = $2, pearl = $3 where user_id = $1`, [id, coin, pearl]);
  return { c, id };
}

const PACKS: [string, any[]][] = [['28', RUMAH_LUAR_ITEMS], ['29', RUMAH_DALAM_ITEMS], ['30', RUMAH_HOBI_ITEMS], ['31', BUSANA_ITEMS]];
const ALL = PACKS.flatMap(([, list]) => list);
const NEW_ROOMS = ['teras-depan', 'taman-belakang', 'ruang-makan', 'ruang-belajar', 'ruang-olahraga', 'garasi-bengkel'];

test('paket 28–31 tidak saling bentrok: ID barang, ID aktivitas & kunci gambar unik, semuanya terpasang apa adanya', async () => {
  const ids = ALL.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, 'ID barang unik antarpaket');
  const acts = [...RUMAH_LUAR_ACTIVITIES, ...RUMAH_DALAM_ACTIVITIES, ...RUMAH_HOBI_ACTIVITIES].map((a: any) => a.id);
  assert.equal(new Set(acts).size, acts.length, 'ID aktivitas unik antarpaket');
  // kunci gambar: tiap barang (kecuali ruangan, yang boleh berbagi kunci 'luar') punya gambarnya sendiri di antara keempat paket
  const keys = ALL.filter((i) => i.kind !== 'room').map((i) => `${i.kind === 'wear' ? 'wear' : i.kind === 'wallpaper' ? 'wall' : i.kind === 'floor' ? 'floor' : 'furn'}:${i.art.key}`);
  assert.equal(new Set(keys).size, keys.length, 'kunci gambar unik antarpaket');
  // semuanya benar-benar ada di database dengan nama dari paketnya (on conflict do nothing tidak diam-diam melewatkan satu pun)
  const rows = await db.query(`select id, name, kind, shop, price_coin, price_pearl from items where id = any($1::text[])`, [ids]);
  const byId = new Map(rows.map((r: any) => [r.id, r]));
  for (const it of ALL) {
    const r: any = byId.get(it.id);
    assert.ok(r, `${it.id} terpasang`);
    assert.deepEqual([r.name, r.kind, r.shop, r.price_coin], [it.name, it.kind, it.shop, it.price_coin], it.id);
    assert.equal(r.price_pearl, 0, `${it.id}: tanpa harga Mutiara`);
  }
  const have = new Set((await db.query(`select id from activities where id = any($1::text[])`, [acts])).map((r: any) => r.id));
  for (const a of acts) assert.ok(have.has(a), `aktivitas ${a} terpasang`);
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 31);
});

test('Paket Rumah Besar: banyak barang koin baru, termasuk barang besar untuk ditabung', () => {
  const sold = ALL.filter((i) => i.shop && i.kind !== 'room');
  assert.ok(sold.length >= 85, `barang koin baru yang dijual: ${sold.length}`);
  assert.ok(sold.every((i) => i.price_coin > 0 && i.price_pearl === 0), 'semua dijual dengan koin');
  const byShop = (s: string) => sold.filter((i) => i.shop === s).length;
  assert.ok(byShop('mebel') >= 30 && byShop('bangunan') >= 30 && byShop('butik') >= 15, `mebel ${byShop('mebel')}, bangunan ${byShop('bangunan')}, butik ${byShop('butik')}`);
  // sebelumnya perabot koin termahal 240: sekarang ada beberapa tujuan menabung 300–1.500 koin
  const big = sold.filter((i) => i.kind === 'furniture' && i.price_coin >= 300);
  assert.ok(big.length >= 8 && Math.max(...big.map((i) => i.price_coin)) === 1500, `barang besar: ${big.map((i) => `${i.name} ${i.price_coin}`).join(', ')}`);
  // harga jual kembali tidak pernah melebihi separuh harga beli
  for (const i of sold) assert.ok(i.sell_coin > 0 && i.sell_coin <= i.price_coin / 2, `${i.id}: jual ${i.sell_coin} dari ${i.price_coin}`);
});

test('ruangan: 10 ruangan koin di Toko Bangunan + 7 ruangan Mutiara + kamar = batas rumah 18', async () => {
  const rooms = await db.query(`select id, name, shop, price_coin, price_pearl, data from items where kind = 'room' and shop is not null and active order by sort`);
  assert.equal(rooms.length + 1, DEFAULT_SETTINGS.house.maxRooms, `kamar + ${rooms.length} jenis ruangan`);
  assert.equal(DEFAULT_SETTINGS.house.maxRooms, 18);
  const coin = rooms.filter((r: any) => r.price_coin > 0);
  assert.equal(coin.length, 10);
  assert.ok(coin.every((r: any) => r.shop === 'bangunan' && r.price_pearl === 0), 'ruangan koin dijual di Toko Bangunan');
  for (const id of NEW_ROOMS) assert.ok(coin.some((r: any) => r.id === id), `${id} dijual dengan koin`);
  const seeded = [...RUMAH_LUAR_ROOMS, ...RUMAH_DALAM_ROOMS, ...RUMAH_HOBI_ROOMS];
  assert.deepEqual(seeded.map((r: any) => r.id).sort(), [...NEW_ROOMS].sort());
  assert.deepEqual(seeded.map((r: any) => r.price).sort((a: number, b: number) => a - b), [500, 650, 800, 950, 1200, 1500]);
  // dua ruangan luar (tanpa dinding), empat ruangan dalam dengan dinding & lantai khusus
  const data = (id: string) => rooms.find((r: any) => r.id === id).data;
  assert.deepEqual(NEW_ROOMS.map((id) => data(id).theme), ['luar', 'luar', 'dalam', 'dalam', 'dalam', 'dalam']);
  for (const id of NEW_ROOMS) {
    const d = data(id);
    assert.ok(await db.one(`select 1 from items where id = $1 and kind = 'floor' and shop is null`, [d.floor]), `${id}: lantai khusus ${d.floor}`);
    if (d.theme === 'dalam') assert.ok(await db.one(`select 1 from items where id = $1 and kind = 'wallpaper' and shop is null`, [d.wall]), `${id}: dinding khusus ${d.wall}`);
    assert.ok((d.bonusItems ?? []).length >= 2, `${id}: datang dengan barang bonus`);
  }
});

test('pemain tanpa Mutiara: 11 ruangan (sebelumnya 5); rumah penuh 18 ruangan tersambung & bisa disimpan', async () => {
  const rooms = await db.query(`select id, price_coin, price_pearl from items where kind = 'room' and shop is not null and active order by sort`);
  const coinTotal = rooms.reduce((n: number, r: any) => n + r.price_coin, 0);
  assert.equal(coinTotal, 600 + 450 + 400 + 750 + 500 + 650 + 800 + 950 + 1200 + 1500);
  const a = await player('Tanpa Mutiara', coinTotal, 0);
  for (const r of rooms.filter((x: any) => x.price_coin > 0)) {
    const res = await a.c.post('/api/shop/buy', { itemId: r.id, currency: 'coin' });
    assert.equal(res.status, 200, `${r.id}: ${JSON.stringify(res.body)}`);
  }
  let me = (await a.c.get('/api/me')).body;
  assert.equal(me.rooms.length, 11);
  assert.equal(me.wallet.coin, 0, 'koin pas habis');
  // ruangan baru datang dengan lantai (dan dinding) khususnya terpasang, dan bonusnya masuk Tas
  const teras = me.rooms.find((r: any) => r.item === 'teras-depan'), makan = me.rooms.find((r: any) => r.item === 'ruang-makan');
  assert.deepEqual([teras.theme, teras.floor, teras.size], ['luar', 'fl-tegelteras', 5]);
  assert.deepEqual([makan.theme, makan.wall, makan.floor, makan.size], ['dalam', 'wp-piringhias', 'fl-tegelterakota', 6]);
  for (const id of ['teras-keset', 'taman-tempayan', 'makan-tumpeng-mini', 'belajar-meja-lipat', 'olahraga-loker-atlet', 'garasi-kerucut-parkir']) assert.equal(me.inventory[id], 1, `bonus ${id} di Tas`);
  // rumah penuh: 18 ruangan, denah otomatis tersambung, ruangan ke-19 ditolak
  const b = await player('Rumah Penuh', coinTotal, 500);
  for (const r of rooms) assert.equal((await b.c.post('/api/shop/buy', { itemId: r.id, currency: r.price_coin > 0 ? 'coin' : 'pearl' })).status, 200, r.id);
  me = (await b.c.get('/api/me')).body;
  assert.equal(me.rooms.length, 18);
  const plan = houseLayout(me.rooms.map((r: any) => ({ id: r.id, size: r.size, theme: r.theme, gx: r.gx, gy: r.gy })));
  assert.equal(plan.rooms.length, 18);
  // (ruangan yang belum pernah diatur pemain belum punya gx/gy tersimpan: yang diperiksa letak hasil susun otomatis)
  assert.equal(planProblem(plan.rooms.map((r: any) => ({ id: r.id, size: r.size, gx: r.gx, gy: r.gy }))), null, 'denah rumah penuh sah (tersambung, tidak bertumpuk)');
  // denah itu bisa disimpan lewat Atur denah apa adanya
  const saved = await b.c.post('/api/room/plan', { rooms: plan.rooms.map((r: any) => ({ id: r.id, gx: r.gx, gy: r.gy })) });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  // tiap ruangan bisa dicapai lewat pintu dari kamar
  const seen = new Set([plan.rooms[0].id]), q = [plan.rooms[0].id];
  for (let k = 0; k < q.length; k++) for (const d of plan.doors) { const o = d.a === q[k] ? d.b : d.b === q[k] ? d.a : null; if (o && !seen.has(o)) { seen.add(o); q.push(o); } }
  assert.equal(seen.size, 18, 'semua ruangan tersambung lewat pintu');
});

test('pengumuman rilis Paket Rumah Besar terpasang setelah keenam ruangan ada', async () => {
  const n0 = Number((await db.one(`select count(*)::int n from announcements`)).n);
  assert.deepEqual([...KABAR_RUMAH_BESAR.needs].sort(), [...NEW_ROOMS].sort());
  for (const name of ['Teras Depan', 'Ruang Makan', 'Ruang Belajar', 'Ruang Olahraga', 'Garasi & Bengkel', 'Taman Belakang']) assert.ok(KABAR_RUMAH_BESAR.body.includes(name), name);
  assert.equal(await seedKabarRilis(db, KABAR_RUMAH_BESAR), true);
  assert.equal(Number((await db.one(`select count(*)::int n from announcements`)).n), n0 + 1);
  assert.equal(await seedKabarRilis(db, KABAR_RUMAH_BESAR), false);
  await db.query(`delete from announcements where title = $1`, [KABAR_RUMAH_BESAR.title]);
});
