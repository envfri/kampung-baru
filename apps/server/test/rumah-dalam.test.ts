// Paket konten 29 (Rumah Dalam): Ruang Makan & Ruang Belajar di Toko Bangunan (koin) dan 24 mebel koin di Mebel Jati —
// item di toko yang benar dengan harga & harga jual sesuai, dinding / lantai / mebel khas ruangan tidak dijual, gambar
// terdaftar & sah di 4 arah dan tetap di dalam petaknya, dinding & lantai berpola, ikon ruangan bertema; tiap ruangan
// dibeli dengan koin, langsung memakai dinding & lantai khususnya dan memberi mebel khas + dinding + lantai tepat sekali
// (aman dengan requestId); aktivitas memakai animasi yang ada dan bisa dipakai; paket hanya sekali & tidak menimpa
// ubahan admin.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';
import {
  ACTIVITY_ANIMS, ACTIVITY_EFFECTS, DEFAULT_SETTINGS, RUMAH_DALAM_ART, activityFits, builtinCatalog, footprint, houseDraws, houseLayout, itemIcon, renderRoom, rotSteps, shade,
} from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { RUMAH_DALAM_ITEMS, RUMAH_DALAM_ACTIVITIES, RUMAH_DALAM_ROOMS, seedPackV29 } = await import('../src/db/seed-rumah-dalam');
const { invalidateCaches } = await import('../src/lib/core');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { await app?.close(); });

const ITEMS: Record<string, any> = Object.fromEntries(RUMAH_DALAM_ITEMS.map((i) => [i.id, i]));
const FURN = RUMAH_DALAM_ITEMS.filter((i) => i.kind === 'furniture');
const SOLD = FURN.filter((i) => i.shop === 'mebel');
/** id → [harga koin, lebar, dalam] */
const PRICE: Record<string, [number, number, number]> = {
  'makan-meja-bundar': [420, 2, 2], 'makan-kursi': [60, 1, 1], 'makan-lemari-kasa': [350, 2, 1], 'makan-tudung-saji': [90, 1, 1], 'makan-bakul-nasi': [65, 1, 1],
  'makan-teko-blirik': [80, 1, 1], 'makan-bufet': [240, 2, 1], 'makan-tatakan-buah': [85, 1, 1], 'makan-troli-saji': [130, 1, 1],
  'belajar-rak-tinggi': [380, 2, 1], 'belajar-meja-komputer': [260, 2, 1], 'belajar-kursi-putar': [70, 1, 1], 'belajar-bola-dunia': [140, 1, 1], 'belajar-papan-tulis': [170, 2, 1],
  'belajar-kursi-baca': [160, 1, 1], 'belajar-tumpukan-buku': [40, 1, 1], 'belajar-rak-piala': [150, 1, 1], 'belajar-lampu-baca': [75, 1, 1], 'belajar-meja-sains': [180, 1, 1],
  'dalam-lampu-lengkung': [110, 1, 1], 'dalam-tikar-pandan': [70, 2, 2], 'dalam-rak-sudut': [120, 1, 1], 'dalam-meja-pot': [55, 1, 1], 'dalam-sekat-rotan': [150, 2, 1],
};
const ROOMS: Record<string, { size: number; price: number; wall: string; floor: string; bonus: string }> = {
  'ruang-makan': { size: 6, price: 800, wall: 'wp-piringhias', floor: 'fl-tegelterakota', bonus: 'makan-tumpeng-mini' },
  'ruang-belajar': { size: 5, price: 650, wall: 'wp-papankapur', floor: 'fl-parketsirip', bonus: 'belajar-meja-lipat' },
};
const EXCLUSIVE = Object.values(ROOMS).flatMap((r) => [r.bonus, r.wall, r.floor]);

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
    let b: any = res.body;
    try { b = JSON.parse(res.body); } catch { /* bukan JSON */ }
    return { status: res.statusCode, body: b };
  };
  return { call, get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}) };
}
async function player(name: string, coin = 0, pearl = 0) {
  const c = client();
  await c.post('/api/auth/guest');
  assert.equal((await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing' })).status, 200);
  const me = (await c.get('/api/me')).body;
  await db.query(`update wallets set coin = $2, pearl = $3 where user_id = $1`, [me.user.id, coin, pearl]);
  return { c, id: me.user.id as string };
}

/** semua tag SVG tertutup rapi dan tidak ada nilai rusak */
function wellFormed(svg: string) {
  const stack: string[] = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, name, , self] = m;
    if (self) continue;
    if (close) { if (stack.pop() !== name) return false; } else stack.push(name);
  }
  return stack.length === 0 && !/undefined|NaN|Infinity|\[object/.test(svg);
}
const draw = (id: string, r: number, size = 4) => {
  const f = footprint(ITEMS[id], r);
  return renderRoom({ size, layout: [{ i: id, x: Math.floor((size - f.w) / 2), y: Math.floor((size - f.d) / 2), r }], items: ITEMS } as any);
};
const furnOnly = (svg: string) => svg.slice(svg.indexOf('class="furn'));

/* ------------------------------ katalog ------------------------------ */

test('paket 29: 2 ruangan koin di Toko Bangunan, 24 mebel koin di Mebel Jati, 6 barang khusus ruangan; harga & ukuran sesuai', async () => {
  assert.equal(RUMAH_DALAM_ITEMS.length, 32);
  assert.equal(new Set(RUMAH_DALAM_ITEMS.map((i) => i.id)).size, 32, 'id unik');
  const rows = await db.query(`select * from items where id = any($1::text[])`, [RUMAH_DALAM_ITEMS.map((i) => i.id)]);
  assert.equal(rows.length, 32, 'semua masuk katalog');
  const byId = Object.fromEntries(rows.map((r: any) => [r.id, r]));
  for (const it of RUMAH_DALAM_ITEMS) {
    const r = byId[it.id];
    assert.ok(r.active, `${it.id} aktif`);
    assert.equal(r.available_to ?? null, null, `${it.id}: dijual tetap`);
    assert.deepEqual([r.kind, r.shop, r.art.type, r.art.key], [it.kind, it.shop, 'builtin', it.art.key], it.id);
    assert.equal(Number(r.price_pearl), 0, `${it.id}: bukan barang Mutiara`);
    assert.ok(r.name.length >= 5 && r.name.length <= 28 && r.description.length >= 30, `${it.id}: nama & deskripsi`);
    assert.ok(!/pet society|pou\b/i.test(`${r.name} ${r.description}`), `${it.id}: tanpa nama game lain`);
  }
  // mebel koin: Mebel Jati, harga sesuai tabel, jual kembali 40%, ukuran petak
  assert.deepEqual(SOLD.map((i) => i.id).sort(), Object.keys(PRICE).sort());
  assert.equal(SOLD.length, 24);
  for (const [id, [price, w, d]] of Object.entries(PRICE)) {
    const r = byId[id];
    assert.deepEqual([r.kind, r.shop, Number(r.price_coin), r.sell_coin, r.data.w, r.data.d], ['furniture', 'mebel', price, Math.round(price * 0.4), w, d], id);
    assert.deepEqual(footprint(r), { w, d, flat: id === 'dalam-tikar-pandan' }, `${id}: petak`);
  }
  // sebagian besar 40–260 koin; tiap ruangan punya 1–2 mebel andalan 300–1500 koin
  const prices = Object.values(PRICE).map((p) => p[0]);
  assert.ok(prices.filter((p) => p >= 40 && p <= 260).length >= 20 && prices.every((p) => p >= 40 && p <= 1500));
  for (const pre of ['makan-', 'belajar-']) { const n = Object.entries(PRICE).filter(([id, p]) => id.startsWith(pre) && p[0] >= 300).length; assert.ok(n >= 1 && n <= 2, `${pre}: ${n} mebel andalan`); }
  assert.deepEqual(['makan-', 'belajar-', 'dalam-'].map((pre) => SOLD.filter((i) => i.id.startsWith(pre)).length), [9, 10, 5]);
  // dua ruangan: koin, Toko Bangunan, ruangan dalam, dinding & lantai awal khusus, barang bonus
  assert.deepEqual(RUMAH_DALAM_ROOMS.map((r) => r.id), Object.keys(ROOMS));
  for (const [id, r] of Object.entries(ROOMS)) {
    const it = byId[id];
    assert.deepEqual([it.kind, it.shop, Number(it.price_coin), Number(it.price_pearl), it.sell_coin, it.data.size, it.data.theme], ['room', 'bangunan', r.price, 0, 0, r.size, 'dalam'], id);
    assert.deepEqual([it.data.wall, it.data.floor, it.data.bonusItems], [r.wall, r.floor, [r.bonus, r.wall, r.floor]], `${id}: dinding, lantai & bonus`);
    assert.deepEqual([byId[r.wall].kind, byId[r.floor].kind, byId[r.bonus].kind], ['wallpaper', 'floor', 'furniture']);
    for (const b of [r.wall, r.floor, r.bonus]) assert.equal(byId[b].data.room, id, `${b} milik ${id}`);
    assert.ok(new RegExp(`${r.size}×${r.size}`).test(it.description), `${id}: deskripsi menyebut ukuran`);
  }
  // barang khusus ruangan: tidak dijual, tanpa harga, tidak bisa dijual kembali
  const exclusive = RUMAH_DALAM_ITEMS.filter((i) => i.shop === null);
  assert.deepEqual(exclusive.map((i) => i.id).sort(), [...EXCLUSIVE].sort());
  for (const it of exclusive) assert.deepEqual([Number(byId[it.id].price_coin), Number(byId[it.id].price_pearl), byId[it.id].sell_coin, byId[it.id].shop], [0, 0, 0, null], it.id);
  // rumah tetap memuat semua jenis ruangan
  const types = (await db.query(`select id from items where kind = 'room' and shop is not null and active`)).length;
  assert.ok(types + 1 <= DEFAULT_SETTINGS.house.maxRooms, `kamar + ${types} jenis ruangan muat dalam batas ${DEFAULT_SETTINGS.house.maxRooms}`);
  // katalog pemain memuat semuanya
  const cat = (await client().get('/api/catalog')).body;
  for (const id of Object.keys(ITEMS)) assert.ok(cat.items.some((i: any) => i.id === id), `${id} di /api/catalog`);
  for (const a of RUMAH_DALAM_ACTIVITIES) assert.ok(cat.activities.some((x: any) => x.id === a.id), `${a.id} di /api/catalog`);
});

test('paket 29: id item, bentuk gambar & id aktivitas tidak bertabrakan dengan isi katalog lain', async () => {
  const mine = new Set(RUMAH_DALAM_ITEMS.map((i) => i.id));
  const others = await db.query(`select id, art from items where not (id = any($1::text[]))`, [[...mine]]);
  assert.ok(others.length > 300, 'katalog lama ada');
  const keys = new Set(RUMAH_DALAM_ITEMS.map((i) => i.art.key));
  assert.equal(keys.size, RUMAH_DALAM_ITEMS.length, 'tiap barang punya bentuk gambar sendiri');
  for (const o of others) assert.ok(!(o.art?.type === 'builtin' && keys.has(o.art.key)), `${o.id} tidak memakai bentuk ${o.art?.key}`);
  // tidak menimpa barang lama: baris di database sama persis dengan isi paket (bukan sisa paket lain)
  for (const it of RUMAH_DALAM_ITEMS) assert.equal((await db.one(`select name from items where id = $1`, [it.id])).name, it.name, it.id);
  const acts = await db.query(`select id, name from activities`);
  assert.equal(new Set(acts.map((a: any) => a.id)).size, acts.length, 'id aktivitas unik');
  for (const a of RUMAH_DALAM_ACTIVITIES) assert.equal(acts.find((x: any) => x.id === a.id)?.name, a.name, `${a.id}: milik paket ini`);
});

/* ------------------------------ gambar ------------------------------ */

test('gambar: 26 mebel terdaftar, sah di 4 arah (arah 1 & 3 dicerminkan, 2 & 3 tampak belakang), ikon toko', () => {
  const art = [...RUMAH_DALAM_ART.makan, ...RUMAH_DALAM_ART.belajar, ...RUMAH_DALAM_ART.umum, ...RUMAH_DALAM_ART.khas];
  assert.deepEqual(art.slice().sort(), FURN.map((i) => i.art.key).sort(), 'tiap mebel punya gambar sendiri');
  assert.equal(FURN.length, 26);
  assert.deepEqual(RUMAH_DALAM_ART.khas.slice().sort(), FURN.filter((i) => i.shop === null).map((i) => i.art.key).sort());
  const cat = builtinCatalog();
  for (const it of FURN) {
    const def = cat.furniture.find((f) => f.key === it.art.key);
    assert.ok(def && def.label.length > 4 && /^#[0-9A-Fa-f]{6}$/.test(def.colors.main), `${it.art.key} terdaftar untuk admin (label & warna)`);
    assert.equal(rotSteps(it as any), 4, `${it.id}: 4 arah`);
    const out = [0, 1, 2, 3].map((r) => draw(it.id, r));
    out.forEach((svg, r) => assert.ok(wellFormed(svg), `${it.id} arah ${r}: SVG sah`));
    assert.ok(!out[0].includes('class="rot"') && out[1].includes('class="rot"') && !out[2].includes('class="rot"') && out[3].includes('class="rot"'), `${it.id}: arah 1 & 3 dicerminkan`);
    assert.ok(!out[0].includes('class="back"') && !out[1].includes('class="back"') && out[2].includes('class="back"') && out[3].includes('class="back"'), `${it.id}: arah 2 & 3 tampak belakang`);
    assert.ok(furnOnly(out[0]).length > 800 && furnOnly(out[2]).length > 600, `${it.id}: gambar tidak kosong`);
    assert.ok(furnOnly(out[0]).length < 28000, `${it.id}: gambar tidak terlalu berat (${furnOnly(out[0]).length})`);
    assert.notEqual(furnOnly(out[0]), furnOnly(out[2]).replace('<g class="back">', ''), `${it.id}: tampak belakang digambar ulang`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 500, `${it.id}: ikon toko`);
    assert.ok(wellFormed(renderRoom({ size: 8, layout: [{ i: it.id, x: 2, y: 2, r: 3 }], items: ITEMS } as any)), `${it.id}: ruang 8×8`);
    assert.ok(wellFormed(renderRoom({ size: 4, layout: [{ i: it.id, x: 0, y: 0, r: 2 }], items: ITEMS, edit: true, sel: 0 } as any)), `${it.id}: mode atur`);
  }
  // warna dari admin dipakai
  const merah = { ...ITEMS['makan-kursi'], art: { type: 'builtin', key: 'makankursi', colors: { main: '#123456', accent: '#ABCDEF' } } };
  const svg = renderRoom({ size: 4, layout: [{ i: 'k', x: 1, y: 1 }], items: { k: merah } } as any);
  assert.ok(svg.includes(shade('#ABCDEF', 0.14)) && svg.includes(shade('#123456', 0.14)) && !svg.includes(shade('#C8463D', 0.14)), 'warna dari admin terpakai (bantalan & kayu)');
  // hiasan sisi depan tidak terlihat dari belakang: layar komputer, coretan kapur, punggung buku, jala kawat lemari
  const front = (id: string, mark: string) => { const [a, b] = [0, 2].map((r) => furnOnly(draw(id, r))); assert.ok(a.includes(mark) && !b.includes(mark), `${id}: ${mark} hanya dari depan`); };
  front('belajar-meja-komputer', '#27435F');
  front('belajar-papan-tulis', '#2F6B4F');
  front('belajar-rak-tinggi', '#9A6FC0');
  front('makan-lemari-kasa', '#4E5B52');
  // layar komputer & gelembung labu berkedip pelan (kelas blink, diam saat gerak dikurangi lewat CSS game)
  assert.ok(furnOnly(draw('belajar-meja-komputer', 0)).includes('class="blink"') && furnOnly(draw('belajar-meja-sains', 0)).includes('class="blink"'));
});

test('gambar: tiap mebel tetap di dalam petaknya (titik poligon, lingkaran & elips), dari depan maupun belakang', () => {
  // ruang 6×6: petak 34 px. Mebel di (2, 2); batas kiri / kanan = sudut petak, batas bawah = sudut depan (+ kelonggaran garis)
  const T = 34, X = 2, Y = 2, M = 4;
  for (const it of FURN) {
    const f = footprint(it as any);
    const left = 400 + (X - (Y + f.d)) * T, right = 400 + (X + f.w - Y) * T, bottom = 150 + (X + f.w + Y + f.d) * (T / 2), top = 150 + (X + Y) * (T / 2) - 135 * (T / 32);
    for (const r of [0, 2]) {
      // kelompok bertransformasi translate (daun sirih gading) memakai koordinat lokal: dilewati
      const svg = furnOnly(renderRoom({ size: 6, layout: [{ i: it.id, x: X, y: Y, r }], items: ITEMS } as any)).replace(/<g transform="translate[^"]*"[^>]*>.*?<\/g>/gs, '');
      const pts: [number, number][] = [];
      for (const m of svg.matchAll(/points="([^"]+)"/g)) for (const p of m[1].trim().split(/\s+/)) { const [a, b] = p.split(',').map(Number); pts.push([a, b]); }
      for (const m of svg.matchAll(/<(?:circle|ellipse)[^>]*?cx="([-\d.]+)"[^>]*?cy="([-\d.]+)"/g)) pts.push([Number(m[1]), Number(m[2])]);
      // titik mutlak M / L di path (garis, anyaman, corak)
      for (const d of svg.matchAll(/ d="([^"]+)"/g)) for (const m of d[1].matchAll(/[ML](-?[\d.]+)[ ,](-?[\d.]+)/g)) pts.push([Number(m[1]), Number(m[2])]);
      assert.ok(pts.length >= 12, `${it.id} arah ${r}: ada titik untuk dicek (${pts.length})`);
      for (const [a, b] of pts) assert.ok(a >= left - M && a <= right + M && b <= bottom + M && b >= top, `${it.id} arah ${r}: titik (${a}, ${b}) di luar petak [${left}..${right}, ≤ ${bottom}]`);
    }
  }
  // tikar datar: tidak menghalangi petak (mebel lain boleh di atasnya)
  assert.equal(footprint(ITEMS['dalam-tikar-pandan']).flat, true);
});

test('gambar: dinding & lantai khusus sah, berpola, terdaftar; ikon ruangan bertema; rumah dengan kedua ruangan', () => {
  const plain = renderRoom({ size: 6, layout: [], items: {} } as any);
  const decos = RUMAH_DALAM_ITEMS.filter((i) => i.kind === 'wallpaper' || i.kind === 'floor');
  assert.equal(decos.length, 4);
  const cat = builtinCatalog();
  for (const it of decos) {
    const key = it.art.key, isWall = it.kind === 'wallpaper';
    assert.ok((isWall ? RUMAH_DALAM_ART.wallpaper : RUMAH_DALAM_ART.floor).includes(key), `${key} terdaftar di paket`);
    assert.ok((isWall ? cat.wallpaper : cat.floor).some((w) => w.key === key), `${key} terdaftar untuk admin`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 400, `${it.id}: ikon sah`);
    for (const size of [3, 4, 5, 6, 8]) {
      const room = renderRoom({ size, layout: [], items: {}, ...(isWall ? { wall: it } : { floor: it }) } as any);
      assert.ok(wellFormed(room), `${it.id}: ruang ${size}×${size} sah`);
      if (size === 6) assert.ok(room.length > plain.length + 3000 && room.length < plain.length + 40000, `${it.id}: pola digambar, tidak terlalu berat (${room.length - plain.length})`);
    }
    assert.ok(wellFormed(renderRoom({ size: 5, layout: [], items: {}, edit: true, ...(isWall ? { wall: it } : { floor: it }) } as any)), `${it.id}: mode atur`);
    // petak lantai tetap bisa diketuk: pola tidak menangkap ketukan
    if (!isWall) { const room = renderRoom({ size: 4, layout: [], items: {}, floor: it } as any); assert.equal(room.split('class="fl"').length - 1, 16, `${it.id}: 16 petak`); }
  }
  // warna khas terpakai: lambri hijau & tegel terakota, papan kapur & parket
  const makan = renderRoom({ size: 6, layout: [], items: {}, wall: ITEMS['wp-piringhias'], floor: ITEMS['fl-tegelterakota'] } as any);
  assert.ok(makan.includes('#7FA98A') && makan.includes('#D98E5F') && makan.includes('#3F7FBF'), 'ruang makan: lambri, tegel & piring hias');
  const belajar = renderRoom({ size: 5, layout: [], items: {}, wall: ITEMS['wp-papankapur'], floor: ITEMS['fl-parketsirip'] } as any);
  assert.ok(belajar.includes('#2F6B4F') && belajar.includes('#D2A56E') && belajar.includes('#F7B2C4'), 'ruang belajar: papan kapur, parket & kartu huruf');
  // ikon ruangan: dinding, lantai & mebel utamanya sendiri (bukan dinding polos bawaan)
  const tamu = itemIcon({ id: 'ruang-tamu', kind: 'room', name: 'Ruang Tamu', art: { type: 'builtin', key: 'dalam' }, data: { size: 6, theme: 'dalam' } } as any);
  for (const id of Object.keys(ROOMS)) {
    const it = ITEMS[id];
    assert.ok(RUMAH_DALAM_ART.room.includes(it.art.key), `${id}: bentuk ikon ${it.art.key}`);
    assert.ok(cat.room.some((r) => r.key === it.art.key), `${id}: bentuk ruangan terdaftar untuk admin`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > tamu.length + 2000, `${id}: ikon bertema`);
  }
  // rumah tersambung dengan kedua ruangan & mebel khasnya: urutan gambar sah
  const plan = houseLayout([{ id: 'kamar', size: 6 }, ...RUMAH_DALAM_ROOMS.map((r) => ({ id: r.id, size: r.size }))] as any);
  const parts = houseDraws(plan, Object.fromEntries(RUMAH_DALAM_ROOMS.map((r) => [r.id, { layout: [{ i: r.bonus, x: 1, y: 1 }, { i: r.id === 'ruang-makan' ? 'makan-meja-bundar' : 'belajar-rak-tinggi', x: 2, y: 3, r: 1 }], wall: ITEMS[r.wall], floor: ITEMS[r.floor] }])) as any, ITEMS);
  assert.ok(parts.filter((p) => p.key.startsWith('f:')).length === 4 && parts.every((p) => wellFormed(p.h)), 'rumah: gambar sah');
});

/* ------------------------------ aktivitas ------------------------------ */

test('aktivitas: animasi yang ada, menunjuk mebel paket ini, efek & jeda wajar; lebih dari separuh mebel bisa dipakai', async () => {
  const acts = await db.query(`select id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message from activities where id = any($1::text[])`, [RUMAH_DALAM_ACTIVITIES.map((a) => a.id)]);
  assert.equal(acts.length, RUMAH_DALAM_ACTIVITIES.length);
  assert.equal(acts.length, 20);
  const keys = new Set(FURN.map((i) => 'art:' + i.art.key));
  for (const a of acts) {
    assert.ok(ACTIVITY_ANIMS[a.anim], `${a.id}: animasi ${a.anim}`);
    assert.ok(['tidur', 'duduk', 'mandi', 'lihat', 'siram', 'baca', 'masak', 'main', 'olahraga', 'gowes', 'musik', 'kopi'].includes(a.anim), `${a.id}: animasi lama (tanpa CSS baru)`);
    assert.ok(a.targets.length === 1 && keys.has(a.targets[0]), `${a.id}: target mebel paket 29`);
    assert.ok(activityFits(a.targets, FURN.find((i) => 'art:' + i.art.key === a.targets[0]) as any));
    for (const [k, v] of Object.entries(a.effects as Record<string, number>)) assert.ok((ACTIVITY_EFFECTS as readonly string[]).includes(k) && Math.abs(v) <= 10 && v !== 0, `${a.id}: efek ${k} ${v}`);
    assert.ok(a.xp >= 1 && a.xp <= 4, `${a.id}: XP ${a.xp}`);
    assert.ok(a.cooldown_sec >= 300 && a.cooldown_sec <= 1800, `${a.id}: jeda ${a.cooldown_sec}`);
    // makanan gratis dari mebel: kecil & berjeda panjang (seperti kulkas / penanak nasi)
    if (a.effects.kenyang) assert.ok(a.effects.kenyang <= 8 && a.cooldown_sec >= 1200, `${a.id}: kenyang ${a.effects.kenyang} tiap ${a.cooldown_sec} dtk`);
    assert.deepEqual([a.coins, a.reward_item, a.daily_limit], [0, null, 0], `${a.id}: tanpa hadiah koin / barang`);
    assert.ok(a.message.includes('{pet}') && a.name.length >= 4 && a.name.length <= 24, `${a.id}: nama & pesan`);
  }
  // satu aktivitas per mebel; mebel tanpa aktivitas = hiasan
  const by = Object.fromEntries(acts.map((a: any) => [a.targets[0].slice(4), a]));
  assert.equal(Object.keys(by).length, acts.length, 'satu aktivitas per bentuk mebel');
  const hiasan = FURN.filter((i) => !by[i.art.key]).map((i) => i.id);
  assert.deepEqual(hiasan.sort(), ['belajar-lampu-baca', 'dalam-lampu-lengkung', 'dalam-rak-sudut', 'dalam-sekat-rotan', 'dalam-tikar-pandan', 'makan-bufet']);
  assert.ok(SOLD.filter((i) => by[i.art.key]).length * 2 >= SOLD.length, 'setidaknya separuh mebel yang dijual bisa dipakai');
  // duduk di ruang makan, membaca di ruang belajar
  assert.equal(by.makankursi.anim, 'duduk');
  assert.deepEqual(['belajarrak', 'belajarpapan', 'belajarbuku', 'belajarlipat'].map((k) => by[k].anim), ['baca', 'baca', 'baca', 'baca']);
  assert.deepEqual([by.belajarsofa.anim, by.belajarkursi.anim, by.makanteko.anim, by.dalampot.anim], ['duduk', 'duduk', 'kopi', 'siram']);
});

/* ------------------------------ paket ------------------------------ */

test('paket 29: hanya sekali, menaikkan versi katalog, content_pack ≥ 29, tidak menimpa ubahan admin', async () => {
  assert.equal(await seedPackV29(db), false, 'sudah dijalankan saat server mulai');
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 29);
  assert.ok(await db.one(`select 1 from settings where key = 'pack_rumahdalam29'`));
  await db.query(`update items set price_coin = 999, name = 'Ruang Admin' where id = 'ruang-makan'`);
  await db.query(`update items set price_coin = 77, sell_coin = 1, data = jsonb_set(data, '{w}', '1') where id = 'makan-bufet'`);
  await db.query(`update activities set xp = 9, anim = 'lihat' where id = 'duduk-kursi-makan'`);
  await db.query(`delete from items where id = 'dalam-meja-pot'`);
  await db.query(`delete from activities where id = 'siram-sirih-gading'`);
  await db.query(`delete from settings where key = 'pack_rumahdalam29'`);
  const ver = Number((await db.one(`select value from settings where key = 'catalog_version'`))?.value ?? 0);
  const n0 = Number((await db.one(`select count(*)::int n from items`)).n);
  assert.equal(await seedPackV29(db), true);
  assert.equal(Number((await db.one(`select count(*)::int n from items`)).n), n0 + 1, 'hanya item yang hilang yang ditambahkan lagi');
  assert.deepEqual(Object.values(await db.one(`select price_coin, name from items where id = 'ruang-makan'`)).map(String), ['999', 'Ruang Admin'], 'ubahan admin tetap');
  const bufet = await db.one(`select price_coin, sell_coin, data from items where id = 'makan-bufet'`);
  assert.deepEqual([Number(bufet.price_coin), bufet.sell_coin, bufet.data.w], [77, 1, 1]);
  assert.deepEqual(Object.values(await db.one(`select xp, anim from activities where id = 'duduk-kursi-makan'`)), [9, 'lihat']);
  assert.ok(await db.one(`select 1 from items where id = 'dalam-meja-pot'`), 'item yang hilang ditambahkan lagi');
  assert.ok(await db.one(`select 1 from activities where id = 'siram-sirih-gading'`), 'aktivitas yang hilang ditambahkan lagi');
  assert.ok(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value) > ver, 'versi katalog naik');
  assert.equal(await seedPackV29(db), false);
  // content_pack tidak pernah turun
  await db.query(`update settings set value = '40'::jsonb where key = 'content_pack'`);
  await db.query(`delete from settings where key = 'pack_rumahdalam29'`);
  assert.equal(await seedPackV29(db), true);
  assert.equal(Number((await db.one(`select value from settings where key = 'content_pack'`)).value), 40, 'content_pack tidak turun');
  // paket ini tidak menambah pengaturan lain
  assert.equal((await db.query(`select key from settings where key like '%rumahdalam%'`)).map((r: any) => r.key).join(), 'pack_rumahdalam29');
  await db.query(`update settings set value = '29'::jsonb where key = 'content_pack'`);
  await db.query(`update items set price_coin = 800, name = 'Ruang Makan' where id = 'ruang-makan'`);
  await db.query(`update items set price_coin = 240, sell_coin = 96, data = jsonb_set(data, '{w}', '2') where id = 'makan-bufet'`);
  await db.query(`update activities set xp = 1, anim = 'duduk' where id = 'duduk-kursi-makan'`);
  invalidateCaches();
});

/* ------------------------------ beli & pakai ------------------------------ */

test('beli Ruang Makan & Ruang Belajar dengan koin: koin terpotong, dinding & lantai khusus terpasang, bonus masuk Tas tepat sekali', async () => {
  const { c } = await player('Rumah Dalam', 2000, 50);
  let coin = 2000;
  for (const [id, r] of Object.entries(ROOMS)) {
    // ruangan koin tidak bisa dibeli dengan Mutiara
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'pearl' })).body.error.code, 'wrong_currency');
    // harga yang dilihat pemain berbeda (mis. admin baru mengubahnya): diminta cek ulang, koin tidak terpotong
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin', price: r.price - 1 })).body.error.code, 'price_changed');
    const reqId = `beli-${id}-0001`;
    const res = await c.post('/api/shop/buy', { itemId: id, currency: 'coin', price: r.price, requestId: reqId });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    coin -= r.price;
    assert.equal(res.body.wallet.coin, coin, `${id}: −${r.price} koin`);
    assert.equal(res.body.wallet.pearl, 50, `${id}: Mutiara tidak terpakai`);
    assert.deepEqual(res.body.bonus, [r.bonus, r.wall, r.floor], `${id}: bonus di respons`);
    const room = res.body.rooms.find((x: any) => x.item === id);
    assert.ok(room, `${id}: ruangan dibangun`);
    assert.deepEqual([room.size, room.theme, room.wall, room.floor, room.layout.length], [r.size, 'dalam', r.wall, r.floor, 0], `${id}: ukuran, dinding & lantai khusus`);
    for (const b of [r.bonus, r.wall, r.floor]) assert.equal(res.body.inventory[b], 1, `${id}: ${b} ×1 di Tas`);
    // requestId sama (klik ganda / sinyal lemah): hasil yang sama, tidak memotong / memberi dua kali
    const again = await c.post('/api/shop/buy', { itemId: id, currency: 'coin', requestId: reqId });
    assert.equal(again.status, 200);
    assert.deepEqual(again.body.bonus, res.body.bonus);
    // beli lagi (permintaan baru): sudah punya
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin', requestId: `beli-${id}-0002` })).body.error.code, 'owned', `${id}: hanya sekali`);
    const me = (await c.get('/api/me')).body;
    assert.equal(me.wallet.coin, coin, `${id}: koin tidak terpotong lagi`);
    for (const b of [r.bonus, r.wall, r.floor]) assert.equal(me.inventory[b], 1, `${id}: ${b} tetap ×1`);
    assert.equal(me.rooms.filter((x: any) => x.item === id).length, 1);
  }
  assert.equal(coin, 2000 - 800 - 650);
  let me = (await c.get('/api/me')).body;
  assert.equal(me.rooms.length, 3, 'kamar + 2 ruangan baru');
  // denah rumah: ketiga ruangan tersambung
  assert.equal(houseLayout(me.rooms.map((r: any) => ({ id: r.id, size: r.size, theme: r.theme, gx: r.gx, gy: r.gy }))).rooms.length, 3);
  // mebel khas dari Tas dipasang di ruangannya (diputar) & dipakai
  const makan = me.rooms.find((x: any) => x.item === 'ruang-makan'), belajar = me.rooms.find((x: any) => x.item === 'ruang-belajar');
  assert.equal((await c.post('/api/room', { roomId: makan.id, version: makan.version, layout: [{ i: 'makan-tumpeng-mini', x: 2, y: 2, r: 3 }] })).status, 200);
  const t = await c.post('/api/activity', { activityId: 'cicip-tumpeng-mini', roomId: makan.id, index: 0 });
  assert.equal(t.status, 200, JSON.stringify(t.body));
  assert.match(t.body.result.message, /tumpeng/);
  assert.equal((await c.post('/api/room', { roomId: belajar.id, version: belajar.version, layout: [{ i: 'belajar-meja-lipat', x: 4, y: 4 }] })).status, 200);
  assert.equal((await c.post('/api/activity', { activityId: 'kerjakan-pr-meja-lipat', roomId: belajar.id, index: 0 })).status, 200);
  me = (await c.get('/api/me')).body;
  assert.deepEqual([me.inventory['makan-tumpeng-mini'] ?? 0, me.inventory['belajar-meja-lipat'] ?? 0], [0, 0], 'mebel khas terpasang (keluar dari Tas)');
  // dinding khusus bisa dipakai di kamar (ada di Tas), lantai yang belum dimiliki ditolak
  const kamar = me.rooms[0];
  const set = await c.post('/api/room', { roomId: kamar.id, version: kamar.version, layout: kamar.layout, wall: 'wp-papankapur', floor: 'fl-tegelterakota' });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.deepEqual([set.body.rooms[0].wall, set.body.rooms[0].floor], ['wp-papankapur', 'fl-tegelterakota']);
  const k2 = set.body.rooms[0];
  assert.equal((await c.post('/api/room', { roomId: k2.id, version: k2.version, layout: k2.layout, floor: 'fl-konfeti' })).body.error.code, 'not_owned');
});

test('koin kurang: ruangan tidak dibangun & tidak memberi bonus; barang khusus ruangan tidak bisa dibeli atau dijual', async () => {
  const { c } = await player('Hemat', 700, 100);
  const no = await c.post('/api/shop/buy', { itemId: 'ruang-makan', currency: 'coin' });
  assert.ok(no.status >= 400, 'koin kurang ditolak');
  let me = (await c.get('/api/me')).body;
  assert.deepEqual([me.wallet.coin, me.rooms.length, me.inventory['makan-tumpeng-mini'] ?? 0, me.inventory['wp-piringhias'] ?? 0], [700, 1, 0, 0]);
  for (const id of EXCLUSIVE) for (const currency of ['coin', 'pearl']) assert.equal((await c.post('/api/shop/buy', { itemId: id, currency })).body.error?.code, 'not_for_sale', `${id} (${currency}): tidak dijual`);
  // dapat lewat ruangan, lalu coba dijual: ditolak
  assert.equal((await c.post('/api/shop/buy', { itemId: 'ruang-belajar', currency: 'coin' })).status, 200);
  for (const id of ['belajar-meja-lipat', 'wp-papankapur', 'fl-parketsirip']) assert.equal((await c.post('/api/shop/sell', { itemId: id })).body.error.code, 'not_sellable', `${id}: tidak bisa dijual`);
  me = (await c.get('/api/me')).body;
  assert.deepEqual([me.wallet.coin, me.inventory['belajar-meja-lipat']], [50, 1]);
});

test('beli mebel di Mebel Jati dengan koin, jual kembali 40%, pasang 4 arah & pakai: duduk, baca, minum teh, siram', async () => {
  const { c } = await player('Mebel', 6000, 0);
  let spent = 0;
  for (const it of SOLD) {
    assert.equal((await c.post('/api/shop/buy', { itemId: it.id, currency: 'pearl' })).body.error.code, 'wrong_currency', `${it.id}: koin saja`);
    const r = await c.post('/api/shop/buy', { itemId: it.id, currency: 'coin' });
    assert.equal(r.status, 200, `${it.id}: ${JSON.stringify(r.body)}`);
    spent += it.price_coin;
    assert.equal(r.body.wallet.coin, 6000 - spent, `${it.id}: −${it.price_coin} koin`);
  }
  assert.equal(spent, 3650, 'harga semua mebel baru');
  // jual kembali: 40% dari harga beli
  assert.equal((await c.post('/api/shop/buy', { itemId: 'makan-kursi', currency: 'coin', qty: 3 })).status, 200);
  const sold = await c.post('/api/shop/sell', { itemId: 'makan-kursi' });
  assert.equal(sold.body.earned, 24);
  assert.equal((await c.post('/api/shop/sell', { itemId: 'belajar-rak-tinggi' })).body.earned, 152);
  assert.equal((await c.post('/api/shop/buy', { itemId: 'belajar-rak-tinggi', currency: 'coin' })).status, 200);
  let me = (await c.get('/api/me')).body;
  const room = me.rooms[0];
  // kamar 6×6: perabot awal kembali ke Tas; mebel baru dipasang dengan berbagai arah, kursi di atas tikar datar
  const lay = [
    { i: 'dalam-tikar-pandan', x: 2, y: 2 }, { i: 'makan-meja-bundar', x: 2, y: 2 }, { i: 'makan-kursi', x: 1, y: 2, r: 1 }, { i: 'makan-kursi', x: 4, y: 3, r: 3 }, { i: 'makan-kursi', x: 2, y: 4, r: 2 },
    { i: 'belajar-rak-tinggi', x: 0, y: 0 }, { i: 'belajar-papan-tulis', x: 5, y: 0, r: 1 }, { i: 'makan-teko-blirik', x: 3, y: 0 }, { i: 'dalam-meja-pot', x: 0, y: 5, r: 2 }, { i: 'belajar-kursi-baca', x: 0, y: 2, r: 1 },
  ];
  const s = await c.post('/api/room', { roomId: room.id, version: room.version, layout: lay });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  const lay2 = s.body.rooms[0].layout;
  assert.deepEqual(lay2.map((p: any) => p.r ?? 0), lay.map((p: any) => p.r ?? 0), 'arah tersimpan');
  const idx = (id: string) => lay2.findIndex((p: any) => p.i === id);
  for (const [act, id, re] of [
    ['duduk-kursi-makan', 'makan-kursi', /kursi makan/], ['baca-rak-tinggi', 'belajar-rak-tinggi', /membaca/], ['minum-teh-blirik', 'makan-teko-blirik', /teh/],
    ['siram-sirih-gading', 'dalam-meja-pot', /sirih gading/], ['hitung-papan-tulis', 'belajar-papan-tulis', /papan tulis/], ['baca-kursi-empuk', 'belajar-kursi-baca', /kursi empuk/], ['santap-meja-bundar', 'makan-meja-bundar', /meja/],
  ] as [string, string, RegExp][]) {
    const r = await c.post('/api/activity', { activityId: act, roomId: room.id, index: idx(id) });
    assert.equal(r.status, 200, `${act}: ${JSON.stringify(r.body)}`);
    assert.match(r.body.result.message, re);
    // jeda: langsung lagi ditolak
    assert.ok((await c.post('/api/activity', { activityId: act, roomId: room.id, index: idx(id) })).status >= 400, `${act}: jeda`);
  }
  // aktivitas mebel lain ditolak; tikar & mebel hiasan tidak punya aktivitas
  assert.equal((await c.post('/api/activity', { activityId: 'baca-rak-tinggi', roomId: room.id, index: idx('makan-teko-blirik') })).status, 400);
  assert.equal((await c.post('/api/activity', { activityId: 'duduk-kursi-makan', roomId: room.id, index: idx('dalam-tikar-pandan') })).status, 400);
  // mebel tidak boleh bertumpuk (kecuali di atas tikar datar) atau keluar ruangan
  me = (await c.get('/api/me')).body;
  const r2 = me.rooms[0];
  assert.ok((await c.post('/api/room', { roomId: r2.id, version: r2.version, layout: [...r2.layout, { i: 'makan-bufet', x: 2, y: 3 }] })).status >= 400, 'bufet menumpuk meja: ditolak');
  assert.ok((await c.post('/api/room', { roomId: r2.id, version: r2.version, layout: [...r2.layout, { i: 'makan-bufet', x: 5, y: 5 }] })).status >= 400, 'bufet 2×1 keluar ruangan: ditolak');
  assert.equal((await c.post('/api/room', { roomId: r2.id, version: r2.version, layout: [...r2.layout, { i: 'makan-bufet', x: 5, y: 4, r: 1 }] })).status, 200, 'bufet diputar jadi 1×2: muat');
});
