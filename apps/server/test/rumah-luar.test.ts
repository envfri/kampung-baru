// Paket konten 28 "Rumah Luar": Teras Depan & Taman Belakang (ruangan luar yang dibeli dengan koin di Toko Bangunan),
// 25 mebel koin, 2 lantai khusus ruangan — isi katalog (jenis, toko, harga, harga jual ±40%), gambar terdaftar & sah di
// 4 arah serta tidak keluar dari petaknya, tulisan keset terbaca di semua arah, lantai berpola, aktivitas sah, paket
// hanya sekali tanpa menimpa ubahan admin; membeli tiap ruangan memotong koin, memasang lantai khususnya, dan memberi
// mebel bonus + lantai tepat sekali; mebel dipasang di ruangan luar & dipakai lewat aktivitas.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';
import {
  ACTIVITY_ANIMS, DEFAULT_SETTINGS, RUMAH_LUAR_ART, activityFits, builtinCatalog, footprint, houseDraws, houseLayout, isEdisi, itemIcon, renderRoom, roomGeom, rotSteps,
} from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { RUMAH_LUAR_ITEMS, RUMAH_LUAR_ACTIVITIES, RUMAH_LUAR_ROOMS, seedPackV28 } = await import('../src/db/seed-rumah-luar');
const { invalidateCaches } = await import('../src/lib/core');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { await app?.close(); });

const ITEMS: Record<string, any> = Object.fromEntries(RUMAH_LUAR_ITEMS.map((i) => [i.id, i]));
const FURN = RUMAH_LUAR_ITEMS.filter((i) => i.kind === 'furniture');
const FLOORS = RUMAH_LUAR_ITEMS.filter((i) => i.kind === 'floor');
/** harga & ukuran petak tiap mebel (lebar × dalam; datar = bisa dilewati) */
const PRICE: Record<string, [number, number, number, boolean?]> = {
  'teras-ayunan-sofa': [420, 2, 1], 'teras-lincak': [130, 2, 1], 'teras-kursi-rotan': [95, 1, 1], 'teras-meja-teh': [80, 1, 1], 'teras-lampu-bola': [90, 1, 1],
  'teras-pot-gantung': [85, 1, 1], 'teras-lonceng-angin': [70, 1, 1], 'teras-pot-keladi': [65, 1, 1], 'teras-rak-sepatu': [60, 1, 1], 'teras-keset': [30, 2, 1, true],
  'taman-kolam-koi': [1200, 2, 2], 'taman-gazebo': [900, 2, 2], 'taman-panggangan': [180, 1, 1], 'taman-api-unggun': [150, 1, 1], 'taman-kursi-malas': [140, 2, 1],
  'taman-bangku-batu': [100, 2, 1], 'taman-rak-pot': [95, 1, 1], 'taman-tempayan': [85, 1, 1], 'taman-lampu-bambu': [60, 1, 1], 'taman-pijakan-kayu': [20, 1, 1, true],
  'halaman-pucuk-merah': [120, 1, 1], 'halaman-palem-kuning': [110, 1, 1], 'halaman-bunga-kertas': [70, 1, 1], 'halaman-lampu-jamur': [55, 1, 1], 'halaman-gerabah-trio': [45, 1, 1],
};
const ROOMS: Record<string, { size: number; price: number; floor: string; bonus: string }> = {
  'teras-depan': { size: 5, price: 500, floor: 'fl-tegelteras', bonus: 'teras-keset' },
  'taman-belakang': { size: 7, price: 1500, floor: 'fl-rumputtaman', bonus: 'taman-tempayan' },
};
/** mebel hiasan (tanpa aktivitas) */
const DECOR = ['teras-lampu-bola', 'taman-lampu-bambu', 'taman-pijakan-kayu', 'halaman-lampu-jamur'];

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
const SIZE = 5;
const place = (id: string, r: number, size = SIZE) => { const f = footprint(ITEMS[id], r); return { i: id, x: Math.floor((size - f.w) / 2), y: Math.floor((size - f.d) / 2), r }; };
const draw = (id: string, r: number, size = SIZE, extra: Record<string, unknown> = {}) => renderRoom({ size, layout: [place(id, r, size)], items: ITEMS, theme: 'luar', ...extra } as any);
const furnOnly = (svg: string) => svg.slice(svg.indexOf('class="furn'));
/**
 * Rentang x semua titik layar dalam gambar mebel: points, M/L pada path, cx, x1/x2, dan titik translate kelompok
 * berkoordinat lokal (tanaman, ikan: isinya dilewati, cukup titik pangkalnya). Kelompok cermin (class="rot") dibuka.
 */
function xRange(svg: string) {
  const xs: number[] = [];
  let abs = '', depth = 0, skip = -1;
  for (const m of svg.matchAll(/<(\/?)g\b([^>]*)>|[^<]+|<[^>]+>/g)) {
    const open = m[0].startsWith('<g') && !m[1], close = m[0] === '</g>';
    if (open) {
      depth++;
      const tf = /\btransform="translate\((-?\d+(?:\.\d+)?) /.exec(m[2] ?? '');
      if (skip < 0 && tf && !/class="rot"/.test(m[2] ?? '')) { skip = depth; xs.push(Number(tf[1])); }
    }
    if (skip < 0) abs += m[0];
    if (close) { if (skip === depth) skip = -1; depth--; }
  }
  for (const m of abs.matchAll(/points="([^"]+)"/g)) for (const p of m[1].trim().split(/\s+/)) xs.push(Number(p.split(',')[0]));
  for (const m of abs.matchAll(/\sd="([^"]+)"/g)) for (const q of m[1].matchAll(/[ML](-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)) xs.push(Number(q[1]));
  for (const m of abs.matchAll(/\b(?:cx|x1|x2)="(-?\d+(?:\.\d+)?)"/g)) xs.push(Number(m[1]));
  return { min: Math.min(...xs), max: Math.max(...xs), n: xs.length };
}

/* ------------------------------ katalog ------------------------------ */

test('paket 28: 2 ruangan luar + 25 mebel koin di Toko Bangunan, 2 lantai khusus; harga & harga jual sesuai', async () => {
  assert.equal(RUMAH_LUAR_ITEMS.length, 29);
  assert.equal(new Set(RUMAH_LUAR_ITEMS.map((i) => i.id)).size, 29, 'id unik');
  assert.deepEqual(FURN.map((i) => i.id).sort(), Object.keys(PRICE).sort(), '25 mebel');
  const rows = await db.query(`select * from items where id = any($1::text[])`, [RUMAH_LUAR_ITEMS.map((i) => i.id)]);
  assert.equal(rows.length, 29, 'semua masuk katalog');
  const byId = Object.fromEntries(rows.map((r: any) => [r.id, r]));
  for (const it of RUMAH_LUAR_ITEMS) {
    const r = byId[it.id];
    assert.ok(r.active, `${it.id} aktif`);
    assert.equal(r.available_to ?? null, null, `${it.id}: dijual tetap`);
    assert.ok(!isEdisi(r), `${it.id}: bukan Edisi Spesial`);
    assert.deepEqual([r.kind, r.shop, Number(r.price_coin), Number(r.price_pearl), Number(r.sell_coin)], [it.kind, it.shop, it.price_coin, 0, it.sell_coin], `${it.id}: sama dengan paket`);
    assert.deepEqual(r.data, it.data, `${it.id}: data`);
    assert.equal(r.art.type, 'builtin');
    assert.ok(it.description.length > 30 && /[a-z]/.test(it.description), `${it.id}: deskripsi`);
  }
  // mebel: koin saja di Toko Bangunan, harga jual ±40% (seperti mebel koin lain), ukuran petak
  for (const [id, [price, w, d, flat]] of Object.entries(PRICE)) {
    const it = ITEMS[id];
    assert.deepEqual([it.kind, it.shop, it.price_coin, it.price_pearl], ['furniture', 'bangunan', price, 0], `${id}: Toko Bangunan ${price} koin`);
    assert.equal(it.sell_coin, Math.round(price * 0.4), `${id}: harga jual ±40%`);
    assert.deepEqual([it.data.w, it.data.d, !!it.data.flat], [w, d, !!flat], `${id}: ${w}×${d}`);
    assert.deepEqual(footprint(it), { w, d, flat: !!flat });
    assert.deepEqual(footprint(it, 1), { w: d, d: w, flat: !!flat }, `${id}: diputar, lebar & dalam ditukar`);
  }
  // kebanyakan 20–260 koin; pajangan utama: satu di teras, dua di taman (300–1500)
  const show = FURN.filter((i) => i.price_coin >= 300).map((i) => i.id).sort();
  assert.deepEqual(show, ['taman-gazebo', 'taman-kolam-koi', 'teras-ayunan-sofa']);
  for (const it of FURN) assert.ok(it.price_coin >= 20 && (it.price_coin <= 260 || (it.price_coin >= 300 && it.price_coin <= 1500)), `${it.id}: ${it.price_coin} koin`);
  assert.deepEqual([FURN.filter((i) => i.id.startsWith('teras-')).length, FURN.filter((i) => i.id.startsWith('taman-')).length, FURN.filter((i) => i.id.startsWith('halaman-')).length], [10, 10, 5]);
  // harga sekelas barang halaman yang sudah ada (bangku taman 90, pot kembang sepatu 60, lampu taman 70)
  const ref = Object.fromEntries((await db.query(`select id, price_coin, sell_coin from items where id = any($1::text[])`, [['bangku-taman', 'pot-kembang-sepatu', 'lampu-taman', 'batu-pijakan']])).map((r: any) => [r.id, r]));
  assert.ok(Math.abs(ITEMS['taman-bangku-batu'].price_coin - Number(ref['bangku-taman'].price_coin)) <= 20);
  assert.ok(Math.abs(ITEMS['teras-pot-keladi'].price_coin - Number(ref['pot-kembang-sepatu'].price_coin)) <= 15);
  assert.ok(Math.abs(ITEMS['taman-lampu-bambu'].price_coin - Number(ref['lampu-taman'].price_coin)) <= 15);
  assert.equal(Number(ref['pot-kembang-sepatu'].sell_coin), Math.round(Number(ref['pot-kembang-sepatu'].price_coin) * 0.4), 'aturan harga jual sama dengan barang lama');
  // dua ruangan luar: koin, ukuran, tema luar, lantai awal khusus, bonus = mebel kecil + lantainya
  assert.equal(RUMAH_LUAR_ROOMS.length, 2);
  for (const [id, r] of Object.entries(ROOMS)) {
    const it = ITEMS[id];
    assert.deepEqual([it.kind, it.shop, it.price_coin, it.price_pearl, it.sell_coin, it.data.size, it.data.theme], ['room', 'bangunan', r.price, 0, 0, r.size, 'luar'], id);
    assert.equal(it.data.wall, undefined, `${id}: ruangan luar tanpa dinding`);
    assert.equal(it.data.floor, r.floor);
    assert.deepEqual(it.data.bonusItems, [r.bonus, r.floor], `${id}: bonus mebel kecil + lantai khusus`);
    assert.equal(ITEMS[r.floor].kind, 'floor');
    assert.equal(ITEMS[r.bonus].kind, 'furniture');
    assert.ok(ITEMS[r.bonus].price_coin <= 100, `${id}: bonusnya mebel kecil`);
    assert.ok(it.description.includes(ITEMS[r.bonus].name), `${id}: deskripsi menyebut bonusnya`);
    assert.deepEqual([it.art.key, it.art.type], [RUMAH_LUAR_ROOMS.find((x) => x.id === id)!.icon, 'builtin']);
    // ikon toko memakai lantai khusus & mebel khasnya (bukan rumput polos)
    assert.notEqual(itemIcon(it as any), itemIcon({ ...it, art: { type: 'builtin', key: 'luar', colors: it.art.colors } } as any), `${id}: ikon bertema`);
  }
  // lantai khusus: tidak dijual, tanpa harga, tidak bisa dijual kembali, menunjuk ruangannya
  assert.equal(FLOORS.length, 2);
  for (const it of FLOORS) assert.deepEqual([it.shop, it.price_coin, it.price_pearl, it.sell_coin], [null, 0, 0, 0], it.id);
  assert.deepEqual(FLOORS.map((i) => i.data.room).sort(), Object.keys(ROOMS).sort());
  // barang baru diurutkan setelah barang lama, ruangan dulu
  const sorts = RUMAH_LUAR_ITEMS.map((i) => Number(byId[i.id].sort));
  assert.deepEqual(sorts, [...sorts].sort((a, b) => a - b), 'urutan paket terjaga');
  // katalog pemain memuat semuanya
  const cat = (await client().get('/api/catalog')).body;
  for (const id of Object.keys(ITEMS)) assert.ok(cat.items.some((i: any) => i.id === id), `${id} di /api/catalog`);
  for (const a of RUMAH_LUAR_ACTIVITIES) assert.ok(cat.activities.some((x: any) => x.id === a.id), `${a.id} di /api/catalog`);
  // rumah masih muat: kamar + semua jenis ruangan yang dijual
  const types = (await db.query(`select id from items where kind = 'room' and shop is not null and active`)).length;
  assert.ok(types + 1 <= DEFAULT_SETTINGS.house.maxRooms, `kamar + ${types} jenis ruangan muat dalam batas ${DEFAULT_SETTINGS.house.maxRooms}`);
});

/* ------------------------------ gambar ------------------------------ */

test('gambar: kunci terdaftar & tidak dipakai barang lain; 25 mebel sah di 4 arah, ikon toko, mode atur', async () => {
  const keys = [...RUMAH_LUAR_ART.teras, ...RUMAH_LUAR_ART.taman, ...RUMAH_LUAR_ART.umum];
  assert.deepEqual([RUMAH_LUAR_ART.teras.length, RUMAH_LUAR_ART.taman.length, RUMAH_LUAR_ART.umum.length], [10, 10, 5]);
  assert.deepEqual(keys.slice().sort(), FURN.map((i) => i.art.key).sort(), 'tiap mebel punya gambar sendiri');
  assert.deepEqual(RUMAH_LUAR_ART.floor.slice().sort(), FLOORS.map((i) => i.art.key).sort());
  const cat = builtinCatalog();
  assert.equal(new Set(cat.furniture.map((f) => f.key)).size, cat.furniture.length, 'kunci mebel unik di seluruh game');
  assert.equal(new Set(cat.floor.map((f) => f.key)).size, cat.floor.length, 'kunci lantai unik di seluruh game');
  // kunci gambar paket ini tidak dipakai barang paket lain
  const others = await db.query(`select id, art->>'key' as key from items where kind in ('furniture', 'floor') and id <> all($1::text[])`, [RUMAH_LUAR_ITEMS.map((i) => i.id)]);
  for (const o of others) assert.ok(![...keys, ...RUMAH_LUAR_ART.floor].includes(o.key), `${o.id} memakai kunci ${o.key}`);
  for (const it of FURN) {
    const def = cat.furniture.find((f) => f.key === it.art.key);
    assert.ok(def && def.label.length > 3 && Object.keys(def.colors).length >= 1, `${it.art.key} terdaftar untuk admin`);
    assert.equal(rotSteps(it as any), 4, `${it.id}: bisa diputar 4 arah`);
    const out = [0, 1, 2, 3].map((r) => draw(it.id, r));
    out.forEach((svg, r) => assert.ok(wellFormed(svg), `${it.id} arah ${r}: SVG sah`));
    assert.ok(!out[0].includes('class="rot"') && out[1].includes('class="rot"') && out[3].includes('class="rot"'), `${it.id}: arah 1 & 3 dicerminkan`);
    assert.ok(out[2].includes('class="back"') && out[3].includes('class="back"') && !out[0].includes('class="back"'), `${it.id}: arah 2 & 3 tampak belakang`);
    assert.ok(furnOnly(out[0]).length > 600 && furnOnly(out[2]).length > 500, `${it.id}: gambar tidak kosong`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 500, `${it.id}: ikon toko`);
    assert.ok(wellFormed(draw(it.id, 3, 8)), `${it.id}: ruang 8×8`);
    assert.ok(wellFormed(draw(it.id, 2, 4, { edit: true, sel: 0 })), `${it.id}: mode atur`);
    assert.ok(wellFormed(renderRoom({ size: 6, layout: [place(it.id, 1, 6)], items: ITEMS } as any)), `${it.id}: di dalam rumah`);
  }
  // pohon, kanopi & atap tembus pandang bila ada pet di belakangnya
  for (const id of ['taman-gazebo', 'teras-ayunan-sofa', 'teras-pot-keladi', 'halaman-palem-kuning', 'halaman-bunga-kertas', 'halaman-pucuk-merah']) assert.ok(furnOnly(draw(id, 0)).includes('class="canopy"'), `${id}: kanopi`);
  // benda bergerak memakai kelas yang sudah ada di game
  assert.ok(furnOnly(draw('teras-lonceng-angin', 0)).includes('class="swing"'));
  assert.ok(furnOnly(draw('taman-kolam-koi', 0)).includes('class="swim"') && furnOnly(draw('taman-kolam-koi', 0)).includes('class="water"'));
  assert.ok(furnOnly(draw('taman-api-unggun', 0)).includes('class="flicker"'));
  for (const id of ['teras-lampu-bola', 'taman-lampu-bambu', 'halaman-lampu-jamur']) assert.ok(furnOnly(draw(id, 0)).includes('class="blink"'), `${id}: menyala`);
  // air terjun hanya terlihat dari depan (dari belakang tertutup batu)
  assert.ok(!furnOnly(draw('taman-kolam-koi', 2)).includes('class="water"'));
});

test('gambar: tiap mebel tetap di dalam petaknya di 4 arah (rentang mendatar titik-titiknya)', () => {
  const geo = roomGeom(SIZE), tol = geo.t * 0.16;
  for (const it of FURN) {
    for (const r of [0, 1, 2, 3]) {
      const p = place(it.id, r), f = footprint(it, r);
      const left = geo.point(p.x, p.y + f.d)[0], right = geo.point(p.x + f.w, p.y)[0];
      const svg = furnOnly(draw(it.id, r));
      // arah 1 & 3: gambar dicerminkan terhadap garis tegak lewat titik (0,0) ruangan
      const mirrored = svg.includes('class="rot"');
      const rg = xRange(svg.replace(/^[^>]*>/, ''));
      assert.ok(rg.n > 8, `${it.id} arah ${r}: ada titik untuk diukur (${rg.n})`);
      const X0 = geo.point(0, 0)[0];
      const [mn, mx] = mirrored ? [2 * X0 - rg.max, 2 * X0 - rg.min] : [rg.min, rg.max];
      assert.ok(mn >= left - tol && mx <= right + tol, `${it.id} arah ${r}: x ${mn.toFixed(1)}..${mx.toFixed(1)} di dalam ${left.toFixed(1)}..${right.toFixed(1)} (±${tol.toFixed(1)})`);
    }
  }
});

test('keset: tulisan SELAMAT DATANG terbaca dari kiri ke kanan & tidak terbalik di keempat arah', () => {
  for (const r of [0, 1, 2, 3]) {
    const svg = furnOnly(draw('teras-keset', r));
    const lines = [...svg.matchAll(/<text transform="matrix\(([^)]+)\)"([^>]*)>([^<]+)<\/text>/g)];
    assert.deepEqual(lines.map((m) => m[3]), ['SELAMAT', 'DATANG'], `arah ${r}: dua baris`);
    const fx = svg.includes('class="rot"') ? -1 : 1;
    for (const m of lines) {
      const [a, b, c2, d2] = m[1].split(' ').map(Number);
      // arah akhir di layar (setelah cermin putar): garis dasar ke kanan, "bawah" huruf ke bawah, huruf tidak tercermin
      const B = [a * fx, b], D = [c2 * fx, d2];
      assert.ok(B[0] > 0.5, `arah ${r}: dibaca ke kanan (${B})`);
      assert.ok(D[1] > 0.3, `arah ${r}: huruf tidak terbalik (${D})`);
      assert.ok(B[0] * D[1] - B[1] * D[0] > 0, `arah ${r}: huruf tidak tercermin`);
      // ukuran huruf muat di keset (perkiraan lebar huruf tebal ±0,66 em)
      const size = Number(/font-size="([\d.]+)"/.exec(m[2])![1]), fit = Number(/data-fit="([\d.]+)"/.exec(m[2])![1]);
      assert.ok(m[3].length * 0.66 * size <= fit, `arah ${r}: "${m[3]}" muat (${(m[3].length * 0.66 * size).toFixed(1)} ≤ ${fit})`);
    }
  }
});

test('gambar: dua lantai khusus berpola & sah di ruangan luar, ikon ruangan memakai warna lantainya, rumah tergambar', () => {
  const cat = builtinCatalog();
  const plain = renderRoom({ size: 6, layout: [], items: {}, theme: 'luar' } as any);
  for (const it of FLOORS) {
    assert.ok(cat.floor.some((f) => f.key === it.art.key), `${it.art.key} terdaftar untuk admin`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 400, `${it.id}: ikon sah`);
    for (const size of [4, 5, 6, 7, 8]) {
      const room = renderRoom({ size, layout: [], items: {}, theme: 'luar', floor: it } as any);
      assert.ok(wellFormed(room), `${it.id}: ruang ${size}×${size} sah`);
      if (size === 6) assert.ok(room.length > plain.length + 2000, `${it.id}: pola digambar`);
    }
    assert.ok(wellFormed(renderRoom({ size: 5, layout: [], items: {}, theme: 'luar', edit: true, floor: it } as any)), `${it.id}: mode atur`);
    // pola tidak menangkap ketukan (petak dasar yang bisa diketuk tetap satu per petak)
    const room = renderRoom({ size: 5, layout: [], items: {}, theme: 'luar', floor: it } as any);
    assert.equal(room.split('class="fl"').length - 1, 25, `${it.id}: 25 petak bisa diketuk`);
  }
  const col = (k: string) => cat.floor.find((f) => f.key === k)!.colors.main;
  assert.ok(renderRoom({ size: 5, layout: [], items: {}, theme: 'luar', floor: ITEMS['fl-tegelteras'] } as any).includes(col('terastegel')));
  assert.ok(renderRoom({ size: 7, layout: [], items: {}, theme: 'luar', floor: ITEMS['fl-rumputtaman'] } as any).includes(col('tamanrumput')));
  // ruangan luar: tanpa dinding, jendela, lukisan (pagar bambu)
  const teras = renderRoom({ size: 5, layout: [], items: {}, theme: 'luar', floor: ITEMS['fl-tegelteras'] } as any);
  assert.ok(!teras.includes('class="spot"'), 'ruangan luar tanpa jendela / lukisan');
  // ikon dua ruangan: halaman berpagar dengan warna lantai masing-masing
  const icons = Object.keys(ROOMS).map((id) => itemIcon(ITEMS[id] as any));
  icons.forEach((ic, i) => assert.ok(wellFormed(ic) && ic.length > 1500, `ikon ruangan ${i}`));
  assert.notEqual(icons[0], icons[1]);
  assert.ok(icons[0].includes(ITEMS['teras-depan'].art.colors.accent) && icons[1].includes(ITEMS['taman-belakang'].art.colors.accent));
  assert.equal(ITEMS['teras-depan'].art.colors.accent, col('terastegel'), 'warna ikon teras = warna tegelnya');
  assert.equal(ITEMS['taman-belakang'].art.colors.accent, col('tamanrumput'), 'warna ikon taman = warna rumputnya');
  // rumah dengan dua ruangan luar berperabot: urutan gambar sah
  const plan = houseLayout([{ id: 'kamar', size: 6 }, ...RUMAH_LUAR_ROOMS.map((r) => ({ id: r.id, size: r.size, theme: 'luar' }))] as any);
  const art: Record<string, any> = { kamar: { layout: [] } };
  for (const r of RUMAH_LUAR_ROOMS) art[r.id] = { layout: [{ i: r.bonus, x: 1, y: 1 }, { i: r.id === 'teras-depan' ? 'teras-ayunan-sofa' : 'taman-gazebo', x: 2, y: 2, r: 1 }], floor: ITEMS[r.floor], theme: 'luar' };
  const parts = houseDraws(plan, art as any, ITEMS);
  assert.ok(parts.filter((p) => p.key.startsWith('f:')).length >= 3 && parts.every((p) => wellFormed(p.h)), 'rumah dengan teras & taman: gambar sah');
});

/* ------------------------------ aktivitas ------------------------------ */

test('aktivitas: 21 dari 25 mebel bisa dipakai pet, dengan animasi yang ada; jeda & XP sekelas barang halaman', async () => {
  const acts = await db.query(`select id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, message from activities where id = any($1::text[])`, [RUMAH_LUAR_ACTIVITIES.map((a) => a.id)]);
  assert.equal(acts.length, RUMAH_LUAR_ACTIVITIES.length);
  assert.equal(acts.length, 21);
  const ALLOWED = ['tidur', 'duduk', 'mandi', 'lihat', 'siram', 'baca', 'masak', 'main', 'olahraga', 'gowes', 'musik', 'kopi'];
  const keys = new Set(FURN.map((i) => 'art:' + i.art.key));
  for (const a of acts) {
    assert.ok(ACTIVITY_ANIMS[a.anim] && ALLOWED.includes(a.anim), `${a.id}: animasi ${a.anim}`);
    assert.ok(a.targets.length === 1 && keys.has(a.targets[0]), `${a.id}: target mebel paket 28`);
    assert.ok(activityFits(a.targets, FURN.find((i) => 'art:' + i.art.key === a.targets[0]) as any));
    assert.ok(a.xp >= 1 && a.xp <= 3, `${a.id}: XP ${a.xp}`);
    assert.ok(a.cooldown_sec >= 300 && a.cooldown_sec <= 1800, `${a.id}: jeda ${a.cooldown_sec}`);
    assert.deepEqual([a.coins, a.daily_limit, a.reward_item], [0, 0, null], `${a.id}: tanpa koin / hadiah barang`);
    for (const [k, v] of Object.entries(a.effects as Record<string, number>)) assert.ok(['kenyang', 'bersih', 'ceria', 'energi'].includes(k) && v > 0 && v <= 12, `${a.id}: efek ${k} ${v}`);
    assert.ok(a.message.includes('{pet}') && a.message.length > 20, `${a.id}: pesan`);
  }
  const by = Object.fromEntries(acts.map((a: any) => [a.targets[0].slice(4), a]));
  const of = (id: string) => by[ITEMS[id].art.key];
  // hanya lampu & pijakan yang hiasan → 21 dari 25 mebel punya aktivitas (lebih dari separuh)
  assert.deepEqual(FURN.filter((i) => !by[i.art.key]).map((i) => i.id).sort(), [...DECOR].sort());
  assert.ok(FURN.length - DECOR.length >= Math.ceil(FURN.length / 2));
  const expect: Record<string, string> = {
    'teras-ayunan-sofa': 'duduk', 'teras-lincak': 'tidur', 'teras-kursi-rotan': 'duduk', 'teras-meja-teh': 'kopi', 'teras-pot-gantung': 'siram', 'teras-lonceng-angin': 'musik',
    'teras-pot-keladi': 'siram', 'teras-rak-sepatu': 'lihat', 'teras-keset': 'lihat', 'taman-kolam-koi': 'lihat', 'taman-gazebo': 'duduk', 'taman-panggangan': 'masak',
    'taman-api-unggun': 'lihat', 'taman-kursi-malas': 'tidur', 'taman-bangku-batu': 'duduk', 'taman-rak-pot': 'siram', 'taman-tempayan': 'lihat',
    'halaman-pucuk-merah': 'siram', 'halaman-palem-kuning': 'siram', 'halaman-bunga-kertas': 'siram', 'halaman-gerabah-trio': 'siram',
  };
  for (const [id, anim] of Object.entries(expect)) assert.equal(of(id)?.anim, anim, id);
  // mebel yang dinaiki pet (duduk / tidur) tidak datar
  for (const [id, anim] of Object.entries(expect)) if (ACTIVITY_ANIMS[anim].on) assert.ok(!ITEMS[id].data.flat, `${id}: bisa dinaiki`);
  const all = await db.query(`select id from activities`);
  assert.equal(new Set(all.map((a: any) => a.id)).size, all.length, 'id aktivitas unik');
});

/* ------------------------------ paket ------------------------------ */

test('paket 28: hanya sekali, menaikkan versi katalog, content_pack ≥ 28, tidak menimpa ubahan admin', async () => {
  assert.equal(await seedPackV28(db), false, 'sudah dijalankan saat server mulai');
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 28);
  assert.ok(await db.one(`select 1 from settings where key = 'pack_rumahluar28'`));
  await db.query(`update items set price_coin = 999, name = 'Teras Admin' where id = 'teras-depan'`);
  await db.query(`update items set price_coin = 77, sell_coin = 1 where id = 'teras-kursi-rotan'`);
  await db.query(`update activities set xp = 9, anim = 'lihat' where id = 'ngaso-gazebo'`);
  await db.query(`delete from items where id = 'halaman-lampu-jamur'`);
  await db.query(`delete from settings where key = 'pack_rumahluar28'`);
  const ver = Number((await db.one(`select value from settings where key = 'catalog_version'`))?.value ?? 0);
  const n0 = Number((await db.one(`select count(*)::int n from items`)).n);
  assert.equal(await seedPackV28(db), true);
  assert.equal(Number((await db.one(`select count(*)::int n from items`)).n), n0 + 1, 'hanya item yang hilang ditambahkan lagi (tanpa ganda)');
  assert.deepEqual(Object.values(await db.one(`select price_coin, name from items where id = 'teras-depan'`)).map(String), ['999', 'Teras Admin'], 'ubahan admin pada ruangan tetap');
  assert.deepEqual(Object.values(await db.one(`select price_coin, sell_coin from items where id = 'teras-kursi-rotan'`)).map(Number), [77, 1]);
  assert.deepEqual(Object.values(await db.one(`select xp, anim from activities where id = 'ngaso-gazebo'`)), [9, 'lihat']);
  assert.ok(await db.one(`select 1 from items where id = 'halaman-lampu-jamur'`), 'item yang hilang ditambahkan lagi');
  assert.ok(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value) > ver, 'versi katalog naik');
  assert.ok(await db.one(`select 1 from settings where key = 'pack_rumahluar28'`), 'penanda dipasang lagi');
  assert.equal(await seedPackV28(db), false);
  // content_pack tidak pernah turun
  const cp = Number((await db.one(`select value from settings where key = 'content_pack'`)).value);
  await db.query(`update settings set value = '99'::jsonb where key = 'content_pack'`);
  await db.query(`delete from settings where key = 'pack_rumahluar28'`);
  await seedPackV28(db);
  assert.equal(Number((await db.one(`select value from settings where key = 'content_pack'`)).value), 99, 'content_pack tidak turun');
  await db.query(`update settings set value = $1::text::jsonb where key = 'content_pack'`, [String(cp)]);
  await db.query(`update items set price_coin = 500, name = 'Teras Depan' where id = 'teras-depan'`);
  await db.query(`update items set price_coin = 95, sell_coin = 38 where id = 'teras-kursi-rotan'`);
  await db.query(`update activities set xp = 2, anim = 'duduk' where id = 'ngaso-gazebo'`);
  invalidateCaches();
});

/* ------------------------------ beli & pakai ------------------------------ */

test('beli Teras Depan & Taman Belakang dengan koin: koin terpotong, lantai khusus terpasang, bonus masuk Tas tepat sekali', async () => {
  const { c } = await player('Teras', 2100, 50);
  let coin = 2100;
  for (const [id, r] of Object.entries(ROOMS)) {
    // ruangan koin tidak bisa dibeli dengan Mutiara
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'pearl' })).body.error.code, 'wrong_currency');
    // harga berubah sejak dilihat: minta konfirmasi ulang
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin', price: r.price - 1 })).body.error.code, 'price_changed');
    const reqId = `beli-${id}-0001`;
    const res = await c.post('/api/shop/buy', { itemId: id, currency: 'coin', price: r.price, requestId: reqId });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    coin -= r.price;
    assert.equal(res.body.wallet.coin, coin, `${id}: −${r.price} koin`);
    assert.equal(res.body.wallet.pearl, 50, `${id}: Mutiara tidak tersentuh`);
    assert.deepEqual(res.body.bonus, [r.bonus, r.floor], `${id}: bonus di respons`);
    const room = res.body.rooms.find((x: any) => x.item === id);
    assert.ok(room, `${id}: ruangan dibangun`);
    assert.deepEqual([room.size, room.theme, room.floor, room.wall ?? null, room.layout.length, room.name], [r.size, 'luar', r.floor, null, 0, ITEMS[id].name], `${id}: ukuran, ruangan luar, lantai khusus`);
    for (const b of [r.bonus, r.floor]) assert.equal(res.body.inventory[b], 1, `${id}: ${b} ×1 di Tas`);
    // requestId sama (klik ganda / sinyal lemah): hasil yang sama, tidak memotong / memberi dua kali
    const again = await c.post('/api/shop/buy', { itemId: id, currency: 'coin', requestId: reqId });
    assert.equal(again.status, 200);
    assert.deepEqual(again.body.bonus, res.body.bonus);
    // beli lagi (permintaan baru): sudah punya
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin', requestId: `beli-${id}-0002` })).body.error.code, 'owned', `${id}: hanya sekali`);
    const me = (await c.get('/api/me')).body;
    assert.equal(me.wallet.coin, coin, `${id}: koin tidak terpotong lagi`);
    for (const b of [r.bonus, r.floor]) assert.equal(me.inventory[b], 1, `${id}: ${b} tetap ×1`);
    assert.equal(me.rooms.filter((x: any) => x.item === id).length, 1);
  }
  assert.equal(coin, 100);
  let me = (await c.get('/api/me')).body;
  assert.equal(me.rooms.length, 3, 'kamar + teras + taman');
  // denah rumah: tiga ruangan tersambung
  const plan = houseLayout(me.rooms.map((r: any) => ({ id: r.id, size: r.size, theme: r.theme, gx: r.gx, gy: r.gy })));
  assert.equal(plan.rooms.length, 3);
  // koin kurang: ruangan tidak dibangun, bonus tidak diberikan
  const { c: miskin } = await player('Hemat', 499, 0);
  const no = await miskin.post('/api/shop/buy', { itemId: 'teras-depan', currency: 'coin' });
  assert.ok(no.status >= 400, 'koin kurang ditolak');
  me = (await miskin.get('/api/me')).body;
  assert.deepEqual([me.rooms.length, me.wallet.coin, me.inventory['teras-keset'] ?? 0], [1, 499, 0]);
});

test('lantai khusus tidak dijual & tidak bisa dijual kembali; mebel bonus & mebel koin dibeli / dijual seperti biasa', async () => {
  const { c } = await player('Lantai', 3000, 20);
  for (const id of ['fl-tegelteras', 'fl-rumputtaman']) {
    for (const currency of ['coin', 'pearl']) assert.equal((await c.post('/api/shop/buy', { itemId: id, currency })).body.error?.code, 'not_for_sale', `${id} (${currency}): tidak dijual`);
  }
  assert.equal((await c.post('/api/shop/buy', { itemId: 'teras-depan', currency: 'coin' })).status, 200);
  assert.equal((await c.post('/api/shop/sell', { itemId: 'fl-tegelteras' })).body.error.code, 'not_sellable', 'lantai khusus tidak bisa dijual');
  // lantai khusus (ada di Tas) bisa dipasang di ruangan lain; lantai yang belum dimiliki ditolak
  let me = (await c.get('/api/me')).body;
  const kamar = me.rooms[0];
  const set = await c.post('/api/room', { roomId: kamar.id, version: kamar.version, layout: kamar.layout, floor: 'fl-tegelteras' });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(set.body.rooms[0].floor, 'fl-tegelteras');
  const k2 = set.body.rooms[0];
  assert.equal((await c.post('/api/room', { roomId: k2.id, version: k2.version, layout: k2.layout, floor: 'fl-rumputtaman' })).body.error.code, 'not_owned');
  // mebel bonus juga dijual biasa: beli satu lagi, jual satu (±40%)
  assert.equal((await c.post('/api/shop/buy', { itemId: 'teras-keset', currency: 'coin' })).status, 200);
  me = (await c.get('/api/me')).body;
  assert.equal(me.inventory['teras-keset'], 2, 'keset bonus + keset beli');
  const sold = await c.post('/api/shop/sell', { itemId: 'teras-keset' });
  assert.equal(sold.body.earned, 12);
  // mebel pajangan: beli & jual kembali 40%
  const coin0 = (await c.get('/api/me')).body.wallet.coin;
  assert.equal((await c.post('/api/shop/buy', { itemId: 'taman-gazebo', currency: 'coin' })).status, 200);
  assert.equal((await c.get('/api/me')).body.wallet.coin, coin0 - 900);
  assert.equal((await c.post('/api/shop/sell', { itemId: 'taman-gazebo' })).body.earned, 360);
  // mebel koin tidak bisa dibeli dengan Mutiara
  assert.equal((await c.post('/api/shop/buy', { itemId: 'taman-kolam-koi', currency: 'pearl' })).body.error.code, 'wrong_currency');
});

test('pasang mebel di teras & taman lalu pakai: duduk di kursi rotan, ngeteh, rebahan, bakar jagung, ngaso di gazebo', async () => {
  const { c } = await player('Santai', 6000, 0);
  for (const id of ['teras-depan', 'taman-belakang', 'teras-kursi-rotan', 'teras-meja-teh', 'teras-lincak', 'teras-pot-keladi', 'teras-lampu-bola', 'taman-gazebo', 'taman-panggangan', 'taman-kursi-malas', 'taman-pijakan-kayu', 'halaman-pucuk-merah'])
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin' })).status, 200, id);
  let me = (await c.get('/api/me')).body;
  const teras = me.rooms.find((x: any) => x.item === 'teras-depan'), taman = me.rooms.find((x: any) => x.item === 'taman-belakang');
  // teras 5×5: keset bonus (datar, boleh ditimpa mebel), kursi, meja, lincak diputar, keladi, lampu
  const lay = [{ i: 'teras-keset', x: 1, y: 3 }, { i: 'teras-kursi-rotan', x: 0, y: 0, r: 1 }, { i: 'teras-meja-teh', x: 1, y: 0 }, { i: 'teras-lincak', x: 4, y: 1, r: 3 }, { i: 'teras-pot-keladi', x: 4, y: 0 }, { i: 'teras-lampu-bola', x: 2, y: 3 }];
  const s1 = await c.post('/api/room', { roomId: teras.id, version: teras.version, layout: lay });
  assert.equal(s1.status, 200, JSON.stringify(s1.body));
  const t2 = s1.body.rooms.find((x: any) => x.id === teras.id);
  assert.equal(t2.layout.length, 6);
  assert.equal(t2.floor, 'fl-tegelteras', 'lantai khusus tetap terpasang');
  const ti = (id: string) => t2.layout.findIndex((p: any) => p.i === id);
  // mebel keluar dari Tas saat dipasang
  me = (await c.get('/api/me')).body;
  for (const p of lay) assert.equal(me.inventory[p.i] ?? 0, 0, `${p.i} terpasang`);
  // lincak 2×1 diputar tidak muat melewati tepi teras
  const bad = await c.post('/api/room', { roomId: t2.id, version: t2.version, layout: [...t2.layout.filter((p: any) => p.i !== 'teras-lincak'), { i: 'teras-lincak', x: 4, y: 4, r: 1 }] });
  assert.ok(bad.status >= 400, 'mebel di luar ruangan ditolak');
  await db.query(`update pets set energi = 30, ceria = 30, kenyang = 30 where user_id = (select user_id from pets where name = 'Santai')`);
  for (const [act, id, re] of [['duduk-kursi-rotan-teras', 'teras-kursi-rotan', /kursi rotan/], ['ngeteh-teras', 'teras-meja-teh', /ngeteh/], ['rebahan-lincak', 'teras-lincak', /lincak/], ['siram-keladi', 'teras-pot-keladi', /keladi/], ['lap-kaki-keset-datang', 'teras-keset', /keset/]] as [string, string, RegExp][]) {
    const r = await c.post('/api/activity', { activityId: act, roomId: teras.id, index: ti(id) });
    assert.equal(r.status, 200, `${act}: ${JSON.stringify(r.body)}`);
    assert.match(r.body.result.message, re);
    assert.ok(r.body.result.message.includes('Santai'), `${act}: nama pet di pesan`);
    // jeda: langsung lagi ditolak
    assert.ok((await c.post('/api/activity', { activityId: act, roomId: teras.id, index: ti(id) })).status >= 400, `${act}: jeda`);
  }
  // aktivitas mebel lain ditolak di lampu (hiasan), dan aktivitas teras ditolak di mebel yang salah
  assert.equal((await c.post('/api/activity', { activityId: 'ngaso-gazebo', roomId: teras.id, index: ti('teras-lampu-bola') })).status, 400);
  // taman 7×7: gazebo, panggangan, kursi malas, pijakan (datar), pucuk merah
  const lay2 = [{ i: 'taman-gazebo', x: 0, y: 0 }, { i: 'taman-panggangan', x: 6, y: 0, r: 2 }, { i: 'taman-kursi-malas', x: 4, y: 3 }, { i: 'taman-pijakan-kayu', x: 3, y: 3 }, { i: 'halaman-pucuk-merah', x: 6, y: 6 }, { i: 'taman-tempayan', x: 0, y: 6 }];
  const s2 = await c.post('/api/room', { roomId: taman.id, version: taman.version, layout: lay2 });
  assert.equal(s2.status, 200, JSON.stringify(s2.body));
  const g2 = s2.body.rooms.find((x: any) => x.id === taman.id);
  const gi = (id: string) => g2.layout.findIndex((p: any) => p.i === id);
  const energi0 = (await c.get('/api/me')).body.pet.needs.energi;
  for (const [act, id, re] of [['ngaso-gazebo', 'taman-gazebo', /gazebo/], ['bakar-jagung-taman', 'taman-panggangan', /jagung/], ['rebahan-kursi-malas', 'taman-kursi-malas', /kursi malas/], ['siram-pucuk-merah', 'halaman-pucuk-merah', /pucuk merah/], ['lihat-teratai-tempayan', 'taman-tempayan', /teratai/]] as [string, string, RegExp][]) {
    const r = await c.post('/api/activity', { activityId: act, roomId: taman.id, index: gi(id) });
    assert.equal(r.status, 200, `${act}: ${JSON.stringify(r.body)}`);
    assert.match(r.body.result.message, re);
  }
  assert.ok((await c.get('/api/me')).body.pet.needs.energi > energi0, 'ngaso & rebahan menambah energi');
  // pijakan kayu hanya hiasan: tidak ada aktivitas yang cocok
  assert.equal((await c.post('/api/activity', { activityId: 'siram-pucuk-merah', roomId: taman.id, index: gi('taman-pijakan-kayu') })).status, 400);
  // ruangan luar tidak punya jendela / lukisan
  assert.equal((await c.post('/api/activity', { activityId: 'lihat-jendela', roomId: taman.id, spot: 'jendela' })).status, 400);
});
