// Ajak Teman Baru (+Mutiara untuk tiap teman BARU lewat kode) & promo diskon barang Mutiara:
// aturan tautan, syarat & pembayaran otomatis, batas hadiah, tahan jaringan sama, kedaluwarsa, susulan, panel admin,
// harga promo (coret), paket set tidak ditumpuk, harga berubah ditolak, dan paket program akhir tahun.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';
import { DEFAULT_SETTINGS, PROMO_AKHIR_TAHUN_2026, cleanPromos, discounted, pearlPrice, promoFor, promoStatus, setPrice, undangSyarat, checkUndang, type Promo } from '@kb/shared';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { invalidateCaches } = await import('../src/lib/core');
const { settleUndangan, backfillUndangan, setUndangClock, netOf } = await import('../src/lib/undang');
const { seedProgramAkhirTahun, PACK_PROMO_KEY } = await import('../src/db/seed-promo');
let app: any;
let db: any;
before(async () => { ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false })); });
after(async () => { setUndangClock(() => Date.now()); await app?.close(); });

const DAY = 86_400_000;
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
    return { status: res.statusCode, body: b, raw: res.body as string };
  };
  return { get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}), put: (u: string, b?: unknown) => call('PUT', u, b ?? {}) };
}
type P = { c: ReturnType<typeof client>; id: string; code: string };
async function player(name: string): Promise<P> {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  return { c, id: p.body.state.user.id, code: p.body.state.user.friend_code };
}
async function owner() {
  const c = client();
  assert.equal((await c.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  return c;
}
/** ubah sebagian pengaturan game langsung di database (seperti admin menyimpan) */
async function setGame(patch: Record<string, any>) {
  const row = await db.one(`select value from settings where key = 'game'`);
  const v = row?.value ?? {};
  for (const [k, val] of Object.entries(patch)) v[k] = val;
  await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(v)]);
  invalidateCaches();
}
const iso = (t: number) => new Date(t).toISOString();
/** program berjalan: dari kemarin sampai besok */
const UNDANG = (o: Record<string, unknown> = {}) => ({ ...structuredClone(DEFAULT_SETTINGS.undang), on: true, from: iso(Date.now() - DAY), to: iso(Date.now() + 5 * DAY), ...o });
const wallet = async (id: string) => (await db.one(`select coin, pearl from wallets where user_id = $1`, [id])) as { coin: number; pearl: number };
const row = (invitee: string) => db.one(`select * from undangan where invitee_id = $1`, [invitee]);
/** teman baru memenuhi syarat: pet Lv 3 & main di hari lain */
async function activate(id: string) {
  await db.query(`update pets set level = 3 where user_id = $1`, [id]);
  await db.query(`insert into analytics_events (user_id, name, props) values ($1, 'active', $2::jsonb)`, [id, JSON.stringify({ day: '2099-01-01' })]);
}

/* ------------------------------ promo: rumus ------------------------------ */

test('promo: harga coret, minimal 1 Mutiara, persen terbesar, edisi tidak ikut kecuali ditandai, status', () => {
  const now = Date.parse('2026-12-14T10:00:00+07:00');
  const it = { id: 'kursi', price_pearl: 12, data: { set: 'dapurnenek' } };
  const ed = { id: 'beruang', price_pearl: 25, data: { edisi: 1 } };
  const plain = { id: 'lampu', price_pearl: 9, data: {} };
  assert.equal(discounted(12, 20), 10);
  assert.equal(discounted(1, 90), 1, 'minimal 1');
  assert.equal(discounted(0, 50), 0);
  const list = PROMO_AKHIR_TAHUN_2026;
  assert.deepEqual(pearlPrice(it, list, now), { price: 10, base: 12, promo: list[1] });
  assert.equal(pearlPrice(ed, list, now).price, 25, 'Edisi Spesial tidak didiskon');
  assert.equal(pearlPrice(ed, [{ ...list[1], edisi: true }], now).price, 20);
  // 24 Des: Flash Malam Natal 30% untuk barang set, Diskon Akhir Tahun 20% untuk semua → set dapat 30%, lainnya 20%
  const natal = Date.parse('2026-12-24T20:00:00+07:00');
  assert.equal(promoFor(it, list, natal)?.id, 'flash-malam-natal');
  assert.equal(pearlPrice(it, list, natal).price, 8);
  assert.equal(pearlPrice(plain, list, natal).price, 7);
  // 12 Des: Promo 12.12 30% semua; 11 Des & 1 Jan: harga normal
  assert.equal(pearlPrice(plain, list, Date.parse('2026-12-12T23:59:00+07:00')).price, 6);
  assert.equal(pearlPrice(plain, list, Date.parse('2026-12-11T23:59:00+07:00')).promo, null);
  assert.equal(pearlPrice(plain, list, Date.parse('2027-01-01T00:00:00+07:00')).promo, null);
  // promo nonaktif & status admin
  assert.equal(pearlPrice(plain, [{ ...list[1], off: true }], now).promo, null);
  assert.equal(promoStatus(list[0], now), 'selesai');
  assert.equal(promoStatus(list[1], now), 'berjalan');
  assert.equal(promoStatus(list[3], now), 'segera');
  assert.equal(promoStatus({ ...list[1], off: true }, now), 'mati');
  // scope pilih
  const pilih: Promo = { id: 'pilih', name: 'Pilih', from: list[1].from, to: list[1].to, pct: 50, scope: 'pilih', items: ['lampu'] };
  assert.equal(pearlPrice(plain, [pilih], now).price, 5);
  assert.equal(pearlPrice(it, [pilih], now).promo, null);
});

test('promo: paket set memakai harga termurah (diskon paket ATAU promo, tidak ditumpuk)', () => {
  const now = Date.parse('2026-12-14T10:00:00+07:00');
  const items = [10, 12, 8, 14, 6].map((p, i) => ({ id: 'x' + i, price_pearl: p, data: { set: 'dapurnenek' } }));
  // total 50: paket 20% = 40; promo 20% per barang = 8+10+6+11+5 = 40 → sama, pakai paket
  assert.deepEqual(setPrice(items, 20, PROMO_AKHIR_TAHUN_2026, now), { total: 50, price: 40, via: 'paket', bundle: 40, promoTotal: 40 });
  // malam Natal 30% untuk set → 7+8+6+10+4 = 35 < 40
  const natal = setPrice(items, 20, PROMO_AKHIR_TAHUN_2026, Date.parse('2026-12-24T20:00:00+07:00'));
  assert.equal(natal.price, 35);
  assert.equal(natal.via, 'promo');
  assert.ok(natal.price > Math.round(50 * 0.8 * 0.7), 'tidak ditumpuk (bukan 28)');
  // tanpa promo = harga paket lama
  assert.equal(setPrice(items, 20, [], now).price, 40);
});

test('promo: cleanPromos memeriksa isian admin (ID, nama, tanggal, persen, barang pilihan)', () => {
  const ok = { id: 'Diskon-1', name: '  Diskon   Satu ', from: '2026-12-13T00:00:00+07:00', to: '2026-12-14T00:00:00+07:00', pct: 25.4, scope: 'semua', junk: 1 };
  const [p] = cleanPromos([ok]);
  assert.deepEqual(p, { id: 'diskon-1', name: 'Diskon Satu', from: '2026-12-12T17:00:00.000Z', to: '2026-12-13T17:00:00.000Z', pct: 25, scope: 'semua' });
  assert.throws(() => cleanPromos({} as any), /daftar/);
  assert.throws(() => cleanPromos([{ ...ok, id: 'x' }]), /ID/);
  assert.throws(() => cleanPromos([ok, ok]), /dua kali/);
  assert.throws(() => cleanPromos([{ ...ok, name: '' }]), /nama/);
  assert.throws(() => cleanPromos([{ ...ok, to: ok.from }]), /setelah/);
  assert.throws(() => cleanPromos([{ ...ok, from: 'kapan-kapan' }]), /tanggal/);
  assert.throws(() => cleanPromos([{ ...ok, pct: 95 }]), /1–90/);
  assert.throws(() => cleanPromos([{ ...ok, pct: 0 }]), /1–90/);
  assert.throws(() => cleanPromos([{ ...ok, scope: 'pilih', items: [] }]), /minimal satu/);
  assert.throws(() => cleanPromos([{ ...ok, scope: 'pilih', items: ['nggak-ada'] }], new Set(['kursi'])), /tidak dikenal/);
  assert.deepEqual(cleanPromos([{ ...ok, scope: 'pilih', items: ['kursi', 'kursi'], edisi: true, off: 'ya' }], new Set(['kursi']))[0].items, ['kursi']);
  assert.throws(() => cleanPromos(Array.from({ length: 31 }, (_, i) => ({ ...ok, id: 'p' + i }))), /30/);
});

/* ------------------------- paket program akhir tahun ------------------------- */

test('program akhir tahun: bawaan tanpa jadwal & undangan mati; paket memasang sekali tanpa menimpa ubahan admin', async () => {
  assert.deepEqual(DEFAULT_SETTINGS.promo.list, []);
  assert.equal(DEFAULT_SETTINGS.undang.on, false);
  // database uji (memori) tidak memasang paket program
  assert.ok(!(await db.one(`select 1 from settings where key = $1`, [PACK_PROMO_KEY])));
  const before = (await db.one(`select value from settings where key = 'game'`))?.value ?? {};
  try {
    await setGame({ undang: { on: false } });
    assert.equal(await seedProgramAkhirTahun(db), true);
    assert.equal(await seedProgramAkhirTahun(db), false, 'sekali saja');
    const v = (await db.one(`select value from settings where key = 'game'`)).value;
    assert.deepEqual(v.promo.list.map((p: any) => p.id), ['promo-1212', 'diskon-akhir-tahun', 'flash-malam-natal', 'flash-tahun-baru']);
    assert.equal(v.undang.on, false, 'pilihan admin (mati) tidak ditimpa');
    // database baru: undangan menyala
    await db.query(`delete from settings where key = $1`, [PACK_PROMO_KEY]);
    await setGame({ undang: {}, promo: { on: true, list: [] } });
    assert.equal(await seedProgramAkhirTahun(db), true);
    const w = (await db.one(`select value from settings where key = 'game'`)).value;
    assert.equal(w.undang.on, true);
    assert.deepEqual(w.promo.list, [], 'daftar promo yang sudah diatur admin (kosong) tidak ditimpa');
  } finally {
    await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(before)]);
    await db.query(`delete from settings where key = $1`, [PACK_PROMO_KEY]);
    invalidateCaches();
  }
});

/* ------------------------------ promo: API toko ------------------------------ */

test('promo di toko: harga promo dipotong, katalog membawa jadwal, harga berubah ditolak tanpa memotong, edisi harga penuh', async () => {
  const p = await player('Promo');
  const cat0 = (await p.c.get('/api/catalog')).body;
  const items: any[] = cat0.items;
  const pearl = items.find((i) => i.price_pearl >= 5 && !i.data?.edisi && !i.data?.set && i.shop === 'mutiara' && i.kind === 'furniture');
  const ed = items.find((i) => i.price_pearl > 0 && i.data?.edisi > 0 && !i.available_to);
  assert.ok(pearl, 'ada barang Mutiara biasa');
  const promo = { id: 'uji-50', name: 'Uji 50', from: iso(Date.now() - 3_600_000), to: iso(Date.now() + 3_600_000), pct: 50, scope: 'semua' };
  const old = { id: 'uji-lama', name: 'Lama', from: iso(Date.now() - 3 * DAY), to: iso(Date.now() - DAY), pct: 10, scope: 'semua' };
  await setGame({ promo: { on: true, list: [promo, old] } });
  try {
    const cat = (await p.c.get('/api/catalog')).body;
    assert.deepEqual(cat.settings.promo.list.map((x: any) => x.id), ['uji-50'], 'promo yang sudah selesai tidak dikirim');
    assert.equal(cat.settings.premium.bundleDiscount, 20);
    await db.query(`update wallets set pearl = 100 where user_id = $1`, [p.id]);
    const want = discounted(pearl.price_pearl, 50);
    // harga lama dari layar (sebelum promo) → ditolak, Mutiara tidak berkurang
    const stale = await p.c.post('/api/shop/buy', { itemId: pearl.id, currency: 'pearl', price: pearl.price_pearl });
    assert.equal(stale.status, 400, stale.raw);
    assert.equal(stale.body.error.code, 'price_changed');
    assert.equal(stale.body.error.price, want);
    assert.equal((await wallet(p.id)).pearl, 100);
    const ok = await p.c.post('/api/shop/buy', { itemId: pearl.id, currency: 'pearl', price: want });
    assert.equal(ok.status, 200, ok.raw);
    assert.equal(ok.body.wallet.pearl, 100 - want);
    const led = await db.one(`select delta from wallet_ledger where user_id = $1 and currency = 'pearl' and reason = 'buy' order by id desc limit 1`, [p.id]);
    assert.equal(Number(led.delta), -want);
    const ev = await db.one(`select props from analytics_events where user_id = $1 and name = 'purchase' order by id desc limit 1`, [p.id]);
    assert.equal(ev.props.promo, 'uji-50');
    if (ed) {
      const r = await p.c.post('/api/shop/buy', { itemId: ed.id, currency: 'pearl', price: ed.price_pearl });
      assert.equal(r.status, 200, r.raw);
      assert.equal(r.body.wallet.pearl, 100 - want - ed.price_pearl, 'Edisi Spesial harga penuh');
    }
    // promo dimatikan semua → harga normal
    await setGame({ promo: { on: false, list: [promo] } });
    assert.deepEqual((await p.c.get('/api/catalog')).body.settings.promo.on, false);
    const r2 = await p.c.post('/api/shop/buy', { itemId: pearl.id, currency: 'pearl', price: want });
    assert.equal(r2.status, 400);
  } finally { await setGame({ promo: { on: true, list: [] } }); }
});

test('promo di toko: paket set memakai harga termurah; admin menyimpan & memeriksa jadwal promo', async () => {
  const p = await player('PaketPromo');
  const adm = await owner();
  const cat = (await p.c.get('/api/catalog')).body;
  const setItems = cat.items.filter((i: any) => i.data?.set === 'dapurnenek');
  assert.ok(setItems.length >= 5);
  const now = Date.now();
  const list = [{ id: 'set-40', name: 'Set 40', from: iso(now - 3_600_000), to: iso(now + 3_600_000), pct: 40, scope: 'set' }];
  // admin: isian salah ditolak dengan pesan jelas, isian benar dirapikan
  const s0 = (await adm.get('/api/admin/settings')).body.value;
  const bad = await adm.put('/api/admin/settings', { value: { ...s0, promo: { on: true, list: [{ ...list[0], pct: 99 }] } } });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error.message, /1–90/);
  const bad2 = await adm.put('/api/admin/settings', { value: { ...s0, promo: { on: true, list: [{ ...list[0], scope: 'pilih', items: ['tidak-ada'] }] } } });
  assert.equal(bad2.status, 400);
  assert.match(bad2.body.error.message, /tidak dikenal/);
  const okPut = await adm.put('/api/admin/settings', { value: { ...s0, promo: { on: true, list } } });
  assert.equal(okPut.status, 200, okPut.raw);
  assert.equal(okPut.body.value.promo.list[0].from, list[0].from);
  try {
    const sp = setPrice(setItems, 20, list as Promo[]);
    assert.equal(sp.via, 'promo');
    await db.query(`update wallets set pearl = 500 where user_id = $1`, [p.id]);
    const wrong = await p.c.post('/api/shop/bundle', { set: 'dapurnenek', price: sp.bundle });
    assert.equal(wrong.status, 400, 'harga paket lama ditolak');
    const r = await p.c.post('/api/shop/bundle', { set: 'dapurnenek', price: sp.price });
    assert.equal(r.status, 200, r.raw);
    assert.equal(r.body.wallet.pearl, 500 - sp.price);
  } finally {
    const s1 = (await adm.get('/api/admin/settings')).body.value;
    await adm.put('/api/admin/settings', { value: { ...s1, promo: { on: true, list: [] } } });
  }
});

/* ------------------------------ Ajak Teman Baru ------------------------------ */

test('undang: teman baru memakai kode → hadiah sambutan, pengundang dikabari; dibayar otomatis setelah Lv 3 & 2 hari main', async () => {
  const inviter = await player('Pengundang');
  await setGame({ undang: UNDANG() });
  const fresh = await player('Baru');
  const w0 = await wallet(fresh.id);
  const r = await fresh.c.post('/api/friends', { code: inviter.code });
  assert.equal(r.status, 200, r.raw);
  assert.deepEqual(r.body.undang, { coins: 150, item: 'topi-tahunbaru', pearls: 5 });
  assert.equal(r.body.wallet.coin, w0.coin + 150);
  assert.equal(r.body.inventory['topi-tahunbaru'], 1);
  assert.equal((await wallet(fresh.id)).pearl, w0.pearl, 'teman baru tidak dapat Mutiara');
  const u = await row(fresh.id);
  assert.equal(u.inviter_id, inviter.id);
  assert.equal(u.status, 'menunggu');
  assert.equal(u.net, await netOf(db, '127.0.0.1'));
  assert.notEqual(u.net, await netOf(db, '127.0.0.2'));
  assert.ok(!String(u.net).includes('127'), 'IP tidak tersimpan');
  const n1 = await db.one(`select title, body from notifications where user_id = $1 order by created_at desc limit 1`, [inviter.id]);
  assert.equal(n1.title, 'Teman barumu bergabung!');
  assert.match(n1.body, /\+5 Mutiara setelah pet-nya Lv 3 dan ia main 2 hari/);
  // menu Teman pengundang: progres syarat
  const v = (await inviter.c.get('/api/undang')).body;
  assert.equal(v.berjalan, true);
  assert.equal(v.list.length, 1);
  assert.equal(v.list[0].status, 'menunggu');
  assert.equal(v.list[0].syarat, 'Lv 1/3 · main 1/2 hari');
  assert.equal(v.list[0].name, 'Baru');
  assert.equal(v.paid, 0);
  const fv = (await fresh.c.get('/api/undang')).body;
  assert.equal(fv.diundangOleh, 'Pengundang');
  assert.equal(fv.bisaPakaiKode, false);
  // belum memenuhi syarat → tidak dibayar
  await settleUndangan(db);
  assert.equal((await row(fresh.id)).status, 'menunggu');
  const p0 = (await wallet(inviter.id)).pearl;
  await activate(fresh.id);
  const s = await settleUndangan(db);
  assert.equal(s.paid, 1);
  assert.equal((await row(fresh.id)).status, 'dibayar');
  assert.equal((await wallet(inviter.id)).pearl, p0 + 5);
  const led = await db.one(`select delta, reason, ref from wallet_ledger where user_id = $1 and currency = 'pearl' order by id desc limit 1`, [inviter.id]);
  assert.deepEqual([Number(led.delta), led.reason, led.ref], [5, 'undang', fresh.id]);
  const n2 = await db.one(`select title from notifications where user_id = $1 order by created_at desc limit 1`, [inviter.id]);
  assert.equal(n2.title, '+5 Mutiara dari Ajak Teman');
  // dibayar sekali saja
  await settleUndangan(db);
  assert.equal((await wallet(inviter.id)).pearl, p0 + 5);
  const v2 = (await inviter.c.get('/api/undang')).body;
  assert.deepEqual([v2.paid, v2.earned, v2.list[0].status], [1, 5, 'dibayar']);
});

test('undang: pemain lama, pengundang yang lebih baru, kode kedua, lewat 7 hari, dan program mati tidak dihitung', async () => {
  const lama = await player('Lama');
  const lama2 = await player('Lama2');
  await setGame({ undang: UNDANG({ from: iso(Date.now() + 1000) }) });
  // program belum mulai: akun yang sudah ada sebelum `from` bukan teman baru
  await setGame({ undang: UNDANG() });
  await db.query(`update users set created_at = now() - interval '3 days' where id = any($1::uuid[])`, [[lama.id, lama2.id]]);
  const r = await lama2.c.post('/api/friends', { code: lama.code });
  assert.equal(r.status, 200);
  assert.equal(r.body.undang, undefined, 'dua pemain lama saling tambah: tidak dihitung');
  assert.ok(!(await row(lama2.id)));
  // pengundang lebih baru dari teman baru: tidak dihitung
  const a = await player('A-baru');
  const b = await player('B-lebih-baru');
  const r2 = await a.c.post('/api/friends', { code: b.code });
  assert.equal(r2.body.undang, undefined);
  // kode pertama dihitung, kode kedua tidak (satu pengundang per akun)
  const c1 = await player('C-baru');
  assert.ok((await c1.c.post('/api/friends', { code: a.code })).body.undang);
  const second = await c1.c.post('/api/friends', { code: lama.code });
  assert.equal(second.status, 200);
  assert.equal(second.body.undang, undefined);
  assert.equal((await row(c1.id)).inviter_id, a.id);
  // akun teman baru dibuat lebih dari 7 hari lalu (tapi dalam masa program): tidak dihitung
  await setGame({ undang: UNDANG({ from: iso(Date.now() - 20 * DAY) }) });
  const d = await player('D-telat');
  await db.query(`update users set created_at = now() - interval '8 days' where id = $1`, [d.id]);
  assert.equal((await d.c.post('/api/friends', { code: lama.code })).body.undang, undefined);
  // program dimatikan admin
  await setGame({ undang: UNDANG({ on: false }) });
  const e = await player('E-mati');
  assert.equal((await e.c.post('/api/friends', { code: lama.code })).body.undang, undefined);
  assert.equal((await e.c.get('/api/undang')).body.berjalan, false);
});

test('undang: batas 10 teman berhadiah → "penuh"; jaringan sama lebih dari 2 → ditahan, admin bayar/batal & tercatat di audit', async () => {
  const inviter = await player('Rajin');
  await setGame({ undang: UNDANG({ maxRewards: 1, sameNetworkMax: 2 }) });
  const f = [] as P[];
  for (let i = 0; i < 4; i++) { const x = await player('Teman' + i); assert.ok((await x.c.post('/api/friends', { code: inviter.code })).body.undang); f.push(x); }
  // teman ke-3 & ke-4 dari jaringan yang sama ditandai
  const flags = await Promise.all(f.map(async (x) => !!(await row(x.id)).flag));
  assert.deepEqual(flags, [false, false, true, true]);
  for (const x of f) await activate(x.id);
  await settleUndangan(db, inviter.id);
  const st = await Promise.all(f.map(async (x) => (await row(x.id)).status));
  assert.deepEqual(st, ['dibayar', 'penuh', 'ditahan', 'ditahan'], 'batas hadiah 1, sisanya penuh/ditahan');
  const adm = await owner();
  const list = await adm.get('/api/admin/undang?status=ditahan');
  assert.equal(list.status, 200);
  assert.ok(list.body.rows.every((r: any) => r.status === 'ditahan'));
  assert.ok(list.body.stats.ditahan >= 2);
  assert.ok(list.body.top.some((t: any) => t.inviter_id === inviter.id));
  assert.equal((await adm.get('/api/admin/badges')).body.badges.undang, list.body.stats.ditahan);
  // batas sudah penuh: admin "bayar" tetap tidak melewati batas
  const pay = await adm.post(`/api/admin/undang/${f[2].id}/decide`, { action: 'bayar', note: 'dicek' });
  assert.equal(pay.status, 200, pay.raw);
  assert.equal(pay.body.status, 'penuh');
  await setGame({ undang: UNDANG({ maxRewards: 10, sameNetworkMax: 2 }) });
  const p0 = (await wallet(inviter.id)).pearl;
  const cancel = await adm.post(`/api/admin/undang/${f[3].id}/decide`, { action: 'batal', note: 'akun ganda' });
  assert.equal(cancel.body.status, 'batal');
  assert.equal((await adm.post(`/api/admin/undang/${f[3].id}/decide`, { action: 'bayar' })).status, 400, 'yang batal tidak bisa dibayar');
  assert.equal((await wallet(inviter.id)).pearl, p0);
  const aud = await db.query(`select action from admin_audit where target = any($1::text[]) order by id`, [[f[2].id, f[3].id]]);
  assert.deepEqual(aud.map((a: any) => a.action), ['undang_bayar', 'undang_batal']);
  // CSV
  const csv = await adm.get('/api/admin/undang?format=csv&q=Rajin');
  assert.equal(csv.status, 200);
  assert.match(csv.raw, /Teman baru/);
  assert.match(csv.raw, /Teman3/);
  // moderator tidak boleh memutuskan; tanpa login ditolak
  assert.equal((await client().get('/api/admin/undang')).status, 401);
});

test('undang: lewat 14 hari tanpa syarat → kedaluwarsa; akun diblokir → batal; susulan dari data pertemanan sekali saja', async () => {
  const inviter = await player('Sabar');
  await setGame({ undang: UNDANG() });
  const slow = await player('Lambat');
  const banned = await player('Nakal');
  assert.ok((await slow.c.post('/api/friends', { code: inviter.code })).body.undang);
  assert.ok((await banned.c.post('/api/friends', { code: inviter.code })).body.undang);
  await db.query(`update users set banned_at = now() where id = $1`, [banned.id]);
  try {
    setUndangClock(() => Date.now() + 15 * DAY);
    await settleUndangan(db, inviter.id);
  } finally { setUndangClock(() => Date.now()); }
  assert.equal((await row(slow.id)).status, 'kedaluwarsa');
  assert.equal((await row(banned.id)).status, 'batal');
  const v = (await inviter.c.get('/api/undang')).body;
  assert.deepEqual(v.list.map((x: any) => x.status).sort(), ['batal', 'kedaluwarsa']);
  // susulan: pertemanan lewat kode saat fitur belum terpasang (program mati), lalu program menyala
  await setGame({ undang: UNDANG({ on: false }) });
  const old = await player('Penyusul');
  const late = await player('Susulan');
  assert.equal((await late.c.post('/api/friends', { code: old.code })).body.undang, undefined);
  await setGame({ undang: UNDANG() });
  await db.query(`delete from settings where key = 'undang_susulan'`);
  const n = await backfillUndangan(db);
  assert.ok(n >= 1);
  const u = await row(late.id);
  assert.equal(u.inviter_id, old.id);
  assert.equal(u.source, 'susulan');
  assert.equal(await backfillUndangan(db), 0, 'sekali saja');
});

test('undang: syarat & pengaturan diperiksa', () => {
  assert.equal(undangSyarat(5, 1, { minLevel: 3, minDays: 2 }), 'Lv 3/3 · main 1/2 hari');
  assert.equal(undangSyarat(1, 1, { minLevel: 1, minDays: 1 }), '');
  const ok = structuredClone(DEFAULT_SETTINGS.undang);
  assert.doesNotThrow(() => checkUndang(ok));
  assert.throws(() => checkUndang({ ...ok, to: ok.from }));
  assert.throws(() => checkUndang({ ...ok, pearls: -1 }));
  assert.throws(() => checkUndang({ ...ok, maxRewards: 101 }));
  assert.throws(() => checkUndang({ ...ok, minLevel: 0 }));
});
