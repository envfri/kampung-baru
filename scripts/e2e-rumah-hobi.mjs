// Uji paket konten 30 "Rumah Hobi" (Ruang Olahraga & Garasi Bengkel, dua ruangan koin Toko Bangunan + mebel koinnya):
// HP 390: berjalan ke Toko Bangunan lewat peta, tab Ruangan memuat dua ruangan baru berlabel "Baru" & "Termasuk: …",
// beli Garasi & Bengkel dengan koin lewat kartu toko (konfirmasi dua ketuk, toast bonus, dinding & lantai khusus
// terpasang, mebel khas + dinding + lantai masuk Tas), beli mebel garasi, ruangan baru terlihat di rumah, pasang mebel
// lewat Atur › Tas › Pasang, pakai aktivitas (tabuh drum, naik skuter, gowes sepeda pro); kedua ruangan berperabot di
// HP 390 & desktop 1366; Mebel Jati memuat mebel olahraga & hobi; HP 320: dua toko & ruangan tanpa gulir mendatar.
// Tidak ada galat halaman / 5xx. Foto layar DSF 2 (bisa diubah dengan DSF).
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 node scripts/e2e-rumah-hobi.mjs
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-rumah-hobi';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
const DSF = Number(process.env.DSF ?? 2);
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

/** barang baru per toko (nama di kartu toko) */
const NEW = {
  bangunan: ['Ruang Olahraga', 'Garasi & Bengkel', 'Sepeda Onthel', 'Skuter Klasik', 'Meja Kerja Bengkel', 'Lemari Perkakas Beroda', 'Tumpukan Ban', 'Rak Helm', 'Kompresor Angin', 'Jeriken & Kaleng Cat', 'Drum Oli', 'Bangku Kotak Perkakas', 'Tumpukan Peti Kayu'],
  mebel: ['Sepeda Statis Pro', 'Rak Barbel', 'Bangku Angkat Beban', 'Samsak Berdiri', 'Matras Yoga', 'Trampolin Mini', 'Bola Gym', 'Pojok Minum & Handuk', 'Podium Juara', 'Rak Papan Luncur', 'Rak Layang-layang', 'Rak Joran Pancing'],
};
const ROOMS = {
  'ruang-olahraga': { name: 'Ruang Olahraga', price: 950, wall: 'wp-cermingym', floor: 'fl-karetgym', bonus: 'olahraga-loker-atlet', bonusName: 'Loker Atlet' },
  'garasi-bengkel': { name: 'Garasi & Bengkel', price: 1200, wall: 'wp-papanperkakas', floor: 'fl-semenbengkel', bonus: 'garasi-kerucut-parkir', bonusName: 'Kerucut & Palang Parkir' },
};
/** kedua ruangan berperabot lengkap (6×6) */
const LAYOUT = {
  'ruang-olahraga': [
    { i: 'olahraga-matras-yoga', x: 2, y: 3 }, { i: 'olahraga-loker-atlet', x: 0, y: 0 }, { i: 'olahraga-rak-barbel', x: 1, y: 0 }, { i: 'olahraga-bangku-angkat', x: 2, y: 0 }, { i: 'olahraga-samsak', x: 5, y: 0 },
    { i: 'olahraga-sepeda-pro', x: 0, y: 2, r: 1 }, { i: 'olahraga-pojok-minum', x: 0, y: 4, r: 1 }, { i: 'olahraga-trampolin', x: 5, y: 2 }, { i: 'olahraga-bola-gym', x: 5, y: 4 }, { i: 'olahraga-podium', x: 2, y: 5 }, { i: 'hobi-rak-papan-luncur', x: 0, y: 5, r: 1 },
  ],
  'garasi-bengkel': [
    { i: 'garasi-meja-bengkel', x: 0, y: 0 }, { i: 'garasi-lemari-perkakas', x: 2, y: 0 }, { i: 'garasi-rak-helm', x: 3, y: 0 }, { i: 'hobi-rak-layangan', x: 4, y: 0 }, { i: 'garasi-kompresor', x: 5, y: 0, r: 1 },
    { i: 'garasi-drum-oli', x: 0, y: 2 }, { i: 'garasi-jeriken-cat', x: 0, y: 3 }, { i: 'garasi-skuter-klasik', x: 1, y: 2 }, { i: 'garasi-sepeda-onthel', x: 4, y: 2, r: 1 }, { i: 'garasi-tumpukan-ban', x: 5, y: 3 },
    { i: 'hobi-bangku-perkakas', x: 0, y: 5 }, { i: 'hobi-peti-kayu', x: 1, y: 5 }, { i: 'garasi-kerucut-parkir', x: 3, y: 5 }, { i: 'hobi-rak-joran', x: 5, y: 5 },
  ],
};

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const cat = await (await adm.get('/api/catalog')).json();
const byName = Object.fromEntries(cat.items.map((i) => [i.name, i]));
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
for (const shop of ['bangunan', 'mebel']) check(NEW[shop].every((n) => byName[n]?.shop === shop && byName[n].price_coin > 0 && !byName[n].price_pearl), `katalog: ${NEW[shop].length} barang baru di ${shop} dengan harga koin`);
check(Object.entries(ROOMS).every(([id, r]) => byId[id]?.kind === 'room' && byId[id].price_coin === r.price && byId[id].data?.size === 6 && byId[id].data?.wall === r.wall && byId[id].data?.floor === r.floor), 'katalog: dua ruangan 6×6 seharga 950 & 1200 koin dengan dinding & lantai khusus');
check(Object.values(ROOMS).every((r) => [r.bonus, r.wall, r.floor].every((id) => byId[id] && !byId[id].shop && !byId[id].price_coin)), 'katalog: mebel khas, dinding & lantai khusus ada tapi tidak dijual di toko');
const acts = Object.fromEntries((cat.activities ?? []).map((a) => [a.id, a]));
check(acts['gowes-sepeda-pro']?.anim === 'gowes' && acts['gowes-onthel']?.anim === 'gowes' && acts['tabuh-drum-oli']?.anim === 'musik' && acts['naik-skuter']?.anim === 'duduk', 'katalog: aktivitas gowes, tabuh drum & naik skuter');
check((cat.settings?.house?.maxRooms ?? 0) >= 14, `pengaturan: batas rumah ${cat.settings?.house?.maxRooms} ruangan`);
/** katalog menandai barang paket ini baru? (tidak di basis data yang baru dibuat: semua barang seumur) */
const FRESH = [...NEW.bangunan, ...NEW.mebel].every((n) => Number(byName[n]?.new_until ?? 0) > Date.now());
console.log(FRESH ? 'info katalog menandai barang paket 30 baru: label Baru & urutan teratas diperiksa' : 'info basis data baru dibuat (semua barang seumur): label Baru & urutan teratas tidak diperiksa');

const b = await chromium.launch();
const INIT = () => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-news-seen', '["*"]'); localStorage.setItem('kb-ajak', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), n: 9, last: Date.now(), nanti: 0, mute: true, alunAt: 0 })); } catch {} };
const watch = (p, name) => {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('response', (res) => { if (res.url().includes('/api/') && res.status() >= 500) errors.push(`${name}: ${res.status()} ${res.url()}`); });
};
async function mk(name, vp, coins) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, hasTouch: mobile, isMobile: mobile });
  await ctx.addInitScript(INIT);
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kucing' } });
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const me = await (await ctx.request.get(BASE + '/api/me')).json();
  if (coins) check((await adm.post(`/api/admin/players/${me.user.id}/wallet`, { data: { currency: 'coin', delta: coins, reason: 'uji paket konten 30' } })).ok(), `${name}: admin memberi ${coins} koin`);
  const p = await ctx.newPage();
  watch(p, name);
  return { ctx, p, me, name, vp };
}
/** halaman kedua dengan akun yang sama di ukuran layar lain */
async function view(pl, vp) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ storageState: await pl.ctx.storageState(), viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, hasTouch: mobile, isMobile: mobile });
  await ctx.addInitScript(INIT);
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

/** dari peta kampung: pet berjalan ke toko, lalu masuk */
async function walkTo(pl, shop) {
  await pl.p.goto(`${BASE}/?r=${shop}${Math.random().toString(36).slice(2, 6)}#map`);
  await pl.p.waitForSelector(`.loc[data-loc="${shop}"]`, { timeout: 30000 }); await W(800); await closeSheets(pl.p);
  await pl.p.locator(`.loc[data-loc="${shop}"]`).dispatchEvent('click');
  await pl.p.waitForSelector('.shop .panel', { timeout: 30000 }); await W(600);
}
const cardNames = (p) => p.evaluate(() => [...document.querySelectorAll('.shop .panel .card .name')].map((e) => e.textContent.trim()));
const card = (p, name) => p.locator(`.shop .panel .card:has(.name:text-is("${name}"))`);
const tab = async (p, label) => { await p.locator('.shop .tabbar:not(.slots) button', { hasText: label }).first().click(); await W(400); };
/** cek toko di tab Semua: semua barang baru tampil (di urutan atas), kartu & tombol tidak keluar layar, ikon tergambar */
async function checkShop(pl, shop, tag) {
  const on = await pl.p.locator('.shop .tabbar:not(.slots) button.on').first().innerText().catch(() => '');
  if (!/^\s*Semua/.test(on)) await tab(pl.p, /^\s*Semua\s*$/);
  const names = await cardNames(pl.p);
  const missing = NEW[shop].filter((n) => !names.includes(n));
  check(!missing.length, `${tag}: ${NEW[shop].length} barang baru tampil di ${shop}${missing.length ? ` (tidak ada: ${missing.join(', ')})` : ''}`);
  // label "Baru" & urutan teratas berlaku bila katalog menandai paket ini baru (basis data yang sudah ada lalu
  // ditingkatkan); di basis data yang baru dibuat semua barang seumur, jadi tidak ada yang berlabel Baru
  if (FRESH) {
    // barang dari paket konten yang lebih baru boleh tampil lebih dulu
    const since = Math.max(0, ...NEW[shop].map((n) => Number(byName[n]?.new_until ?? 0)));
    const newer = cat.items.filter((i) => i.shop === shop && !NEW[shop].includes(i.name) && Number(i.new_until ?? 0) > since).length;
    const top = names.slice(0, NEW[shop].length + newer);
    check(NEW[shop].every((n) => top.includes(n)), `${tag}: barang baru di urutan paling atas ${shop}${newer ? ` (sesudah ${newer} barang paket yang lebih baru)` : ''} (${top.slice(0, 3).join(', ')}, …)`);
    // yang sudah dimiliki berlabel "Punya" / "×n", sisanya "Baru"
    const badges = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.querySelector('.badge')?.textContent.trim() ?? ''), NEW[shop]);
    check(badges.every((t) => /Baru|Punya|×\d/.test(t)) && badges.some((t) => /Baru/.test(t)), `${tag}: ${badges.filter((t) => /Baru/.test(t)).length}/${NEW[shop].length} barang baru berlabel Baru (sisanya sudah dimiliki)`);
  }
  const off = await pl.p.evaluate(() => [...document.querySelectorAll('.shop .panel .card, .shop .panel .card .btn, .shop .panel .card .incl')].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }));
  check(!off, `${tag}: kartu & tombol ${shop} di dalam layar`);
  const icons = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.querySelector('svg')?.innerHTML.length ?? 0), NEW[shop]);
  check(icons.every((n) => n > 300), `${tag}: ikon ${NEW[shop].length} barang baru tergambar`);
  check(await noHScroll(pl.p), `${tag}: ${shop} tanpa gulir mendatar`);
}
/** tab Ruangan Toko Bangunan: dua ruangan baru menyebut barang bonusnya */
async function checkRoomCards(pl, tag) {
  await tab(pl.p, 'Ruangan');
  const incl = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.querySelector('.incl')?.textContent.trim() ?? ''), Object.values(ROOMS).map((r) => r.name));
  check(Object.values(ROOMS).every((r, i) => incl[i] === `Termasuk: ${r.bonusName} + dinding & lantai khusus`), `${tag}: kartu dua ruangan menyebut barang bonusnya ("${incl.join('" · "')}")`);
  const price = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.textContent ?? ''), Object.values(ROOMS).map((r) => r.name));
  check(/950/.test(price[0]) && /1[.,]?200/.test(price[1]) && price.every((t) => /Ruangan 6×6/.test(t)), `${tag}: kartu ruangan menampilkan "Ruangan 6×6" & harga koin`);
  check(await noHScroll(pl.p), `${tag}: tab Ruangan tanpa gulir mendatar`);
}
/** beli satu barang lewat kartu toko (ruangan & barang ≥ 150 koin: ketuk dua kali untuk konfirmasi) */
async function buyCard(pl, name) {
  const before = (await meOf(pl)).wallet;
  const c = card(pl.p, name);
  await c.scrollIntoViewIfNeeded();
  const btn = c.locator('.acts .btn').last();
  await btn.click(); await W(300);
  const confirm = /Yakin/.test(await btn.innerText());
  if (confirm) await btn.click();
  // toast pembelian ditangkap segera: sesudahnya bisa tertimpa toast lain ("Tugas selesai!")
  const seen = [];
  for (let i = 0; i < 14; i++) { await W(100); const t = await toastText(pl.p); if (t && !seen.includes(t)) seen.push(t); }
  const me = await meOf(pl);
  return { coin: before.coin - me.wallet.coin, pearl: before.pearl - me.wallet.pearl, me, confirm, toast: seen.join(' | ') };
}
async function buyApi(pl, ids) {
  const bad = [];
  for (const id of ids) if (!(await pl.ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: id, currency: 'coin' } })).ok()) bad.push(id);
  check(!bad.length, `${pl.name}: beli ${ids.length} barang dengan koin (API)${bad.length ? ` — gagal: ${bad.join(', ')}` : ''}`);
}
/** pasang susunan di ruangan (API) */
async function setLayout(pl, roomItem, layout) {
  const me = await meOf(pl);
  const room = me.rooms.find((r) => r.item === roomItem);
  const r = await pl.ctx.request.post(BASE + '/api/room', { data: { roomId: room.id, version: room.version, layout } });
  check(r.ok(), `${pl.name}: susunan ${room.name} tersimpan (${layout.length} mebel)${r.ok() ? '' : ` ${await r.text()}`}`);
  return (await meOf(pl)).rooms.find((x) => x.id === room.id);
}
const fsel = (rid, i) => `svg.room .furn[data-i="${i}"]${rid ? `[data-r="${rid}"]` : ''}`;
/** ketuk mebel: tunggu pet berhenti jalan-jalan, lalu klik tepat di elemen mebelnya */
async function tapFurn(p, sel) {
  for (let i = 0; i < 40 && (await p.locator('svg.room.walking').count()); i++) await W(150);
  await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return; const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); }, sel);
  await W(600);
}
/** ketuk mebel, pilih aktivitas, tunggu pet berpose (foto layar saat berpose), tunggu toast selesai */
async function useActivity(pl, room, itemId, act, pose, toast, shot) {
  const p = pl.p, idx = room.layout.findIndex((q) => q.i === itemId), tag = `${pl.name}: ${act}`;
  await tapFurn(p, fsel(room.id, idx));
  const menuTxt = await p.locator('.roomwrap .menu').innerText().catch(() => '');
  check(menuTxt.includes(act) && menuTxt.includes(byId[itemId].name), `${tag}: ketuk ${byId[itemId].name} → menu "${act}" ("${menuTxt.replace(/\n/g, ' ')}")`);
  await p.locator(`.roomwrap .menu button:has-text("${act}")`).click().catch(() => {});
  let on = false;
  for (let i = 0; i < 160 && !on; i++) { await W(80); on = await p.locator(`svg.room g.pet.pose-${pose}`).count() > 0; }
  check(on, `${tag}: pet berpose ${pose}`);
  if (on && shot) { await W(500); await p.screenshot({ path: `${OUT}/${shot}` }); }
  const t = await waitToast(p, toast);
  check(toast.test(t), `${tag}: aktivitas selesai ("${t}")`);
}
/** pindah ke ruangan bernama lewat Rumahku */
async function goRoom(p, label) {
  await p.click('.roompill').catch(() => {}); await W(500);
  const pick = p.locator(`.sheet .room:has-text("${label}")`);
  const found = await pick.count();
  if (found) { await pick.first().click(); await W(400); }
  for (let i = 0; i < 40; i++) { await W(250); if ((await p.evaluate(() => document.querySelector('.roompill b')?.textContent ?? '')).includes(label)) break; }
  await W(1600);
  return found > 0 && (await p.evaluate(() => document.querySelector('.roompill b')?.textContent ?? '')).includes(label);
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
/**
 * Corak dinding & lantai khusus tergambar di ruangan itu: dinding belakangnya berisi banyak <path> corak (dinding
 * bawaan hanya garis), dan warna khas lantainya ada di SVG rumah.
 */
const roomHas = (p, rid, floorMarks) => p.evaluate(([id, ms]) => {
  const svg = document.querySelector('svg.room'), h = svg?.innerHTML ?? '';
  const wall = [...(svg?.querySelectorAll(`g[data-r="${id}"]`) ?? [])].filter((g) => !g.classList.contains('furn')).reduce((n, g) => n + g.querySelectorAll('path').length, 0);
  return { wall, floor: ms.every((m) => h.includes(m)) };
}, [rid, floorMarks]);

/* ---------------- HP 390: Toko Bangunan, beli Garasi & Bengkel + mebel, lihat di rumah, pasang, pakai ---------------- */
const A = await mk('Montir', [390, 844], 12000);
await home(A);
await walkTo(A, 'bangunan');
await checkShop(A, 'bangunan', '390');
await checkRoomCards(A, '390');
await card(A.p, 'Ruang Olahraga').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400);
await A.p.screenshot({ path: `${OUT}/01-toko-bangunan-ruangan-390.png` });
let r = await buyCard(A, 'Garasi & Bengkel');
let t = r.toast;
check(r.confirm && r.coin === 1200 && r.pearl === 0, `beli Garasi & Bengkel lewat kartu toko dengan konfirmasi (−${r.coin} koin, Mutiara −${r.pearl})`);
check(/Garasi & Bengkel sudah dibangun/.test(t) && /Kerucut & Palang Parkir \+ dinding & lantai khusus sudah masuk Tas/.test(t), `toast bonus ruangan ("${t}")`);
let gar = r.me.rooms.find((x) => x.item === 'garasi-bengkel');
check(!!gar && gar.wall === 'wp-papanperkakas' && gar.floor === 'fl-semenbengkel' && gar.size === 6 && gar.layout.length === 0, `Garasi & Bengkel dibangun 6×6 berdinding papan perkakas & berlantai semen (${gar?.wall}, ${gar?.floor})`);
check(['garasi-kerucut-parkir', 'wp-papanperkakas', 'fl-semenbengkel'].every((id) => r.me.inventory?.[id] === 1), 'Kerucut & Palang Parkir, dinding & lantai khusus masuk Tas (×1)');
check(await card(A.p, 'Garasi & Bengkel').locator('.btn:has-text("Lihat")').count() === 1, 'kartu Garasi & Bengkel: tombol Lihat (sudah punya)');
// mebel garasi lewat kartu toko
await tab(A.p, 'Mebel');
// (tunggu toast pembelian & "Tugas selesai" hilang supaya tidak menutupi foto)
await card(A.p, 'Sepeda Onthel').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(3200);
await A.p.screenshot({ path: `${OUT}/02-toko-bangunan-mebel-390.png` });
r = await buyCard(A, 'Drum Oli');
check(r.coin === 90 && (r.me.inventory?.['garasi-drum-oli'] ?? 0) === 1, `beli Drum Oli (−${r.coin} koin)`);
r = await buyCard(A, 'Skuter Klasik');
check(r.confirm && r.coin === 1500 && (r.me.inventory?.['garasi-skuter-klasik'] ?? 0) === 1, `beli Skuter Klasik dengan konfirmasi (−${r.coin} koin)`);
r = await buyCard(A, 'Tumpukan Ban');
check(r.coin === 70 && (r.me.inventory?.['garasi-tumpukan-ban'] ?? 0) === 1, `beli Tumpukan Ban (−${r.coin} koin)`);

// ruangan baru terlihat di rumah: Rumahku memuatnya, masuk ke sana, corak dinding & lantai tergambar
await home(A);
check(await goRoom(A.p, 'Garasi & Bengkel'), 'Rumahku: Garasi & Bengkel ada & bisa dimasuki');
let look = await roomHas(A.p, gar.id, ['fill="#F2C14E"']);
check(look.wall >= 6 && look.floor, `rumah: dinding papan perkakas (${look.wall} corak) & lantai semen bergaris parkir tergambar`);
check(await noHScroll(A.p), 'garasi baru 390: tanpa gulir mendatar');
await A.p.screenshot({ path: `${OUT}/03-garasi-baru-390.png` });
// Atur › Tas › Pasang: mebel khas & Drum Oli
await A.p.click('.btn.act:has-text("Atur")'); await W(800);
check((await A.p.locator('.editbar .ename').textContent().catch(() => '')).includes('Garasi & Bengkel'), 'Atur: mengatur Garasi & Bengkel');
await pasang(A.p, 'Drum Oli', 'Atur garasi');
await pasang(A.p, 'Kerucut & Palang Parkir', 'Atur garasi');
await A.p.click('.editbar .btn:has-text("Selesai")'); await W(1400);
let me = await meOf(A);
gar = me.rooms.find((x) => x.item === 'garasi-bengkel');
check(gar.layout.some((q) => q.i === 'garasi-drum-oli') && gar.layout.some((q) => q.i === 'garasi-kerucut-parkir') && !(me.inventory?.['garasi-drum-oli'] ?? 0) && !(me.inventory?.['garasi-kerucut-parkir'] ?? 0), `Drum Oli & Kerucut terpasang di garasi (keluar dari Tas; ${gar.layout.length} mebel)`);
await home(A);
await goRoom(A.p, 'Garasi & Bengkel');
await useActivity(A, gar, 'garasi-drum-oli', 'Tabuh drum', 'musik', /menabuh drum oli/);

// garasi lengkap (sisa mebel dibeli lewat API), pet naik skuter saat difoto
const need = (ids, inv) => ids.filter((id) => !(inv?.[id] ?? 0) && byId[id].shop);
me = await meOf(A);
await buyApi(A, need(LAYOUT['garasi-bengkel'].map((q) => q.i).filter((id) => !gar.layout.some((q) => q.i === id)), me.inventory));
gar = await setLayout(A, 'garasi-bengkel', LAYOUT['garasi-bengkel']);
check(gar.layout.length === 14, 'garasi: 14 mebel tersimpan');
await home(A);
await goRoom(A.p, 'Garasi & Bengkel');
check(await noHScroll(A.p), 'garasi berperabot 390: tanpa gulir mendatar');
await useActivity(A, gar, 'garasi-skuter-klasik', 'Naik skuter', 'duduk', /naik skuter klasik/, '04-garasi-390.png');

// Ruang Olahraga lengkap (API), pet gowes sepeda statis pro saat difoto
await buyApi(A, ['ruang-olahraga', ...LAYOUT['ruang-olahraga'].map((q) => q.i).filter((id) => byId[id].shop)]);
me = await meOf(A);
check(me.rooms.length === 3 && ['olahraga-loker-atlet', 'wp-cermingym', 'fl-karetgym'].every((id) => me.inventory?.[id] === 1), 'Ruang Olahraga dibeli: Loker Atlet, dinding & lantai khusus masuk Tas');
let gym = await setLayout(A, 'ruang-olahraga', LAYOUT['ruang-olahraga']);
check(gym.layout.length === 11 && gym.wall === 'wp-cermingym' && gym.floor === 'fl-karetgym', 'ruang olahraga: 11 mebel tersimpan, dinding cermin & lantai karet');
await home(A);
check(await goRoom(A.p, 'Ruang Olahraga'), 'Rumahku: Ruang Olahraga ada & bisa dimasuki');
look = await roomHas(A.p, gym.id, ['fill="#F28C6A"']);
check(look.wall >= 6 && look.floor, `rumah: dinding cermin sanggar (${look.wall} corak) & lantai karet berserpih tergambar`);
check(await noHScroll(A.p), 'ruang olahraga 390: tanpa gulir mendatar');
await useActivity(A, gym, 'olahraga-sepeda-pro', 'Gowes kencang', 'gowes', /gowes kencang/, '05-olahraga-390.png');
await useActivity(A, gym, 'olahraga-podium', 'Naik podium', 'duduk', /podium juara satu/);

// Mebel Jati: mebel olahraga & hobi
await walkTo(A, 'mebel');
await checkShop(A, 'mebel', '390');
await card(A.p, 'Sepeda Statis Pro').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400);
await A.p.screenshot({ path: `${OUT}/06-toko-mebel-390.png` });

/* ---------------- desktop 1366: kedua ruangan berperabot ---------------- */
const AD = await view(A, [1366, 820]);
await home(AD);
await goRoom(AD.p, 'Garasi & Bengkel');
await useActivity(AD, gar, 'garasi-tumpukan-ban', 'Duduk di ban', 'duduk', /tumpukan ban/, '07-garasi-1366.png');
await goRoom(AD.p, 'Ruang Olahraga');
await useActivity(AD, gym, 'olahraga-trampolin', 'Memantul di trampolin', 'duduk', /trampolin/, '08-olahraga-1366.png');
check(await noHScroll(AD.p), 'desktop 1366: tanpa gulir mendatar');
await walkTo(AD, 'bangunan');
await checkShop(AD, 'bangunan', '1366');
await card(AD.p, 'Ruang Olahraga').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400);
await AD.p.screenshot({ path: `${OUT}/09-toko-bangunan-1366.png` });

/* ---------------- HP 320: dua toko, beli Ruang Olahraga lewat kartu, ruangan tanpa gulir mendatar ---------------- */
const B = await mk('Kecil', [320, 568], 3000);
await home(B);
await walkTo(B, 'bangunan');
await checkShop(B, 'bangunan', '320');
await checkRoomCards(B, '320');
await card(B.p, 'Ruang Olahraga').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400);
await B.p.screenshot({ path: `${OUT}/10-toko-bangunan-320.png` });
r = await buyCard(B, 'Ruang Olahraga');
check(r.confirm && r.coin === 950 && (r.me.inventory?.['olahraga-loker-atlet'] ?? 0) === 1 && /Ruang Olahraga sudah dibangun! Loker Atlet \+ dinding & lantai khusus sudah masuk Tas/.test(r.toast), `HP 320: beli Ruang Olahraga (−${r.coin} koin), toast "${r.toast}"`);
await walkTo(B, 'mebel');
await checkShop(B, 'mebel', '320');
await card(B.p, 'Sepeda Statis Pro').evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(3200);
await B.p.screenshot({ path: `${OUT}/11-toko-mebel-320.png` });
r = await buyCard(B, 'Matras Yoga');
check(r.coin === 60 && (r.me.inventory?.['olahraga-matras-yoga'] ?? 0) === 1, `HP 320: beli Matras Yoga (−${r.coin} koin)`);
await buyApi(B, ['olahraga-samsak', 'olahraga-bola-gym', 'olahraga-rak-barbel', 'olahraga-pojok-minum']);
const g320 = await setLayout(B, 'ruang-olahraga', [{ i: 'olahraga-matras-yoga', x: 2, y: 3 }, { i: 'olahraga-loker-atlet', x: 0, y: 0 }, { i: 'olahraga-rak-barbel', x: 2, y: 0 }, { i: 'olahraga-samsak', x: 5, y: 0 }, { i: 'olahraga-pojok-minum', x: 0, y: 3, r: 1 }, { i: 'olahraga-bola-gym', x: 5, y: 4 }]);
await home(B);
await goRoom(B.p, 'Ruang Olahraga');
check(await noHScroll(B.p), 'ruang olahraga 320: tanpa gulir mendatar');
await useActivity(B, g320, 'olahraga-matras-yoga', 'Peregangan', 'lihat', /peregangan di matras yoga/, '12-olahraga-320.png');

check(!errors.length, `tanpa galat halaman / 5xx${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
