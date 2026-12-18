// Paket konten 27: Set Natal Hangat & Set Malam Tahun Baru (Toko Mutiara), 4 pakaian Butik & Kue Putri Salju (Pasar):
// isi katalog, harga & toko, keanggotaan set & harga paket, promo (flash set ikut, bukan Edisi), efek suasana,
// gambar sah (4 arah, ikon, semua telinga), slot pakaian, aktivitas, dan paket hanya sekali tanpa menimpa ubahan admin.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';
import {
  ACTIVITY_ANIMS, MUSIM_ART, PET_PARTS, PREMIUM_SETS, PREMIUM_SET_BY_KEY, PROMO_AKHIR_TAHUN_2026, WEAR_SLOTS, builtinCatalog, bundlePrice,
  footprint, isEdisi, itemIcon, mannequinSVG, pearlPrice, petMarkup, premiumMoodSVG, promoCovers, renderRoom, roomMood, rotSteps, setPrice,
} from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { MUSIM_ITEMS, MUSIM_ACTIVITIES, seedPackV27 } = await import('../src/db/seed-musim');
const { invalidateCaches } = await import('../src/lib/core');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { await app?.close(); });

const ITEMS: Record<string, any> = Object.fromEntries(MUSIM_ITEMS.map((i) => [i.id, i]));
const SETS = { natalhangat: 'Set Natal Hangat', malamtahunbaru: 'Set Malam Tahun Baru' } as const;
const PREMIUM = MUSIM_ITEMS.filter((i) => i.shop === 'mutiara');
const WEAR = MUSIM_ITEMS.filter((i) => i.kind === 'wear');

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
  return { get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}) };
}
async function player(name: string) {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing' });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const me = (await c.get('/api/me')).body;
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
const draw = (id: string, r: number, size = 3) => {
  const f = footprint(ITEMS[id], r);
  return renderRoom({ size, layout: [{ i: id, x: Math.floor((size - f.w) / 2), y: Math.floor((size - f.d) / 2), r }], items: ITEMS } as any);
};
const furnOnly = (svg: string) => svg.slice(svg.indexOf('class="furn'));
const WIB = (s: string) => Date.parse(`${s}+07:00`);

/* ------------------------------ katalog ------------------------------ */

test('paket 27: 12 barang set di Toko Mutiara, 4 pakaian di Butik, 1 makanan di Pasar; harga sekelas barang sejenis', async () => {
  assert.equal(MUSIM_ITEMS.length, 17);
  assert.equal(new Set(MUSIM_ITEMS.map((i) => i.id)).size, 17, 'id unik');
  const rows = await db.query(`select * from items where id = any($1::text[])`, [MUSIM_ITEMS.map((i) => i.id)]);
  assert.equal(rows.length, 17, 'semua masuk katalog');
  const byId = Object.fromEntries(rows.map((r: any) => [r.id, r]));
  for (const it of MUSIM_ITEMS) {
    const r = byId[it.id];
    assert.ok(r.active, `${it.id} aktif`);
    assert.equal(r.available_to ?? null, null, `${it.id}: dijual tetap (tanpa batas waktu)`);
    assert.ok(!isEdisi(r), `${it.id}: bukan Edisi Spesial`);
    assert.equal(r.art.type, 'builtin');
  }
  // barang set: hanya Mutiara
  for (const it of PREMIUM) {
    const r = byId[it.id];
    assert.equal(r.shop, 'mutiara');
    assert.equal(Number(r.price_coin), 0);
    assert.ok(r.price_pearl >= 4 && r.price_pearl <= 20, `${it.id}: ${r.price_pearl} Mutiara`);
    if (r.kind === 'furniture') assert.ok(r.data.w >= 1 && r.data.w <= 2 && r.data.d >= 1 && r.data.d <= 2, `${it.id}: ukuran`);
  }
  assert.equal(byId['nh-karpetsalju'].data.flat, true, 'karpet datar (bisa ditimpa mebel lain)');
  // pakaian Butik: koin saja, harga jual ±40%, harga sekelas topi/baju yang ada
  const ref = Object.fromEntries((await db.query(`select id, price_coin from items where id = any($1::text[])`, [['kupluk-merah', 'topi-pesta', 'kacamata-bulat', 'kemeja-flanel', 'serabi']])).map((r: any) => [r.id, Number(r.price_coin)]));
  const want: Record<string, [string, number]> = {
    'kupluk-pompom-salju': ['head', 45], 'sweter-kepingan-salju': ['body', 95], 'topi-kerucut-rumbai': ['head', 35], 'kacamata-kembang-api': ['face', 35],
  };
  for (const [id, [slot, price]] of Object.entries(want)) {
    const r = byId[id];
    assert.deepEqual([r.kind, r.shop, r.data.slot, Number(r.price_coin), Number(r.price_pearl)], ['wear', 'butik', slot, price, 0], id);
    assert.equal(r.sell_coin, Math.round(price * 0.4), `${id}: harga jual ±40%`);
    assert.ok(r.data.outfit, `${id}: punya nama set padu-padan`);
  }
  assert.ok(want['kupluk-pompom-salju'][1] >= ref['kupluk-merah'] && want['kupluk-pompom-salju'][1] <= 55);
  assert.ok(Math.abs(want['topi-kerucut-rumbai'][1] - ref['topi-pesta']) <= 10);
  assert.ok(Math.abs(want['kacamata-kembang-api'][1] - ref['kacamata-bulat']) <= 10);
  assert.equal(want['sweter-kepingan-salju'][1], ref['kemeja-flanel']);
  // Kue Putri Salju di Pasar Pagi, efek sebanding harganya (seperti jajanan pasar lain)
  const kue = byId['kue-putri-salju'];
  assert.deepEqual([kue.kind, kue.shop, Number(kue.price_pearl)], ['food', 'pasar', 0]);
  assert.ok(Math.abs(Number(kue.price_coin) - ref['serabi']) <= 3);
  const eff = Object.values(kue.data.effects as Record<string, number>).reduce((a, b) => a + b, 0);
  assert.ok(eff / Number(kue.price_coin) >= 1.8 && eff / Number(kue.price_coin) <= 2.3, `efek ${eff} untuk ${kue.price_coin} koin`);
  // katalog pemain memuat semuanya
  const cat = JSON.parse((await app.inject({ method: 'GET', url: '/api/catalog' })).body);
  for (const id of Object.keys(ITEMS)) assert.ok(cat.items.some((i: any) => i.id === id), `${id} di /api/catalog`);
});

test('set: Natal Hangat (5 mebel + dinding) & Malam Tahun Baru (5 mebel + lantai), total sekelas set lama, paket diskon 20%', async () => {
  assert.equal(PREMIUM_SETS.length, 10);
  assert.equal(PREMIUM_SETS.filter((s) => s.key in SETS).length, 2);
  const totals: number[] = [];
  for (const [key, name] of Object.entries(SETS)) {
    const st = PREMIUM_SET_BY_KEY[key];
    assert.ok(st, `${key} terdaftar`);
    assert.equal(st.name, name, 'nama tampilan sama dengan pengumuman');
    assert.match(st.color, /^#[0-9A-Fa-f]{6}$/);
    assert.ok(st.bonus && st.desc);
    assert.equal(st.items.length, 6);
    const rows = await db.query(`select id, kind, data, price_pearl from items where id = any($1::text[])`, [st.items]);
    assert.equal(rows.length, 6);
    assert.equal(rows.filter((r: any) => r.kind === 'furniture').length, 5);
    assert.equal(rows.filter((r: any) => r.kind === (key === 'natalhangat' ? 'wallpaper' : 'floor')).length, 1);
    for (const r of rows) assert.equal(r.data.set, key, `${r.id} di set ${key}`);
    const total = rows.reduce((a: number, r: any) => a + r.price_pearl, 0);
    assert.ok(total >= 46 && total <= 62, `${key}: total ${total} (set lama 46–62)`);
    totals.push(total);
  }
  // setiap barang Mutiara paket ini masuk tepat satu set baru
  for (const it of PREMIUM) assert.equal(PREMIUM_SETS.filter((s) => s.items.includes(it.id)).length, 1, it.id);
  assert.deepEqual(totals, [58, 56]);
  assert.deepEqual(Object.keys(SETS).map((k) => bundlePrice(PREMIUM_SET_BY_KEY[k].items.map((id) => ITEMS[id].price_pearl), 20).price), [46, 45]);
});

test('promo: flash promo "set" mencakup kedua set (bukan Edisi), paket & promo tidak ditumpuk, barang koin tidak terkena', () => {
  const flash = PROMO_AKHIR_TAHUN_2026.find((p) => p.id === 'flash-malam-natal')!;
  assert.equal(flash.scope, 'set');
  for (const it of PREMIUM) assert.ok(promoCovers(flash, it), `${it.id} ikut flash promo set`);
  for (const it of MUSIM_ITEMS.filter((i) => i.shop !== 'mutiara')) assert.ok(!promoCovers(flash, it), `${it.id} (koin) tidak ikut promo Mutiara`);
  const items = (k: string) => PREMIUM_SET_BY_KEY[k].items.map((id) => ITEMS[id]);
  // Flash Malam Natal (30% barang set) mengalahkan Diskon Akhir Tahun (20% semua)
  const natal = WIB('2026-12-24T20:00:00');
  assert.deepEqual(pearlPrice(ITEMS['nh-cemarabesar'], PROMO_AKHIR_TAHUN_2026, natal), { price: 11, base: 16, promo: flash });
  assert.deepEqual(setPrice(items('natalhangat'), 20, PROMO_AKHIR_TAHUN_2026, natal), { total: 58, price: 41, via: 'promo', bundle: 46, promoTotal: 41 });
  // hanya Diskon Akhir Tahun 20%: harga paket (46) lebih murah daripada jumlah harga promo (47)
  const biasa = WIB('2026-12-20T12:00:00');
  assert.equal(pearlPrice(ITEMS['nh-cemarabesar'], PROMO_AKHIR_TAHUN_2026, biasa).price, 13);
  assert.deepEqual(setPrice(items('natalhangat'), 20, PROMO_AKHIR_TAHUN_2026, biasa), { total: 58, price: 46, via: 'paket', bundle: 46, promoTotal: 47 });
  // Flash Malam Tahun Baru
  const tb = WIB('2026-12-31T22:00:00');
  assert.equal(pearlPrice(ITEMS['tb-jamhitung'], PROMO_AKHIR_TAHUN_2026, tb).promo?.id, 'flash-tahun-baru');
  assert.deepEqual(setPrice(items('malamtahunbaru'), 20, PROMO_AKHIR_TAHUN_2026, tb), { total: 56, price: 40, via: 'promo', bundle: 45, promoTotal: 40 });
  // setelah promo selesai: harga asli
  assert.deepEqual(setPrice(items('malamtahunbaru'), 20, PROMO_AKHIR_TAHUN_2026, WIB('2027-01-02T10:00:00')), { total: 56, price: 45, via: 'paket', bundle: 45, promoTotal: 56 });
});

/* ------------------------------ suasana ------------------------------ */

test('efek suasana: terdeteksi dengan ≥ 3 item set, digambar rapi (dalam rumah & halaman), salju & konfeti diam tanpa animasi', () => {
  const setOf = (id: string) => ITEMS[id]?.data?.set as string | undefined;
  assert.equal(roomMood(['nh-cemarabesar', 'nh-sofarajut'], setOf), null);
  assert.equal(roomMood(['nh-cemarabesar', 'nh-sofarajut', 'nh-sofarajut'], setOf), null, 'barang kembar dihitung sekali');
  assert.equal(roomMood(['nh-cemarabesar', 'nh-sofarajut', 'wp-kepingsalju'], setOf), 'natalhangat');
  assert.equal(roomMood(['tb-jamhitung', 'tb-disko', 'fl-konfeti', 'nh-lentera'], setOf), 'malamtahunbaru');
  assert.equal(roomMood(['tb-jamhitung', 'tb-disko', 'tb-balonemas', 'nh-lentera', 'nh-mejakue', 'nh-sofarajut', 'nh-karpetsalju'], setOf), 'natalhangat', 'set terbanyak menang');
  const at = (u: number, v: number, up = 0) => [400 + (u - v) * 204, 150 + (u + v) * 102 - up];
  const sig: Record<string, string> = { natalhangat: '#FFD9A0', malamtahunbaru: '#2B2160' };
  for (const key of Object.keys(SETS)) {
    for (const outdoor of [false, true]) {
      const svg = premiumMoodSVG(key, at, { wallH: 150, outdoor });
      assert.ok(wellFormed(svg), `${key} (${outdoor ? 'halaman' : 'rumah'}): efek sah`);
      assert.ok(svg.includes(sig[key]), `${key}: warna lantai khas`);
      assert.ok(svg.includes('class="blink"'), `${key}: lampu / kembang api berkedip`);
      // tiga lajur jatuh (kelas kb-salju di app.css; dimatikan saat Kurangi animasi / prefers-reduced-motion)
      for (const c of ['class="kb-salju"', 'class="kb-salju s1"', 'class="kb-salju s2"']) assert.ok(svg.includes(c), `${key}: ${c}`);
      assert.ok(svg.includes(`Suasana ${SETS[key as keyof typeof SETS].replace(/^Set /, '')}`) && svg.includes(PREMIUM_SET_BY_KEY[key].color), `${key}: label suasana`);
    }
  }
  // lampu kelap-kelip (10) & kembang api (4 di rumah, 3 di langit halaman)
  const blinks = (k: string, outdoor = false) => premiumMoodSVG(k, at, { wallH: 150, outdoor }).split('class="blink"').length - 1;
  assert.deepEqual([blinks('natalhangat'), blinks('natalhangat', true), blinks('malamtahunbaru'), blinks('malamtahunbaru', true)], [10, 10, 4, 3]);
});

/* ------------------------------ gambar ------------------------------ */

test('gambar: 10 mebel sah di 4 arah (arah 1 & 3 dicerminkan, 2 & 3 tampak belakang), ikon, dinding & lantai', () => {
  const furn = PREMIUM.filter((i) => i.kind === 'furniture');
  assert.deepEqual(furn.map((i) => i.art.key).sort(), [...MUSIM_ART.furniture].sort());
  for (const it of furn) {
    assert.equal(rotSteps(it as any), 4, `${it.id}: bisa diputar 4 arah`);
    const out = [0, 1, 2, 3].map((r) => draw(it.id, r));
    out.forEach((svg, r) => assert.ok(wellFormed(svg), `${it.id} arah ${r}: SVG sah`));
    assert.ok(!out[0].includes('class="rot"') && out[1].includes('class="rot"') && out[3].includes('class="rot"'), `${it.id}: arah 1 & 3 dicerminkan`);
    assert.ok(out[2].includes('class="back"') && out[3].includes('class="back"') && !out[0].includes('class="back"'), `${it.id}: arah 2 & 3 tampak belakang`);
    assert.ok(furnOnly(out[0]).length > 600 && furnOnly(out[2]).length > 400, `${it.id}: gambar tidak kosong`);
    assert.ok(wellFormed(itemIcon(it as any)), `${it.id}: ikon sah`);
    assert.ok(wellFormed(draw(it.id, 3, 8)), `${it.id}: ruang 8×8`);
  }
  // cemara besar tembus pandang bila ada pet di belakangnya
  assert.ok(furnOnly(draw('nh-cemarabesar', 0)).includes('class="canopy"'));
  for (const it of PREMIUM.filter((i) => i.kind !== 'furniture')) {
    const room = renderRoom({ size: 6, layout: [], items: {}, ...(it.kind === 'floor' ? { floor: it } : { wall: it }) } as any);
    assert.ok(wellFormed(room), `${it.id}: ruangan sah`);
    assert.ok(room.includes(it.kind === 'floor' ? '#3E3570' : '#BFD9EA'), `${it.id}: warnanya terpakai`);
    assert.ok(wellFormed(itemIcon(it as any)), `${it.id}: ikon sah`);
  }
  assert.ok(wellFormed(itemIcon(ITEMS['kue-putri-salju'])), 'ikon kue putri salju');
  assert.ok(itemIcon(ITEMS['kue-putri-salju']).length > 500);
});

test('pakaian: slot sesuai gambar, rapi di semua telinga & keadaan, manekin Butik, ikon', () => {
  const slots = new Map(builtinCatalog().wear.map((w: any) => [w.key, w.slot]));
  assert.deepEqual(WEAR.map((i) => i.art.key).sort(), [...MUSIM_ART.wear].sort());
  for (const it of WEAR) {
    assert.ok((WEAR_SLOTS as readonly string[]).includes(it.data.slot as string), `${it.id}: slot ${it.data.slot} sah`);
    assert.equal(slots.get(it.art.key), it.data.slot, `${it.id}: slot sama dengan gambarnya`);
  }
  const wear = (it: any) => ({ id: it.id, kind: 'wear', name: it.name, art: it.art, data: it.data }) as any;
  const states = [{}, { chub: 1 }, { dirt: 1 }, { mood: 'sakit' }, { mood: 'tidur', chub: 0.5, dirt: 0.4 }];
  for (const [ear] of PET_PARTS.ear) {
    for (const it of WEAR) {
      for (const st of states) {
        const look = { color: '#9FD0E8', ear, pattern: 'totol', eyes: 'bulat' };
        const bare = petMarkup({ look, wear: [], state: st });
        const svg = petMarkup({ look, wear: [wear(it)], state: st, flip: ear.length % 2 === 1 });
        assert.ok(wellFormed(svg), `${it.id} rapi (${ear}, ${JSON.stringify(st)})`);
        assert.ok(svg.length > bare.length + 400, `${it.id}: terlihat dipakai (${ear})`);
        if (it.data.slot === 'body') assert.ok(svg.includes('class="w-body" clip-path="url(#kb-body)"') && svg.includes('class="w-body-back"'), `${it.id}: badan & lengan`);
      }
    }
    // satu setel lengkap (kepala + muka + badan)
    const full = petMarkup({ look: { color: '#F6B7A8', ear }, wear: ['kupluk-pompom-salju', 'kacamata-kembang-api', 'sweter-kepingan-salju'].map((id) => wear(ITEMS[id])) });
    assert.ok(wellFormed(full), `setel lengkap (${ear})`);
  }
  for (const it of WEAR) {
    assert.ok(wellFormed(mannequinSVG(wear(it))), `${it.id}: manekin`);
    assert.ok(wellFormed(itemIcon(it as any)), `${it.id}: ikon`);
  }
});

/* ------------------------------ aktivitas & paket ------------------------------ */

test('aktivitas: setiap mebel set baru (kecuali karpet) punya aktivitas dengan animasi yang ada; meja kue memberi Kue Putri Salju', async () => {
  const acts = await db.query(`select id, targets, anim, reward_item, daily_limit from activities where id = any($1::text[])`, [MUSIM_ACTIVITIES.map((a) => a.id)]);
  assert.equal(acts.length, MUSIM_ACTIVITIES.length);
  const keys = new Set(PREMIUM.filter((i) => i.kind === 'furniture').map((i) => 'art:' + i.art.key));
  for (const a of acts) {
    assert.ok(ACTIVITY_ANIMS[a.anim], `${a.id}: animasi ${a.anim}`);
    assert.ok(a.targets.every((t: string) => keys.has(t)), `${a.id}: target mebel paket 27`);
  }
  for (const k of keys) if (k !== 'art:karpetsalju') assert.ok(acts.some((a: any) => a.targets.includes(k)), `${k} punya aktivitas`);
  const kue = acts.find((a: any) => a.targets.includes('art:mejakue'));
  assert.deepEqual([kue.reward_item, kue.daily_limit], ['kue-putri-salju', 2]);
  assert.equal(acts.find((a: any) => a.targets.includes('art:sofarajut')).anim, 'duduk');
});

test('paket 27: hanya sekali, menaikkan versi katalog, content_pack ≥ 27, tidak menimpa ubahan admin', async () => {
  assert.equal(await seedPackV27(db), false, 'sudah dijalankan saat server mulai');
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 27);
  assert.ok(await db.one(`select 1 from settings where key = 'pack_musim27'`));
  await db.query(`update items set price_pearl = 99, name = 'Cemara Admin' where id = 'nh-cemarabesar'`);
  await db.query(`update items set price_coin = 77 where id = 'kue-putri-salju'`);
  await db.query(`update activities set xp = 9 where id = 'joget-disko'`);
  await db.query(`delete from settings where key = 'pack_musim27'`);
  const ver = Number((await db.one(`select value from settings where key = 'catalog_version'`))?.value ?? 0);
  const n0 = Number((await db.one(`select count(*)::int n from items`)).n);
  assert.equal(await seedPackV27(db), true);
  assert.equal(Number((await db.one(`select count(*)::int n from items`)).n), n0, 'tidak ada barang ganda');
  const it = await db.one(`select price_pearl, name from items where id = 'nh-cemarabesar'`);
  assert.deepEqual([it.price_pearl, it.name], [99, 'Cemara Admin']);
  assert.equal(Number((await db.one(`select price_coin from items where id = 'kue-putri-salju'`)).price_coin), 77);
  assert.equal((await db.one(`select xp from activities where id = 'joget-disko'`)).xp, 9);
  assert.ok(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value) > ver, 'versi katalog naik');
  assert.equal(await seedPackV27(db), false);
  // tidak ada pengaturan berbasis tanggal yang ditambahkan paket ini
  assert.equal((await db.query(`select key from settings where key like '%musim%'`)).map((r: any) => r.key).join(), 'pack_musim27');
  await db.query(`update items set price_pearl = 16, name = 'Pohon Cemara Besar' where id = 'nh-cemarabesar'`);
  await db.query(`update items set price_coin = 9 where id = 'kue-putri-salju'`);
  await db.query(`update activities set xp = 2 where id = 'joget-disko'`);
  invalidateCaches();
});

test('beli paket Set Natal Hangat (46 Mutiara), pasang 3 item; beli & pakai setel Rajut Salju di Butik', async () => {
  const { c, id } = await player('Salju');
  await db.query(`update wallets set pearl = 100, coin = 1000 where user_id = $1`, [id]);
  assert.equal((await c.post('/api/shop/bundle', { set: 'natalhangat', price: 58 })).body.error.code, 'price_changed');
  const r = await c.post('/api/shop/bundle', { set: 'natalhangat', price: 46 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.items.length, 6);
  assert.equal(r.body.wallet.pearl, 54);
  let me = (await c.get('/api/me')).body;
  const room = (me.rooms ?? [me.room])[0];
  const layout = [...room.layout, { i: 'nh-lentera', x: 0, y: 0 }, { i: 'nh-mejakue', x: 0, y: 1, r: 1 }];
  const s = await c.post('/api/room', { roomId: room.id || undefined, version: room.version, layout, wall: 'wp-kepingsalju' });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  me = (await c.get('/api/me')).body;
  const saved = (me.rooms ?? [me.room])[0];
  const cat = JSON.parse((await app.inject({ method: 'GET', url: '/api/catalog' })).body);
  const setOf = (iid: string) => cat.items.find((i: any) => i.id === iid)?.data?.set;
  assert.equal(roomMood([...saved.layout.map((p: any) => p.i), saved.wall, saved.floor], setOf), 'natalhangat', 'suasana Natal Hangat aktif di kamar');
  // Butik: kupluk + sweter + kacamata kembang api, dipakai bersama
  for (const iid of ['kupluk-pompom-salju', 'sweter-kepingan-salju', 'kacamata-kembang-api', 'kue-putri-salju']) assert.equal((await c.post('/api/shop/buy', { itemId: iid })).status, 200, `beli ${iid}`);
  const look = await c.post('/api/pet/look', { wear: { head: 'kupluk-pompom-salju', body: 'sweter-kepingan-salju', face: 'kacamata-kembang-api' } });
  assert.equal(look.status, 200, JSON.stringify(look.body));
  const pet = (await c.get('/api/me')).body.pet;
  assert.deepEqual([pet.wear.head, pet.wear.body, pet.wear.face], ['kupluk-pompom-salju', 'sweter-kepingan-salju', 'kacamata-kembang-api']);
  // sweter bukan topi
  assert.equal((await c.post('/api/pet/look', { wear: { head: 'sweter-kepingan-salju' } })).status, 400);
});
