// Uji event akhir tahun (paket konten 26) di HP 390, HP 320 (animasi dikurangi) & desktop 1366:
// Natal di Kampung (salju & lampu di peta, lampu & lonceng di dinding, cemara hias di pekarangan dan alun-alun),
// Kado di Bawah Pohon (Taruh kado saat berkunjung, kado terkunci sampai waktunya, Buka kado + animasi / tanpa animasi),
// Kalender Kado (kotak hari ini saja, tanda di pil event, HP & desktop), panel Event kedua event, Malam Tahun Baru
// (tiup terompet, jagung bakar, Hitung Mundur 2027 di alun-alun lalu kembang api besar, lencana Saksi Kembang Api
// hanya untuk yang hadir), tampilan admin (pengaturan & event), tanpa geser samping di 320/390, tidak menutupi HUD.
// Tanggal event & pengaturan digeser ke "sekarang" lewat API admin lalu dikembalikan. Tanpa galat halaman / 5xx.
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 npm run test:e2e:akhirtahun
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:8787', OUT = process.env.SHOTS ?? 'test-results/e2e-akhirtahun';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
let lastStep = '';
const check = (ok, msg) => { lastStep = msg; console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };
/** jam WIB "YYYY-MM-DD HH:MM" (format pengaturan) */
const wib = (ms) => new Date(ms + 7 * 3_600_000).toISOString().slice(0, 16).replace('T', ' ');
const wibDate = (ms) => wib(ms).slice(0, 10);
const iso = (ms) => new Date(ms).toISOString();
const b = await chromium.launch();

/* ---------------- admin API: geser tanggal ke sekarang ---------------- */
const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).status() === 200, 'admin masuk lewat API');
const settings0 = (await (await adm.get('/api/admin/settings')).json()).value;
const evs0 = (await (await adm.get('/api/admin/events')).json()).events;
const ev0 = Object.fromEntries(evs0.filter((e) => ['natal-2026', 'tahunbaru-2026'].includes(e.id)).map((e) => [e.id, e]));
check(!!ev0['natal-2026'] && !!ev0['tahunbaru-2026'], 'event natal-2026 & tahunbaru-2026 ada');
async function putEvent(id, from, to, restore = false) {
  const e = ev0[id];
  const r = await adm.put(`/api/admin/events/${id}`, { data: { ...e, starts_at: iso(from), ends_at: iso(to), notify_start: restore ? e.notify_start : false } });
  return r.status();
}
async function setSettings(patch) {
  const v = (await (await adm.get('/api/admin/settings')).json()).value;
  for (const [k, p] of Object.entries(patch)) v[k] = { ...v[k], ...p };
  const r = await adm.put('/api/admin/settings', { data: { value: v } });
  if (r.status() !== 200) console.log(await r.text());
  return r.status();
}
// semua langkah di dalam try: tanggal & pengaturan selalu dikembalikan walau uji berhenti di tengah
try {
const T0 = Date.now();
check(await putEvent('natal-2026', T0 - 3_600_000, T0 + 2 * 86_400_000) === 200, 'event Natal digeser: berjalan sekarang');
check(await putEvent('tahunbaru-2026', T0 + 3 * 86_400_000, T0 + 4 * 86_400_000) === 200, 'event Tahun Baru belum mulai');
check(await setSettings({
  kado: { on: true, from: wib(T0 - 3_600_000), until: wib(T0 + 86_400_000), openAt: wib(T0 + 86_400_000), perPair: 1, perDay: 5 },
  // hari ini = kotak ke-7 (kotak besar)
  kalender: { on: true, start: wibDate(T0 - 6 * 86_400_000) },
}) === 200, 'pengaturan kado & kalender digeser ke sekarang');

/* ---------------- pemain ---------------- */
const catalog = await (await adm.get('/api/catalog')).json();
const FOOD = catalog.items.filter((i) => i.kind === 'food' && i.shop && i.price_coin > 0 && i.price_coin <= 40).sort((x, y) => x.price_coin - y.price_coin)[0];
async function mk(name, color, ear, opts, init = {}) {
  const ctx = await b.newContext({ deviceScaleFactor: 2, ...opts });
  await ctx.addInitScript((m) => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); if (m) localStorage.setItem('kb-motion', 'kurang'); } catch {} }, !!init.lessMotion);
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  const st = await (await ctx.request.post(BASE + '/api/pet', { data: { name, color, ear } })).json();
  if (!st.state) throw new Error(`${name}: pet gagal dibuat ${JSON.stringify(st)}`);
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  if (FOOD) await ctx.request.post(BASE + '/api/shop/buy', { data: { itemId: FOOD.id, qty: 3 } });
  const p = await ctx.newPage();
  const pl = { ctx, p, name, id: st.state.user.id, code: st.state.user.friend_code };
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  // "Blocked call to navigator.vibrate": peringatan Chrome untuk getar sebelum ketukan pertama (mis. ajakan kerja pet saat halaman
  // baru dimuat & belum disentuh), bukan galat permainan
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource|Blocked call to navigator\.vibrate/.test(m.text())) errors.push(`${name} console (sesudah "${lastStep}"): ${m.text()}`); });
  p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errors.push(`${name} ${r.status()} ${r.url()}`); });
  return pl;
}
const shot = (pl, n) => pl.p.screenshot({ path: `${OUT}/${n}.png` });
async function closeSheets(pl) { for (let i = 0; i < 3; i++) { const x = pl.p.locator('.sheet .x'); if (await x.count()) { await x.first().click(); await W(300); } } }
const noHScroll = (pl) => pl.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const api = async (pl, path) => (await pl.ctx.request.get(BASE + path)).json();
let nav = 0;
async function home(pl) { await pl.p.goto(`${BASE}/?r=${++nav}`); await pl.p.waitForSelector('svg.room', { timeout: 20000 }); await W(1500); await closeSheets(pl); await W(300); }
/** kotak dua elemen bertumpuk? */
const overlap = (a, c) => !!a && !!c && a.x < c.x + c.width - 1 && c.x < a.x + a.width - 1 && a.y < c.y + c.height - 1 && c.y < a.y + a.height - 1;
const box = (pl, sel) => pl.p.locator(sel).first().boundingBox({ timeout: 3000 }).catch(() => null);

const A = await mk('Sekar', '#F6B7A8', 'kelinci', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const B = await mk('Tirta', '#9FD0E8', 'kucing', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const C = await mk('Wulan', '#A8D8A0', 'tunas', { viewport: { width: 1366, height: 768 } });
const D = await mk('Raka', '#F4D58D', 'kucing', { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, { lessMotion: true });
for (const [x, y] of [[B, A], [C, A], [C, B], [D, A]]) await x.ctx.request.post(BASE + '/api/friends', { data: { code: y.code } });
check(!!FOOD, `barang toko untuk kado: ${FOOD?.name}`);

/* ================= 1. Natal: peta ================= */
await home(A);
await A.p.goto(`${BASE}/?r=${++nav}#map`); await A.p.waitForSelector('svg.map'); await W(1500);
await shot(A, '01-peta-natal-390');
check(await A.p.locator('svg.map .kb-salju').count() === 3 && await A.p.locator('svg.map .kb-kelip').count() > 10, 'peta: salju tipis & untaian lampu kelap-kelip');
check((await noHScroll(A)) <= 1, 'peta 390 tanpa geser samping');
await home(C);
await C.p.goto(`${BASE}/?r=${++nav}#map`); await C.p.waitForSelector('svg.map'); await W(1500);
await shot(C, '02-peta-natal-1366');

/* ================= 2. Kado di Bawah Pohon: Taruh kado saat berkunjung ================= */
// Wulan menaruh kado lewat API (teman), Tirta lewat layar
const cKado = await C.ctx.request.post(BASE + '/api/kado', { data: { to: A.id, itemId: FOOD.id, message: 'Selamat Natal, Sekar!' } });
check(cKado.status() === 200, 'Wulan menaruh kado untuk Sekar');
await home(B);
await B.p.goto(`${BASE}/?r=${++nav}#friends`); await B.p.waitForSelector('.friend'); await W(800);
await B.p.click(`.friend:has-text("Sekar") .btn:has-text("Main bareng"), .friend:has-text("Sekar") .btn:has-text("Kunjungi")`);
await B.p.waitForSelector('.visit', { timeout: 15000 }); await W(2500);
check(await B.p.locator('.visit .kado').count() === 1, 'kartu kunjungan: tombol Taruh kado');
check(await B.p.locator('svg.room .kb-kelip').count() > 0, 'rumah teman: lampu kelap-kelip & cemara di pekarangan');
await shot(B, '03-kunjungan-tombol-taruh-kado-390');
await B.p.click('.visit .kado'); await B.p.waitForSelector('.sheet .kado', { timeout: 8000 }); await W(500);
check(await B.p.locator('.sheet:has-text("Taruh kado untuk Sekar")').count() === 1, 'lembar Taruh kado terbuka');
check(await B.p.locator('.sheet .btn:has-text("Bungkus")').count() >= 1, 'barang tas bisa dibungkus');
await B.p.fill('.sheet input[aria-label="Ucapan di kartu kado"]', 'Semoga suka, ya!');
await shot(B, '04-taruh-kado-pilih-390');
check((await noHScroll(B)) <= 1, 'lembar Taruh kado 390 tanpa geser samping');
await B.p.locator('.sheet .grid > *').filter({ hasText: FOOD.name }).locator('.btn:has-text("Bungkus")').first().click();
await W(1800);
await closeSheets(B); await W(600);
await shot(B, '05-taruh-kado-selesai-390');
const forA = await api(B, `/api/kado/for/${A.id}`);
check(forA.placed === 1 && forA.under === 2, `kado Tirta tercatat (placed ${forA.placed}, di bawah pohon ${forA.under})`);
check(await B.p.locator('.visit .kado.on').count() === 1, 'tombol berubah jadi Kado ✓');
// kedua kali: ditolak dengan pesan
await B.p.click('.visit .kado'); await W(700);
check(await B.p.locator('.sheet .kado').count() === 0, 'kado kedua untuk teman yang sama tidak membuka lembar');

/* ================= 3. Rumah: lampu, cemara & kado; kado terkunci ================= */
await home(A);
check(await A.p.locator('svg.room .kb-kelip').count() > 8, 'rumah: untaian lampu & lonceng di dinding, cemara hias di pekarangan');
check((await A.p.locator('.kadopill b').textContent())?.trim() === '2', 'pil Kado: 2 kado');
await shot(A, '06-rumah-lampu-kado-390');
// perkecil (gulir) supaya pekarangan terlihat: cemara hias & kado di samping rumah
await A.p.mouse.move(195, 560); await A.p.mouse.wheel(0, 900); await W(1200);
await shot(A, '07-rumah-pekarangan-pohon-kado-390');
// desktop: rumah Wulan dengan kado dari Tirta (seluruh pekarangan terlihat)
check((await B.ctx.request.post(BASE + '/api/kado', { data: { to: C.id, itemId: FOOD.id } })).status() === 200, 'Tirta menaruh kado untuk Wulan');
await home(C);
await shot(C, '07b-rumah-pohon-kado-1366');
// HUD & menu tidak tertutup
await home(A);
const hudA = await box(A, '.hud'), pillA = await box(A, '.kadopill'), evA = await box(A, 'button.event'), needsA = await box(A, '.needs');
check(pillA && !overlap(pillA, hudA) && !overlap(pillA, evA) && !overlap(pillA, needsA), 'pil Kado tidak menutupi HUD, label event, atau kebutuhan (390)');
check((await noHScroll(A)) <= 1, 'rumah 390 tanpa geser samping');
await A.p.click('.kadopill'); await A.p.waitForSelector('.sheet .hero', { timeout: 8000 }); await W(700);
check(await A.p.locator('.sheet .lock:has-text("Dibuka bersama")').count() === 1, 'kado terkunci sampai waktu buka');
check(await A.p.locator('.sheet .list .btn:has-text("Terkunci")').count() === 2, 'dua kado terkunci (isi rahasia)');
await shot(A, '08-kado-terkunci-390');
// buka lewat API sebelum waktunya: ditolak
const kList = await api(A, '/api/kado');
const early = await A.ctx.request.post(`${BASE}/api/kado/${kList.kado[0].id}/open`);
check(early.status() === 400, 'server menolak membuka kado sebelum waktunya');

/* ================= 4. Buka kado ================= */
check(await setSettings({ kado: { openAt: wib(Date.now() - 60_000) } }) === 200, 'waktu buka digeser ke sekarang');
await home(A);
await A.p.click('.kadopill'); await A.p.waitForSelector('.sheet .hero .ok', { timeout: 8000 }); await W(500);
await A.p.click('.sheet .hero .btn:has-text("Buka kado")');
await W(350);
check(await A.p.locator('.rv:not(.buka)').count() === 1, 'kado bergoyang dulu sebelum terbuka');
await shot(A, '09-buka-kado-goyang-390');
await A.p.waitForSelector('.rv.buka .got', { timeout: 5000 }); await W(900);
check((await A.p.locator('.rv .rt').textContent())?.includes(FOOD.name), `isi kado tampil: ${FOOD.name}`);
await shot(A, '10-buka-kado-isi-390');
await A.p.click('.rv .btn:has-text("Buka berikutnya")'); await A.p.waitForSelector('.rv.buka .got', { timeout: 5000 }); await W(600);
check(await A.p.locator('.rv .msg').count() === 1, 'ucapan di kartu kado tampil');
await A.p.click('.rv .btn:has-text("Asyik!")'); await W(500);
await shot(A, '11-kado-sudah-dibuka-390');
// gerak dikurangi: langsung terbuka, tanpa animasi
const aKado = await A.ctx.request.post(BASE + '/api/kado', { data: { to: D.id, itemId: FOOD.id } });
check(aKado.status() === 200, 'Sekar menaruh kado untuk Raka');
await home(D);
await D.p.click('.kadopill'); await D.p.waitForSelector('.sheet .hero .ok', { timeout: 8000 }); await W(400);
await D.p.click('.sheet .hero .btn:has-text("Buka kado")'); await W(250);
check(await D.p.locator('.rv.buka').count() === 1, 'gerak dikurangi: kado langsung terbuka');
const anims = await D.p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.rv, .rv-bg') && a.playState === 'running').length);
check(anims === 0, `gerak dikurangi: tanpa animasi pada momen buka kado (${anims})`);
await W(500); await shot(D, '12-buka-kado-gerak-dikurangi-320');
check((await noHScroll(D)) <= 1, 'buka kado 320 tanpa geser samping');
await D.p.click('.rv .btn:has-text("Asyik!")'); await W(300); await closeSheets(D);

/* ================= 5. Kalender Kado ================= */
await home(A);
check(await A.p.locator('button.event .kdot').count() === 1, 'pil event bertanda: kotak kalender hari ini belum dibuka');
await A.p.click('button.event'); await A.p.waitForSelector('.kal', { timeout: 8000 }); await W(800);
check(await A.p.locator('.kal .c button').count() === 1 && await A.p.locator('.kal .c.today.big').count() === 1, 'hanya kotak hari ini (ke-7, kotak besar) yang bisa diketuk');
check(await A.p.locator('.kal .c.missed').count() === 6, 'kotak yang terlewat tetap tertutup');
await shot(A, '13-kalender-390');
check((await noHScroll(A)) <= 1, 'kalender 390 tanpa geser samping');
await home(C);
await C.p.click('button.event'); await C.p.waitForSelector('.kal', { timeout: 8000 }); await W(800);
await shot(C, '14-kalender-1366');
await closeSheets(C);
const c0 = (await api(A, '/api/me')).wallet.coin;
await A.p.click('.kal .c.today button'); await A.p.waitForSelector('.kal .got', { timeout: 8000 }); await W(900);
const c1 = (await api(A, '/api/me')).wallet.coin;
check(c1 > c0, `kotak hari ini terbuka: +${c1 - c0} koin`);
check(await A.p.locator('.kal .got .ch').count() >= 3, 'hadiah kotak besar: koin, XP & barang');
await shot(A, '15-kalender-terbuka-390');
const again = await A.ctx.request.post(BASE + '/api/kalender/buka', { data: { box: 7 } });
check(again.status() === 400, 'kotak hari ini hanya sekali');
const other = await A.ctx.request.post(BASE + '/api/kalender/buka', { data: { box: 8 } });
check(other.status() === 400, 'kotak besok belum bisa dibuka');
// panel Event: Natal di Kampung
await A.p.locator('.sheet section:has(h3:text-is("Natal di Kampung")) header').evaluate((el) => el.scrollIntoView({ block: 'start' }));
await W(500);
check(await A.p.locator('.sheet:has-text("Natal di Kampung")').count() === 1 && await A.p.locator('.sheet:has-text("Syal Rajut Natal")').count() === 1, 'panel Event: Natal di Kampung & hadiah bertingkat');
await shot(A, '16-event-natal-390');
await closeSheets(A); await W(400);
check(await A.p.locator('button.event .kdot').count() === 0, 'tanda kalender hilang setelah dibuka');
await home(D);
await D.p.click('button.event'); await D.p.waitForSelector('.kal', { timeout: 8000 }); await W(700);
await shot(D, '17-kalender-320');
check((await noHScroll(D)) <= 1, 'kalender 320 tanpa geser samping');
await closeSheets(D);
// 320: pil kado & label event tidak menutupi HUD / kebutuhan
const hudD = await box(D, '.hud'), pillD = await box(D, '.kadopill'), evD = await box(D, 'button.event'), needsD = await box(D, '.needs');
check(pillD && !overlap(pillD, hudD) && !overlap(pillD, evD) && !overlap(pillD, needsD) && pillD.x + pillD.width <= 320, 'pil Kado di 320 tidak menutupi HUD, label event, kebutuhan');

/* ================= 6. Kunjungan di HP 320: lima tombol muat ================= */
await D.p.goto(`${BASE}/?r=${++nav}#friends`); await D.p.waitForSelector('.friend'); await W(600);
await D.p.click(`.friend:has-text("Sekar") .btn >> nth=0`);
await D.p.waitForSelector('.visit', { timeout: 15000 }); await W(2000);
const vis = await box(D, '.visit');
const btns = await D.p.locator('.visit .btn').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; }));
check(vis && vis.x >= 0 && vis.x + vis.width <= 320 && btns.every(([l, r]) => l >= 0 && r <= 320), `kartu kunjungan 320: ${btns.length} tombol muat di layar`);
check(!overlap(vis, await box(D, '.hud')), 'kartu kunjungan tidak menutupi HUD (320)');
check((await noHScroll(D)) <= 1, 'kunjungan 320 tanpa geser samping');
await shot(D, '18-kunjungan-320');

/* ================= 7. Alun-alun: cemara Natal ================= */
async function alun(pl) {
  await pl.p.goto(`${BASE}/?r=${++nav}#alun`); await pl.p.waitForSelector('.sbar, .fp', { timeout: 20000 }); await W(600);
  // kartu sekali "Mau punya teman baru?"
  if (await pl.p.locator('.fp').count()) { await pl.p.click('.fp .btn:has-text("Nanti")'); await W(400); }
  await pl.p.waitForSelector('.sbar', { timeout: 10000 }); await W(2000);
}
await alun(A);
check(await A.p.locator('svg.room .furn .kb-kelip').count() > 10, 'alun-alun: pohon cemara hias berbintang menggantikan air mancur');
await shot(A, '19-alun-cemara-390');
await A.p.click('.cambtn'); await W(1500);
await shot(A, '19b-alun-seluruh-390');
await A.p.click('.cambtn'); await W(800);
await alun(C);
await shot(C, '20-alun-cemara-1366');
check(await A.p.locator('.sbar .pop .btn:has-text("Jagung")').count() === 0, 'jagung bakar belum ada saat Natal');

/* ================= 8. Malam Tahun Baru: terompet, jagung, hitung mundur ================= */
const T1 = Date.now();
check(await putEvent('natal-2026', T1 - 3 * 86_400_000, T1 - 3_600_000) === 200, 'event Natal selesai');
check(await putEvent('tahunbaru-2026', T1 - 3_600_000, T1 + 2 * 86_400_000) === 200, 'event Tahun Baru berjalan sekarang');
// detik pergantian: menit penuh ≥ 100 detik lagi (pengaturan berformat jam:menit)
const AT = Math.ceil((T1 + 100_000) / 60_000) * 60_000;
check(await setSettings({ hitungMundur: { on: true, at: wib(AT), beforeMin: 5, afterMin: 5, tahun: 2027 } }) === 200, `hitung mundur diatur ke ${wib(AT)} WIB`);
for (const pl of [A, C, D, B]) await alun(pl);
await A.p.waitForSelector('.hm', { timeout: 15000 }); await W(600);
check((await A.p.locator('.hm .t').textContent())?.includes('2027'), 'kartu Hitung Mundur 2027 tampil');
check((await A.p.locator('.sbar .ev').textContent())?.includes('Hitung mundur 2027'), 'bar alun-alun: kabar hitung mundur');
await shot(A, '21-hitung-mundur-390');
await shot(C, '22-hitung-mundur-1366');
await shot(D, '23-hitung-mundur-320');
for (const [pl, w] of [[A, 390], [D, 320]]) {
  const hm = await box(pl, '.hm');
  const jp = await box(pl, '.jbtn'), jpBaru = await box(pl, '.jbtn em');
  check(hm && !overlap(hm, await box(pl, '.hud')) && !overlap(hm, await box(pl, '.sbar')) && !overlap(hm, await box(pl, '.roombar')) && !(jp && overlap(hm, jp)) && !(jpBaru && overlap(hm, jpBaru)) && hm.x >= 0 && hm.x + hm.width <= w, `kartu hitung mundur tidak menutupi HUD, bar alun-alun, tombol kamera & Jepret (${w})`);
  check((await noHScroll(pl)) <= 1, `alun-alun ${w} tanpa geser samping`);
}
// tiup terompet
await A.p.click('.sbar .ev .mini:has-text("Tiup terompet")');
await W(700);
check(await A.p.locator('svg.room .kb-tiup').count() >= 1, 'pet meniup terompet kertas');
await shot(A, '24-tiup-terompet-390');
let heard = false;
for (let i = 0; i < 12 && !heard; i++) { heard = (await C.p.locator('text=Tet-teret-teret!').count()) > 0; if (!heard) await W(300); }
check(heard, 'pemain lain melihat gelembung "Tet-teret-teret!"');
await W(3500);
// jagung bakar
await A.p.click('.sbar .btn:has-text("Main")'); await W(400);
const jg = A.p.locator('.sbar .pop .btn:has-text("Jajan Jagung Bakar")');
check(await jg.count() === 1, 'daftar Main: Jajan Jagung Bakar (12 koin)');
const k0 = (await api(A, '/api/me')).wallet.coin;
await jg.click();
let k1 = k0;
for (let i = 0; i < 30 && k1 === k0; i++) { await W(500); k1 = (await api(A, '/api/me')).wallet.coin; }
check(k1 === k0 - 12, `jajan jagung bakar: −12 koin (${k0} → ${k1})`);
await W(1200);
await shot(A, '25-jagung-bakar-390');
// Tirta pulang sebelum pergantian tahun (tidak jadi saksi)
await B.p.goto(`${BASE}/?r=${++nav}`); await W(1000);
// 10 detik terakhir
const left = AT - Date.now();
if (left > 9000) await W(left - 8000);
await A.p.waitForSelector('.hm.akhir', { timeout: 15000 }).catch(() => {});
check(await A.p.locator('.hm.akhir').count() === 1, '10 detik terakhir: angka besar');
await shot(A, '26-hitung-10-detik-390');
// pergantian tahun: kembang api besar
await A.p.waitForSelector('.fwk.big', { timeout: 20000 }); await W(1300);
check(await A.p.locator('.fwk.big .fwb').count() === 8, 'kembang api besar menyala');
check((await A.p.locator('.hm.pesta .ucap').textContent())?.includes('Selamat Tahun Baru 2027'), 'ucapan Selamat Tahun Baru 2027!');
await shot(A, '27-kembang-api-390');
await shot(C, '28-kembang-api-1366');
await shot(D, '29-kembang-api-320-gerak-dikurangi');
const fwRun = await D.p.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.closest?.('.fwk') && a.playState === 'running').length);
check(fwRun === 0, `gerak dikurangi: kembang api diam (${fwRun} animasi)`);
// saksi: dicatat server tepat pukul 00.00, kabar muncul setelah sinkron
await A.p.waitForSelector('.hm.pesta small:has-text("saksi kembang api")', { timeout: 15000 }).catch(() => {});
check(await A.p.locator('.hm.pesta small:has-text("Lencana Saksi Kembang Api 2027")').count() === 1, 'kabar lencana saksi di kartu');
await shot(A, '30-saksi-kembang-api-390');
const badge = async (pl) => ((await api(pl, '/api/quests')).badges ?? []).find((q) => q.id === 'b-saksi-2027');
const qa = await badge(A), qb = await badge(B), qc = await badge(C);
check(!!qa?.done && !!qc?.done, 'lencana Saksi Kembang Api 2027: Sekar & Wulan (hadir)');
check(!!qb && !qb.done, 'Tirta (pulang sebelum pukul 00.00) tidak dapat lencana');

/* ================= 9. panel Event: Malam Tahun Baru ================= */
await home(A);
await A.p.click('button.event'); await W(1200);
await A.p.locator('.sheet section:has(h3:text-is("Malam Tahun Baru")) header').evaluate((el) => el.scrollIntoView({ block: 'start' }));
await W(500);
check(await A.p.locator('.sheet:has-text("Malam Tahun Baru")').count() === 1 && await A.p.locator('.sheet:has-text("Terompet Kertas")').count() === 1, 'panel Event: Malam Tahun Baru dengan hadiah Terompet Kertas');
check(await A.p.locator('.sheet .kal').count() === 1, 'Kalender Kado tetap tampil di panel Event');
await shot(A, '31-event-tahunbaru-390');
await closeSheets(A);

/* ================= 10. admin ================= */
const AD = await b.newContext({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 2 });
await AD.request.post(BASE + '/api/admin/login', { data: ADMIN });
const ap = await AD.newPage();
ap.on('pageerror', (e) => errors.push('admin: ' + e.message));
await ap.goto(`${BASE}/admin/#/settings`); await ap.waitForSelector('#sec-kado', { timeout: 15000 }); await W(800);
await ap.fill('input[aria-label="Cari pengaturan"]', 'kado'); await W(600);
await ap.evaluate(() => document.getElementById('sec-kado')?.scrollIntoView({ block: 'start' })); await W(500);
check(await ap.locator('#sec-kado input[type=text]').count() === 3, 'admin: tanggal kado berupa kotak teks (from, until, openAt)');
await ap.screenshot({ path: `${OUT}/32-admin-pengaturan-kado.png` });
await ap.fill('input[aria-label="Cari pengaturan"]', 'kalender'); await W(600);
await ap.evaluate(() => document.getElementById('sec-kalender')?.scrollIntoView({ block: 'start' })); await W(500);
check(await ap.locator('#sec-kalender table.ntab tbody tr').count() === 12, 'admin: hadiah Kalender Kado sebagai tabel 12 kotak');
await ap.screenshot({ path: `${OUT}/33-admin-pengaturan-kalender.png` });
await ap.fill('input[aria-label="Cari pengaturan"]', 'hitung mundur'); await W(600);
await ap.evaluate(() => document.getElementById('sec-hitungMundur')?.scrollIntoView({ block: 'start' })); await W(500);
await ap.screenshot({ path: `${OUT}/34-admin-pengaturan-hitung-mundur.png` });
// ubah batas kado per hari lewat layar
await ap.fill('input[aria-label="Cari pengaturan"]', ''); await W(300);
await ap.locator('#sec-kado .f:has-text("per day") input, #sec-kado .f:has-text("Per day") input, #sec-kado .f:has-text("perDay") input').first().fill('4').catch(() => {});
await W(300);
if (await ap.locator('.savebar').count()) {
  await ap.click('.savebar .btn.primary'); await W(400);
  await ap.click('.modal .btn.primary, .modal button:has-text("Simpan")'); await W(1200);
}
const sNow = (await (await adm.get('/api/admin/settings')).json()).value;
check(sNow.kado.perDay === 4, `admin: batas kado per hari disimpan lewat layar (${sNow.kado.perDay})`);
// tanggal tidak valid ditolak
const badPut = await adm.put('/api/admin/settings', { data: { value: { ...sNow, kado: { ...sNow.kado, openAt: '31-12-2026' } } } });
check(badPut.status() === 400, 'admin: tanggal kado tidak valid ditolak');
await ap.goto(`${BASE}/admin/#/events`); await W(1500);
check(await ap.locator('text=Natal di Kampung').count() >= 1 && await ap.locator('text=Malam Tahun Baru').count() >= 1, 'admin: daftar event memuat Natal & Tahun Baru');
await ap.screenshot({ path: `${OUT}/35-admin-event-daftar.png` });
await ap.locator('tr:has-text("Natal di Kampung"), .card.lv:has-text("Natal di Kampung")').first().click(); await W(1200);
check(await ap.locator('.drawer .map svg .kb-salju').count() === 3, 'admin: pratinjau peta event Natal bersalju');
await ap.screenshot({ path: `${OUT}/36-admin-event-natal.png` });
const AM = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, storageState: await AD.storageState() });
const amp = await AM.newPage();
await amp.goto(`${BASE}/admin/#/settings`); await amp.waitForSelector('#sec-kado', { timeout: 15000 }); await W(800);
await amp.fill('input[aria-label="Cari pengaturan"]', 'kado'); await W(500);
await amp.evaluate(() => document.getElementById('sec-kado')?.scrollIntoView({ block: 'start' })); await W(400);
check(await amp.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1, 'admin pengaturan di HP tanpa geser samping');
await amp.screenshot({ path: `${OUT}/37-admin-pengaturan-kado-hp.png` });

} catch (e) { console.log(`GAGAL berhenti: ${e.message}`); fails.push(`berhenti: ${e.message}`); }

/* ================= selesai: kembalikan tanggal & pengaturan ================= */
const e1 = ev0['natal-2026'], e2 = ev0['tahunbaru-2026'];
check(await putEvent('natal-2026', Date.parse(e1.starts_at), Date.parse(e1.ends_at), true) === 200 && await putEvent('tahunbaru-2026', Date.parse(e2.starts_at), Date.parse(e2.ends_at), true) === 200, 'tanggal event dikembalikan');
check((await adm.put('/api/admin/settings', { data: { value: settings0 } })).status() === 200, 'pengaturan dikembalikan');
console.log(errors.length ? 'ERROR:\n' + errors.join('\n') : 'tanpa error halaman/server');
check(!errors.length, 'tanpa error halaman & tanpa 5xx');
await b.close();
console.log(`\n${fails.length ? `${fails.length} GAGAL` : 'SEMUA OK'}`);
if (fails.length || errors.length) process.exit(1);
