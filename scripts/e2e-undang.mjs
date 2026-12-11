// Uji Ajak Teman Baru & Promo Mutiara: teman baru datang lewat link ?undang= (hadiah sambutan 150 koin + Topi Pesta Emas),
// kartu "Ajak Teman Baru" di menu Teman (menunggu → dapat hadiah +5 Mutiara), teks ajakan WhatsApp, promo diskon di
// Toko Mutiara (spanduk, harga coret, beli dengan harga promo, lencana -% di peta), di HP 390 & 320, dan halaman admin
// Ajak Teman & Promo Mutiara. Pengaturan admin dikembalikan seperti semula di akhir.
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: npm run test:e2e:undang
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = process.env.BASE_URL ?? 'http://localhost:8787', OUT = process.env.SHOTS ?? 'test-results/e2e-undang';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };
const b = await chromium.launch();
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const SMALL = { viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).status() === 200, 'admin masuk lewat API');
const settings0 = (await (await adm.get('/api/admin/settings')).json()).value;
async function setGame(patch) {
  const v = (await (await adm.get('/api/admin/settings')).json()).value;
  const r = await adm.put('/api/admin/settings', { data: { value: { ...v, ...patch } } });
  if (r.status() !== 200) console.log(await r.text());
  await W(300);
  return r.status();
}
const iso = (t) => new Date(t).toISOString();
const now = Date.now();
const PROMO = { id: 'uji-e2e', name: 'Diskon Uji', from: iso(now - 3_600_000), to: iso(now + 6 * 3_600_000), pct: 20, scope: 'semua' };

async function mk(name, opts, { pet = true } = {}) {
  const ctx = await b.newContext(opts);
  await ctx.addInitScript(() => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); } catch {} });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(name + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(`${name} console: ${m.text()}`); });
  p.on('response', (r) => { if (r.url().includes('/api/') && r.status() >= 500) errors.push(`${name} ${r.status()} ${r.url()}`); });
  const pl = { ctx, p, name };
  if (pet) {
    await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
    const st = await (await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kucing', ownerName: name } })).json();
    await ctx.request.post(BASE + '/api/daily', { data: {} });
    pl.id = st.state.user.id; pl.code = st.state.user.friend_code;
  }
  return pl;
}
const me = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click().catch(() => {}); await W(300); } } };
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const shot = (pl, n) => pl.p.screenshot({ path: `${OUT}/${n}.png` });

try {
  /* ---------------- program berjalan (mulai kemarin) + promo 20% ---------------- */
  const U = { ...settings0.undang, on: true, from: iso(now - 86_400_000), to: iso(now + 5 * 86_400_000), minLevel: 3, minDays: 2 };
  check((await setGame({ undang: U, promo: { on: true, list: [PROMO] } })) === 200, 'admin: Ajak Teman berjalan & promo 20% dijadwalkan');

  const A = await mk('Pengajak', PHONE);
  // teman baru lewat link undangan (layar pertama → buat pet)
  const N = await mk('Kawan', PHONE, { pet: false });
  await N.p.goto(`${BASE}/?undang=${A.code}`);
  await N.p.waitForSelector('text=Main sekarang', { timeout: 20000 });
  await N.p.click('text=Main sekarang');
  await N.p.fill('#pet-name', 'Kawan');
  await N.p.click('text=Mulai main');
  await N.p.waitForSelector('.toast:has-text("Hadiah sambutan")', { timeout: 15000 }).catch(() => {});
  const t = (await N.p.locator('.toast').allInnerTexts().catch(() => [])).join(' | ');
  check(/Hadiah sambutan: \+150 koin & Topi Pesta Emas/.test(t), `teman baru: toast hadiah sambutan (${t.slice(0, 120)})`);
  await shot(N, '01-teman-baru-sambutan');
  const nm = await me(N);
  check(nm.inventory?.['topi-tahunbaru'] === 1, 'teman baru: Topi Pesta Emas di Tas');
  check(nm.friendsCount === 1, 'teman baru: langsung berteman dengan pengundang');

  /* ---------------- menu Teman pengundang: kartu Ajak Teman Baru ---------------- */
  await A.p.goto(`${BASE}/?r=f#friends`);
  await A.p.waitForSelector('.undang .udlist li', { timeout: 20000 }); await W(600);
  const card = await A.p.evaluate(() => ({
    rule: document.querySelector('.udrule')?.textContent ?? '', sum: document.querySelector('.udsum')?.textContent ?? '',
    rows: [...document.querySelectorAll('.udlist li')].map((li) => ({ name: li.querySelector('b')?.textContent, st: li.querySelector('.udst')?.textContent, info: li.querySelector('.info span')?.textContent ?? '' })),
  }));
  check(/\+5 Mutiara/.test(card.rule) && /150 koin \+ Topi Pesta Emas/.test(card.rule), `kartu: aturan +5 Mutiara & hadiah teman (${card.rule.slice(0, 90)}…)`);
  check(card.rows.length === 1 && card.rows[0].name === 'Kawan' && card.rows[0].st === 'Menunggu', `kartu: Kawan menunggu (${JSON.stringify(card.rows)})`);
  check(/Lv 1\/3 · main 1\/2 hari/.test(card.rows[0]?.info ?? ''), 'kartu: progres syarat Lv & hari main');
  check(/0\/10/.test(card.sum), 'kartu: 0/10 teman berhadiah');
  const wa = await A.p.locator('a.wa').getAttribute('href');
  check(decodeURIComponent(wa ?? '').includes('kamu langsung dapat 150 koin + Topi Pesta Emas'), 'teks ajakan WhatsApp menyebut hadiah sambutan');
  check((await noHScroll(A.p)) <= 0, 'HP 390: menu Teman tanpa geser samping');
  await A.p.locator('.undang').scrollIntoViewIfNeeded();
  await shot(A, '02-kartu-menunggu-390');

  // syarat dipenuhi (admin turunkan syarat untuk uji) → dibayar saat menu dibuka
  const pearl0 = (await me(A)).wallet.pearl;
  await setGame({ undang: { ...U, minLevel: 1, minDays: 1 } });
  await A.p.goto(`${BASE}/?r=g#friends`);
  await A.p.waitForSelector('.undang .udst', { timeout: 20000 }); await W(600);
  check((await A.p.locator('.udlist .udst').first().textContent()) === 'Dapat hadiah', 'kartu: Kawan → Dapat hadiah');
  check(/1\/10/.test(await A.p.locator('.udsum').textContent()) && /\+5/.test(await A.p.locator('.udsum').textContent()), 'kartu: 1/10 teman · +5 Mutiara');
  check((await me(A)).wallet.pearl === pearl0 + 5, 'pengundang: +5 Mutiara masuk dompet');
  await A.p.locator('.undang').scrollIntoViewIfNeeded();
  await shot(A, '03-kartu-dibayar-390');
  const notif = await (await A.ctx.request.get(BASE + '/api/notifications')).json();
  const titles = (notif.items ?? []).map((x) => x.title);
  check(titles.includes('+5 Mutiara dari Ajak Teman') && titles.includes('Teman barumu bergabung!'), 'pengundang: dua notifikasi (bergabung & hadiah)');

  // HP 320
  const S = await mk('Kecil', SMALL);
  const S2 = await mk('Kecil2', SMALL);
  await S2.ctx.request.post(BASE + '/api/friends', { data: { code: S.code } });
  await S.p.goto(`${BASE}/?r=s#friends`);
  await S.p.waitForSelector('.undang .udlist li', { timeout: 20000 }); await W(600);
  check((await noHScroll(S.p)) <= 0, 'HP 320: menu Teman tanpa geser samping');
  const over = await S.p.evaluate(() => [...document.querySelectorAll('.undang, .undang *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length);
  check(over === 0, 'HP 320: isi kartu Ajak Teman tidak keluar layar');
  await S.p.locator('.undang').scrollIntoViewIfNeeded();
  await shot(S, '04-kartu-320');
  // teman baru sendiri: "bergabung lewat undangan"
  await S2.p.goto(`${BASE}/?r=s2#friends`);
  await S2.p.waitForSelector('.undang', { timeout: 20000 }); await W(500);
  check(/bergabung lewat undangan Kecil/.test(await S2.p.locator('.undang').textContent()), 'teman baru melihat siapa pengundangnya');

  /* ---------------- Toko Mutiara: promo 20% ---------------- */
  await adm.post(`/api/admin/players/${A.id}/wallet`, { data: { currency: 'pearl', delta: 60, reason: 'uji promo' } });
  await A.p.goto(`${BASE}/?r=m#map`); await A.p.waitForSelector('.loc[data-loc="mutiara"]', { timeout: 20000 }); await W(800); await closeSheets(A.p);
  check((await A.p.locator('.pbaru .bt', { hasText: '-20%' }).count()) === 1, 'peta: lencana -20% di Toko Mutiara');
  await shot(A, '05-peta-lencana');
  await A.p.locator('.loc[data-loc="mutiara"]').dispatchEvent('click');
  await A.p.waitForSelector('.promoban', { timeout: 20000 }); await W(500);
  const ban = await A.p.locator('.promoban').textContent();
  check(/-20%/.test(ban) && /Diskon Uji/.test(ban) && /kecuali Edisi Spesial/.test(ban) && /Sisa \d+ jam/.test(ban), `toko: spanduk promo (${ban.replace(/\s+/g, ' ').trim()})`);
  // toko bisa terbuka di tab Edisi Spesial bila ada barang Edisi baru: pilih Semua dulu
  await A.p.locator('.tabbar button[role="tab"]', { hasText: /^Semua$/ }).first().click(); await W(500);
  // kartu barang Mutiara biasa: harga coret
  const cards = await A.p.evaluate(() => [...document.querySelectorAll('.grid > *')].map((c) => {
    const btn = [...c.querySelectorAll('.acts .btn')].find((x) => x.querySelector('s.was'));
    return btn ? { name: c.querySelector('.name')?.textContent?.trim(), now: Number(btn.textContent.replace(btn.querySelector('s.was').textContent, '').replace(/\D/g, '')), was: Number(btn.querySelector('s.was').textContent.replace(/\D/g, '')), tag: c.querySelector('.pcut')?.textContent ?? '' } : null;
  }).filter(Boolean));
  check(cards.length > 3 && cards.every((c) => c.now === Math.max(1, Math.round(c.was * 0.8)) && /Diskon 20%/.test(c.tag)), `toko: ${cards.length} kartu dengan harga coret 20% & label`);
  await shot(A, '06-toko-promo-390');
  check((await noHScroll(A.p)) <= 0, 'HP 390: Toko Mutiara tanpa geser samping');
  // beli satu barang dengan harga promo
  const target = cards[0];
  const before = (await me(A)).wallet.pearl;
  const btn = A.p.locator('.grid > *').filter({ has: A.p.locator('s.was') }).first().locator('.acts .btn').filter({ has: A.p.locator('s.was') });
  const h = await btn.elementHandle(); // tombol berubah jadi "Yakin?" (tanpa harga coret) setelah ketukan pertama
  await h.click(); await W(300); await h.click();
  check(!!(await A.p.waitForSelector('.toast.show:has-text("masuk Tas")', { timeout: 5000 }).catch(() => null)), `beli ${target.name}: toast masuk Tas`);
  await W(800);
  const after = (await me(A)).wallet.pearl;
  check(before - after === target.now, `beli ${target.name}: Mutiara berkurang ${before - after} = harga promo ${target.now} (asli ${target.was})`);
  // tab Set: harga paket & catatan tidak ditumpuk
  await A.p.click('.tabbar button:has-text("Set")'); await W(500);
  check(/tidak ditumpuk/.test(await A.p.locator('p.hint').first().textContent()), 'tab Set: catatan diskon paket & promo tidak ditumpuk');
  await shot(A, '07-toko-set-390');

  // HP 320: Toko Mutiara
  await S.p.goto(`${BASE}/?r=m2#map`); await S.p.waitForSelector('.loc[data-loc="mutiara"]', { timeout: 20000 }); await W(800); await closeSheets(S.p);
  await S.p.locator('.loc[data-loc="mutiara"]').dispatchEvent('click');
  await S.p.waitForSelector('.promoban', { timeout: 20000 }); await W(500);
  check((await noHScroll(S.p)) <= 0, 'HP 320: Toko Mutiara tanpa geser samping');
  await shot(S, '08-toko-promo-320');

  /* ---------------- admin: Ajak Teman & Promo Mutiara ---------------- */
  const D = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const dp = await D.newPage();
  dp.on('pageerror', (e) => errors.push('admin: ' + e.message));
  await dp.goto(BASE + '/admin/'); await dp.waitForSelector('input[type=email]');
  await dp.fill('input[type=email]', ADMIN.email); await dp.fill('input[type=password]', ADMIN.password);
  await dp.click('button[type=submit], button:has-text("Masuk")');
  await dp.waitForSelector('nav[aria-label="Menu admin"]', { timeout: 10000 });
  await dp.goto(`${BASE}/admin/#/undang`); await W(1500);
  const txt = await dp.locator('main, .main, body').first().textContent();
  check(/Ajak Teman/.test(txt) && /Kawan/.test(txt) && /Pengajak/.test(txt) && /Dibayar/.test(txt), 'admin Ajak Teman: baris Kawan ← Pengajak berstatus Dibayar');
  await dp.screenshot({ path: `${OUT}/09-admin-ajak-teman.png` });
  await dp.goto(`${BASE}/admin/#/promo`); await W(1500);
  check(/Diskon Uji/.test(await dp.locator('table').textContent()) && (await dp.locator('table .chip', { hasText: 'Berjalan' }).count()) === 1, 'admin Promo Mutiara: promo uji berjalan');
  await dp.screenshot({ path: `${OUT}/10-admin-promo.png` });
  // tambah promo lewat laci
  await dp.click('button:has-text("Tambah promo")'); await W(500);
  await dp.fill('.drawer input[placeholder="mis. Diskon Akhir Tahun"]', 'Flash Uji');
  await dp.selectOption('.drawer select', 'set');
  await W(400);
  check((await dp.locator('.drawer .pv li').count()) > 0, 'admin: pratinjau harga barang set');
  await dp.screenshot({ path: `${OUT}/11-admin-promo-baru.png` });
  await dp.click('.drawer button:has-text("Simpan promo")'); await W(1500);
  check(/Flash Uji/.test(await dp.locator('table').textContent()), 'admin: promo baru tersimpan di jadwal');
  const saved = (await (await adm.get('/api/admin/settings')).json()).value.promo.list;
  check(saved.some((p) => p.id === 'flash-uji' && p.scope === 'set' && p.pct === 20), 'admin: promo baru tersimpan di pengaturan (ID dari nama)');
  // HP admin
  const M = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mp = await M.newPage();
  await mp.goto(BASE + '/admin/'); await mp.waitForSelector('input[type=email]');
  await mp.fill('input[type=email]', ADMIN.email); await mp.fill('input[type=password]', ADMIN.password);
  await mp.click('button[type=submit], button:has-text("Masuk")'); await mp.waitForSelector('nav[aria-label="Menu admin"]', { timeout: 10000 }).catch(() => {});
  for (const k of ['undang', 'promo']) {
    await mp.goto(`${BASE}/admin/#/${k}`); await W(1200);
    check((await noHScroll(mp)) <= 0, `admin HP 390 #/${k}: tanpa geser samping halaman`);
    await mp.screenshot({ path: `${OUT}/12-admin-hp-${k}.png` });
  }
} catch (e) {
  fails.push('pengecualian: ' + (e?.stack ?? e));
  console.log(e);
} finally {
  const r = await adm.put('/api/admin/settings', { data: { value: { ...(await (await adm.get('/api/admin/settings')).json()).value, undang: settings0.undang, promo: settings0.promo } } });
  check(r.status() === 200, 'pengaturan Ajak Teman & promo dikembalikan');
  await b.close();
}
check(errors.length === 0, `tanpa galat halaman/server (${errors.slice(0, 5).join(' | ')})`);
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSEMUA OK');
process.exit(fails.length ? 1 : 0);
