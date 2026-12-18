// Uji paket konten 27 (Set Natal Hangat & Set Malam Tahun Baru, pakaian Butik, Kue Putri Salju):
// Toko Mutiara › tab Set: kedua set baru paling atas berlabel "Baru!", harga paket = min(diskon paket, promo) dengan harga coret;
// flash promo "barang set" (dipasang sementara lewat admin, lalu dikembalikan) ikut memotong kedua set; beli paket;
// ruangan berisi satu set penuh memunculkan label & efek suasana (salju / kembang api); Butik (tab Baju "Baru!", Kaca Pas),
// Pasar Pagi (Kue Putri Salju); pet memakai kupluk + sweter + kacamata; HP 320 tanpa gulir mendatar.
// Foto layar di HP 390 & 320 dan desktop 1366 (DSF=2 untuk foto tajam).
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 npm run test:e2e:musim
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-musim';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

const SETS = { natalhangat: 'Set Natal Hangat', malamtahunbaru: 'Set Malam Tahun Baru' };
const SET_ITEMS = {
  natalhangat: ['nh-cemarabesar', 'nh-sofarajut', 'nh-mejakue', 'nh-karpetsalju', 'nh-lentera', 'wp-kepingsalju'],
  malamtahunbaru: ['tb-jamhitung', 'tb-mejapesta', 'tb-balonemas', 'tb-disko', 'tb-tirailampu', 'fl-konfeti'],
};
// satu set penuh di kamar 6×6 (barang lain kembali ke Tas; dinding / lantai set lain dilepas)
const LAYOUT = {
  natalhangat: { wall: 'wp-kepingsalju', floor: null, layout: [{ i: 'nh-karpetsalju', x: 2, y: 2 }, { i: 'nh-cemarabesar', x: 0, y: 0 }, { i: 'nh-sofarajut', x: 3, y: 0 }, { i: 'nh-mejakue', x: 2, y: 4 }, { i: 'nh-lentera', x: 0, y: 3 }] },
  malamtahunbaru: { floor: 'fl-konfeti', wall: null, layout: [{ i: 'tb-jamhitung', x: 0, y: 0 }, { i: 'tb-tirailampu', x: 2, y: 0 }, { i: 'tb-mejapesta', x: 2, y: 3 }, { i: 'tb-balonemas', x: 5, y: 1 }, { i: 'tb-disko', x: 0, y: 4 }] },
};
const WEAR = { 'Kupluk Pompom Salju': 'kupluk-pompom-salju', 'Sweter Kepingan Salju': 'sweter-kepingan-salju', 'Topi Kerucut Rumbai': 'topi-kerucut-rumbai', 'Kacamata Kembang Api': 'kacamata-kembang-api' };

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const getCat = async () => (await adm.get('/api/catalog')).json();
let cat = await getCat();
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
check(Object.values(SET_ITEMS).flat().every((id) => byId[id]?.price_pearl > 0 && byId[id]?.shop === 'mutiara' && !byId[id]?.available_to), 'katalog: 12 barang set baru di Toko Mutiara, dijual tetap');
check(Object.values(WEAR).every((id) => byId[id]?.shop === 'butik' && byId[id]?.price_coin > 0) && byId['kue-putri-salju']?.shop === 'pasar', 'katalog: 4 pakaian di Butik & Kue Putri Salju di Pasar');

/** harga paket yang diharapkan (sama dengan setPrice di @kb/shared promo.ts): min(diskon paket, jumlah harga promo) */
const ms = (s) => new Date(s).getTime();
function expectSet(key, c = cat, now = Date.now()) {
  const disc = Number(c.settings?.premium?.bundleDiscount ?? 20);
  const list = c.settings?.promo?.on === false ? [] : (c.settings?.promo?.list ?? []);
  const act = list.filter((p) => !p.off && ms(p.from) <= now && now < ms(p.to) && p.pct > 0);
  const items = SET_ITEMS[key].map((id) => byId[id]);
  const one = (it) => {
    let pct = 0;
    for (const p of act) {
      const cov = p.scope === 'set' ? !!it.data?.set : p.scope === 'pilih' ? (p.items ?? []).includes(it.id) : true;
      if (cov && !(Number(it.data?.edisi) > 0 && !p.edisi)) pct = Math.max(pct, p.pct);
    }
    return pct ? Math.max(1, Math.round(it.price_pearl * (1 - pct / 100))) : it.price_pearl;
  };
  const total = items.reduce((a, i) => a + i.price_pearl, 0);
  return { total, price: Math.min(Math.round(total * (1 - disc / 100)), items.reduce((a, i) => a + one(i), 0)) };
}

const b = await chromium.launch();
async function mk(name, vp, give) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: Number(process.env.DSF ?? 1) });
  await ctx.addInitScript(() => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-news-seen', '["*"]'); localStorage.setItem('kb-ajak', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), n: 9, last: Date.now(), nanti: 0, mute: true, alunAt: 0 })); } catch {} });
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kucing' } });
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const me = await (await ctx.request.get(BASE + '/api/me')).json();
  for (const [currency, delta] of Object.entries(give)) check((await adm.post(`/api/admin/players/${me.user.id}/wallet`, { data: { currency, delta, reason: 'uji paket konten 27' } })).ok(), `${name}: admin memberi ${delta} ${currency}`);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('response', (res) => { if (res.url().includes('/api/') && res.status() >= 500) errors.push(`${name}: ${res.status()} ${res.url()}`); });
  return { ctx, p, me, name, vp };
}
const meOf = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click().catch(() => {}); await W(300); } } };
const home = async (pl) => { await pl.p.goto(`${BASE}/?r=${Math.random().toString(36).slice(2)}`); await pl.p.waitForSelector('.dock', { timeout: 20000 }); await W(1500); await closeSheets(pl.p); };
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1);
/** kartu set baru paling atas di awal panel, supaya kedua set baru masuk foto */
const showSets = async (p) => { await p.locator('.set').first().evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400); };
const moodText = (p) => p.evaluate(() => [...document.querySelectorAll('svg.room .mood-label text')].map((t) => t.textContent).join(' | '));

/** dari peta kampung: pet berjalan ke toko, lalu masuk */
async function walkTo(pl, shop) {
  await pl.p.goto(`${BASE}/?r=${shop}#map`);
  await pl.p.waitForSelector(`.loc[data-loc="${shop}"]`, { timeout: 20000 }); await W(800); await closeSheets(pl.p);
  await pl.p.locator(`.loc[data-loc="${shop}"]`).dispatchEvent('click');
  await pl.p.waitForSelector('.shop .panel', { timeout: 20000 }); await W(700);
}
async function openSetTab(pl) {
  await walkTo(pl, 'mutiara');
  await pl.p.waitForSelector('.tabbar button:has-text("Set")', { timeout: 20000 }); await W(300);
  check(/Baru!/.test(await pl.p.locator('.tabbar button.settab').innerText()), `${pl.name}: tab "Set ✦" berlabel Baru!`);
  await pl.p.click('.tabbar button:has-text("Set")'); await W(600);
}
const setCards = (p) => p.evaluate(() => [...document.querySelectorAll('.set')].map((c) => {
  const btn = c.querySelector('.sbuy'), s = btn?.querySelector('s')?.textContent ?? '';
  const txt = (btn?.textContent ?? '').replace(s, '').trim();
  return { name: c.querySelector('.sh b')?.childNodes[0]?.textContent?.trim() ?? '', isNew: !!c.querySelector('.sh .nb'), price: Number((txt.match(/(\d+)\s*$/) ?? [])[1] ?? NaN), was: Number(s || NaN), icons: c.querySelectorAll('.sicons span').length, bonus: c.querySelector('.sb')?.textContent ?? '' };
}));
async function checkSetTab(pl, tag, c = cat) {
  const cards = await setCards(pl.p);
  check(cards.length >= 10, `${tag}: tab Set menampilkan ${cards.length} set`);
  check(cards.slice(0, 2).map((x) => x.name).sort().join() === Object.values(SETS).sort().join() && cards.slice(0, 2).every((x) => x.isNew) && !cards.slice(2).some((x) => x.isNew),
    `${tag}: dua set baru paling atas berlabel Baru! (${cards.slice(0, 3).map((x) => x.name).join(', ')})`);
  for (const [key, name] of Object.entries(SETS)) {
    const x = cards.find((y) => y.name === name), e = expectSet(key, c);
    check(!!x && x.price === e.price && x.was === e.total && x.icons === 6 && /Suasana/.test(x.bonus), `${tag}: ${name} 6 ikon, harga paket ${x?.price} (coret ${x?.was}) = ${e.price} (coret ${e.total})`);
  }
  const off = await pl.p.evaluate(() => [...document.querySelectorAll('.set .sbuy, .set .sicons')].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }));
  check(!off, `${tag}: tombol & ikon set di dalam layar`);
  check(await noHScroll(pl.p), `${tag}: tanpa gulir mendatar`);
}
async function placeSet(pl, key) {
  const me = await meOf(pl);
  const room = (me.rooms ?? [me.room])[0];
  const r = await pl.ctx.request.post(BASE + '/api/room', { data: { roomId: room.id || undefined, version: room.version, ...LAYOUT[key] } });
  check(r.ok(), `${pl.name}: kamar berisi ${SETS[key]} tersimpan${r.ok() ? '' : ` (${await r.text()})`}`);
}
async function checkMood(pl, key, tag) {
  const name = SETS[key].replace(/^Set /, '');
  check(new RegExp(`Suasana ${name}`).test(await moodText(pl.p)), `${tag}: label "Suasana ${name}"`);
  const n = await pl.p.locator('svg.room .moods .kb-salju').count(), bl = await pl.p.locator('svg.room .moods .blink').count();
  check(n === 3 && bl >= 3, `${tag}: efek suasana digambar (${n} lajur jatuh, ${bl} kedip)`);
}

/* ---------------- HP 390: tab Set, beli paket Natal Hangat lewat toko, kamar Natal, Butik, Pasar, pet berpakaian ---------------- */
const A = await mk('Salju', [390, 844], { pearl: 150, coin: 1500 });
await openSetTab(A);
await checkSetTab(A, 'HP 390');
await showSets(A.p);
await A.p.screenshot({ path: `${OUT}/01-toko-set-390.png` });
const pearl0 = (await meOf(A)).wallet.pearl, eNatal = expectSet('natalhangat');
const nc = A.p.locator('.set:has-text("Set Natal Hangat")');
await nc.locator('.sbuy').click(); await W(300);
check(/Yakin/.test(await nc.locator('.sbuy').innerText()), 'ketuk paket: minta konfirmasi');
await nc.locator('.sbuy').click(); await W(1500);
let me = await meOf(A);
check(me.wallet.pearl === pearl0 - eNatal.price, `beli paket Natal Hangat: Mutiara ${pearl0} → ${me.wallet.pearl} (−${eNatal.price})`);
check(SET_ITEMS.natalhangat.every((id) => (me.inventory?.[id] ?? 0) >= 1), 'keenam barang Natal Hangat masuk Tas');
check(/Set lengkap/.test(await nc.innerText()), 'kartu set berubah jadi "Set lengkap"');

// Butik Benang: tab Baju "Baru!", sweter berlabel Baru, coba setel Rajut Salju di Kaca Pas, beli sekaligus
await walkTo(A, 'butik');
check(/Baru!/.test(await A.p.locator('.tabbar.slots button:has-text("Baju")').innerText()), 'Butik: tab Baju berlabel Baru!');
const sw = A.p.locator('.shop .panel .card:has(.name:text-is("Sweter Kepingan Salju"))');
check(await sw.count() === 1 && /Baru/.test(await sw.locator('.badge').innerText().catch(() => '')), 'Butik: Sweter Kepingan Salju tampil berlabel Baru');
await sw.scrollIntoViewIfNeeded(); await W(200);
await A.p.screenshot({ path: `${OUT}/03-butik-baju-390.png` });
check(await noHScroll(A.p), 'Butik 390: tanpa gulir mendatar');
await sw.locator('.btn.try').click(); await W(300);
for (const [tab, nm] of [['Kepala', 'Kupluk Pompom Salju'], ['Wajah', 'Kacamata Kembang Api']]) {
  await A.p.locator('.tabbar.slots button', { hasText: tab }).click(); await W(300);
  const c = A.p.locator(`.shop .panel .card:has(.name:text-is("${nm}"))`);
  check(await c.count() === 1, `Butik: ${nm} ada di tab ${tab}`);
  await c.scrollIntoViewIfNeeded(); await c.locator('.btn.try').click(); await W(300);
}
const greet = await A.p.evaluate(() => document.querySelector('.shop')?.textContent ?? '');
check(/Set Rajut Salju/.test(greet), 'Kaca Pas: penjaga mengenali setel "Rajut Salju"');
await A.p.evaluate(() => document.querySelector('.shop .panel')?.scrollTo(0, 0)); await W(300);
await A.p.screenshot({ path: `${OUT}/04-butik-kacapas-390.png` });
const coin0 = (await meOf(A)).wallet.coin;
const buyAll = A.p.locator('.fit .buyall');
await buyAll.click(); await W(300);
if (/Yakin/.test(await buyAll.innerText().catch(() => ''))) await buyAll.click();
await W(1500);
me = await meOf(A);
const wearCost = byId['kupluk-pompom-salju'].price_coin + byId['sweter-kepingan-salju'].price_coin + byId['kacamata-kembang-api'].price_coin;
check(coin0 - me.wallet.coin === wearCost, `Kaca Pas: beli 3 pakaian sekaligus (−${coin0 - me.wallet.coin} koin = ${wearCost})`);
const wearAll = A.p.locator('.fit .buyall:has-text("Pakai")');
if (await wearAll.count()) { await wearAll.click(); await W(1200); }
me = await meOf(A);
if (me.pet.wear?.body !== 'sweter-kepingan-salju') { await A.ctx.request.post(BASE + '/api/pet/look', { data: { wear: { head: 'kupluk-pompom-salju', body: 'sweter-kepingan-salju', face: 'kacamata-kembang-api' } } }); me = await meOf(A); }
check(me.pet.wear?.head === 'kupluk-pompom-salju' && me.pet.wear?.body === 'sweter-kepingan-salju' && me.pet.wear?.face === 'kacamata-kembang-api', 'pet memakai kupluk + sweter + kacamata');

// Pasar Pagi: Kue Putri Salju berlabel Baru, beli
await walkTo(A, 'pasar');
const kue = A.p.locator('.shop .panel .card:has(.name:text-is("Kue Putri Salju"))');
check(await kue.count() === 1 && /Baru/.test(await kue.locator('.badge').innerText().catch(() => '')), 'Pasar: Kue Putri Salju tampil berlabel Baru');
await kue.scrollIntoViewIfNeeded(); await W(200);
await A.p.screenshot({ path: `${OUT}/05-pasar-390.png` });
const c1 = (await meOf(A)).wallet.coin;
await kue.locator('.acts .btn').last().click(); await W(1200);
me = await meOf(A);
check(c1 - me.wallet.coin === byId['kue-putri-salju'].price_coin && (me.inventory?.['kue-putri-salju'] ?? 0) >= 1, `beli Kue Putri Salju (−${c1 - me.wallet.coin} koin)`);

// kamar Natal Hangat penuh + pet berpakaian
await placeSet(A, 'natalhangat');
await home(A);
await checkMood(A, 'natalhangat', 'HP 390');
await A.p.screenshot({ path: `${OUT}/06-ruang-natal-390.png` });
check(await noHScroll(A.p), 'kamar 390: tanpa gulir mendatar');
// aktivitas: ambil kue di meja kue
me = await meOf(A);
const mi = (me.rooms ?? [me.room])[0].layout.findIndex((q) => q.i === 'nh-mejakue');
await A.p.locator(`svg.room .furn[data-i="${mi}"]`).first().click({ force: true }); await W(600);
check(/Ambil kue/.test(await A.p.locator('.menu').innerText().catch(() => '')), 'ketuk meja kue: menu "Ambil kue"');
await A.p.keyboard.press('Escape').catch(() => {});
await A.p.goto(`${BASE}/?r=w#wardrobe`); await A.p.waitForSelector('.sheet', { timeout: 20000 }); await W(800);
await A.p.screenshot({ path: `${OUT}/07-lemari-pakaian-390.png` });

/* ---------------- desktop 1366: flash promo "barang set" sementara, paket Malam Tahun Baru, kamar pesta ---------------- */
const s0 = (await (await adm.get('/api/admin/settings')).json()).value;
const flash = { id: 'uji-flash-set', name: 'Flash Set Premium (uji)', from: new Date(Date.now() - 3_600_000).toISOString(), to: new Date(Date.now() + 3 * 3_600_000).toISOString(), pct: 30, scope: 'set' };
let promoOk = false;
try {
  const put = await adm.put('/api/admin/settings', { data: { value: { ...s0, promo: { on: true, list: [...(s0.promo?.list ?? []), flash] } } } });
  promoOk = put.ok();
  check(promoOk, 'admin memasang flash promo 30% "barang set" (sementara)');
  const cat2 = await getCat();
  const C = await mk('Kembang', [1366, 820], { pearl: 150, coin: 500 });
  await openSetTab(C);
  await checkSetTab(C, 'desktop 1366 (flash set)', cat2);
  const e2 = expectSet('malamtahunbaru', cat2);
  check(e2.price < Math.round(e2.total * 0.8), `flash set lebih murah daripada diskon paket (${e2.price} < ${Math.round(e2.total * 0.8)})`);
  await showSets(C.p);
  await C.p.screenshot({ path: `${OUT}/02-toko-set-1366.png` });
  // kartu satuan barang set juga harga coret 30%
  await C.p.click('.tabbar button:has-text("Semua")'); await W(500);
  const jam = C.p.locator('.shop .panel .card:has(.name:text-is("Jam Hitung Mundur"))');
  await jam.scrollIntoViewIfNeeded(); await W(300);
  check(/Diskon 30%/.test(await jam.innerText()), 'kartu Jam Hitung Mundur: Diskon 30% & harga coret');
  await C.p.screenshot({ path: `${OUT}/02b-toko-barang-1366.png` });
  const r = await C.ctx.request.post(BASE + '/api/shop/bundle', { data: { set: 'malamtahunbaru', price: e2.price } });
  check(r.ok(), `desktop: beli paket Malam Tahun Baru dengan harga flash (${e2.price} Mutiara)`);
  // pet berpesta: topi kerucut + kacamata kembang api
  for (const id of ['topi-kerucut-rumbai', 'kacamata-kembang-api']) await C.ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: id } });
  check((await C.ctx.request.post(BASE + '/api/pet/look', { data: { wear: { head: 'topi-kerucut-rumbai', face: 'kacamata-kembang-api' } } })).ok(), 'desktop: pet memakai topi kerucut + kacamata kembang api');
  await placeSet(C, 'malamtahunbaru');
  await home(C);
  await checkMood(C, 'malamtahunbaru', 'desktop 1366');
  await C.p.screenshot({ path: `${OUT}/08-ruang-tahunbaru-1366.png` });
  // Natal Hangat juga di desktop
  check((await C.ctx.request.post(BASE + '/api/shop/bundle', { data: { set: 'natalhangat', price: expectSet('natalhangat', cat2).price } })).ok(), 'desktop: beli paket Natal Hangat (harga flash)');
  await placeSet(C, 'natalhangat');
  await home(C);
  await checkMood(C, 'natalhangat', 'desktop 1366');
  await C.p.screenshot({ path: `${OUT}/09-ruang-natal-1366.png` });
} finally {
  if (promoOk) check((await adm.put('/api/admin/settings', { data: { value: s0 } })).ok(), 'jadwal promo dikembalikan seperti semula');
}

/* ---------------- HP 320: tab Set, Butik, kamar pesta tanpa gulir mendatar ---------------- */
cat = await getCat();
const B = await mk('Konfeti', [320, 640], { pearl: 100, coin: 300 });
await openSetTab(B);
await checkSetTab(B, 'HP 320');
await showSets(B.p);
await B.p.screenshot({ path: `${OUT}/10-toko-set-320.png` });
await walkTo(B, 'butik');
check(await noHScroll(B.p), 'Butik 320: tanpa gulir mendatar');
await B.p.locator('.shop .panel .card:has(.name:text-is("Sweter Kepingan Salju"))').scrollIntoViewIfNeeded(); await W(200);
await B.p.screenshot({ path: `${OUT}/11-butik-320.png` });
check((await B.ctx.request.post(BASE + '/api/shop/bundle', { data: { set: 'malamtahunbaru', price: expectSet('malamtahunbaru').price } })).ok(), 'HP 320: beli paket Malam Tahun Baru');
await B.ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: 'topi-kerucut-rumbai' } });
await B.ctx.request.post(BASE + '/api/pet/look', { data: { wear: { head: 'topi-kerucut-rumbai' } } });
await placeSet(B, 'malamtahunbaru');
await home(B);
await checkMood(B, 'malamtahunbaru', 'HP 320');
check(await noHScroll(B.p), 'kamar 320: tanpa gulir mendatar');
await B.p.screenshot({ path: `${OUT}/12-ruang-tahunbaru-320.png` });

check(!errors.length, `tanpa galat halaman / 5xx${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
