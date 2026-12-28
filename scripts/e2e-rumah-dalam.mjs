// Uji paket konten 29 (Rumah Dalam: Ruang Makan & Ruang Belajar, 24 mebel koin):
// HP 390: berjalan ke Toko Bangunan lewat peta, kartu kedua ruangan menyebut "Termasuk: …", beli Ruang Makan dengan koin
// (toast bonus, dinding & lantai khusus terpasang, mebel khas di Tas), ruangan baru tampil di Rumahku & bisa dimasuki;
// Mebel Jati: 24 mebel baru tampil & ikonnya tergambar, beli lewat kartu, pasang lewat Atur › Tas › Pasang, lalu pet
// memakai mebel (duduk di kursi makan, membaca di rak buku, minum teh); kedua ruangan diisi penuh dan difoto di HP 390
// & desktop 1366; HP 320: dua toko & ruangan tanpa gulir mendatar. Tidak ada galat halaman / 5xx.
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 node scripts/e2e-rumah-dalam.mjs
// Foto layar ke SHOTS (bawaan test-results/e2e-rumah-dalam); DSF = skala piksel foto (bawaan 2).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-rumah-dalam';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
const DSF = Number(process.env.DSF ?? 2);
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

/** ruangan koin: harga, ukuran, dinding & lantai khusus, mebel khas */
const ROOMS = {
  'ruang-makan': { name: 'Ruang Makan', price: 800, size: 6, wall: 'wp-piringhias', floor: 'fl-tegelterakota', bonus: 'makan-tumpeng-mini', bonusName: 'Tumpeng Mini' },
  'ruang-belajar': { name: 'Ruang Belajar', price: 650, size: 5, wall: 'wp-papankapur', floor: 'fl-parketsirip', bonus: 'belajar-meja-lipat', bonusName: 'Meja Lipat Lesehan' },
};
/** 24 mebel koin baru di Mebel Jati: id → [nama kartu, harga] */
const MEBEL = {
  'makan-meja-bundar': ['Meja Makan Bundar Putar', 420], 'makan-kursi': ['Kursi Makan Jati', 60], 'makan-lemari-kasa': ['Lemari Makan Kasa', 350], 'makan-tudung-saji': ['Tudung Saji Anyaman', 90],
  'makan-bakul-nasi': ['Bakul Nasi Hangat', 65], 'makan-teko-blirik': ['Teko Blirik & Gelas', 80], 'makan-bufet': ['Bufet Jati', 240], 'makan-tatakan-buah': ['Tatakan Buah Bertingkat', 85], 'makan-troli-saji': ['Troli Saji', 130],
  'belajar-rak-tinggi': ['Rak Buku Tinggi Bertangga', 380], 'belajar-meja-komputer': ['Meja Komputer', 260], 'belajar-kursi-putar': ['Kursi Belajar Putar', 70], 'belajar-bola-dunia': ['Bola Dunia Berdiri', 140],
  'belajar-papan-tulis': ['Papan Tulis Beroda', 170], 'belajar-kursi-baca': ['Kursi Baca Empuk', 160], 'belajar-tumpukan-buku': ['Tumpukan Buku', 40], 'belajar-rak-piala': ['Rak Piala', 150],
  'belajar-lampu-baca': ['Lampu Baca Berdiri', 75], 'belajar-meja-sains': ['Meja Sains Mini', 180],
  'dalam-lampu-lengkung': ['Lampu Lantai Lengkung', 110], 'dalam-tikar-pandan': ['Tikar Pandan Anyam', 70], 'dalam-rak-sudut': ['Rak Sudut', 120], 'dalam-meja-pot': ['Meja Pot Sirih Gading', 55], 'dalam-sekat-rotan': ['Sekat Rotan Lipat', 150],
};
const NAMES = Object.values(MEBEL).map((m) => m[0]);
/** susunan ruangan penuh (mebel khas ikut dipasang) */
const LAYOUT = {
  'ruang-makan': [
    { i: 'makan-lemari-kasa', x: 0, y: 0 }, { i: 'makan-bufet', x: 2, y: 0 }, { i: 'makan-teko-blirik', x: 4, y: 0 }, { i: 'dalam-lampu-lengkung', x: 5, y: 0 },
    { i: 'makan-meja-bundar', x: 2, y: 2 }, { i: 'makan-kursi', x: 1, y: 2, r: 1 }, { i: 'makan-kursi', x: 1, y: 3, r: 1 }, { i: 'makan-kursi', x: 4, y: 2, r: 3 }, { i: 'makan-kursi', x: 4, y: 3, r: 3 },
    { i: 'makan-tudung-saji', x: 0, y: 1 }, { i: 'makan-bakul-nasi', x: 0, y: 2 }, { i: 'makan-tatakan-buah', x: 0, y: 3 }, { i: 'dalam-meja-pot', x: 0, y: 5 },
    { i: 'makan-troli-saji', x: 5, y: 2 }, { i: 'makan-tumpeng-mini', x: 5, y: 4 },
  ],
  'ruang-belajar': [
    { i: 'dalam-tikar-pandan', x: 1, y: 2 },
    { i: 'belajar-rak-tinggi', x: 0, y: 0 }, { i: 'belajar-meja-komputer', x: 2, y: 0 }, { i: 'belajar-lampu-baca', x: 4, y: 0 },
    { i: 'belajar-kursi-putar', x: 3, y: 1, r: 2 }, { i: 'belajar-bola-dunia', x: 0, y: 1 }, { i: 'belajar-kursi-baca', x: 0, y: 2, r: 1 }, { i: 'belajar-tumpukan-buku', x: 0, y: 3 },
    { i: 'belajar-rak-piala', x: 0, y: 4 }, { i: 'belajar-papan-tulis', x: 4, y: 1, r: 1 }, { i: 'belajar-meja-sains', x: 4, y: 3 }, { i: 'belajar-meja-lipat', x: 1, y: 3 },
  ],
};

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const cat = await (await adm.get('/api/catalog')).json();
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
check(Object.entries(MEBEL).every(([id, [name, price]]) => byId[id]?.shop === 'mebel' && byId[id].name === name && byId[id].price_coin === price && !byId[id].price_pearl && byId[id].sell_coin === Math.round(price * 0.4)), 'katalog: 24 mebel baru di Mebel Jati dengan harga koin & harga jual 40%');
check(Object.entries(ROOMS).every(([id, r]) => byId[id]?.shop === 'bangunan' && byId[id].kind === 'room' && byId[id].price_coin === r.price && !byId[id].price_pearl && byId[id].data?.size === r.size), 'katalog: Ruang Makan (800) & Ruang Belajar (650) di Toko Bangunan dengan harga koin');
check(Object.values(ROOMS).every((r) => [r.bonus, r.wall, r.floor].every((id) => byId[id] && !byId[id].shop && !byId[id].price_coin && !byId[id].price_pearl)), 'katalog: mebel khas, dinding & lantai khusus ada tapi tidak dijual di toko');
const acts = Object.fromEntries((cat.activities ?? []).map((a) => [a.id, a]));
check(acts['duduk-kursi-makan']?.anim === 'duduk' && acts['baca-rak-tinggi']?.anim === 'baca' && acts['minum-teh-blirik']?.anim === 'kopi', 'katalog: aktivitas duduk di kursi makan, baca di rak buku, minum teh');
check((cat.settings?.house?.maxRooms ?? 0) >= 13, `pengaturan: batas rumah ${cat.settings?.house?.maxRooms} ruangan`);

const b = await chromium.launch();
const INIT = () => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-news-seen', '["*"]'); localStorage.setItem('kb-ajak', JSON.stringify({ day: new Date().toLocaleDateString('en-CA'), n: 9, last: Date.now(), nanti: 0, mute: true, alunAt: 0 })); } catch {} };
function watch(p, name) {
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('response', (res) => { if (res.url().includes('/api/') && res.status() >= 500) errors.push(`${name}: ${res.status()} ${res.url()}`); });
}
async function mk(name, vp, coins) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, hasTouch: mobile, isMobile: mobile });
  await ctx.addInitScript(INIT);
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kucing' } });
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const me = await (await ctx.request.get(BASE + '/api/me')).json();
  if (coins) check((await adm.post(`/api/admin/players/${me.user.id}/wallet`, { data: { currency: 'coin', delta: coins, reason: 'uji paket konten 29' } })).ok(), `${name}: admin memberi ${coins} koin`);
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
/** cek toko: barang paket ini tampil (di urutan atas bila masih berlabel Baru), ikon tergambar, kartu & tombol di dalam layar */
async function checkShop(pl, shop, names, tag, shot, first) {
  const tabOn = await pl.p.locator('.shop .tabbar:not(.slots) button.on').first().innerText().catch(() => '');
  check(/^Semua/.test(tabOn.trim()), `${tag}: ${shop} terbuka di tab Semua ("${tabOn.trim()}")`);
  const all = await cardNames(pl.p);
  const missing = names.filter((n) => !all.includes(n));
  check(!missing.length, `${tag}: ${names.length} barang baru tampil di ${shop}${missing.length ? ` (tidak ada: ${missing.join(', ')})` : ''}`);
  // selama masih "Baru" (30 hari sejak dipasang): tampil lebih dulu daripada barang lama (paket yang lebih baru boleh di atasnya)
  const mine = cat.items.filter((i) => i.shop === shop && names.includes(i.name));
  if (mine.every((i) => Number(i.new_until ?? 0) > Date.now())) {
    const since = Math.min(...mine.map((i) => Number(i.new_until)));
    const newer = cat.items.filter((i) => i.shop === shop && !names.includes(i.name) && Number(i.new_until ?? 0) >= since).length;
    const top = all.slice(0, names.length + newer);
    check(names.every((n) => top.includes(n)), `${tag}: barang baru di urutan atas ${shop} (${top.slice(0, 3).join(', ')}, …)`);
    const badges = await pl.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.querySelector('.badge')?.textContent.trim() ?? ''), names);
    check(badges.every((t) => /Baru|Punya|×/.test(t)), `${tag}: kartu barang baru berlabel Baru (${badges.slice(0, 3).join(', ')})`);
  }
  const off = await pl.p.evaluate(() => [...document.querySelectorAll('.shop .panel .card, .shop .panel .card .btn, .shop .panel .card .incl')].some((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1; }));
  check(!off, `${tag}: kartu & tombol ${shop} di dalam layar`);
  const icons = await pl.p.evaluate((ns) => ns.map((n) => { const c = [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n); return c?.querySelector('svg')?.innerHTML.length ?? 0; }), names);
  check(icons.every((n) => n > 300), `${tag}: ikon ${names.length} barang baru tergambar`);
  check(await noHScroll(pl.p), `${tag}: ${shop} tanpa gulir mendatar`);
  if (shot) { await card(pl.p, first ?? names[0]).evaluate((e) => e.scrollIntoView({ block: 'start' })); await W(400); await pl.p.screenshot({ path: `${OUT}/${shot}` }); }
}
/**
 * beli satu barang lewat kartu toko (ruangan & barang ≥ 150 koin: ketuk dua kali untuk konfirmasi). Semua pesan toast
 * yang muncul sesudahnya dikumpulkan (toast pembelian bisa cepat tergantikan toast "Tugas selesai!").
 */
async function buyCard(pl, name) {
  const before = (await meOf(pl)).wallet;
  const c = card(pl.p, name);
  await c.scrollIntoViewIfNeeded();
  const btn = c.locator('.acts .btn').last();
  await btn.click(); await W(300);
  const sure = /Yakin/.test(await btn.innerText());
  if (sure) await btn.click();
  const seen = new Set();
  for (let i = 0; i < 14; i++) { await W(100); for (const x of await pl.p.locator('.toast').allInnerTexts().catch(() => [])) seen.add(x.trim()); }
  const me = await meOf(pl);
  return { coin: before.coin - me.wallet.coin, pearl: before.pearl - me.wallet.pearl, me, sure, toast: [...seen].join(' | ') };
}
async function buyApi(pl, ids) {
  let ok = true;
  for (const id of ids) ok = (await pl.ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: id, currency: 'coin' } })).ok() && ok;
  check(ok, `${pl.name}: beli ${ids.length} barang (API)`);
}
/** pasang susunan di ruangan (API) */
async function setLayout(pl, roomItem, layout) {
  const me = await meOf(pl);
  const room = roomItem ? me.rooms.find((r) => r.item === roomItem) : me.rooms[0];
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
/** ketuk mebel, pilih aktivitas, tunggu pet berpose (foto saat berpose), tunggu pesan selesai */
async function useActivity(pl, rid, idx, act, pose, tag, toast, shot) {
  const p = pl.p;
  // foto: tunggu pesan toast sebelumnya hilang dulu
  if (shot) for (let i = 0; i < 40 && (await p.locator('.toast').count()); i++) await W(200);
  await tapFurn(p, fsel(rid, idx));
  const menuTxt = await p.locator('.roomwrap .menu').innerText().catch(() => '');
  check(menuTxt.includes(act), `${tag}: ketuk mebel → menu "${act}" ("${menuTxt.replace(/\n/g, ' ')}")`);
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
  if (await pick.count()) { await pick.first().click(); await W(400); }
  for (let i = 0; i < 40; i++) { await W(250); if ((await p.evaluate(() => document.querySelector('.roompill b')?.textContent ?? '')).includes(label)) break; }
  await W(1600);
}
/** ruangan yang sedang tampil memakai dinding & lantai khusus (pola tergambar) & semua mebelnya */
async function checkRoomDrawn(pl, room, tag) {
  const n = await pl.p.locator(`svg.room .furn[data-r="${room.id}"]`).count();
  check(n === room.layout.length, `${tag}: ${room.layout.length} mebel tergambar di ${room.name} (${n})`);
  check(await noHScroll(pl.p), `${tag}: ${room.name} tanpa gulir mendatar`);
}

/* ---------------- HP 390: Toko Bangunan, beli Ruang Makan, lihat di rumah ---------------- */
const A = await mk('Sendok', [390, 844], 9000);
await home(A);
await walkTo(A, 'bangunan');
await checkShop(A, 'bangunan', Object.values(ROOMS).map((r) => r.name), 'HP 390', '01-toko-bangunan-390.png');
const incl = await A.p.evaluate((ns) => ns.map((n) => [...document.querySelectorAll('.shop .panel .card')].find((e) => e.querySelector('.name')?.textContent.trim() === n)?.querySelector('.incl')?.textContent.trim() ?? ''), Object.values(ROOMS).map((r) => r.name));
check(Object.values(ROOMS).every((r, i) => incl[i] === `Termasuk: ${r.bonusName} + dinding & lantai khusus`), `HP 390: kartu kedua ruangan menyebut barang bonusnya ("${incl.join('" & "')}")`);
const sub = await card(A.p, 'Ruang Makan').innerText();
check(/Ruangan 6×6/.test(sub) && /800/.test(sub), 'HP 390: kartu Ruang Makan: Ruangan 6×6, 800 koin');
let r = await buyCard(A, 'Ruang Makan');
check(r.sure && r.coin === 800 && r.pearl === 0 && /Ruang Makan sudah dibangun/.test(r.toast) && /Tumpeng Mini \+ dinding & lantai khusus sudah masuk Tas/.test(r.toast), `beli Ruang Makan dengan konfirmasi (−${r.coin} koin), toast bonus ("${r.toast}")`);
let makan = r.me.rooms.find((x) => x.item === 'ruang-makan');
check(!!makan && makan.wall === 'wp-piringhias' && makan.floor === 'fl-tegelterakota' && makan.size === 6 && makan.theme === 'dalam', `Ruang Makan dibangun 6×6 berdinding piring hias & berlantai tegel terakota (${makan?.wall}, ${makan?.floor})`);
check(['makan-tumpeng-mini', 'wp-piringhias', 'fl-tegelterakota'].every((id) => r.me.inventory?.[id] === 1), 'Tumpeng Mini, dinding & lantai khusus masuk Tas (×1)');
check(await card(A.p, 'Ruang Makan').locator('.btn:has-text("Lihat")').count() === 1, 'kartu Ruang Makan: tombol Lihat (sudah punya)');
// tombol Lihat membawa ke rumah, langsung di ruangan baru
await card(A.p, 'Ruang Makan').locator('.btn:has-text("Lihat")').click();
await A.p.waitForSelector('.dock', { timeout: 30000 }); await W(1800);
check((await A.p.evaluate(() => document.querySelector('.roompill b')?.textContent ?? '')).includes('Ruang Makan'), 'Lihat: rumah terbuka di Ruang Makan');
check(await A.p.locator(`svg.room [data-r="${makan.id}"]`).count() > 0, 'Ruang Makan tergambar di rumah');
// Rumahku: ruangan baru ada di daftar
await A.p.click('.roompill'); await W(600);
const rumahku = await A.p.locator('.sheet').innerText();
check(/Ruang Makan/.test(rumahku) && (await A.p.locator('.sheet .room').count()) === 2, 'Rumahku: Kamar + Ruang Makan');
await closeSheets(A.p);
check(await noHScroll(A.p), 'rumah 390: tanpa gulir mendatar');
await A.p.screenshot({ path: `${OUT}/02-ruang-makan-baru-390.png` });

/* ---------------- HP 390: Mebel Jati, beli lewat kartu, pasang lewat Atur, pakai ---------------- */
await walkTo(A, 'mebel');
await checkShop(A, 'mebel', NAMES, 'HP 390', '03-toko-mebel-390.png', 'Meja Makan Bundar Putar');
r = await buyCard(A, 'Kursi Makan Jati');
check(!r.sure && r.coin === 60 && (r.me.inventory?.['makan-kursi'] ?? 0) === 1, `beli Kursi Makan Jati (−${r.coin} koin, tanpa konfirmasi)`);
r = await buyCard(A, 'Meja Makan Bundar Putar');
check(r.sure && r.coin === 420 && (r.me.inventory?.['makan-meja-bundar'] ?? 0) === 1, `beli Meja Makan Bundar Putar dengan konfirmasi (−${r.coin} koin)`);
r = await buyCard(A, 'Teko Blirik & Gelas');
check(r.coin === 80 && (r.me.inventory?.['makan-teko-blirik'] ?? 0) === 1, `beli Teko Blirik & Gelas (−${r.coin} koin)`);
check(/×1/.test(await card(A.p, 'Kursi Makan Jati').locator('.badge').innerText().catch(() => '')), 'kartu Kursi Makan Jati: label ×1 (sudah punya)');
// Atur › Tas › Pasang: kursi makan & mebel khas (Tumpeng Mini) dipasang di Ruang Makan
await home(A);
await goRoom(A.p, 'Ruang Makan');
await A.p.click('.btn.act:has-text("Atur")'); await W(800);
check((await A.p.locator('.editbar .ename').textContent().catch(() => '')).includes('Ruang Makan'), 'Atur: mengatur Ruang Makan');
for (const nm of ['Kursi Makan Jati', 'Tumpeng Mini']) {
  await A.p.locator('.editbar .btn', { hasText: /^\s*Tas\s*$/ }).click(); await A.p.waitForSelector('.sheet .card'); await W(300);
  await A.p.locator('.sheet .tabbar button:has-text("Mebel")').click().catch(() => {}); await W(200);
  const c = A.p.locator(`.sheet .card:has(.name:text-is("${nm}"))`);
  check(await c.count() === 1, `Atur Ruang Makan: ${nm} ada di Tas`);
  await c.locator('.btn:has-text("Pasang")').click(); await W(500);
  check(/dipilih/.test(await A.p.locator('.editbar p').innerText()), `Atur Ruang Makan: ${nm} dipasang dari Tas & terpilih`);
}
await A.p.screenshot({ path: `${OUT}/04-atur-ruang-makan-390.png` });
await A.p.click('.editbar .btn:has-text("Selesai")'); await W(1400);
let me = await meOf(A);
makan = me.rooms.find((x) => x.item === 'ruang-makan');
const ki = makan.layout.findIndex((q) => q.i === 'makan-kursi');
check(ki >= 0 && makan.layout.some((q) => q.i === 'makan-tumpeng-mini') && (me.inventory?.['makan-kursi'] ?? 0) === 0 && (me.inventory?.['makan-tumpeng-mini'] ?? 0) === 0, 'Kursi Makan & Tumpeng Mini terpasang di Ruang Makan (keluar dari Tas)');
await home(A);
await goRoom(A.p, 'Ruang Makan');
await useActivity(A, makan.id, ki, 'Duduk manis', 'duduk', 'duduk di kursi makan', /kursi makan/);

/* ---------------- kedua ruangan diisi penuh; foto HP 390 & desktop 1366 ---------------- */
// sisa mebel dibeli lewat API (kursi makan ×4), Ruang Belajar dibeli lewat API
me = await meOf(A);
const need = Object.keys(MEBEL).filter((id) => !(me.inventory?.[id] > 0) && !me.rooms.some((x) => x.layout.some((q) => q.i === id)));
await buyApi(A, [...need, 'makan-kursi', 'makan-kursi', 'makan-kursi', 'ruang-belajar']);
makan = await setLayout(A, 'ruang-makan', LAYOUT['ruang-makan']);
let belajar = await setLayout(A, 'ruang-belajar', LAYOUT['ruang-belajar']);
check(makan.layout.length === 15 && belajar.layout.length === 12, 'Ruang Makan (15 mebel) & Ruang Belajar (12 mebel) tersimpan');
check(belajar.wall === 'wp-papankapur' && belajar.floor === 'fl-parketsirip' && belajar.size === 5, `Ruang Belajar 5×5 berdinding papan kapur & berlantai parket (${belajar.wall}, ${belajar.floor})`);
const mi = (room, id) => room.layout.findIndex((q) => q.i === id);
await home(A);
await goRoom(A.p, 'Ruang Makan');
await checkRoomDrawn(A, makan, 'HP 390');
await useActivity(A, makan.id, mi(makan, 'makan-teko-blirik'), 'Minum teh hangat', 'kopi', 'minum teh', /teh/, '05-ruang-makan-390.png');
await goRoom(A.p, 'Ruang Belajar');
await checkRoomDrawn(A, belajar, 'HP 390');
await useActivity(A, belajar.id, mi(belajar, 'belajar-rak-tinggi'), 'Pilih buku', 'baca', 'baca di rak buku', /membaca/, '07-ruang-belajar-390.png');
// Rumahku: lihat seluruh rumah (tiga ruangan tersambung)
await A.p.click('.roompill'); await W(600);
check((await A.p.locator('.sheet .room').count()) === 3, 'Rumahku: Kamar + Ruang Makan + Ruang Belajar');
await A.p.locator('.sheet .btn:has-text("Lihat seluruh rumah")').click(); await W(2200);
const nRooms = await A.p.evaluate(() => new Set([...document.querySelectorAll('svg.room [data-r]')].map((e) => e.getAttribute('data-r'))).size);
check(nRooms === 3, `rumah 3 ruangan tergambar (${nRooms})`);
check(await noHScroll(A.p), 'seluruh rumah 390: tanpa gulir mendatar');
await A.p.screenshot({ path: `${OUT}/09-seluruh-rumah-390.png` });

const D = await view(A, [1366, 820]);
await home(D);
await goRoom(D.p, 'Ruang Makan');
await checkRoomDrawn(D, makan, 'desktop 1366');
await useActivity(D, makan.id, mi(makan, 'makan-meja-bundar'), 'Makan bersama', 'lihat', 'desktop makan bersama', /meja/, '06-ruang-makan-1366.png');
await goRoom(D.p, 'Ruang Belajar');
await checkRoomDrawn(D, belajar, 'desktop 1366');
await useActivity(D, belajar.id, mi(belajar, 'belajar-kursi-baca'), 'Baca sambil duduk', 'duduk', 'desktop baca di kursi empuk', /kursi empuk/, '08-ruang-belajar-1366.png');
for (const shop of ['bangunan', 'mebel']) { await walkTo(D, shop); await checkShop(D, shop, shop === 'mebel' ? NAMES : Object.values(ROOMS).map((x) => x.name), 'desktop 1366', `10-toko-${shop}-1366.png`, shop === 'mebel' ? 'Meja Makan Bundar Putar' : 'Ruang Makan'); }

/* ---------------- HP 320: dua toko, beli Ruang Belajar lewat kartu, ruangan tanpa gulir mendatar ---------------- */
const B = await mk('Pensil', [320, 568], 2000);
await home(B);
await walkTo(B, 'bangunan');
await checkShop(B, 'bangunan', Object.values(ROOMS).map((x) => x.name), 'HP 320', '11-toko-bangunan-320.png');
r = await buyCard(B, 'Ruang Belajar');
check(r.sure && r.coin === 650 && (r.me.inventory?.['belajar-meja-lipat'] ?? 0) === 1 && /Ruang Belajar sudah dibangun/.test(r.toast) && /Meja Lipat Lesehan/.test(r.toast), `HP 320: beli Ruang Belajar (−${r.coin} koin), toast "${r.toast}"`);
await walkTo(B, 'mebel');
await checkShop(B, 'mebel', NAMES, 'HP 320', '12-toko-mebel-320.png', 'Meja Makan Bundar Putar');
r = await buyCard(B, 'Tumpukan Buku');
check(r.coin === 40 && (r.me.inventory?.['belajar-tumpukan-buku'] ?? 0) === 1, `HP 320: beli Tumpukan Buku (−${r.coin} koin)`);
await buyApi(B, ['belajar-rak-tinggi', 'belajar-kursi-baca', 'belajar-bola-dunia']);
const b2 = await setLayout(B, 'ruang-belajar', [{ i: 'belajar-rak-tinggi', x: 0, y: 0 }, { i: 'belajar-bola-dunia', x: 3, y: 0 }, { i: 'belajar-kursi-baca', x: 0, y: 2, r: 1 }, { i: 'belajar-tumpukan-buku', x: 4, y: 2 }, { i: 'belajar-meja-lipat', x: 2, y: 3 }]);
await home(B);
await goRoom(B.p, 'Ruang Belajar');
await checkRoomDrawn(B, b2, 'HP 320');
await useActivity(B, b2.id, b2.layout.findIndex((q) => q.i === 'belajar-tumpukan-buku'), 'Baca buku cerita', 'baca', 'HP 320 baca buku cerita', /cerita/, '13-ruang-belajar-320.png');
check(await noHScroll(B.p), 'rumah 320: tanpa gulir mendatar');

check(!errors.length, `tanpa galat halaman / 5xx${errors.length ? `: ${errors.join(' | ')}` : ''}`);
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
