// Paket konten 31 "Busana": 16 pakaian koin baru di Butik Benang (3 setel padu-padan + 4 aksesori lepas):
// isi katalog (toko, harga, harga jual, slot, label set), kunci gambar ada & tidak bentrok, setiap barang rapi di semua
// telinga & keadaan (sendiri maupun satu setel lengkap), ikon & manekin, wajah tidak tertutup, paket hanya sekali tanpa
// menimpa ubahan admin, dan alur beli sekaligus › pakai › jual.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';
import { BUSANA_ART, PET_PARTS, WEAR_SLOTS, builtinCatalog, isEdisi, itemIcon, mannequinSVG, petMarkup, petSVG } from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { BUSANA_ITEMS, BUSANA_OUTFITS, seedPackV31 } = await import('../src/db/seed-busana');
const { invalidateCaches } = await import('../src/lib/core');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { await app?.close(); });

const ITEMS: Record<string, any> = Object.fromEntries(BUSANA_ITEMS.map((i) => [i.id, i]));
const IDS = BUSANA_ITEMS.map((i) => i.id);
const OUTFITS = Object.values(BUSANA_OUTFITS) as string[];
const setOf = (name: string) => BUSANA_ITEMS.filter((i) => i.data.outfit === name);
const LOOSE = BUSANA_ITEMS.filter((i) => !i.data.outfit);
/** slot, harga & set yang dijanjikan paket ini */
const WANT: Record<string, [string, number, string | null]> = {
  'jaket-training': ['body', 90, 'Senam Pagi'], 'ikat-kepala-senam': ['head', 25, 'Senam Pagi'], 'handuk-leher': ['neck', 25, 'Senam Pagi'], 'barbel-mini': ['hand', 35, 'Senam Pagi'],
  'wearpack-montir': ['body', 110, 'Montir Cilik'], 'topi-montir': ['head', 40, 'Montir Cilik'], 'kacamata-bengkel': ['face', 35, 'Montir Cilik'], 'kunci-inggris': ['hand', 30, 'Montir Cilik'],
  'kardigan-kutu-buku': ['body', 100, 'Kutu Buku'], 'kacamata-baca': ['face', 35, 'Kutu Buku'], 'tudung-buku': ['head', 30, 'Kutu Buku'], 'setumpuk-buku': ['hand', 30, 'Kutu Buku'],
  'topi-anyam-pandan': ['head', 45, null], 'celemek-berkebun': ['body', 60, null], 'serbet-makan': ['neck', 25, null], 'gembor-mini': ['hand', 35, null],
};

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
async function player(name: string, coin = 1000) {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing' });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  const me = (await c.get('/api/me')).body;
  await db.query(`update wallets set coin = $2, pearl = 0 where user_id = $1`, [me.user.id, coin]);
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
const wear = (it: any, colors?: Record<string, string>) => ({ id: it.id, kind: 'wear', name: it.name, art: colors ? { ...it.art, colors } : it.art, data: it.data }) as any;
const EARS = PET_PARTS.ear.map((e) => e[0]);
const STATES = [{}, { chub: 1 }, { dirt: 1 }, { mood: 'sakit' }, { mood: 'senang' }, { mood: 'tidur', chub: 0.5, dirt: 0.4 }];

/* ------------------------------ katalog ------------------------------ */

test('paket 31: 16 pakaian koin di Butik Benang dengan slot, harga, harga jual ±40% & label set yang benar', async () => {
  assert.equal(BUSANA_ITEMS.length, 16);
  assert.equal(new Set(IDS).size, 16, 'id unik');
  assert.deepEqual([...IDS].sort(), Object.keys(WANT).sort());
  const rows = await db.query(`select * from items where id = any($1::text[])`, [IDS]);
  assert.equal(rows.length, 16, 'semua masuk katalog');
  const byId = Object.fromEntries(rows.map((r: any) => [r.id, r]));
  for (const it of BUSANA_ITEMS) {
    const r = byId[it.id], [slot, price, outfit] = WANT[it.id];
    // baris di katalog memang milik paket ini (id tidak dipakai paket lain lebih dulu)
    assert.deepEqual([r.kind, r.name, r.description, r.art], ['wear', it.name, it.description, { type: 'builtin', key: it.art.key }], `${it.id}: isi katalog sama dengan paket`);
    assert.deepEqual([r.shop, r.data.slot, Number(r.price_coin), Number(r.price_pearl)], ['butik', slot, price, 0], `${it.id}: toko, slot & harga`);
    assert.equal(Number(r.sell_coin), Math.round(price * 0.4), `${it.id}: harga jual ±40%`);
    assert.equal(r.data.outfit ?? null, outfit, `${it.id}: label set`);
    assert.deepEqual(Object.keys(r.data).sort(), outfit ? ['outfit', 'slot'] : ['slot'], `${it.id}: data hanya slot & set`);
    assert.ok(r.active, `${it.id} aktif`);
    assert.equal(r.available_to ?? null, null, `${it.id}: dijual tetap (tanpa batas waktu)`);
    assert.equal(r.event_id ?? null, null, `${it.id}: bukan barang event`);
    assert.ok(!isEdisi(r), `${it.id}: bukan Edisi Spesial`);
    assert.ok(price >= 15 && price <= 200, `${it.id}: harga koin sekelas Butik (15–200)`);
    assert.ok(it.name.length <= 24 && it.description.length >= 20 && it.description.length <= 110, `${it.id}: nama & keterangan muat di kartu`);
  }
  // harga sekelas barang Butik lama di slot yang sama
  const old = await db.query(`select data->>'slot' slot, min(price_coin)::int lo, max(price_coin)::int hi from items where shop = 'butik' and kind = 'wear' and price_coin > 0 and not (id = any($1::text[])) group by 1`, [IDS]);
  const range = Object.fromEntries(old.map((r: any) => [r.slot, [r.lo, r.hi]]));
  for (const it of BUSANA_ITEMS) {
    const [lo, hi] = range[it.data.slot];
    assert.ok(it.price_coin >= lo && it.price_coin <= hi, `${it.id}: ${it.price_coin} koin di rentang slot ${it.data.slot} (${lo}–${hi})`);
  }
  // katalog pemain memuat semuanya, tidak ada yang dijual dengan Mutiara
  const cat = JSON.parse((await app.inject({ method: 'GET', url: '/api/catalog' })).body);
  for (const id of IDS) assert.ok(cat.items.some((i: any) => i.id === id && i.shop === 'butik'), `${id} di /api/catalog`);
  assert.equal((await db.one(`select count(*)::int n from items where shop = 'butik' and price_pearl > 0`)).n, 0, 'Butik tidak menjual barang Mutiara');
  // jumlah per slot di Butik bertambah tepat sebanyak paket ini
  const n = Object.fromEntries((await db.query(`select data->>'slot' slot, count(*)::int n from items where id = any($1::text[]) group by 1`, [IDS])).map((r: any) => [r.slot, r.n]));
  assert.deepEqual(n, { body: 4, head: 4, hand: 4, face: 2, neck: 2 });
});

test('setel padu-padan: tiga setel baru berisi empat barang di empat bagian tubuh berbeda, nama set belum pernah dipakai', async () => {
  assert.deepEqual(OUTFITS, ['Senam Pagi', 'Montir Cilik', 'Kutu Buku']);
  for (const name of OUTFITS) {
    const its = setOf(name);
    assert.equal(its.length, 4, `${name}: 4 barang`);
    const slots = its.map((i) => i.data.slot);
    assert.equal(new Set(slots).size, 4, `${name}: satu barang per bagian tubuh, bisa dipakai lengkap`);
    assert.ok(slots.includes('body') && slots.includes('head') && slots.includes('hand'), `${name}: baju, kepala & dibawa`);
    const body = its.find((i) => i.data.slot === 'body')!;
    assert.ok(its.every((i) => i === body || i.price_coin < body.price_coin), `${name}: baju paling mahal`);
    const total = its.reduce((a, i) => a + i.price_coin, 0);
    assert.ok(total >= 150 && total <= 230, `${name}: satu setel ${total} koin`);
    assert.ok(name.length <= 32, 'nama set muat di kartu (batas admin 32 huruf)');
  }
  assert.deepEqual(OUTFITS.map((n) => setOf(n).reduce((a, i) => a + i.price_coin, 0)), [175, 215, 195]);
  assert.equal(LOOSE.length, 4, 'empat aksesori lepas');
  assert.deepEqual(LOOSE.map((i) => i.data.slot).sort(), ['body', 'hand', 'head', 'neck']);
  // nama set baru tidak menumpang set lama, dan barang lama tidak ikut berlabel set baru
  const other = await db.query(`select id, data->>'outfit' o from items where data ? 'outfit' and not (id = any($1::text[]))`, [IDS]);
  assert.ok(other.length >= 20, 'set lama tetap ada');
  for (const r of other) assert.ok(!OUTFITS.includes(r.o), `${r.id} (barang lama) tidak berlabel ${r.o}`);
  for (const name of OUTFITS) assert.equal((await db.one(`select count(*)::int n from items where data->>'outfit' = $1`, [name])).n, 4, name);
});

/* ------------------------------ gambar ------------------------------ */

test('gambar: kunci ada di katalog bawaan dengan slot yang sama, satu gambar per barang, tidak bentrok dengan jenis lain', () => {
  const cat = builtinCatalog();
  const slots = new Map(cat.wear.map((w: any) => [w.key, w.slot]));
  assert.equal(cat.wear.length, new Set(cat.wear.map((w: any) => w.key)).size, 'kunci pakaian unik');
  assert.deepEqual(BUSANA_ITEMS.map((i) => i.art.key).sort(), [...BUSANA_ART.wear].sort(), 'setiap gambar baru dipakai tepat satu barang');
  assert.equal(new Set(BUSANA_ART.wear).size, 16);
  for (const it of BUSANA_ITEMS) {
    assert.ok((WEAR_SLOTS as readonly string[]).includes(it.data.slot), `${it.id}: slot ${it.data.slot} sah`);
    assert.equal(slots.get(it.art.key), it.data.slot, `${it.id}: slot sama dengan gambarnya (${it.art.key})`);
    const def = cat.wear.find((w: any) => w.key === it.art.key)!;
    assert.ok(def.label && Object.keys(def.colors).length >= 2 && Object.values(def.colors).every((c) => /^#[0-9A-Fa-f]{6}$/.test(c)), `${it.art.key}: label & warna bawaan`);
  }
  // kunci baru tidak sama dengan gambar jenis lain (mebel, ikon, dinding, lantai, ruangan)
  for (const [kind, list] of Object.entries(cat)) if (kind !== 'wear') for (const k of BUSANA_ART.wear) assert.ok(!list.some((x) => x.key === k), `${k} tidak bentrok dengan ${kind}`);
  // pengelompokan per setel di BUSANA_ART sama dengan label set di katalog
  const keysOf = (name: string) => setOf(name).map((i) => i.art.key).sort();
  assert.deepEqual([[...BUSANA_ART.senam].sort(), [...BUSANA_ART.montir].sort(), [...BUSANA_ART.kutubuku].sort()], OUTFITS.map(keysOf));
  assert.deepEqual([...BUSANA_ART.lepas].sort(), LOOSE.map((i) => i.art.key).sort());
});

test('gambar: setiap barang rapi di 9 telinga & semua keadaan, terlihat dipakai, baju di lapisan badan, warna bisa diganti admin', () => {
  assert.equal(EARS.length, 9);
  for (const ear of EARS) {
    const look = { color: '#9FD0E8', ear, pattern: 'totol', eyes: 'bulat', tail: 'lebat' };
    for (const st of STATES) {
      const bare = petMarkup({ look, wear: [], state: st });
      for (const it of BUSANA_ITEMS) {
        const svg = petMarkup({ look, wear: [wear(it)], state: st, flip: ear.length % 2 === 1 });
        assert.ok(wellFormed(svg), `${it.id} rapi (${ear}, ${JSON.stringify(st)})`);
        assert.ok(svg.length > bare.length + 350, `${it.id}: terlihat dipakai (${ear})`);
        if (it.data.slot === 'body') {
          const at = (s: string) => svg.indexOf(s);
          assert.ok(at('class="w-body-back"') > 0 && at('class="w-body" clip-path="url(#kb-body)"') > at('class="w-body-back"'), `${it.id}: lengan di belakang, kain dipotong bentuk badan`);
          assert.ok(at('class="w-body"') < at('class="eyes') || st.mood === 'tidur', `${it.id}: wajah di atas baju`);
          assert.ok(!svg.includes('cy="-23" rx="24"'), `${it.id}: sorotan perut diganti kain`);
        } else assert.ok(!svg.includes('class="w-body"'), `${it.id}: bukan lapisan baju`);
      }
    }
  }
  // warna dari katalog/admin dipakai (bukan warna bawaan yang dipaku di gambar)
  const cat = builtinCatalog();
  for (const it of BUSANA_ITEMS) {
    const def = cat.wear.find((w: any) => w.key === it.art.key)!;
    const svg = petSVG({ color: '#F6B7A8', ear: 'kucing' }, [wear(it, { main: '#123456', accent: '#654321' })]);
    assert.ok(svg.includes('#123456'), `${it.id}: warna utama bisa diganti`);
    if ('accent' in def.colors) assert.ok(svg.includes('#654321'), `${it.id}: warna aksen bisa diganti`);
    assert.ok(!svg.includes(`fill="${def.colors.main}"`) || def.colors.main === '#FFFDF7', `${it.id}: warna bawaan utama tidak tertinggal`);
  }
});

test('gambar: wajah tidak tertutup (lensa bening, topi & kalung di luar daerah mata/mulut) dan barang dibawa tetap di sisi kanan', () => {
  // kacamata: lensa tembus pandang dan digambar sesudah mata, jadi mata tetap terlihat di baliknya
  for (const id of ['kacamata-bengkel', 'kacamata-baca']) {
    const svg = petSVG({ color: '#F6B7A8', ear: 'kucing' }, [wear(ITEMS[id])]);
    const op = [...svg.matchAll(/fill-opacity="(\.?\d*\.?\d+)"/g)].map((m) => Number(m[1]));
    assert.ok(op.length >= 1 && op.every((o) => o <= 0.35), `${id}: lensa bening (${op.join()})`);
    assert.ok(svg.indexOf('class="eyes') < svg.lastIndexOf('fill-opacity'), `${id}: digambar di atas mata`);
  }
  // titik awal setiap bentuk yang tidak digeser (tanpa transform): barang kepala & leher tidak mulai di kotak mata/mulut
  // (x ±24, y -56..-30); barang dibawa selalu di sisi kanan dalam bingkai pet (x 24..66)
  let checked = 0;
  for (const it of BUSANA_ITEMS) {
    if (it.data.slot === 'face' || it.data.slot === 'body') continue;
    const svg = itemIcon(wear(it));
    let depth = 0; // kedalaman <g transform>: koordinat di dalamnya bersifat lokal, dilewati
    for (const m of svg.matchAll(/<g\b[^>]*>|<\/g>|<path\b[^>]*\bd="M(-?\d*\.?\d+) (-?\d*\.?\d+)[^>]*>/g)) {
      if (m[0].startsWith('</g')) { if (depth) depth--; continue; }
      if (m[0].startsWith('<g')) { if (depth || /transform=/.test(m[0])) depth++; continue; }
      if (depth || /transform=/.test(m[0])) continue;
      const [x, y] = [Number(m[1]), Number(m[2])];
      checked++;
      if (it.data.slot === 'hand') assert.ok(x >= 24 && x <= 66, `${it.id}: dibawa di sisi kanan, di dalam bingkai (x=${x})`);
      else assert.ok(!(Math.abs(x) < 24 && y > -56 && y < -30), `${it.id}: tidak mulai di daerah mata/mulut (${x}, ${y})`);
    }
  }
  assert.ok(checked >= 40, `bentuk yang diperiksa: ${checked}`);
});

test('gambar: tiga setel lengkap & paduan dengan barang lama rapi di semua telinga; ikon toko & manekin Butik sah', async () => {
  const old = Object.fromEntries((await db.query(`select id, kind, name, art, data from items where id = any($1::text[])`, [['jubah-biru', 'ransel-jalan', 'kupluk-merah', 'syal-hijau', 'balon-merah', 'kacamata-bulat']])).map((r: any) => [r.id, r]));
  for (const [i, ear] of EARS.entries()) {
    const look = { color: '#F6B7A8', ear, pattern: ['polos', 'belang', 'topeng', 'ujung'][i % 4], eyes: ['bulat', 'berbinar', 'sayu', 'bintang'][i % 4], tail: ['bulat', 'keriting', 'lebat', 'daun'][i % 4] };
    for (const name of OUTFITS) {
      for (const st of [{}, { chub: 1 }, { mood: 'senang', dirt: 0.7 }]) {
        const svg = petMarkup({ look, wear: setOf(name).map((x) => wear(x)), state: st, flip: i % 2 === 1 });
        assert.ok(wellFormed(svg), `Set ${name} (${ear}, ${JSON.stringify(st)})`);
        // urutan lapis: baju › garis tepi badan › mata › aksesori depan
        assert.ok(svg.indexOf('class="w-body"') < svg.indexOf('class="eyes') && svg.indexOf('class="eyes') < svg.lastIndexOf('<path'), `Set ${name}: lapisan (${ear})`);
      }
      // setel + punggung lama (jubah / ransel) tetap rapi
      assert.ok(wellFormed(petMarkup({ look, wear: [...setOf(name).map((x) => wear(x)), old[i % 2 ? 'jubah-biru' : 'ransel-jalan']] })), `Set ${name} + punggung (${ear})`);
    }
    // aksesori lepas bersama, dan baju baru dengan aksesori lama di slot lain
    assert.ok(wellFormed(petMarkup({ look, wear: LOOSE.map((x) => wear(x)) })), `aksesori lepas (${ear})`);
    for (const b of BUSANA_ITEMS.filter((x) => x.data.slot === 'body')) assert.ok(wellFormed(petMarkup({ look, wear: [wear(b), old['kupluk-merah'], old['syal-hijau'], old['balon-merah'], old['kacamata-bulat'], old['jubah-biru']] })), `${b.id} + aksesori lama (${ear})`);
  }
  for (const it of BUSANA_ITEMS) {
    const icon = itemIcon(wear(it));
    assert.ok(wellFormed(icon) && icon.startsWith('<svg viewBox=') && icon.length > 400, `${it.id}: ikon toko`);
    if (it.data.slot === 'body') {
      assert.ok(icon.includes('stroke-dasharray="4 3"'), `${it.id}: ikon baju memakai badan bayangan bersama`);
      const man = mannequinSVG(wear(it));
      assert.ok(wellFormed(man) && man.length > 900, `${it.id}: manekin`);
    }
  }
});

/* ------------------------------ paket ------------------------------ */

test('paket 31: hanya sekali, menaikkan versi katalog, content_pack ≥ 31, tidak menimpa ubahan admin & tidak menggandakan', async () => {
  assert.equal(await seedPackV31(db), false, 'sudah dijalankan saat server mulai');
  assert.ok(Number((await db.one(`select value from settings where key = 'content_pack'`)).value) >= 31);
  assert.ok(await db.one(`select 1 from settings where key = 'pack_busana31'`), 'penanda paket tercatat');
  // ubahan admin: harga, nama, set, warna, dan satu barang dinonaktifkan
  await db.query(`update items set price_coin = 77, sell_coin = 5, name = 'Jaket Admin', data = data || '{"outfit":"Set Admin"}'::jsonb, art = '{"type":"builtin","key":"jakettraining","colors":{"main":"#112233"}}'::jsonb where id = 'jaket-training'`);
  await db.query(`update items set active = false where id = 'gembor-mini'`);
  await db.query(`delete from items where id = 'serbet-makan'`);
  await db.query(`delete from settings where key = 'pack_busana31'`);
  await db.query(`update settings set value = '99'::jsonb where key = 'content_pack'`);
  const ver = Number((await db.one(`select value from settings where key = 'catalog_version'`))?.value ?? 0);
  const n0 = Number((await db.one(`select count(*)::int n from items`)).n);
  assert.equal(await seedPackV31(db), true, 'penanda dihapus: paket berjalan lagi');
  assert.equal(Number((await db.one(`select count(*)::int n from items`)).n), n0 + 1, 'hanya barang yang hilang ditambahkan lagi, tanpa ganda');
  const it = await db.one(`select price_coin, sell_coin, name, data, art, active from items where id = 'jaket-training'`);
  assert.deepEqual([Number(it.price_coin), Number(it.sell_coin), it.name, it.data.outfit, it.art.colors?.main], [77, 5, 'Jaket Admin', 'Set Admin', '#112233'], 'ubahan admin tetap');
  assert.equal((await db.one(`select active from items where id = 'gembor-mini'`)).active, false, 'barang yang dinonaktifkan admin tetap nonaktif');
  assert.equal(Number((await db.one(`select price_coin from items where id = 'serbet-makan'`)).price_coin), 25, 'barang yang hilang kembali dengan harga paket');
  assert.equal(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value), ver + 1, 'versi katalog naik satu');
  assert.equal(Number((await db.one(`select value from settings where key = 'content_pack'`)).value), 99, 'content_pack tidak diturunkan');
  assert.equal(await seedPackV31(db), false, 'tidak berjalan dua kali');
  assert.equal(Number((await db.one(`select value from settings where key = 'catalog_version'`)).value), ver + 1);
  // hanya satu pengaturan milik paket ini
  assert.equal((await db.query(`select key from settings where key like '%busana%'`)).map((r: any) => r.key).join(), 'pack_busana31');
  // kembalikan seperti semula untuk uji berikutnya
  const j = ITEMS['jaket-training'];
  await db.query(`update items set price_coin = $2, sell_coin = $3, name = $4, data = $5::text::jsonb, art = $6::text::jsonb where id = $1`, [j.id, j.price_coin, j.sell_coin, j.name, JSON.stringify(j.data), JSON.stringify(j.art)]);
  await db.query(`update items set active = true where id = 'gembor-mini'`);
  invalidateCaches();
});

/* ------------------------------ alur pemain ------------------------------ */

test('Kaca Pas: beli satu setel sekaligus, pakai lengkap, ganti setel, slot salah ditolak, jual kembali 40%', async () => {
  const { c } = await player('Montir', 600);
  const montir = setOf('Montir Cilik'), ids = montir.map((i) => i.id);
  // total berubah / koin kurang: tidak ada yang terbeli
  assert.equal((await c.post('/api/shop/buy-many', { items: ids, total: { coin: 200, pearl: 0 } })).body.error.code, 'price_changed');
  const r = await c.post('/api/shop/buy-many', { items: ids, total: { coin: 215, pearl: 0 }, requestId: 'busana-0001' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.wallet.coin, 385);
  for (const id of ids) assert.equal(r.body.inventory[id], 1, `${id} masuk Tas`);
  // pakai lengkap: baju + kepala + wajah + dibawa
  const wearMap = Object.fromEntries(montir.map((i) => [i.data.slot, i.id]));
  assert.deepEqual(Object.keys(wearMap).sort(), ['body', 'face', 'hand', 'head']);
  const look = await c.post('/api/pet/look', { wear: wearMap });
  assert.equal(look.status, 200, JSON.stringify(look.body));
  let pet = (await c.get('/api/me')).body.pet;
  for (const [slot, id] of Object.entries(wearMap)) assert.equal(pet.wear[slot], id, `${slot} memakai ${id}`);
  // slot salah & belum punya ditolak
  assert.equal((await c.post('/api/pet/look', { wear: { head: 'wearpack-montir' } })).status, 400);
  assert.equal((await c.post('/api/pet/look', { wear: { face: 'kunci-inggris' } })).status, 400);
  assert.equal((await c.post('/api/pet/look', { wear: { body: 'jaket-training' } })).body.error.code, 'not_owned');
  // tambah aksesori lepas & setel Senam Pagi satu per satu; baju baru menggantikan yang lama
  for (const id of ['serbet-makan', ...setOf('Senam Pagi').map((i) => i.id)]) assert.equal((await c.post('/api/shop/buy', { itemId: id })).status, 200, `beli ${id}`);
  assert.equal((await c.get('/api/me')).body.wallet.coin, 385 - 25 - 175);
  assert.equal((await c.post('/api/pet/look', { wear: { neck: 'serbet-makan' } })).status, 200);
  assert.equal((await c.post('/api/pet/look', { wear: Object.fromEntries(setOf('Senam Pagi').map((i) => [i.data.slot, i.id])) })).status, 200);
  pet = (await c.get('/api/me')).body.pet;
  assert.deepEqual([pet.wear.body, pet.wear.head, pet.wear.neck, pet.wear.hand, pet.wear.face], ['jaket-training', 'ikat-kepala-senam', 'handuk-leher', 'barbel-mini', 'kacamata-bengkel']);
  // pakaian yang sudah dimiliki tidak bisa dibeli dua kali
  assert.equal((await c.post('/api/shop/buy-many', { items: ['topi-montir'] })).body.error.code, 'owned');
  // lepas lalu jual: harga jual 40%
  assert.equal((await c.post('/api/pet/look', { wear: { neck: null } })).status, 200);
  const coin0 = (await c.get('/api/me')).body.wallet.coin;
  const s = await c.post('/api/shop/sell', { itemId: 'serbet-makan' });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal(s.body.earned, 10);
  assert.equal((await c.get('/api/me')).body.wallet.coin, coin0 + 10);
});
