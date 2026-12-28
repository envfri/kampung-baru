// Paket konten 30 "Rumah Hobi": Ruang Olahraga & Garasi Bengkel (dua ruangan koin Toko Bangunan) beserta mebel koinnya —
// item di toko yang benar dengan harga & harga jual sesuai, barang khusus ruangan tidak dijual, gambar terdaftar & sah di
// 4 arah tanpa keluar dari tapaknya, dinding & lantai khusus berpola, ikon ruangan bertema; membeli tiap ruangan memotong
// koin, memasang dinding & lantai khususnya, dan memberi mebel khas + dinding + lantai tepat sekali (aman dengan
// requestId); aktivitas memakai animasi yang ada & bisa dijalankan; paket hanya sekali tanpa menimpa ubahan admin.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { config } from '../src/config';
import {
  ACTIVITY_ANIMS, ACTIVITY_EFFECTS, DEFAULT_SETTINGS, RUMAH_HOBI_ART, RUMAH_HOBI_SEAT, activityFits, builtinCatalog,
  footprint, houseBase, houseDraws, houseLayout, itemIcon, renderRoom, rotSteps, shade,
} from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { RUMAH_HOBI_ITEMS, RUMAH_HOBI_ACTIVITIES, RUMAH_HOBI_ROOMS, seedPackV30 } = await import('../src/db/seed-rumah-hobi');
const { invalidateCaches } = await import('../src/lib/core');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { await app?.close(); });

const ITEMS: Record<string, any> = Object.fromEntries(RUMAH_HOBI_ITEMS.map((i) => [i.id, i]));
const FURN = RUMAH_HOBI_ITEMS.filter((i) => i.kind === 'furniture');
/** mebel yang dijual: [toko, harga, lebar, dalam] */
const SOLD: Record<string, [string, number, number, number]> = {
  'olahraga-sepeda-pro': ['mebel', 450, 1, 1], 'olahraga-rak-barbel': ['mebel', 160, 1, 1], 'olahraga-bangku-angkat': ['mebel', 260, 2, 1], 'olahraga-samsak': ['mebel', 300, 1, 1],
  'olahraga-matras-yoga': ['mebel', 60, 2, 1], 'olahraga-trampolin': ['mebel', 220, 1, 1], 'olahraga-bola-gym': ['mebel', 80, 1, 1], 'olahraga-pojok-minum': ['mebel', 110, 1, 1], 'olahraga-podium': ['mebel', 240, 2, 1],
  'garasi-sepeda-onthel': ['bangunan', 380, 2, 1], 'garasi-skuter-klasik': ['bangunan', 1500, 2, 1], 'garasi-meja-bengkel': ['bangunan', 260, 2, 1], 'garasi-lemari-perkakas': ['bangunan', 240, 1, 1],
  'garasi-tumpukan-ban': ['bangunan', 70, 1, 1], 'garasi-rak-helm': ['bangunan', 150, 1, 1], 'garasi-kompresor': ['bangunan', 200, 1, 1], 'garasi-jeriken-cat': ['bangunan', 55, 1, 1], 'garasi-drum-oli': ['bangunan', 90, 1, 1],
  'hobi-rak-papan-luncur': ['mebel', 140, 1, 1], 'hobi-rak-layangan': ['mebel', 95, 1, 1], 'hobi-rak-joran': ['mebel', 120, 1, 1], 'hobi-bangku-perkakas': ['bangunan', 75, 1, 1], 'hobi-peti-kayu': ['bangunan', 45, 1, 1],
};
const ROOMS: Record<string, { size: number; price: number; wall: string; floor: string; bonus: string; key: string }> = {
  'ruang-olahraga': { size: 6, price: 950, wall: 'wp-cermingym', floor: 'fl-karetgym', bonus: 'olahraga-loker-atlet', key: 'ruangolahraga' },
  'garasi-bengkel': { size: 6, price: 1200, wall: 'wp-papanperkakas', floor: 'fl-semenbengkel', bonus: 'garasi-kerucut-parkir', key: 'garasibengkel' },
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

/**
 * Titik-titik gambar mebel (poligon, garis, lingkaran, elips, dan path yang hanya berisi perintah mutlak M/L/A/Z).
 * Kelompok ber-transform (gambar "papan" kecil: helm, piala) dilewati; ukurannya jauh di dalam tapak.
 */
function drawnPoints(svg: string) {
  const s = svg.replace(/<g transform="[^"]*">[\s\S]*?<\/g>/g, '');
  const pts: [number, number][] = [];
  for (const m of s.matchAll(/points="([^"]+)"/g)) for (const p of m[1].trim().split(/\s+/)) { const [a, b] = p.split(',').map(Number); pts.push([a, b]); }
  for (const m of s.matchAll(/<circle[^>]*?cx="([-\d.]+)" cy="([-\d.]+)" r="([-\d.]+)"/g)) { const [x, y, r] = [Number(m[1]), Number(m[2]), Number(m[3])]; pts.push([x - r, y], [x + r, y], [x, y + r]); }
  for (const m of s.matchAll(/<ellipse(?![^>]*transform)[^>]*?cx="([-\d.]+)" cy="([-\d.]+)" rx="([-\d.]+)" ry="([-\d.]+)"/g)) { const [x, y, rx, ry] = [1, 2, 3, 4].map((k) => Number(m[k])); pts.push([x - rx, y], [x + rx, y], [x, y + ry]); }
  for (const m of s.matchAll(/ d="([^"]+)"/g)) {
    if (/[a-zB-KN-Y]/.test(m[1])) continue;
    // busur mutlak (lathe, frontArc): jari-jari & tanda busur bukan titik
    const d = m[1].replace(/A[-\d.]+ [-\d.]+ [01] [01] [01] /g, 'L');
    for (const p of d.matchAll(/([-\d.]+)[ ,]([-\d.]+)/g)) pts.push([Number(p[1]), Number(p[2])]);
  }
  return pts;
}

test('paket 30: dua ruangan koin di Toko Bangunan, 23 mebel koin di toko yang benar, barang khusus ruangan tidak dijual', async () => {
  assert.equal(RUMAH_HOBI_ITEMS.length, 2 + 6 + 23);
  assert.equal(new Set(RUMAH_HOBI_ITEMS.map((i) => i.id)).size, RUMAH_HOBI_ITEMS.length, 'id unik');
  const rows = await db.query(`select * from items where id = any($1::text[])`, [RUMAH_HOBI_ITEMS.map((i) => i.id)]);
  assert.equal(rows.length, RUMAH_HOBI_ITEMS.length, 'semua masuk katalog');
  const byId = Object.fromEntries(rows.map((r: any) => [r.id, r]));
  // mebel koin: toko, harga, harga jual 40%, ukuran tapak
  assert.deepEqual(RUMAH_HOBI_ITEMS.filter((i) => i.kind === 'furniture' && i.shop).map((i) => i.id).sort(), Object.keys(SOLD).sort());
  for (const [id, [shop, price, w, d]] of Object.entries(SOLD)) {
    const r = byId[id];
    assert.ok(r.active, `${id} aktif`);
    assert.deepEqual([r.kind, r.shop, r.price_coin, r.price_pearl, r.sell_coin], ['furniture', shop, price, 0, Math.round(price * 0.4)], `${id}: ${shop} ${price} koin, jual 40%`);
    assert.deepEqual([r.data.w, r.data.d], [w, d], `${id}: tapak ${w}×${d}`);
    assert.ok(r.description.length > 30 && /[a-z]/.test(r.description), `${id}: deskripsi`);
    assert.ok(!r.available_to && !r.event_id, `${id}: dijual tetap`);
  }
  assert.equal(byId['olahraga-matras-yoga'].data.flat, true, 'matras yoga bisa dilewati');
  // kisaran harga: kebanyakan 40–260 koin, satu-dua mebel unggulan 300–1500 per ruangan
  const prices = (prefix: string) => Object.entries(SOLD).filter(([id]) => id.startsWith(prefix)).map(([, v]) => v[1]);
  for (const prefix of ['olahraga-', 'garasi-']) {
    const p = prices(prefix), big = p.filter((v) => v >= 300);
    assert.equal(p.length, 9, `${prefix}: 9 mebel`);
    assert.ok(big.length >= 1 && big.length <= 2 && big.every((v) => v <= 1500), `${prefix}: 1–2 mebel unggulan (${big})`);
    assert.ok(p.filter((v) => v < 300).every((v) => v >= 40 && v <= 260), `${prefix}: sisanya 40–260 koin`);
  }
  assert.ok(prices('hobi-').length === 5 && prices('hobi-').every((v) => v >= 40 && v <= 260), 'hobi: 5 mebel 40–260 koin');
  assert.equal(byId['garasi-skuter-klasik'].price_coin, 1500);
  // dua ruangan: koin, Toko Bangunan, ruangan dalam 6×6, dinding & lantai awal khusus, barang bonus
  for (const [id, r] of Object.entries(ROOMS)) {
    const it = byId[id];
    assert.deepEqual([it.kind, it.shop, it.price_coin, it.price_pearl, it.sell_coin, it.data.size, it.data.theme], ['room', 'bangunan', r.price, 0, 0, r.size, 'dalam'], id);
    assert.deepEqual([it.data.wall, it.data.floor, it.art.key], [r.wall, r.floor, r.key], `${id}: dinding, lantai & bentuk ikon`);
    assert.deepEqual(it.data.bonusItems, [r.bonus, r.wall, r.floor], `${id}: bonus mebel khas + dinding + lantai`);
    assert.deepEqual([byId[r.wall].kind, byId[r.floor].kind, byId[r.bonus].kind], ['wallpaper', 'floor', 'furniture']);
    assert.deepEqual([byId[r.bonus].data.w, byId[r.bonus].data.d], [1, 1], `${id}: mebel khas kecil`);
    assert.ok(it.description.length > 40, `${id}: deskripsi`);
  }
  // barang khusus ruangan: tidak dijual, tanpa harga, tidak bisa dijual kembali
  const exclusive = rows.filter((r: any) => r.shop === null);
  assert.deepEqual(exclusive.map((r: any) => r.id).sort(), [...EXCLUSIVE].sort());
  for (const it of exclusive) assert.deepEqual([it.price_coin, it.price_pearl, it.sell_coin], [0, 0, 0], it.id);
  // katalog pemain memuat semuanya, tanpa Mutiara sama sekali
  const cat = (await client().get('/api/catalog')).body;
  for (const id of Object.keys(ITEMS)) assert.ok(cat.items.some((i: any) => i.id === id), `${id} di /api/catalog`);
  for (const a of RUMAH_HOBI_ACTIVITIES) assert.ok(cat.activities.some((x: any) => x.id === a.id), `${a.id} di /api/catalog`);
  assert.ok(rows.every((r: any) => r.price_pearl === 0), 'semua barang paket ini dibeli dengan koin');
  // kamar + semua jenis ruangan tetap muat di batas rumah
  const types = (await db.query(`select id from items where kind = 'room' and shop is not null and active`)).length;
  assert.ok(types + 1 <= DEFAULT_SETTINGS.house.maxRooms, `kamar + ${types} jenis ruangan muat dalam batas ${DEFAULT_SETTINGS.house.maxRooms}`);
});

test('paket 30: teks tanpa merek kendaraan / olahraga & tanpa tema keagamaan; nama & pesan rapi', () => {
  const banned = /vespa|lambretta|piaggio|honda|yamaha|suzuki|kawasaki|polygon|adidas|nike|natal|lebaran|gereja|masjid/i;
  for (const it of RUMAH_HOBI_ITEMS) {
    assert.ok(!banned.test(`${it.name} ${it.description}`), `${it.id}: teks netral`);
    assert.ok(it.name.length >= 5 && it.name.length <= 28, `${it.id}: panjang nama ${it.name.length}`);
  }
  for (const a of RUMAH_HOBI_ACTIVITIES) {
    assert.ok(!banned.test(`${a.name} ${a.message}`), `${a.id}: teks netral`);
    assert.ok(a.message.includes('{pet}') && a.name.length <= 24, `${a.id}: pesan menyebut pet, nama pendek`);
  }
});

test('gambar: kunci gambar terdaftar & tidak bentrok, tiap mebel punya gambar sendiri', () => {
  const cat = builtinCatalog();
  const art = [...RUMAH_HOBI_ART.olahraga, ...RUMAH_HOBI_ART.garasi, ...RUMAH_HOBI_ART.hobi, ...RUMAH_HOBI_ART.khas];
  assert.deepEqual([RUMAH_HOBI_ART.olahraga.length, RUMAH_HOBI_ART.garasi.length, RUMAH_HOBI_ART.hobi.length, RUMAH_HOBI_ART.khas.length], [9, 9, 5, 2]);
  assert.deepEqual(art.slice().sort(), FURN.map((i) => i.art.key).sort(), 'tiap mebel punya gambar sendiri');
  // tidak bentrok dengan paket lain: kunci gambar paket ini tidak didefinisikan di berkas gambar lain, dan id item /
  // aktivitasnya tidak dipakai berkas seed lain (pendaftaran gambar menimpa diam-diam, jadi dicek dari sumbernya)
  const dirOf = (rel: string) => new URL(rel, import.meta.url);
  const others = (dir: URL, re: RegExp, mine: string) => readdirSync(dir).filter((f) => re.test(f) && f !== mine).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')] as const);
  const allKeys = [...art, ...RUMAH_HOBI_ART.wallpaper, ...RUMAH_HOBI_ART.floor, ...RUMAH_HOBI_ART.room];
  for (const [f, src] of others(dirOf('../../../packages/shared/src/'), /^art.*\.ts$/, 'art-rumah-hobi.ts'))
    for (const k of allKeys) assert.ok(!new RegExp(`(^|[\\s{,])${k}: \\{`, 'm').test(src), `kunci gambar ${k} juga didefinisikan di ${f}`);
  for (const [f, src] of others(dirOf('../src/db/'), /^seed.*\.ts$/, 'seed-rumah-hobi.ts'))
    for (const id of [...RUMAH_HOBI_ITEMS.map((i) => i.id), ...RUMAH_HOBI_ACTIVITIES.map((a) => a.id)]) assert.ok(!src.includes(`'${id}'`), `id ${id} juga dipakai di ${f}`);
  // gambar yang terdaftar memang milik paket ini (tidak tertimpa paket yang didaftarkan sesudahnya)
  assert.equal(cat.furniture.find((f) => f.key === 'skuterklasik')?.label, 'Skuter klasik');
  assert.equal(cat.furniture.find((f) => f.key === 'podium')?.label, 'Podium juara');
  assert.equal(cat.room.find((f) => f.key === 'garasibengkel')?.label, 'Garasi & Bengkel');
  for (const k of art) assert.ok(cat.furniture.some((f) => f.key === k && f.label.length > 4 && f.colors.main && f.colors.accent), `${k} terdaftar untuk admin dengan dua warna`);
  for (const k of RUMAH_HOBI_ART.wallpaper) assert.ok(cat.wallpaper.some((w) => w.key === k), `${k} terdaftar`);
  for (const k of RUMAH_HOBI_ART.floor) assert.ok(cat.floor.some((w) => w.key === k), `${k} terdaftar`);
  for (const k of RUMAH_HOBI_ART.room) assert.ok(cat.room.some((w) => w.key === k), `${k} terdaftar`);
  assert.deepEqual(RUMAH_HOBI_ART.wallpaper.map((k) => `wp-${k}`).concat(RUMAH_HOBI_ART.floor.map((k) => `fl-${k}`)).sort(), RUMAH_HOBI_ITEMS.filter((i) => i.kind === 'wallpaper' || i.kind === 'floor').map((i) => i.id).sort());
});

test('gambar: 25 mebel sah di 4 arah (dua dicerminkan, dua tampak belakang), ikon toko, tidak keluar dari tapaknya', () => {
  assert.equal(FURN.length, 25);
  for (const it of FURN) {
    assert.equal(rotSteps(it as any), 4, `${it.id}: 4 arah`);
    const out = [0, 1, 2, 3].map((r) => draw(it.id, r));
    out.forEach((svg, r) => assert.ok(wellFormed(svg), `${it.id} arah ${r}: SVG sah`));
    assert.ok(!out[0].includes('class="rot"') && out[1].includes('class="rot"') && out[3].includes('class="rot"'), `${it.id}: arah 1 & 3 dicerminkan`);
    assert.ok(out[2].includes('class="back"') && out[3].includes('class="back"'), `${it.id}: arah 2 & 3 tampak belakang`);
    assert.ok(furnOnly(out[0]).length > 800 && furnOnly(out[2]).length > 600, `${it.id}: gambar tidak kosong`);
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 500, `${it.id}: ikon toko`);
    assert.ok(wellFormed(renderRoom({ size: 8, layout: [{ i: it.id, x: 2, y: 2, r: 3 }], items: ITEMS } as any)), `${it.id}: ruang 8×8`);
    assert.ok(wellFormed(renderRoom({ size: 4, layout: [{ i: it.id, x: 0, y: 0, r: 2 }], items: ITEMS, edit: true, sel: 0 } as any)), `${it.id}: mode atur`);
    // tapak: di ruang 6×6 (petak 34 px) semua titik gambar berada di dalam kolom tapaknya (kiri-kanan & tepi bawah)
    const T = 34, H = 17, OX = 400, OY = 150, TOL = 2.6;
    for (const r of [0, 2]) {
      const f = footprint(it as any, r), x0 = 2, y0 = 2;
      const pts = drawnPoints(furnOnly(renderRoom({ size: 6, layout: [{ i: it.id, x: x0, y: y0, r }], items: ITEMS } as any)));
      assert.ok(pts.length >= 12, `${it.id} arah ${r}: titik gambar terbaca (${pts.length})`);
      const xl = OX + (x0 - y0 - f.d) * T, xr = OX + (x0 + f.w - y0) * T;
      for (const [px, py] of pts) {
        assert.ok(px >= xl - TOL && px <= xr + TOL, `${it.id} arah ${r}: titik (${px}, ${py}) di luar tapak kiri-kanan [${xl}, ${xr}]`);
        const k = (px - OX) / T, low = OY + H * Math.min(2 * (x0 + f.w) - k, 2 * (y0 + f.d) + k);
        assert.ok(py <= low + TOL, `${it.id} arah ${r}: titik (${px}, ${py}) di bawah tepi tapak (${low.toFixed(1)})`);
      }
    }
  }
  // hiasan sisi depan hanya terlihat dari depan: pintu loker (handuk terselip), laci lemari perkakas, label drum, lampu skuter
  const frontOnly: [string, string][] = [['olahraga-loker-atlet', '#F28C6A'], ['garasi-drum-oli', '#2F3345'], ['garasi-skuter-klasik', '#FFF3B8']];
  for (const [id, mark] of frontOnly) { const [a, b] = [0, 2].map((r) => furnOnly(draw(id, r))); assert.ok(a.includes(mark) && !b.includes(mark), `${id}: hiasan depan tidak terlihat dari belakang`); }
  // lampu belakang skuter hanya dari belakang
  assert.ok(!furnOnly(draw('garasi-skuter-klasik', 0)).includes('#E0403F') && furnOnly(draw('garasi-skuter-klasik', 2)).includes('#E0403F'));
  // angka podium tidak terbalik saat mebel digambar di dalam cermin (arah 1 & 3): goresannya dicerminkan balik lebih dulu.
  // Angka 1 = garis tiga titik (bendera, puncak, kaki): bendera di kiri batang pada arah 0, di kanan pada gambar mentah arah 1.
  const pod = { ...ITEMS['olahraga-podium'], art: { type: 'builtin', key: 'podium', colors: { accent: '#123456' } } };
  const satu = (r: number) => {
    const svg = renderRoom({ size: 4, layout: [{ i: pod.id, x: 1, y: 1, r }], items: { [pod.id]: pod } } as any);
    const lines = [...svg.matchAll(/<polyline points="([^"]+)" fill="none" stroke="#123456"/g)].map((m) => m[1].split(' ').map((q) => q.split(',').map(Number)));
    assert.equal(lines.length, 3, `podium arah ${r}: tiga angka di sisi yang terlihat`);
    return lines.find((l) => l.length === 3)!;
  };
  for (const r of [0, 2]) assert.ok(satu(r)[0][0] < satu(r)[1][0], `podium arah ${r}: angka 1 tidak terbalik`);
  for (const r of [1, 3]) assert.ok(satu(r)[0][0] > satu(r)[1][0], `podium arah ${r}: angka 1 dicerminkan balik di dalam cermin`);
  // dudukan untuk pose duduk setinggi lift animasinya
  assert.equal(RUMAH_HOBI_SEAT, ACTIVITY_ANIMS.duduk.lift);
});

test('gambar: dinding & lantai khusus sah, berpola di semua ukuran ruangan; ikon ruangan bertema; rumah tersambung', () => {
  const plain = renderRoom({ size: 6, layout: [], items: {} } as any);
  const decos = RUMAH_HOBI_ITEMS.filter((i) => i.kind === 'wallpaper' || i.kind === 'floor');
  assert.equal(decos.length, 4);
  for (const it of decos) {
    const isWall = it.kind === 'wallpaper';
    const icon = itemIcon(it as any);
    assert.ok(wellFormed(icon) && icon.length > 400, `${it.id}: ikon sah`);
    for (const size of [3, 4, 5, 6, 8]) {
      const room = renderRoom({ size, layout: [], items: {}, ...(isWall ? { wall: it } : { floor: it }) } as any);
      assert.ok(wellFormed(room), `${it.id}: ruang ${size}×${size} sah`);
      if (size === 6) assert.ok(room.length > plain.length + 400, `${it.id}: pola digambar`);
    }
    assert.ok(wellFormed(renderRoom({ size: 5, layout: [], items: {}, edit: true, ...(isWall ? { wall: it } : { floor: it }) } as any)), `${it.id}: mode atur`);
  }
  // ikon dinding hanya memuat bagian bawah dinding: lis toska (olahraga) & pita kuning-hitam (garasi) harus ada di sana
  assert.ok(itemIcon(ITEMS['wp-cermingym']).includes('#3FA7A0') && itemIcon(ITEMS['wp-papanperkakas']).includes('#3B3F55'));
  // lantai semen: garis parkir kuning terlihat di ikon 3×3 dan di ruangan 6×6 (dua garis simetris)
  const semen = renderRoom({ size: 6, layout: [], items: {}, floor: ITEMS['fl-semenbengkel'] } as any);
  assert.equal(semen.split(`fill="#F2C14E" stroke="${shade('#F2C14E', -0.25)}"`).length - 1, 12, 'dua garis parkir × 6 petak');
  assert.ok(itemIcon(ITEMS['fl-semenbengkel']).includes('fill="#F2C14E"'));
  // ikon ruangan: dinding, lantai & mebel khasnya sendiri (bukan dinding polos bawaan)
  const polos = itemIcon({ id: 'x', kind: 'room', name: 'x', art: { type: 'builtin', key: 'dalam' }, data: { size: 6, theme: 'dalam' } } as any);
  for (const id of Object.keys(ROOMS)) {
    const icon = itemIcon(ITEMS[id]);
    assert.ok(wellFormed(icon) && icon.length > polos.length + 2000 && icon !== polos, `${id}: ikon bertema`);
  }
  // rumah berisi kedua ruangan lengkap dengan mebelnya: urutan gambar sah
  const plan = houseLayout(RUMAH_HOBI_ROOMS.map((r) => ({ id: r.id, size: r.size })) as any);
  const lay = (ids: string[]) => ids.map((i, n) => ({ i, x: (n % 3) * 2, y: Math.floor(n / 3), r: n % 4 }));
  const art = { 'ruang-olahraga': { layout: lay(FURN.filter((i) => i.id.startsWith('olahraga-')).map((i) => i.id)), wall: ITEMS['wp-cermingym'], floor: ITEMS['fl-karetgym'] }, 'garasi-bengkel': { layout: lay(FURN.filter((i) => i.id.startsWith('garasi-')).map((i) => i.id)), wall: ITEMS['wp-papanperkakas'], floor: ITEMS['fl-semenbengkel'] } };
  const parts = houseDraws(plan, art as any, ITEMS);
  // 20 mebel: 19 berdiri (digambar per bagian) + matras yoga yang datar (lapisan bawah bersama dinding & lantai)
  assert.equal(parts.filter((p) => p.key.startsWith('f:')).length, 19);
  assert.ok(parts.every((p) => wellFormed(p.h)), 'rumah hobi: mebel sah');
  const base = houseBase(plan, art as any, undefined, ITEMS);
  // (garasi di sebelah kanan: hanya dinding kanannya yang tinggi, warnanya lebih terang)
  assert.ok(wellFormed(base) && base.includes('#9A7FD1') && base.includes('#3FA7A0') && base.includes(shade('#D9B983', 0.22)), 'rumah hobi: dinding, lantai & matras di lapisan bawah');
});

test('beli dua ruangan dengan koin: koin terpotong, dinding & lantai khusus terpasang, bonus masuk Tas tepat sekali', async () => {
  const { c } = await player('Hobi', 3000, 50);
  let coin = 3000;
  for (const [id, r] of Object.entries(ROOMS)) {
    // Mutiara ditolak: ruangan ini dibeli dengan koin
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'pearl' })).body.error.code, 'wrong_currency');
    const reqId = `beli-${id}-0001`;
    const res = await c.post('/api/shop/buy', { itemId: id, currency: 'coin', requestId: reqId });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    coin -= r.price;
    assert.deepEqual([res.body.wallet.coin, res.body.wallet.pearl], [coin, 50], `${id}: −${r.price} koin, Mutiara utuh`);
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
  let me = (await c.get('/api/me')).body;
  assert.equal(me.rooms.length, 3, 'kamar + 2 ruangan hobi');
  // mebel khas dipasang di ruangannya (keluar dari Tas), lalu bisa disimpan lagi
  const gym = me.rooms.find((x: any) => x.item === 'ruang-olahraga');
  const put = await c.post('/api/room', { roomId: gym.id, version: gym.version, layout: [{ i: 'olahraga-loker-atlet', x: 0, y: 0 }] });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  me = (await c.get('/api/me')).body;
  assert.equal(me.inventory['olahraga-loker-atlet'] ?? 0, 0, 'loker terpasang');
  // dinding & lantai khusus bisa dipakai di ruangan lain (ada di Tas); yang belum dimiliki ditolak
  const kamar = me.rooms[0];
  const set = await c.post('/api/room', { roomId: kamar.id, version: kamar.version, layout: kamar.layout, wall: 'wp-papanperkakas', floor: 'fl-karetgym' });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.deepEqual([set.body.rooms[0].wall, set.body.rooms[0].floor], ['wp-papanperkakas', 'fl-karetgym']);
  // koin kurang: ruangan tidak dibangun & bonus tidak diberikan
  const { c: miskin } = await player('Hemat', 900, 0);
  const no = await miskin.post('/api/shop/buy', { itemId: 'ruang-olahraga', currency: 'coin' });
  assert.equal(no.body.error.code, 'insufficient_funds');
  const m2 = (await miskin.get('/api/me')).body;
  assert.deepEqual([m2.rooms.length, m2.wallet.coin, m2.inventory['olahraga-loker-atlet']], [1, 900, undefined]);
});

test('barang khusus ruangan tidak bisa dibeli atau dijual; mebel koin bisa dibeli & dijual kembali 40%', async () => {
  const { c } = await player('Khusus', 6000, 100);
  for (const id of EXCLUSIVE) {
    for (const currency of ['coin', 'pearl']) assert.equal((await c.post('/api/shop/buy', { itemId: id, currency })).body.error?.code, 'not_for_sale', `${id} (${currency}): tidak dijual`);
  }
  assert.equal((await c.post('/api/shop/buy', { itemId: 'garasi-bengkel', currency: 'coin' })).status, 200);
  for (const id of ['garasi-kerucut-parkir', 'wp-papanperkakas', 'fl-semenbengkel']) assert.equal((await c.post('/api/shop/sell', { itemId: id })).body.error.code, 'not_sellable', `${id}: tidak bisa dijual`);
  assert.equal((await c.get('/api/me')).body.inventory['garasi-kerucut-parkir'], 1);
  // ruangan tidak bisa dijual kembali
  assert.equal((await c.post('/api/shop/sell', { itemId: 'garasi-bengkel' })).body.error.code, 'not_sellable');
  // mebel koin: beli dengan koin (Mutiara ditolak), jual kembali 40%
  assert.equal((await c.post('/api/shop/buy', { itemId: 'garasi-skuter-klasik', currency: 'pearl' })).body.error.code, 'wrong_currency');
  const buy = await c.post('/api/shop/buy', { itemId: 'garasi-skuter-klasik', currency: 'coin' });
  assert.equal(buy.status, 200, JSON.stringify(buy.body));
  assert.equal(buy.body.wallet.coin, 6000 - 1200 - 1500);
  assert.equal((await c.post('/api/shop/sell', { itemId: 'garasi-skuter-klasik' })).body.earned, 600);
  assert.equal((await c.post('/api/shop/buy', { itemId: 'hobi-peti-kayu', currency: 'coin', qty: 2 })).body.inventory['hobi-peti-kayu'], 2);
  assert.equal((await c.post('/api/shop/sell', { itemId: 'hobi-peti-kayu' })).body.earned, 18);
});

test('paket 30: aktivitas memakai animasi yang ada, menunjuk mebel baru, efek & jeda wajar; lebih dari separuh mebel bisa dipakai', async () => {
  const acts = await db.query(`select id, name, targets, anim, effects, xp, coins, reward_item, cooldown_sec, daily_limit, min_level, message from activities where id = any($1::text[])`, [RUMAH_HOBI_ACTIVITIES.map((a) => a.id)]);
  assert.equal(acts.length, RUMAH_HOBI_ACTIVITIES.length);
  assert.equal(acts.length, 21);
  const keys = new Set(FURN.map((i) => 'art:' + i.art.key));
  const ALLOWED = ['tidur', 'duduk', 'mandi', 'lihat', 'siram', 'baca', 'masak', 'main', 'olahraga', 'gowes', 'musik', 'kopi'];
  for (const a of acts) {
    assert.ok(ACTIVITY_ANIMS[a.anim] && ALLOWED.includes(a.anim), `${a.id}: animasi ${a.anim}`);
    assert.ok(a.targets.length === 1 && keys.has(a.targets[0]), `${a.id}: target mebel baru`);
    assert.ok(activityFits(a.targets, FURN.find((i) => 'art:' + i.art.key === a.targets[0]) as any));
    for (const [k, v] of Object.entries(a.effects)) assert.ok((ACTIVITY_EFFECTS as readonly string[]).includes(k) && Number.isInteger(v) && Math.abs(v as number) <= 15, `${a.id}: efek ${k} ${v}`);
    assert.ok(a.xp >= 1 && a.xp <= 3, `${a.id}: XP ${a.xp}`);
    assert.ok(a.cooldown_sec >= 600 && a.cooldown_sec <= 900, `${a.id}: jeda ${a.cooldown_sec}`);
    assert.deepEqual([a.coins, a.daily_limit, a.reward_item, a.min_level], [0, 0, null, 1], `${a.id}: tanpa koin / hadiah / batas`);
    assert.ok(a.message.includes('{pet}'));
  }
  const by = Object.fromEntries(acts.map((a: any) => [a.targets[0].slice(4), a]));
  const of = (id: string) => by[ITEMS[id].art.key];
  // sepeda & onthel digowes (menurunkan berat), barbel & samsak olahraga, mebel berdudukan dipakai duduk
  assert.deepEqual([of('olahraga-sepeda-pro').anim, of('garasi-sepeda-onthel').anim], ['gowes', 'gowes']);
  assert.deepEqual([of('olahraga-rak-barbel').anim, of('olahraga-samsak').anim], ['olahraga', 'olahraga']);
  for (const id of ['olahraga-bangku-angkat', 'olahraga-trampolin', 'olahraga-podium', 'garasi-skuter-klasik', 'garasi-tumpukan-ban', 'hobi-bangku-perkakas']) assert.equal(of(id).anim, 'duduk', id);
  assert.deepEqual([of('garasi-drum-oli').anim, of('olahraga-pojok-minum').anim, of('olahraga-bola-gym').anim], ['musik', 'kopi', 'main']);
  for (const id of ['olahraga-sepeda-pro', 'olahraga-rak-barbel', 'olahraga-samsak', 'garasi-sepeda-onthel']) assert.ok(of(id).effects.berat < 0 && of(id).effects.energi < 0, `${id}: olahraga menurunkan berat & energi`);
  // hiasan saja: rak helm, jeriken & kaleng cat, peti kayu, kerucut parkir
  assert.deepEqual(FURN.filter((i) => !by[i.art.key]).map((i) => i.id).sort(), ['garasi-jeriken-cat', 'garasi-kerucut-parkir', 'garasi-rak-helm', 'hobi-peti-kayu']);
  assert.ok(acts.length * 2 >= FURN.length, 'lebih dari separuh mebel bisa dipakai');
  const all = await db.query(`select id from activities`);
  assert.equal(new Set(all.map((a: any) => a.id)).size, all.length, 'id aktivitas unik');
});

test('pakai mebel baru: gowes sepeda pro & onthel, duduk di podium, tabuh drum, minum, naik skuter', async () => {
  const { c, id: uid } = await player('Atlet', 6000, 0);
  for (const id of ['ruang-olahraga', 'garasi-bengkel', 'olahraga-sepeda-pro', 'olahraga-podium', 'olahraga-pojok-minum', 'olahraga-matras-yoga', 'garasi-sepeda-onthel', 'garasi-drum-oli', 'garasi-skuter-klasik', 'garasi-rak-helm'])
    assert.equal((await c.post('/api/shop/buy', { itemId: id, currency: 'coin' })).status, 200, id);
  let me = (await c.get('/api/me')).body;
  const gym = me.rooms.find((x: any) => x.item === 'ruang-olahraga'), gar = me.rooms.find((x: any) => x.item === 'garasi-bengkel');
  const s1 = await c.post('/api/room', { roomId: gym.id, version: gym.version, layout: [{ i: 'olahraga-matras-yoga', x: 2, y: 2 }, { i: 'olahraga-sepeda-pro', x: 0, y: 0, r: 2 }, { i: 'olahraga-podium', x: 2, y: 0 }, { i: 'olahraga-pojok-minum', x: 5, y: 0, r: 1 }, { i: 'olahraga-loker-atlet', x: 0, y: 5, r: 3 }] });
  assert.equal(s1.status, 200, JSON.stringify(s1.body));
  const s2 = await c.post('/api/room', { roomId: gar.id, version: gar.version, layout: [{ i: 'garasi-sepeda-onthel', x: 0, y: 0, r: 1 }, { i: 'garasi-drum-oli', x: 2, y: 0 }, { i: 'garasi-skuter-klasik', x: 3, y: 2, r: 2 }, { i: 'garasi-rak-helm', x: 5, y: 5 }, { i: 'garasi-kerucut-parkir', x: 0, y: 5 }] });
  assert.equal(s2.status, 200, JSON.stringify(s2.body));
  // mebel 2×1 yang diputar tidak boleh keluar ruangan
  const gar2 = s2.body.rooms.find((x: any) => x.item === 'garasi-bengkel');
  assert.equal((await c.post('/api/room', { roomId: gar2.id, version: gar2.version, layout: [{ i: 'garasi-skuter-klasik', x: 5, y: 0 }] })).status, 400, 'skuter 2×1 di tepi ruangan ditolak');
  await db.query(`update pets set energi = 90, ceria = 20, weight = 60 where user_id = $1`, [uid]);
  const idx = (room: any, id: string) => room.layout.findIndex((p: any) => p.i === id);
  const g1 = s1.body.rooms.find((x: any) => x.item === 'ruang-olahraga');
  const runs: [string, any, string, RegExp][] = [
    ['gowes-sepeda-pro', g1, 'olahraga-sepeda-pro', /gowes kencang/], ['naik-podium', g1, 'olahraga-podium', /podium/], ['minum-pojok-olahraga', g1, 'olahraga-pojok-minum', /air jeruk/],
    ['peregangan-yoga', g1, 'olahraga-matras-yoga', /matras yoga/], ['lihat-piala-loker', g1, 'olahraga-loker-atlet', /piala/],
    ['gowes-onthel', gar2, 'garasi-sepeda-onthel', /onthel/], ['tabuh-drum-oli', gar2, 'garasi-drum-oli', /drum/], ['naik-skuter', gar2, 'garasi-skuter-klasik', /skuter/],
  ];
  for (const [act, room, id, re] of runs) {
    const r = await c.post('/api/activity', { activityId: act, roomId: room.id, index: idx(room, id), itemId: id });
    assert.equal(r.status, 200, `${act}: ${JSON.stringify(r.body)}`);
    assert.match(r.body.result.message, re);
    assert.match(r.body.result.message, /^Atlet /, `${act}: pesan menyebut nama pet`);
    // jeda: langsung lagi ditolak
    assert.ok((await c.post('/api/activity', { activityId: act, roomId: room.id, index: idx(room, id) })).status >= 400, `${act}: jeda`);
  }
  // gowes menurunkan berat badan & tercatat sebagai olahraga
  me = (await c.get('/api/me')).body;
  assert.ok(me.pet.weight <= 60 - 10 - 6 + 1, `berat turun (${me.pet.weight})`);
  assert.equal((await db.one(`select count(*)::int c from analytics_events where user_id = $1 and name = 'exercise'`, [uid])).c, 2, 'dua kali olahraga tercatat (gowes sepeda pro & onthel)');
  // aktivitas mebel lain ditolak; mebel hiasan tidak punya aktivitas
  assert.equal((await c.post('/api/activity', { activityId: 'naik-skuter', roomId: gar2.id, index: idx(gar2, 'garasi-drum-oli') })).status, 400);
  assert.equal((await c.post('/api/activity', { activityId: 'tabuh-drum-oli', roomId: gar2.id, index: idx(gar2, 'garasi-rak-helm') })).status, 400);
});

test('paket 30: hanya sekali, dan tidak menimpa ubahan admin bila dijalankan ulang', async () => {
  assert.equal(await seedPackV30(db), false, 'sudah dijalankan saat server mulai');
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 30);
  assert.equal((await db.one(`select value from settings where key = 'pack_rumahhobi30'`)).value, true);
  const pack = Number((await db.one(`select value from settings where key = 'content_pack'`)).value);
  await db.query(`update items set price_coin = 777, name = 'Ruang Admin' where id = 'ruang-olahraga'`);
  await db.query(`update items set price_coin = 999, shop = 'mebel' where id = 'garasi-skuter-klasik'`);
  await db.query(`update activities set xp = 9, anim = 'lihat' where id = 'gowes-onthel'`);
  await db.query(`delete from items where id = 'hobi-peti-kayu'`);
  await db.query(`delete from activities where id = 'tabuh-drum-oli'`);
  await db.query(`delete from settings where key = 'pack_rumahhobi30'`);
  const ver = Number((await db.one(`select value from settings where key = 'catalog_version'`))?.value ?? 0);
  const n = (await db.one(`select count(*)::int c from items`)).c;
  assert.equal(await seedPackV30(db), true);
  assert.deepEqual(Object.values(await db.one(`select price_coin, name from items where id = 'ruang-olahraga'`)), [777, 'Ruang Admin'], 'ubahan admin tetap');
  assert.deepEqual(Object.values(await db.one(`select price_coin, shop from items where id = 'garasi-skuter-klasik'`)), [999, 'mebel']);
  assert.deepEqual(Object.values(await db.one(`select xp, anim from activities where id = 'gowes-onthel'`)), [9, 'lihat']);
  assert.ok(await db.one(`select 1 from items where id = 'hobi-peti-kayu'`), 'item yang hilang ditambahkan lagi');
  assert.ok(await db.one(`select 1 from activities where id = 'tabuh-drum-oli'`), 'aktivitas yang hilang ditambahkan lagi');
  assert.equal((await db.one(`select count(*)::int c from items`)).c, n + 1, 'tidak ada item ganda');
  assert.equal(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value), ver + 1, 'versi katalog naik satu');
  assert.equal(await seedPackV30(db), false);
  assert.equal(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value), ver + 1, 'jalan ulang tanpa perubahan');
  // content_pack tidak pernah turun
  await db.query(`update settings set value = '99'::jsonb where key = 'content_pack'`);
  await db.query(`delete from settings where key = 'pack_rumahhobi30'`);
  await seedPackV30(db);
  assert.equal(Number((await db.one(`select value from settings where key = 'content_pack'`)).value), 99, 'content_pack tidak turun');
  await db.query(`update settings set value = to_jsonb($1::int) where key = 'content_pack'`, [pack]);
  await db.query(`update items set price_coin = 950, name = 'Ruang Olahraga' where id = 'ruang-olahraga'`);
  await db.query(`update items set price_coin = 1500, shop = 'bangunan' where id = 'garasi-skuter-klasik'`);
  await db.query(`update activities set xp = 3, anim = 'gowes' where id = 'gowes-onthel'`);
  invalidateCaches();
});

test('admin: ubah ruangan hobi tetap menyimpan barang bonus; bonus tak dikenal ditolak', async () => {
  const owner = client();
  assert.equal((await owner.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  const it = (await owner.get('/api/admin/items')).body.items.find((i: any) => i.id === 'garasi-bengkel');
  const body = { ...it, data: { ...it.data } };
  const r = await owner.call('PUT', '/api/admin/items/garasi-bengkel', body);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.item.data.bonusItems, ['garasi-kerucut-parkir', 'wp-papanperkakas', 'fl-semenbengkel']);
  assert.deepEqual([r.body.item.art.key, r.body.item.price_coin, r.body.item.shop], ['garasibengkel', 1200, 'bangunan']);
  const bad = await owner.call('PUT', '/api/admin/items/garasi-bengkel', { ...body, data: { ...body.data, bonusItems: ['tidak-ada'] } });
  assert.equal(bad.body.error.code, 'invalid_bonus');
  // mebel baru bisa diubah admin (warna gambar bawaan) tanpa galat
  const sk = (await owner.get('/api/admin/items')).body.items.find((i: any) => i.id === 'garasi-skuter-klasik');
  const col = await owner.call('PUT', '/api/admin/items/garasi-skuter-klasik', { ...sk, art: { ...sk.art, colors: { main: '#E0583F', accent: '#12AB56' } } });
  assert.equal(col.status, 200, JSON.stringify(col.body));
  assert.ok(furnOnly(renderRoom({ size: 4, layout: [{ i: sk.id, x: 1, y: 1 }], items: { [sk.id]: col.body.item } } as any)).includes('#12AB56'), 'warna admin dipakai gambar');
  await owner.call('PUT', '/api/admin/items/garasi-skuter-klasik', sk);
  invalidateCaches();
});
