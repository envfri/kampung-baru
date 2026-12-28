// Uji paket konten 28 "Rumah Luar" (Teras Depan & Taman Belakang, 25 mebel koin Toko Bangunan):
// HP 390: berjalan ke Toko Bangunan lewat peta, 27 barang baru tampil (kartu & tombol di dalam layar, ikon tergambar,
// kartu ruangan menyebut "Termasuk: … + lantai khusus"); beli Teras Depan dengan koin lewat kartu (konfirmasi, toast
// bonus, koin terpotong, lantai tegel terpasang, keset + lantai masuk Tas); beli mebel; "Lihat" membuka teras di rumah;
// Atur › Tas › Pasang keset & kursi rotan; pet duduk di kursi rotan (aktivitas); tulisan keset muat. Lalu teras & taman
// berperabot penuh difoto di HP 390 & desktop 1366. HP 320: toko & beli Taman Belakang lewat kartu.
// Di semua layar: tanpa galat halaman, tanpa 5xx, tanpa gulir mendatar (390 & 320).
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 node scripts/e2e-rumah-luar.mjs
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-rumah-luar';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
const DSF = Number(process.env.DSF ?? 2), TZ = process.env.TZ_ID ?? 'Asia/Jakarta';
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

/** dua ruangan luar: harga koin, ukuran, lantai khusus, mebel bonus */
const ROOMS = {
  'teras-depan': { name: 'Teras Depan', price: 500, size: 5, floor: 'fl-tegelteras', bonus: 'teras-keset', bonusName: 'Keset Selamat Datang' },
  'taman-belakang': { name: 'Taman Belakang', price: 1500, size: 7, floor: 'fl-rumputtaman', bonus: 'taman-tempayan', bonusName: 'Tempayan Teratai' },
};
/** 25 mebel koin baru (nama di kartu toko) */
const FURN = [
  'Ayunan Sofa Kanopi', 'Lincak Bambu', 'Kursi Rotan Teras', 'Meja Teh Rotan', 'Lampu Teras Bola', 'Tiang Pot Gantung', 'Lonceng Angin Bambu', 'Pot Keladi Besar', 'Rak Sepatu Teras', 'Keset Selamat Datang',
  'Kolam Koi Air Terjun', 'Gazebo Joglo', 'Panggangan Bata', 'Api Unggun', 'Kursi Malas Kayu', 'Bangku Batu Berlumut', 'Rak Pot Bertingkat', 'Tempayan Teratai', 'Lampu Taman Bambu', 'Pijakan Kayu Bundar',
  'Pohon Pucuk Merah', 'Pot Palem Kuning', 'Pot Bunga Kertas', 'Lampu Taman Jamur', 'Trio Pot Gerabah',
];
const NEW = [...Object.values(ROOMS).map((r) => r.name), ...FURN];
/** susunan berperabot penuh untuk foto (keset & pijakan datar: boleh ditimpa) */
const TERAS = [
  { i: 'teras-keset', x: 1, y: 4 }, { i: 'teras-ayunan-sofa', x: 0, y: 0, r: 1 }, { i: 'teras-lampu-bola', x: 1, y: 0 }, { i: 'teras-lincak', x: 2, y: 0 }, { i: 'teras-pot-keladi', x: 4, y: 0 },
  { i: 'teras-kursi-rotan', x: 0, y: 2, r: 1 }, { i: 'teras-meja-teh', x: 0, y: 3 }, { i: 'teras-lonceng-angin', x: 0, y: 4 },
  { i: 'teras-pot-gantung', x: 4, y: 1, r: 1 }, { i: 'teras-rak-sepatu', x: 4, y: 3, r: 1 },
];
const TAMAN = [
  { i: 'taman-gazebo', x: 0, y: 0 }, { i: 'halaman-pucuk-merah', x: 2, y: 0 }, { i: 'halaman-palem-kuning', x: 3, y: 0 }, { i: 'taman-lampu-bambu', x: 4, y: 0 }, { i: 'taman-kolam-koi', x: 5, y: 0 },
  { i: 'taman-rak-pot', x: 0, y: 2, r: 1 }, { i: 'taman-tempayan', x: 0, y: 3 }, { i: 'taman-bangku-batu', x: 0, y: 4, r: 1 }, { i: 'halaman-bunga-kertas', x: 0, y: 6 },
  { i: 'taman-pijakan-kayu', x: 2, y: 2 }, { i: 'taman-pijakan-kayu', x: 3, y: 3, r: 1 }, { i: 'taman-pijakan-kayu', x: 4, y: 4 },
  { i: 'taman-kursi-malas', x: 5, y: 2 }, { i: 'taman-panggangan', x: 6, y: 4, r: 1 }, { i: 'taman-api-unggun', x: 4, y: 6 }, { i: 'halaman-gerabah-trio', x: 6, y: 5 }, { i: 'halaman-lampu-jamur', x: 6, y: 6 },
];

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const cat = await (await adm.get('/api/catalog')).json();
const byName = Object.fromEntries(cat.items.map((i) => [i.name, i]));
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
check(FURN.every((n) => byName[n]?.shop === 'bangunan' && byName[n].kind === 'furniture' && byName[n].price_coin > 0 && !byName[n].price_pearl), `katalog: ${FURN.length} mebel baru di Toko Bangunan dengan harga koin`);
check(Object.entries(ROOMS).every(([id, r]) => byId[id]?.kind === 'room' && byId[id].shop === 'bangunan' && byId[id].price_coin === r.price && !byId[id].price_pearl && byId[id].data?.theme === 'luar' && byId[id].data?.size === r.size), 'katalog: Teras Depan 500 koin (5×5) & Taman Belakang 1500 koin (7×7), ruangan luar');
check(Object.values(ROOMS).every((r) => byId[r.floor] && !byId[r.floor].shop && !byId[r.floor].price_coin), 'katalog: lantai khusus ada tapi tidak dijual');
const acts = Object.fromEntries((cat.activities ?? []).map((a) => [a.id, a]));
check(acts['duduk-kursi-rotan-teras']?.anim === 'duduk' && acts['ngaso-gazebo']?.anim === 'duduk' && acts['bakar-jagung-taman']?.anim === 'masak', 'katalog: aktivitas teras & taman terdaftar');

const b = await chromium.launch();
const init = () => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-news-seen', '["*"]'); localStorage.setItem('kb-ajak', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), n: 9, last: Date.now(), nanti: 0, mute: true, alunAt: 0 })); } catch {} };
function watch(p, name) {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('response', (res) => { if (res.url().includes('/api/') && res.status() >= 500) errors.push(`${name}: ${res.status()} ${res.url()}`); });
}
async function mk(name, vp, coins) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, hasTouch: mobile, isMobile: mobile, timezoneId: TZ });
  await ctx.addInitScript(init);
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kucing' } });
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const me = await (await ctx.request.get(BASE + '/api/me')).json();
  if (coins) check((await adm.post(`/api/admin/players/${me.user.id}/wallet`, { data: { currency: 'coin', delta: coins, reason: 'uji paket konten 28' } })).ok(), `${name}: admin memberi ${coins} koin`);
  const p = await ctx.newPage();
  watch(p, name);
  return { ctx, p, me, name, vp };
}
/** halaman kedua dengan akun yang sama di ukuran layar lain */
async function view(pl, vp) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ storageState: await pl.ctx.storageState(), viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, hasTouch: mobile, isMobile: mobile, timezoneId: TZ });
  await ctx.addInitScript(init);
  const p = await ctx.newPage();
  watch(p, `${pl.name} ${vp[0]}`);
  return { ctx, p, me: pl.me, name: `${pl.name} ${vp[0]}`, vp };
}
const meOf = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click().catch(() => {}); await W(300); } } };
const home = async (pl) => { await pl.p.goto(`${BASE}/?r=${Math.random().toString(36).slice(2)}`); await pl.p.waitForSelector('.dock', { timeout: 30000 }); await W(1200); await closeSheets(pl.p); };
const toastText = async (p) => (await p.locator('.toast').allInnerTexts().catch(() => [])).join(' | ');
const waitToast = async (p, re) => { let t = ''; for (let i = 0; i < 40 && !re.test(t); i++) { await W(300); t = await toastText(p); } return t; };
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && document.body.scrollWidth <= innerWidth + 1);
const roomLabel = (p) => p.evaluate(() => document.querySelector('.roompill b')?.textContent ?? '');

/** dari peta kampung: pet berjalan ke toko, lalu masuk */
async function walkTo(pl, shop) {
  await pl.p.goto(`${BASE}/?r=${shop}${Math.random().toString(36).slice(2, 6)}#map`);
  await pl.p.waitForSelector(`.loc[data-loc="${shop}"]`, { timeout: 30000 }); await W(800); await closeSheets(pl.p);
  await pl.p.locator(`.loc[data-loc="${shop}"]`).dispatchEvent('click');
  await pl.p.waitForSelector('.shop .panel', { timeout: 30000 }); await W(600);
}
const cardNames = (p) => p.evaluate(() => [...document.querySelectorAll('.shop .panel .card .name')].map((e) => e.textContent.trim()));
const card = (p, name) => p.locator(`.shop .panel .card:has(.name:text-is("${name}"))`);
const tab = async (p, label) => { await p.locator('.shop .tabbar:not(.slots) button', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).first().click(); await W(350); };
/** Toko Bangunan: semua barang baru tampil, kartu & tombol tidak keluar layar, ikon tergambar, kartu ruangan menyebut bonusnya */
async function checkShop(pl, tag, shot) {
  await tab(pl.p, 'Semua');
  const names = await cardNames(pl.p);
  const missing = NEW.filter((n) => !names.includes(n));
  check(!missing.length, `${tag}: ${NEW.length} barang baru tampil di Toko Bangunan${missing.length ? ` (tidak ada: ${missing.join(', ')})` : ''}`);
  const info = await pl.p.evaluate((ns) => ns.map((n) => {
    const c = [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n);
    if (!c) return null;
    const r = c.getBoundingClientRect(), nm = c.querySelector('.name');
    const inside = [c, ...c.querySelectorAll('.btn, .incl, .name')].every((e) => { const q = e.getBoundingClientRect(); return q.right <= innerWidth + 1 && q.left >= -1; });
    return { inside, icon: c.querySelector('svg')?.innerHTML.length ?? 0, badge: c.querySelector('.badge')?.textContent.trim() ?? '', incl: c.querySelector('.incl')?.textContent.trim() ?? '', clip: nm ? nm.scrollWidth > nm.clientWidth + 1 : false, w: Math.round(r.width) };
  }), NEW);
  check(info.every((x) => x?.inside), `${tag}: kartu, nama & tombol di dalam layar`);
  check(info.every((x) => x && x.icon > 300), `${tag}: ikon ${NEW.length} barang baru tergambar`);
  check(!info.some((x) => x?.clip), `${tag}: nama barang tidak terpotong`);
  // label "Baru": barang yang menurut katalog masih baru (new_until) dan belum dimiliki. Di basis data yang baru dibuat
  // semua barang lahir bersamaan, jadi tidak ada yang berlabel.
  const fresh = NEW.filter((n) => Number(byName[n]?.new_until ?? 0) > Date.now()), owned = info.filter((x) => /^(Punya|×\d+)$/.test(x?.badge ?? '')).length;
  const baru = NEW.filter((n, i) => info[i]?.badge === 'Baru');
  check(fresh.every((n) => baru.includes(n) || /^(Punya|×\d+)$/.test(info[NEW.indexOf(n)]?.badge ?? '')) && baru.every((n) => fresh.includes(n)), `${tag}: label Baru sesuai katalog (${baru.length} berlabel dari ${fresh.length} barang baru, ${owned} sudah dimiliki)`);
  // barang terbaru di urutan atas (barang paket yang lebih baru lagi boleh tampil lebih dulu)
  if (fresh.length === NEW.length) {
    const since = Math.max(...NEW.map((n) => Number(byName[n].new_until)));
    const newer = cat.items.filter((i) => i.shop === 'bangunan' && !NEW.includes(i.name) && Number(i.new_until ?? 0) > since).length;
    const top = names.slice(0, NEW.length + newer);
    check(NEW.every((n) => top.includes(n)), `${tag}: ${NEW.length} barang baru di urutan paling atas${newer ? ` (sesudah ${newer} barang paket yang lebih baru)` : ''} (${top.slice(0, 3).join(', ')}, …)`);
  }
  const incl = Object.values(ROOMS).map((r) => info[NEW.indexOf(r.name)]?.incl ?? '');
  check(Object.values(ROOMS).every((r, i) => incl[i] === `Termasuk: ${r.bonusName} + lantai khusus`), `${tag}: kartu ruangan menyebut bonusnya ("${incl.join('" | "')}")`);
  const subs = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.textContent ?? ''), Object.values(ROOMS).map((r) => r.name));
  check(/Halaman 5×5/.test(subs[0]) && /Halaman 7×7/.test(subs[1]), `${tag}: kartu ruangan menyebut "Halaman 5×5" & "Halaman 7×7"`);
  check(await noHScroll(pl.p), `${tag}: toko tanpa gulir mendatar`);
  if (shot) {
    await card(pl.p, 'Teras Depan').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400);
    await pl.p.screenshot({ path: `${OUT}/${shot}` });
  }
}
/** beli satu barang lewat kartu toko (ruangan & barang ≥ 150 koin: ketuk dua kali untuk konfirmasi) */
async function buyCard(pl, name) {
  const before = (await meOf(pl)).wallet;
  const c = card(pl.p, name);
  await c.scrollIntoViewIfNeeded();
  const btn = c.locator('.acts .btn').last();
  await btn.click(); await W(300);
  const asked = /Yakin/.test(await btn.innerText().catch(() => ''));
  if (asked) await btn.click();
  // toast pembelian dicatat sambil menunggu: toast "Tugas selesai!" bisa menggantikannya setelah ±1 detik
  const toasts = [];
  for (let i = 0; i < 16; i++) { await W(100); const t = (await toastText(pl.p)).trim(); if (t && !toasts.includes(t)) toasts.push(t); }
  const me = await meOf(pl);
  return { coin: before.coin - me.wallet.coin, pearl: before.pearl - me.wallet.pearl, asked, me, toast: toasts.join(' | ') };
}
async function buyApi(pl, ids) {
  for (const id of ids) { const r = await pl.ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: id, currency: 'coin' } }); if (!r.ok()) check(false, `${pl.name}: beli ${id} (API) ${await r.text()}`); }
}
/** pasang susunan di ruangan (API) */
async function setLayout(pl, roomItem, layout) {
  const me = await meOf(pl);
  const room = me.rooms.find((r) => r.item === roomItem);
  const r = await pl.ctx.request.post(BASE + '/api/room', { data: { roomId: room.id, version: room.version, layout } });
  check(r.ok(), `${pl.name}: susunan ${room.name} tersimpan (${layout.length} mebel)${r.ok() ? '' : ` ${await r.text()}`}`);
  return (await meOf(pl)).rooms.find((x) => x.id === room.id);
}
/** pindah ke ruangan bernama lewat Rumahku */
async function goRoom(p, label) {
  await p.click('.roompill').catch(() => {}); await W(500);
  const pick = p.locator(`.sheet .room:has-text("${label}")`);
  if (await pick.count()) { await pick.first().click(); await W(400); }
  // pet berjalan ke sana lewat pintu (label sempat menyebut ruangan yang dilewati): tunggu sampai tiba & labelnya tetap
  for (let i = 0, ok = 0; i < 100 && ok < 6; i++) { await W(250); ok = (await roomLabel(p)).includes(label) && !(await p.locator('svg.room.walking').count()) ? ok + 1 : 0; }
  await W(500);
}
/** pasang barang dari Tas saat Atur */
async function pasang(p, nm, tag) {
  await p.locator('.editbar .btn', { hasText: /^\s*Tas\s*$/ }).click(); await p.waitForSelector('.sheet .card'); await W(300);
  await p.locator('.sheet .tabbar button:has-text("Mebel")').click().catch(() => {}); await W(200);
  const c = p.locator(`.sheet .card:has(.name:text-is("${nm}"))`);
  check(await c.count() === 1, `${tag}: ${nm} ada di Tas`);
  await c.locator('.btn:has-text("Pasang")').click(); await W(500);
  check(/dipilih/.test(await p.locator('.editbar p').innerText()), `${tag}: ${nm} dipasang dari Tas & terpilih`);
}
const fsel = (rid, i) => `svg.room .furn[data-i="${i}"]${rid ? `[data-r="${rid}"]` : ''}`;
/** ketuk mebel: tunggu pet berhenti jalan-jalan, lalu klik tepat di elemen mebelnya */
async function tapFurn(p, sel) {
  for (let i = 0; i < 40 && (await p.locator('svg.room.walking').count()); i++) await W(150);
  await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return; const q = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: q.x + q.width / 2, clientY: q.y + q.height / 2 })); }, sel);
  await W(600);
}
/** ketuk mebel, pilih aktivitas, tunggu pet berpose; kembali: pesan toast */
async function useActivity(pl, rid, idx, act, pose, tag, toast, shot, during) {
  const p = pl.p;
  await tapFurn(p, fsel(rid, idx));
  const menuTxt = await p.locator('.roomwrap .menu').innerText().catch(() => '');
  check(menuTxt.includes(act), `${tag}: ketuk mebel → menu "${act}" ("${menuTxt.replace(/\n/g, ' ')}")`);
  await p.locator(`.roomwrap .menu button:has-text("${act}")`).click().catch(() => {});
  let on = false;
  for (let i = 0; i < 160 && !on; i++) { await W(80); on = await p.locator(`svg.room g.pet.pose-${pose}`).count() > 0; }
  check(on, `${tag}: pet berpose ${pose}`);
  if (on && (shot || during)) await W(700);
  if (on && during) await during();
  if (on && shot) await p.screenshot({ path: shot });
  const t = await waitToast(p, toast);
  check(toast.test(t), `${tag}: aktivitas selesai ("${t}")`);
  return t;
}
/** ruangan yang sedang tampil: jumlah mebel tergambar, tulisan keset muat, tanpa gulir mendatar */
async function checkRoom(pl, room, tag) {
  const n = await pl.p.locator(`svg.room .furn[data-r="${room.id}"]`).count();
  check(n === room.layout.length, `${tag}: ${room.layout.length} mebel tergambar di ${room.name} (${n})`);
  const fit = await pl.p.evaluate(() => [...document.querySelectorAll('svg.room text[data-fit]')].map((t) => ({ t: t.textContent, w: t.getComputedTextLength(), fit: Number(t.dataset.fit) })));
  check(fit.every((f) => f.w <= f.fit + 0.5), `${tag}: tulisan di mebel muat${fit.length ? ` (${fit.map((f) => `${f.t} ${f.w.toFixed(1)}≤${f.fit}`).join(', ')})` : ''}`);
  check(await noHScroll(pl.p), `${tag}: tanpa gulir mendatar`);
}

/* ---------------- HP 390: Toko Bangunan, beli Teras Depan & mebel, lihat di rumah, pasang, pakai ---------------- */
const A = await mk('Teras', [390, 844], 9500);
await home(A);
await walkTo(A, 'bangunan');
await checkShop(A, 'HP 390', '01-toko-bangunan-390.png');
await tab(A.p, 'Ruangan');
check((await cardNames(A.p)).includes('Teras Depan') && (await cardNames(A.p)).includes('Taman Belakang'), 'tab Ruangan memuat Teras Depan & Taman Belakang');
await card(A.p, 'Teras Depan').evaluate((e) => e.scrollIntoView({ block: 'center' })); await W(300);
await A.p.screenshot({ path: `${OUT}/01b-toko-ruangan-390.png` });
let r = await buyCard(A, 'Teras Depan');
let t = r.toast;
check(r.asked && r.coin === 500 && r.pearl === 0, `beli Teras Depan lewat kartu dengan konfirmasi (−${r.coin} koin, Mutiara −${r.pearl})`);
check(/Teras Depan sudah dibangun/.test(t) && /Keset Selamat Datang \+ lantai khusus sudah masuk Tas/.test(t), `toast bonus ("${t}")`);
let teras = r.me.rooms.find((x) => x.item === 'teras-depan');
check(!!teras && teras.theme === 'luar' && teras.size === 5 && teras.floor === 'fl-tegelteras' && teras.layout.length === 0, `Teras Depan dibangun 5×5, ruangan luar, berlantai tegel teras (${teras?.theme}, ${teras?.floor})`);
check(['teras-keset', 'fl-tegelteras'].every((id) => r.me.inventory?.[id] === 1), 'Keset Selamat Datang & lantai khusus masuk Tas (×1)');
check(await card(A.p, 'Teras Depan').locator('.btn:has-text("Lihat")').count() === 1, 'kartu Teras Depan: tombol Lihat (sudah punya)');
await tab(A.p, 'Mebel');
r = await buyCard(A, 'Kursi Rotan Teras');
check(r.coin === 95 && !r.asked && (r.me.inventory?.['teras-kursi-rotan'] ?? 0) === 1, `beli Kursi Rotan Teras (−${r.coin} koin)`);
r = await buyCard(A, 'Meja Teh Rotan');
check(r.coin === 80 && (r.me.inventory?.['teras-meja-teh'] ?? 0) === 1, `beli Meja Teh Rotan (−${r.coin} koin)`);
r = await buyCard(A, 'Ayunan Sofa Kanopi');
check(r.coin === 420 && r.asked && (r.me.inventory?.['teras-ayunan-sofa'] ?? 0) === 1, `beli Ayunan Sofa Kanopi dengan konfirmasi (−${r.coin} koin)`);

// "Lihat" di kartu ruangan: teras tampil di rumah
await tab(A.p, 'Ruangan');
await card(A.p, 'Teras Depan').locator('.btn:has-text("Lihat")').click();
await A.p.waitForSelector('.dock', { timeout: 30000 }); await W(1800); await closeSheets(A.p);
check((await roomLabel(A.p)).includes('Teras Depan'), `Lihat: rumah menampilkan Teras Depan ("${await roomLabel(A.p)}")`);
const tiles = await A.p.locator(`svg.room [data-r="${teras.id}"][data-x]`).count();
check(tiles >= 25, `teras 5×5 tergambar di rumah (${tiles} petak)`);
check(await A.p.evaluate(() => document.querySelector('svg.room')?.innerHTML.includes('#C9764E') ?? false), 'lantai tegel teras (terakota) tergambar');
await A.p.click('.roompill'); await W(600);
check(/Teras Depan/.test(await A.p.locator('.sheet').innerText()), 'Rumahku memuat Teras Depan');
await closeSheets(A.p);
await A.p.screenshot({ path: `${OUT}/07-teras-baru-390.png` });
check(await noHScroll(A.p), 'teras baru 390: tanpa gulir mendatar');

// Atur › Tas › Pasang: keset bonus & kursi rotan
await A.p.click('.btn.act:has-text("Atur")'); await W(800);
check((await A.p.locator('.editbar .ename').textContent().catch(() => '')).includes('Teras Depan'), 'Atur: mengatur Teras Depan');
await pasang(A.p, 'Keset Selamat Datang', 'Atur Teras Depan');
await pasang(A.p, 'Kursi Rotan Teras', 'Atur Teras Depan');
await A.p.screenshot({ path: `${OUT}/08-atur-teras-390.png` });
await A.p.click('.editbar .btn:has-text("Selesai")'); await W(1400);
let me = await meOf(A);
teras = me.rooms.find((x) => x.item === 'teras-depan');
const ki = teras.layout.findIndex((q) => q.i === 'teras-kursi-rotan');
check(teras.layout.some((q) => q.i === 'teras-keset') && ki >= 0 && (me.inventory?.['teras-keset'] ?? 0) === 0 && (me.inventory?.['teras-kursi-rotan'] ?? 0) === 0, 'keset & kursi rotan terpasang di Teras Depan (keluar dari Tas)');
await home(A);
await goRoom(A.p, 'Teras Depan');
await checkRoom(A, teras, 'teras 390');
await useActivity(A, teras.id, ki, 'Duduk santai', 'duduk', 'duduk di kursi rotan', /kursi rotan/, `${OUT}/09-duduk-kursi-rotan-390.png`);

/* ---------------- teras & taman berperabot penuh: HP 390 & desktop 1366 ---------------- */
await buyApi(A, ['taman-belakang', ...new Set([...TERAS, ...TAMAN].map((q) => q.i))].filter((id) => !['teras-keset', 'teras-kursi-rotan', 'teras-meja-teh', 'teras-ayunan-sofa', 'taman-tempayan'].includes(id)));
await buyApi(A, ['taman-pijakan-kayu', 'taman-pijakan-kayu']);
me = await meOf(A);
check(me.rooms.length === 3 && me.inventory?.['taman-tempayan'] === 1, `rumah 3 ruangan (kamar, teras, taman); Tempayan Teratai bonus di Tas (${me.rooms.length})`);
teras = await setLayout(A, 'teras-depan', TERAS);
const taman = await setLayout(A, 'taman-belakang', TAMAN);
check(taman.floor === 'fl-rumputtaman' && taman.theme === 'luar' && taman.size === 7, `Taman Belakang 7×7, ruangan luar, berlantai rumput taman (${taman.floor})`);
const D = await view(A, [1366, 820]);
for (const [pl, vp] of [[A, 390], [D, 1366]]) {
  await home(pl);
  await goRoom(pl.p, 'Teras Depan');
  await checkRoom(pl, teras, `teras ${vp}`);
  await pl.p.screenshot({ path: `${OUT}/${vp === 390 ? '03' : '04'}-teras-depan-${vp}.png` });
  await goRoom(pl.p, 'Taman Belakang');
  await checkRoom(pl, taman, `taman ${vp}`);
  await pl.p.screenshot({ path: `${OUT}/${vp === 390 ? '05' : '06'}-taman-belakang-${vp}.png` });
}
// aktivitas di taman & teras: ngaso di gazebo (atap tembus pandang), bakar jagung, duduk di ayunan sofa
const gi = (id) => taman.layout.findIndex((q) => q.i === id), ti = (id) => teras.layout.findIndex((q) => q.i === id);
await useActivity(A, taman.id, gi('taman-gazebo'), 'Ngaso di gazebo', 'duduk', 'ngaso di gazebo', /gazebo/, `${OUT}/10-ngaso-gazebo-390.png`,
  async () => {
    // pet duduk di tengah gazebo (naik ke lantainya), bukan di sampingnya
    const inside = await A.p.evaluate((sel) => { const f = document.querySelector(sel)?.getBoundingClientRect(), q = document.querySelector('svg.room g.pet')?.getBoundingClientRect(); if (!f || !q) return false; const cx = q.x + q.width / 2, by = q.bottom; return cx > f.x + f.width * 0.3 && cx < f.x + f.width * 0.7 && by > f.y + f.height * 0.5 && by < f.bottom; }, fsel(taman.id, gi('taman-gazebo')));
    check(inside, 'pet ngaso di tengah gazebo');
  });
await useActivity(D, taman.id, gi('taman-panggangan'), 'Bakar jagung', 'masak', 'desktop: bakar jagung', /jagung/, `${OUT}/11-bakar-jagung-1366.png`);
await goRoom(A.p, 'Teras Depan');
await useActivity(A, teras.id, ti('teras-ayunan-sofa'), 'Duduk berayun', 'duduk', 'duduk di ayunan sofa', /ayunan sofa/, `${OUT}/12-ayunan-sofa-390.png`);
// lihat seluruh rumah: tiga ruangan tergambar
await A.p.click('.roompill'); await W(600);
await A.p.locator('.sheet .btn:has-text("Lihat seluruh rumah")').click(); await W(2200);
const nRooms = await A.p.evaluate(() => new Set([...document.querySelectorAll('svg.room [data-r]')].map((e) => e.getAttribute('data-r'))).size);
check(nRooms === 3, `lihat seluruh rumah: 3 ruangan tergambar (${nRooms})`);
await A.p.screenshot({ path: `${OUT}/13-seluruh-rumah-390.png` });
check(await noHScroll(A.p), 'seluruh rumah 390: tanpa gulir mendatar');

/* ---------------- HP 320: toko, beli Taman Belakang lewat kartu, taman di rumah ---------------- */
const B = await mk('Taman', [320, 568], 2200);
await home(B);
await walkTo(B, 'bangunan');
await checkShop(B, 'HP 320', '02-toko-bangunan-320.png');
await tab(B.p, 'Ruangan');
r = await buyCard(B, 'Taman Belakang');
t = r.toast;
check(r.asked && r.coin === 1500 && /Taman Belakang sudah dibangun/.test(t) && /Tempayan Teratai \+ lantai khusus sudah masuk Tas/.test(t), `HP 320: beli Taman Belakang (−${r.coin} koin), toast "${t}"`);
check(['taman-tempayan', 'fl-rumputtaman'].every((id) => r.me.inventory?.[id] === 1), 'HP 320: Tempayan Teratai & lantai khusus masuk Tas');
check(await noHScroll(B.p), 'HP 320: toko setelah beli tanpa gulir mendatar');
r = await buyCard(B, 'Teras Depan');
check(r.coin === 500 && r.me.rooms.length === 3, `HP 320: beli Teras Depan (−${r.coin} koin), rumah ${r.me.rooms.length} ruangan`);
await buyApi(B, ['taman-bangku-batu']);
const tb = await setLayout(B, 'taman-belakang', [{ i: 'taman-tempayan', x: 0, y: 0 }, { i: 'taman-bangku-batu', x: 2, y: 0 }]);
await home(B);
await goRoom(B.p, 'Taman Belakang');
await checkRoom(B, tb, 'taman 320');
await useActivity(B, tb.id, 1, 'Duduk di bangku batu', 'duduk', 'HP 320: duduk di bangku batu', /bangku batu/, `${OUT}/14-taman-belakang-320.png`);
await goRoom(B.p, 'Teras Depan');
check((await roomLabel(B.p)).includes('Teras Depan'), `HP 320: pindah ke Teras Depan lewat Rumahku ("${await roomLabel(B.p)}")`);
check(await noHScroll(B.p), 'HP 320: teras tanpa gulir mendatar');
await B.p.screenshot({ path: `${OUT}/15-teras-depan-320.png` });

check(!errors.length, `tanpa galat halaman / 5xx${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
