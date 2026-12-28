// Uji paket konten 31 "Busana" (16 pakaian koin baru di Butik Benang: setel Senam Pagi, Montir Cilik, Kutu Buku & 4 aksesori lepas):
// Butik Benang di HP 390: semua barang tampil di tab bagian tubuhnya dengan label set; satu setel penuh dicoba di Kaca Pas
// (penjaga berkomentar "Set …! Cocok sekali."), dibeli sekaligus, lalu dipakai; pet tampil berbusana di rumah & di Lemari
// (lepas / pakai lagi dari Lemari). Setel lain & aksesori lepas dipakai bergantian di rumah. Diulang di HP 320.
// Tanpa galat halaman, tanpa 5xx, tanpa gulir mendatar di 320 & 390. Foto layar di SHOTS (DSF=2 untuk foto tajam).
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 node scripts/e2e-busana.mjs
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-busana';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

// [tab Butik, nama di kartu, id, slot]
const SETS = {
  'Senam Pagi': [['Baju', 'Jaket Training', 'jaket-training', 'body'], ['Kepala', 'Ikat Kepala Senam', 'ikat-kepala-senam', 'head'], ['Leher', 'Handuk Leher', 'handuk-leher', 'neck'], ['Dibawa', 'Barbel Mini', 'barbel-mini', 'hand']],
  'Montir Cilik': [['Baju', 'Wearpack Montir', 'wearpack-montir', 'body'], ['Kepala', 'Topi Montir', 'topi-montir', 'head'], ['Wajah', 'Kacamata Bengkel', 'kacamata-bengkel', 'face'], ['Dibawa', 'Kunci Inggris', 'kunci-inggris', 'hand']],
  'Kutu Buku': [['Baju', 'Kardigan Kutu Buku', 'kardigan-kutu-buku', 'body'], ['Wajah', 'Kacamata Baca', 'kacamata-baca', 'face'], ['Kepala', 'Tudung Buku', 'tudung-buku', 'head'], ['Dibawa', 'Setumpuk Buku', 'setumpuk-buku', 'hand']],
};
const LEPAS = [['Kepala', 'Topi Anyaman Pandan', 'topi-anyam-pandan', 'head'], ['Baju', 'Celemek Berkebun', 'celemek-berkebun', 'body'], ['Leher', 'Serbet Makan', 'serbet-makan', 'neck'], ['Dibawa', 'Gembor Mini', 'gembor-mini', 'hand']];
const ALL = [...Object.values(SETS).flat(), ...LEPAS];
const wearOf = (list) => Object.fromEntries(list.map(([, , id, slot]) => [slot, id]));

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const cat = await (await adm.get('/api/catalog')).json();
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
check(ALL.every(([, name, id, slot]) => byId[id]?.shop === 'butik' && byId[id].kind === 'wear' && byId[id].name === name && byId[id].data?.slot === slot && byId[id].price_coin >= 15 && byId[id].price_coin <= 200 && !byId[id].price_pearl),
  'katalog: 16 pakaian baru di Butik Benang, harga koin 15–200, slot sesuai');
check(Object.entries(SETS).every(([set, list]) => list.every(([, , id]) => byId[id]?.data?.outfit === set)) && LEPAS.every(([, , id]) => !byId[id]?.data?.outfit), 'katalog: tiga setel berlabel set, empat aksesori lepas tanpa label');
const priceOf = (list) => list.reduce((a, [, , id]) => a + (byId[id]?.price_coin ?? 0), 0);
// label "Baru" hanya ada bila paket ditambahkan ke katalog yang sudah berjalan (di basis data kosong semua barang seumur)
const fresh = ALL.some(([, , id]) => byId[id]?.new_until > Date.now());
console.log(`     (label "Baru": ${fresh ? 'ada, ikut diperiksa' : 'tidak ada di basis data ini, dilewati'})`);

const b = await chromium.launch();
async function mk(name, vp, coin) {
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: Number(process.env.DSF ?? 1) });
  await ctx.addInitScript(() => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-news-seen', '["*"]'); localStorage.setItem('kb-ajak', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), n: 9, last: Date.now(), nanti: 0, mute: true, alunAt: 0 })); } catch {} });
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  await ctx.request.post(BASE + '/api/pet', { data: { name, color: vp[0] < 360 ? '#9FD0E8' : '#F6B7A8', ear: vp[0] < 360 ? 'kelinci' : 'kucing' } });
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const me = await (await ctx.request.get(BASE + '/api/me')).json();
  check((await adm.post(`/api/admin/players/${me.user.id}/wallet`, { data: { currency: 'coin', delta: coin, reason: 'uji paket konten 31' } })).ok(), `${name}: admin memberi ${coin} koin`);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('response', (res) => { if (res.url().includes('/api/') && res.status() >= 500) errors.push(`${name}: ${res.status()} ${res.url()}`); });
  return { ctx, p, me, name, vp };
}
const meOf = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click().catch(() => {}); await W(300); } } };
const home = async (pl) => { await pl.p.goto(`${BASE}/?r=${Math.random().toString(36).slice(2)}`); await pl.p.waitForSelector('.dock', { timeout: 20000 }); await W(1500); await closeSheets(pl.p); };
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1);
const inView = (p, sel) => p.evaluate((s) => [...document.querySelectorAll(s)].every((e) => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= -1 && r.right <= innerWidth + 1); }), sel);
const card = (p, name) => p.locator(`.shop .panel .card:has(.name:text-is("${name}"))`);
const tab = async (p, label) => { await p.locator('.tabbar.slots button', { hasText: label }).first().click(); await W(300); };
/** teks lencana kartu ('' bila tidak ada, tanpa menunggu) */
const badge = async (c) => (await c.locator('.badge').count()) ? c.locator('.badge').first().innerText() : '';
const bubble = (p) => p.evaluate(() => document.querySelector('.shop .bubble')?.textContent ?? '');
/** pet berbusana tergambar di halaman: lapisan baju ada & warna khas barangnya terpakai */
const drawn = (p, color) => p.evaluate((c) => [...document.querySelectorAll('svg')].some((s) => s.innerHTML.includes('class="w-body"') && s.innerHTML.includes(c)), color);

/** dari peta kampung: pet berjalan ke Butik Benang, lalu masuk */
async function toButik(pl) {
  await pl.p.goto(`${BASE}/?r=butik${Math.random().toString(36).slice(2, 6)}#map`);
  await pl.p.waitForSelector('.loc[data-loc="butik"]', { timeout: 20000 }); await W(800); await closeSheets(pl.p);
  await pl.p.locator('.loc[data-loc="butik"]').dispatchEvent('click');
  await pl.p.waitForSelector('.shop .panel', { timeout: 20000 }); await W(700);
}
/** semua barang baru ada di tab bagian tubuhnya, dengan keterangan set di kartu */
async function checkCards(pl, tag) {
  let found = 0, labelled = 0, badges = 0;
  for (const t of ['Baju', 'Kepala', 'Wajah', 'Leher', 'Dibawa']) {
    await tab(pl.p, t);
    for (const [tb, name, id] of ALL.filter((x) => x[0] === t)) {
      const c = card(pl.p, name);
      if (await c.count() !== 1) { check(false, `${tag}: ${name} ada di tab ${tb}`); continue; }
      found++;
      const sub = await c.locator('.sub').innerText();
      const set = byId[id].data?.outfit;
      if (set ? sub.includes(`Set ${set}`) && sub.includes(t) : sub.trim() === t) labelled++;
      if (/Baru/.test(await badge(c))) badges++;
      if (!(await c.locator('.ic svg').count())) check(false, `${tag}: ${name} punya ikon`);
    }
    check(await inView(pl.p, '.shop .panel .card, .shop .panel .card .btn'), `${tag}: kartu & tombol tab ${t} di dalam layar`);
  }
  check(found === 16, `${tag}: 16 barang baru tampil di tab bagian tubuhnya (${found})`);
  check(labelled === 16, `${tag}: keterangan kartu memuat bagian tubuh & nama set (${labelled}/16)`);
  if (fresh) check(badges === 16, `${tag}: semua barang baru berlabel Baru (${badges}/16)`);
  check(await noHScroll(pl.p), `${tag}: Butik tanpa gulir mendatar`);
}
/** coba satu setel penuh di Kaca Pas; kembalikan teks gelembung penjaga setelah tiap barang */
async function tryOutfit(pl, set) {
  const said = [];
  for (const [t, name] of SETS[set]) {
    await tab(pl.p, t);
    const c = card(pl.p, name);
    await c.scrollIntoViewIfNeeded(); await W(150);
    await c.locator('.btn.try').click(); await W(350);
    said.push(await bubble(pl.p));
  }
  return said;
}
async function buyAndWear(pl, set, tag) {
  const coin0 = (await meOf(pl)).wallet.coin, cost = priceOf(SETS[set]);
  const buyAll = pl.p.locator('.fit .buyall');
  check(new RegExp(`4 item[\\s\\S]*${cost}`).test(await buyAll.innerText()), `${tag}: tombol Kaca Pas "Beli 4 item · ${cost}"`);
  await buyAll.click(); await W(300);
  check(/Yakin/.test(await buyAll.innerText()), `${tag}: ketuk beli sekaligus: minta konfirmasi`);
  await buyAll.click(); await W(1500);
  let me = await meOf(pl);
  check(coin0 - me.wallet.coin === cost && SETS[set].every(([, , id]) => (me.inventory?.[id] ?? 0) === 1), `${tag}: beli satu setel ${set} sekaligus (−${coin0 - me.wallet.coin} koin = ${cost}), empat barang masuk Tas`);
  const wearAll = pl.p.locator('.fit .buyall:has-text("Pakai semua")');
  check(await wearAll.count() === 1, `${tag}: tombol berubah jadi "Pakai semua"`);
  await wearAll.click(); await W(1200);
  me = await meOf(pl);
  check(SETS[set].every(([, , id, slot]) => me.pet.wear?.[slot] === id), `${tag}: pet memakai setel ${set} lengkap`);
  check(!(await pl.p.locator('.fit').count()), `${tag}: Kaca Pas tertutup setelah dipakai`);
}
/** Lemari › Aksesori: barang setel berstatus Dipakai; lepas & pakai lagi satu barang */
async function wardrobe(pl, set, tag, shot) {
  await pl.p.goto(`${BASE}/?r=w${Math.random().toString(36).slice(2, 6)}#wardrobe`);
  await pl.p.waitForSelector('.sheet', { timeout: 20000 }); await W(900);
  await pl.p.locator('.sheet .tabbar button', { hasText: 'Aksesori' }).click(); await W(400);
  const state = () => pl.p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.sheet .opt.acc')].map((o) => [o.querySelector('.nm')?.textContent ?? '', o.querySelector('.st')?.textContent ?? ''])));
  let st = await state();
  check(SETS[set].every(([, name]) => st[name] === 'Dipakai'), `${tag}: Lemari menampilkan keempat barang ${set} berstatus Dipakai`);
  check(await pl.p.evaluate(() => (document.querySelector('.sheet .pv svg')?.innerHTML ?? '').includes('class="w-body"')), `${tag}: pratinjau Lemari memperlihatkan pet berbaju`);
  await pl.p.screenshot({ path: `${OUT}/${shot}` });
  check(await noHScroll(pl.p) && await inView(pl.p, '.sheet .opt.acc'), `${tag}: Lemari tanpa gulir mendatar`);
  // bagian bawah daftar (Wajah / Leher / Dibawa)
  await pl.p.locator('.sheet .opt.acc').last().scrollIntoViewIfNeeded(); await W(300);
  await pl.p.screenshot({ path: `${OUT}/${shot.replace('.png', 'b.png')}` });
  // lepas topi lalu pakai lagi
  const [, headName, headId] = SETS[set].find((x) => x[3] === 'head');
  const opt = pl.p.locator(`.sheet .opt.acc:has(.nm:text-is("${headName}"))`);
  await opt.scrollIntoViewIfNeeded(); await opt.click(); await W(900);
  check((await meOf(pl)).pet.wear?.head === undefined && (await state())[headName] === 'Pakai', `${tag}: ketuk ${headName} di Lemari: dilepas`);
  await opt.click(); await W(900);
  check((await meOf(pl)).pet.wear?.head === headId, `${tag}: ketuk lagi: ${headName} dipakai kembali`);
}

/* ---------------- HP 390: Butik, Kaca Pas setel Montir Cilik, rumah, Lemari, setel lain & aksesori lepas ---------------- */
const A = await mk('Busana', [390, 844], 1000);
await toButik(A);
if (fresh) check(/Baru!/.test(await A.p.locator('.tabbar.slots button:has-text("Baju")').innerText()), 'HP 390: tab Baju berlabel Baru!');
await checkCards(A, 'HP 390');
await tab(A.p, 'Baju');
await card(A.p, 'Wearpack Montir').scrollIntoViewIfNeeded(); await W(200);
if (fresh) { await A.p.evaluate(() => document.querySelector('.shop .panel')?.scrollTo(0, 0)); await W(300); }
await A.p.screenshot({ path: `${OUT}/01-butik-baju-390.png` });
await tab(A.p, 'Semua'); await card(A.p, 'Kacamata Bengkel').scrollIntoViewIfNeeded(); await W(200);
await A.p.screenshot({ path: `${OUT}/02-butik-semua-390.png` });

const said = await tryOutfit(A, 'Montir Cilik');
check(/cocok|pas/i.test(said[0]) && !/Set Montir/.test(said[0]), `Kaca Pas: satu barang dicoba, celetukan biasa ("${said[0]}")`);
check(said.slice(1).every((s) => s === 'Set Montir Cilik! Cocok sekali.'), `Kaca Pas: setel dicoba, penjaga berkata "${said[3]}"`);
check(/4 dicoba/.test(await A.p.locator('.fit .fh').innerText()), 'Kaca Pas: 4 barang dicoba (satu per bagian tubuh)');
check(/Lagi dicoba/.test(await A.p.evaluate(() => document.querySelector('.shop svg.scene')?.textContent ?? '')) && await drawn(A.p, '#F28C28'), 'Kaca Pas: pet sendiri tampil memakai wearpack, topi, kacamata & kunci di etalase');
check(await A.p.locator('.shop .panel .card.tried').count() >= 1, 'kartu barang yang dicoba bertanda');
await A.p.evaluate(() => document.querySelector('.shop .panel')?.scrollTo(0, 0)); await W(300);
await A.p.screenshot({ path: `${OUT}/03-kacapas-montir-390.png` });
check(await noHScroll(A.p) && await inView(A.p, '.fit, .fit .buyall, .fit .tchip'), 'Kaca Pas 390: tanpa gulir mendatar, tombol & keping di dalam layar');
await buyAndWear(A, 'Montir Cilik', 'HP 390');

await home(A);
check(await drawn(A.p, '#3F5F8A'), 'rumah 390: pet tampil memakai setel Montir Cilik');
check(await noHScroll(A.p), 'rumah 390: tanpa gulir mendatar');
await A.p.screenshot({ path: `${OUT}/04-rumah-montir-390.png` });
await wardrobe(A, 'Montir Cilik', 'HP 390', '05-lemari-390.png');

// setel lain & aksesori lepas: dibeli lewat API (beli sekaligus), dipakai, lalu dilihat di rumah
for (const [set, shot, color] of [['Senam Pagi', '06-rumah-senam-390.png', '#27A39B'], ['Kutu Buku', '07-rumah-kutubuku-390.png', '#9A4B63']]) {
  const ids = SETS[set].map((x) => x[2]);
  const r = await A.ctx.request.post(BASE + '/api/shop/buy-many', { data: { items: ids, total: { coin: priceOf(SETS[set]), pearl: 0 } } });
  check(r.ok(), `beli setel ${set} sekaligus (${priceOf(SETS[set])} koin)${r.ok() ? '' : ` (${await r.text()})`}`);
  // bagian tubuh yang tidak ada di setel ini dilepas supaya foto hanya memuat satu setel
  const w = { head: null, face: null, neck: null, hand: null, body: null, ...wearOf(SETS[set]) };
  check((await A.ctx.request.post(BASE + '/api/pet/look', { data: { wear: w } })).ok(), `pakai setel ${set}`);
  await home(A);
  check(await drawn(A.p, color), `rumah 390: pet tampil memakai setel ${set}`);
  await A.p.screenshot({ path: `${OUT}/${shot}` });
}
{
  const r = await A.ctx.request.post(BASE + '/api/shop/buy-many', { data: { items: LEPAS.map((x) => x[2]), total: { coin: priceOf(LEPAS), pearl: 0 } } });
  check(r.ok(), `beli empat aksesori lepas (${priceOf(LEPAS)} koin)${r.ok() ? '' : ` (${await r.text()})`}`);
  check((await A.ctx.request.post(BASE + '/api/pet/look', { data: { wear: { face: null, ...wearOf(LEPAS) } } })).ok(), 'pakai topi pandan + celemek berkebun + serbet makan + gembor');
  await home(A);
  check(await drawn(A.p, '#7FA65A'), 'rumah 390: pet tampil memakai aksesori teras, taman & ruang makan');
  await A.p.screenshot({ path: `${OUT}/08-rumah-lepas-390.png` });
  const me = await meOf(A);
  check(ALL.every(([, , id]) => (me.inventory?.[id] ?? 0) === 1), 'ke-16 barang baru ada di Tas');
  // kembali ke Butik: barang yang sudah dimiliki berlabel Punya & tidak dijual lagi
  await toButik(A); await tab(A.p, 'Baju');
  const own = card(A.p, 'Jaket Training');
  await own.scrollIntoViewIfNeeded();
  check(/Punya|×1/.test(await badge(own)), 'Butik: barang yang sudah dimiliki berlabel di kartunya');
}

/* ---------------- HP 320: Butik, Kaca Pas setel Kutu Buku, rumah & Lemari tanpa gulir mendatar ---------------- */
const B = await mk('Mungil', [320, 640], 400);
await toButik(B);
await checkCards(B, 'HP 320');
await tab(B.p, 'Baju');
await card(B.p, 'Kardigan Kutu Buku').scrollIntoViewIfNeeded(); await W(200);
if (fresh) { await B.p.evaluate(() => document.querySelector('.shop .panel')?.scrollTo(0, 0)); await W(300); }
await B.p.screenshot({ path: `${OUT}/09-butik-baju-320.png` });
const said2 = await tryOutfit(B, 'Kutu Buku');
check(said2[3] === 'Set Kutu Buku! Cocok sekali.', `HP 320: penjaga berkata "${said2[3]}"`);
await B.p.evaluate(() => document.querySelector('.shop .panel')?.scrollTo(0, 0)); await W(300);
await B.p.screenshot({ path: `${OUT}/10-kacapas-kutubuku-320.png` });
check(await noHScroll(B.p) && await inView(B.p, '.fit, .fit .buyall, .fit .tchip'), 'Kaca Pas 320: tanpa gulir mendatar, tombol & keping di dalam layar');
await buyAndWear(B, 'Kutu Buku', 'HP 320');
await home(B);
check(await drawn(B.p, '#9A4B63'), 'rumah 320: pet tampil memakai setel Kutu Buku');
check(await noHScroll(B.p), 'rumah 320: tanpa gulir mendatar');
await B.p.screenshot({ path: `${OUT}/11-rumah-kutubuku-320.png` });
await wardrobe(B, 'Kutu Buku', 'HP 320', '12-lemari-320.png');

check(!errors.length, `tanpa galat halaman / 5xx${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
