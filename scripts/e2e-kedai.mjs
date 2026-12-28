// Uji Dapur & Kedai-ku (paket konten 32) di HP 390, HP 320 & desktop 1366:
// pet di bawah level buka belum melihat pil Kedai dan panelnya menjelaskan syaratnya; pil Kedai di rumah; Dapur (resep
// terbuka & terkunci, bahan kurang → tombol mati, masak beberapa porsi lewat tombol +); isi rak lewat pilihan masakan,
// Tambah & Tarik; pembeli datang (jeda dipendekkan lewat admin, lalu dikembalikan) → Ambil uang laci menambah koin;
// Buku Resep; gerobak di pekarangan bisa diketuk; teman berkunjung → tombol Jajan → masakan masuk Tas tamu & pemilik
// dikabari; tanpa error halaman / 5xx / gulir mendatar.
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 npm run test:e2e:kedai
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-kedai';
const ADMIN = { email: process.env.ADMIN_EMAIL ?? 'owner@bupi.test', password: process.env.ADMIN_PASSWORD ?? 'rahasia-sekali-123' };
const DSF = Number(process.env.DSF ?? 2);
mkdirSync(OUT, { recursive: true });
const W = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [], errors = [];
const check = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'GAGAL'} ${msg}`); if (!ok) fails.push(msg); };

const adm = await request.newContext({ baseURL: BASE });
check((await adm.post('/api/admin/login', { data: ADMIN })).ok(), 'admin masuk');
const cat = await (await adm.get('/api/catalog')).json();
const byId = Object.fromEntries(cat.items.map((i) => [i.id, i]));
const dishes = cat.items.filter((i) => i.kind === 'food' && i.data?.resep);
check(dishes.length >= 22 && ['bahan-beras', 'bahan-telur', 'bahan-tepung', 'bahan-santan', 'bahan-gula-aren', 'bahan-bumbu'].every((id) => byId[id]?.shop === 'pasar'), `katalog: ${dishes.length} masakan beresep & 6 bahan dasar di Pasar`);
const ORIG = (await (await adm.get('/api/admin/settings')).json()).value;
const K0 = ORIG.kedai ?? cat.settings?.kedai;
check(!!K0 && K0.on !== false, 'pengaturan kedai ada & menyala');
const setKedai = async (patch) => (await adm.put('/api/admin/settings', { data: { value: { ...ORIG, kedai: { ...K0, ...patch } } } })).ok();

const b = await chromium.launch();
async function mk(name, vp, grant = {}) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  // (kb-kerja-ajak: ajakan sekali "cari kerja sambilan" tidak ikut muncul di tengah uji)
  await ctx.addInitScript(() => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-kerja-ajak', '1'); localStorage.setItem('kb-news-seen', JSON.stringify([...Array(2000).keys()])); } catch {} });
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  const st = await (await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kelinci' } })).json();
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  for (const [id, qty] of Object.entries(grant)) await adm.post(`/api/admin/players/${st.state.user.id}/items`, { data: { itemId: id, qty } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${String(e).slice(0, 200)}`));
  p.on('response', (r) => { if (r.status() >= 500) errors.push(`${name}: ${r.status()} ${r.url()}`); });
  return { ctx, p, id: st.state.user.id, code: st.state.user.friend_code, name };
}
const me = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click(); await W(300); } } };
const home = async (pl) => { await pl.p.goto(`${BASE}/?r=${Math.random().toString(36).slice(2, 7)}`); await pl.p.waitForSelector('svg.room', { timeout: 30000 }); await W(1400); await closeSheets(pl.p); };
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.sheet .body *')].every((e) => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= -1 && r.right <= innerWidth + 1); }));
const shot = (pl, n) => pl.p.screenshot({ path: `${OUT}/${n}.png` });
const toastText = async (p, re, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const t = await p.locator('.toast').allInnerTexts().catch(() => []); const hit = t.find((x) => re.test(x)); if (hit) return hit; await W(150); } return ''; };

try {
  /* ---------- 1. belum cukup level: tanpa pil, panel menjelaskan syaratnya ---------- */
  const lv = Number(K0.minLevel ?? 3);
  if (lv > 1) {
    const L = await mk('Pemula', [390, 844]);
    await home(L);
    check((await L.p.locator('.kadopill.kedai').count()) === 0, `Lv 1: pil Kedai belum tampil (buka di Lv ${lv})`);
    await L.p.goto(`${BASE}/#kedai`); await L.p.waitForSelector('.sheet', { timeout: 20000 }); await W(700);
    const txt = await L.p.locator('.sheet .body').innerText();
    check(new RegExp(`Lv ${lv}`).test(txt) && !/Memuat/.test(txt), `tautan /#kedai di Lv 1: panel menjelaskan syarat ("${txt.replace(/\n/g, ' ').slice(0, 70)}…")`);
    await shot(L, '00-terkunci-390');
    await L.ctx.close();
  }
  // selama uji: kedai terbuka untuk pet baru & pembeli datang tiap menit
  check(await setKedai({ minLevel: 1, intervalMin: 1 }), 'admin: kedai dibuka untuk Lv 1 & jeda pembeli 1 menit (sementara)');

  const BAHAN = { kangkung: 12, 'bahan-bumbu': 6, jagung: 4, tomat: 4, 'bahan-telur': 4 };
  for (const vp of [[390, 844], [320, 640], [1366, 768]]) {
    const tag = String(vp[0]);
    const A = await mk('Koki' + tag, vp);
    const p = A.p;
    await home(A);
    /* ---------- 2. pil Kedai & panel kosong ---------- */
    const pill = p.locator('.kadopill.kedai');
    check((await pill.count()) === 1 && /BARU/.test(await pill.innerText()), `${tag}: pil Kedai tampil berlabel BARU`);
    const pr = await pill.boundingBox();
    check(!!pr && pr.x >= 0 && pr.x + pr.width <= vp[0] + 1, `${tag}: pil Kedai di dalam layar`);
    await shot(A, `01-rumah-${tag}`);
    await pill.click(); await p.waitForSelector('.sheet .seg', { timeout: 15000 }); await W(500);
    check((await p.locator('.sheet .rak .slot.kosong').count()) === 3 && /Laci masih kosong/.test(await p.locator('.sheet .laci').innerText()) && (await p.locator('.sheet .laci').isDisabled()), `${tag}: 3 rak kosong, laci kosong & tombolnya mati`);
    check(/Gerobak Dorong/.test(await p.locator('.sheet .kepala').innerText()) && (await p.locator('.sheet .kepala .g svg').count()) === 1, `${tag}: kepala kedai (Gerobak Dorong, gambar gerobak)`);
    await shot(A, `02-kedai-kosong-${tag}`);
    /* ---------- 3. Dapur: terbuka / terkunci, bahan kurang ---------- */
    await p.locator('.sheet .seg button', { hasText: 'Dapur' }).click(); await W(400);
    // resep rahasia (Pesanan Warga) tidak tampil di Dapur sebelum diajarkan pemiliknya; di Buku Resep tersamar "???"
    const biasa = dishes.filter((d) => !d.data.resep.rahasia), rhs = dishes.length - biasa.length;
    const open1 = biasa.filter((d) => (d.data.resep.lv ?? 1) <= 1).length;
    check((await p.locator('.sheet .resep .r:not(.kunci)').count()) === open1 && (await p.locator('.sheet .resep .r.kunci').count()) === biasa.length - open1, `${tag}: ${open1} resep terbuka, ${biasa.length - open1} terkunci (${rhs} resep rahasia tidak tampil)`);
    check((await p.locator('.sheet .resep .r:not(.kunci) .go .btn:disabled').count()) === open1, `${tag}: tanpa bahan semua tombol Masak mati`);
    check(/Pasar Pagi/.test(await p.locator('.sheet .body').innerText()), `${tag}: tawaran beli bahan di Pasar Pagi`);
    // bahan datang (diberi admin) → muat ulang
    for (const [id, qty] of Object.entries(BAHAN)) await adm.post(`/api/admin/players/${A.id}/items`, { data: { itemId: id, qty } });
    await home(A);
    await p.locator('.kadopill.kedai').click(); await p.waitForSelector('.sheet .seg'); await W(400);
    check(!/BARU/.test(await p.locator('.kadopill.kedai').innerText().catch(() => '')), `${tag}: label BARU hilang setelah kedai dibuka`);
    await p.locator('.sheet .seg button', { hasText: 'Dapur' }).click(); await W(400);
    const row = (nm) => p.locator('.sheet .resep .r', { hasText: nm }).first();
    const tumis = row('Tumis Kangkung');
    check(/3× Seikat Kangkung/.test(await tumis.innerText()) && (await tumis.locator('.b.kurang').count()) === 0, `${tag}: bahan Tumis Kangkung cukup (3× Seikat Kangkung, 1× Bumbu Dapur)`);
    await shot(A, `03-dapur-${tag}`);
    // masak 3 porsi lewat tombol +
    await tumis.locator('.stp button').last().click(); await W(120); await tumis.locator('.stp button').last().click(); await W(200);
    check(/9× Seikat Kangkung/.test(await tumis.innerText()) && (await tumis.locator('.stp b').innerText()) === '3', `${tag}: tombol + menaikkan porsi & kebutuhan bahan (3 porsi = 9 kangkung)`);
    await tumis.locator('.go .btn').click();
    check(/Tumis Kangkung/.test(await toastText(p, /Tumis Kangkung/)), `${tag}: toast masakan matang`);
    await W(700);
    let m = await me(A);
    check(m.inventory['tumis-kangkung'] === 3 && m.inventory.kangkung === 3 && m.inventory['bahan-bumbu'] === 3, `${tag}: server: 3 Tumis Kangkung di Tas, bahan terpakai pas (kangkung ${m.inventory.kangkung}, bumbu ${m.inventory['bahan-bumbu']})`);
    await row('Jagung Rebus').locator('.go .btn').click(); await W(1100);
    check(await noOverflow(p), `${tag}: Dapur tanpa gulir mendatar`);
    /* ---------- 4. isi rak, Tambah, Tarik ---------- */
    await p.locator('.sheet .seg button', { hasText: /^\s*Kedai/ }).click(); await W(400);
    await p.locator('.sheet .rak .slot.kosong').first().click(); await W(300);
    check((await p.locator('.sheet .pilih .opsi .btn').count()) === 2, `${tag}: pilihan isi rak = masakan di Tas (2)`);
    await p.locator('.sheet .pilih .opsi .btn', { hasText: 'Tumis Kangkung' }).click(); await W(900);
    const slot0 = p.locator('.sheet .rak .slot.isi').first();
    check(/Tumis Kangkung/.test(await slot0.innerText()) && /3\/4 porsi/.test(await slot0.innerText()), `${tag}: rak 1 berisi Tumis Kangkung 3/4 porsi`);
    await p.locator('.sheet .rak .slot.kosong').first().click(); await W(300);
    check((await p.locator('.sheet .pilih .opsi .btn').count()) === 1, `${tag}: masakan yang sudah di rak tidak ditawarkan lagi`);
    await p.locator('.sheet .pilih .opsi .btn').first().click(); await W(900);
    check((await p.locator('.sheet .rak .slot.isi').count()) === 2, `${tag}: dua rak terisi`);
    await p.locator('.sheet .rak .slot.isi', { hasText: 'Jagung Rebus' }).locator('.btn', { hasText: 'Tarik' }).click(); await W(900);
    m = await me(A);
    check((await p.locator('.sheet .rak .slot.isi').count()) === 1 && m.inventory['jagung-rebus'] === 1, `${tag}: Tarik mengembalikan Jagung Rebus ke Tas`);
    check(/Pembeli berikutnya/.test(await p.locator('.sheet .body').innerText()), `${tag}: status "Pembeli berikutnya …"`);
    await shot(A, `04-rak-terisi-${tag}`);
    check(await noOverflow(p), `${tag}: Kedai tanpa gulir mendatar`);
    /* ---------- 5. pembeli datang → Ambil ---------- */
    const laci = p.locator('.sheet .laci');
    let terjual = false;
    for (let i = 0; i < 26 && !terjual; i++) { await W(4000); terjual = await laci.isEnabled(); }
    check(terjual && /Ambil 26 koin/.test(await laci.innerText()), `${tag}: pembeli pertama datang (±1 menit): "${(await laci.innerText()).replace(/\s+/g, ' ').trim()}"`);
    check(/26/.test(await p.locator('.sheet .seg button').first().innerText()), `${tag}: tab Kedai menampilkan koin di laci`);
    const c0 = (await me(A)).wallet.coin;
    await shot(A, `05-laci-${tag}`);
    await laci.click();
    check(/terjual/.test(await toastText(p, /terjual/)), `${tag}: toast porsi terjual`);
    await W(700);
    m = await me(A);
    check(m.wallet.coin - c0 >= 26 && m.kedai.till < 26, `${tag}: koin bertambah ${m.wallet.coin - c0} dari laci`);
    /* ---------- 6. Buku Resep ---------- */
    await p.locator('.sheet .seg button[aria-label="Buku Resep"]').click(); await W(400);
    check(new RegExp(`2/${dishes.length} masakan`).test(await p.locator('.sheet .body').innerText()) && (await p.locator('.sheet .buku .k').count()) === dishes.length, `${tag}: Buku Resep 2/${dishes.length}`);
    check((await p.locator('.sheet .buku .k.kunci', { hasText: '???' }).count()) === dishes.length - open1, `${tag}: masakan terkunci & resep rahasia tampil "???"`);
    await shot(A, `06-buku-${tag}`);
    check(await noOverflow(p), `${tag}: Buku Resep tanpa gulir mendatar`);
    await closeSheets(p);
    /* ---------- 7. gerobak di pekarangan bisa diketuk ---------- */
    check((await p.locator('svg.room .kedaihit').count()) === 1, `${tag}: gerobak di pekarangan punya bidang ketuk`);
    await p.locator('svg.room .kedaihit').dispatchEvent('click'); await W(700);
    check((await p.locator('.sheet[aria-label="Kedai-ku"]').count()) === 1, `${tag}: ketuk gerobak membuka Kedai-ku`);
    await closeSheets(p);

    if (vp[0] === 390) {
      /* ---------- 8. teman berkunjung & jajan ---------- */
      await adm.post(`/api/admin/players/${A.id}/items`, { data: { itemId: 'tumis-kangkung', qty: 2 } });
      await A.ctx.request.post(BASE + '/api/kedai/stok', { data: { slot: 1, dish: 'jagung-rebus', qty: 1 } });
      const T = await mk('Tamu', vp);
      await T.ctx.request.post(BASE + '/api/friends', { data: { code: A.code } });
      await T.p.goto(`${BASE}/?r=v#friends`); await T.p.waitForSelector('.friend', { timeout: 20000 }); await W(800);
      await T.p.click(`.friend:has-text("Koki390") .btn:has-text("Main bareng"), .friend:has-text("Koki390") .btn:has-text("Kunjungi")`);
      await T.p.waitForSelector('.visit', { timeout: 20000 }); await W(2500);
      const jb = T.p.locator('.visit .jajan');
      check((await jb.count()) === 1, 'kunjungan: tombol Jajan di kartu rumah teman');
      check((await T.p.locator('svg.room .kedaihit').count()) === 1, 'kunjungan: gerobak teman terlihat di pekarangan');
      await shot(T, '07-kunjungan-390');
      await jb.click(); await T.p.waitForSelector('.sheet .list .r', { timeout: 10000 }); await W(500);
      check(/Kedai Koki390/.test(await T.p.locator('.sheet header').innerText()) && (await T.p.locator('.sheet .list .r').count()) >= 1, 'panel Jajan: isi rak teman dengan harganya');
      await shot(T, '08-jajan-390');
      const t0 = await me(T);
      const beli = T.p.locator('.sheet .list .r').first();
      const nama = (await beli.locator('b').innerText()).trim();
      const hargaTeks = Number((await beli.locator('.btn').innerText()).replace(/\D/g, ''));
      await beli.locator('.btn').click();
      check(/masuk Tas/.test(await toastText(T.p, /masuk Tas/)), `jajan ${nama}: toast`);
      await W(900);
      const t1 = await me(T);
      const dishId = dishes.find((d) => d.name === nama)?.id;
      check(t0.wallet.coin - t1.wallet.coin === hargaTeks && (t1.inventory[dishId] ?? 0) === 1, `jajan: tamu membayar ${hargaTeks} koin & ${nama} masuk Tas`);
      check(/sudah jajan/.test(await T.p.locator('.sheet .body').innerText()) && (await T.p.locator('.sheet .list .btn:not(:disabled)').count()) === 0, 'jajan: sesudahnya tombol mati ("sudah jajan di sini")');
      check(await noOverflow(T.p), 'panel Jajan tanpa gulir mendatar');
      await shot(T, '09-jajan-sesudah-390');
      await W(600);
      const notif = await (await A.ctx.request.get(BASE + '/api/notifications')).json().catch(() => ({}));
      const list = notif.notifications ?? notif.items ?? [];
      check(list.some((n) => /jajan di kedaimu/.test(n.title ?? '')), 'pemilik dikabari "… jajan di kedaimu!"');
      const a1 = await me(A);
      check(a1.kedai.till >= hargaTeks, `laci pemilik bertambah (≥ ${hargaTeks} koin; sekarang ${a1.kedai.till})`);
      await T.ctx.close();
    }
    await A.ctx.close();
  }
} finally {
  // kembalikan pengaturan seperti semula
  check((await adm.put('/api/admin/settings', { data: { value: ORIG } })).ok(), 'admin: pengaturan dikembalikan');
}

check(errors.length === 0, 'tanpa error halaman & tanpa 5xx');
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
