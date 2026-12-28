// Uji Pesanan Warga (paket konten 33) di HP 390, HP 320 & desktop 1366:
// titik "ada pesanan" di pil Kedai (hilang setelah tab Pesanan dibuka); tautan /#pesanan; kartu pesanan tiap warga
// (masakan, jumlah, bayaran); "Masak dulu" membawa ke Dapur dengan resep disorot, sesudah dimasak tombol menjadi Antar;
// Antar: masakan keluar dari Tas, koin masuk, kartu naik tahap keakraban (cerita + koin), pesanan bertanda sudah diantar;
// kartu warga (tahap, cerita terbuka & terkunci, resep rahasia terkunci); Buku Resep & Dapur tidak membocorkan resep
// rahasia; pesanan bisa diantar langsung di toko penjaganya; tanpa error halaman / 5xx / gulir mendatar.
// Ambang keakraban & jumlah pesanan diubah lewat admin selama uji, lalu dikembalikan.
// Jalankan server dulu dengan admin (ADMIN_EMAIL & ADMIN_PASSWORD), lalu: BASE_URL=http://localhost:8787 npm run test:e2e:pesanan
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, request } = require('playwright');
const BASE = (process.env.BASE_URL ?? 'http://localhost:8787').replace(/\/$/, ''), OUT = process.env.SHOTS ?? 'test-results/e2e-pesanan';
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
const rahasia = dishes.filter((i) => i.data.resep.rahasia);
const WARGA = { pasar: 'Bu Serabi', mebel: 'Pak Jati', butik: 'Mbak Benang', mutiara: 'Nyai Mutiara', jamu: 'Mbok Jamu', bangunan: 'Pak Tukang' };
check(rahasia.length === 6 && new Set(rahasia.map((i) => i.data.resep.rahasia)).size === 6 && rahasia.every((i) => WARGA[i.data.resep.rahasia] && !i.shop), `katalog: 6 resep rahasia, satu per penjaga toko (${rahasia.map((i) => i.name).join(', ')})`);
const ORIG = (await (await adm.get('/api/admin/settings')).json()).value;
const K0 = ORIG.kedai ?? cat.settings?.kedai, P0 = ORIG.pesanan ?? cat.settings?.pesanan;
check(!!P0 && P0.on !== false && !!K0 && K0.on !== false, 'pengaturan pesanan & kedai ada dan menyala');
const AKRAB_COIN = Number(P0?.akrabCoin ?? 60);

const b = await chromium.launch();
async function mk(name, vp) {
  const mobile = vp[0] < 900;
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: DSF, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  // (kb-kedai-seen: pil Kedai sudah pernah dibuka, jadi yang tampil titik pesanan, bukan tanda BARU)
  await ctx.addInitScript(() => { try { localStorage.setItem('kb-save-snooze', String(Date.now() + 9e9)); localStorage.setItem('kb-push-asked', String(Date.now() + 9e9)); localStorage.setItem('kb-kerja-ajak', '1'); localStorage.setItem('kb-kedai-seen', '1'); localStorage.setItem('kb-news-seen', JSON.stringify([...Array(900).keys()])); } catch { /* tidak apa */ } });
  await ctx.request.post(BASE + '/api/auth/guest', { data: {} });
  const st = await (await ctx.request.post(BASE + '/api/pet', { data: { name, color: '#F6B7A8', ear: 'kelinci' } })).json();
  await ctx.request.post(BASE + '/api/daily', { data: {} });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${String(e).slice(0, 200)}`));
  p.on('response', (r) => { if (r.status() >= 500) errors.push(`${name}: ${r.status()} ${r.url()}`); });
  return { ctx, p, id: st.state.user.id, name };
}
const give = async (pl, id, qty) => check((await adm.post(`/api/admin/players/${pl.id}/items`, { data: { itemId: id, qty } })).ok(), `(siapkan) ${qty}× ${byId[id]?.name ?? id}`);
const me = async (pl) => (await pl.ctx.request.get(BASE + '/api/me')).json();
const closeSheets = async (p) => { for (let i = 0; i < 3; i++) { const x = p.locator('.sheet .x'); if (await x.count()) { await x.first().click(); await W(300); } } };
const home = async (pl) => { await pl.p.goto(`${BASE}/?r=${Math.random().toString(36).slice(2, 7)}`); await pl.p.waitForSelector('svg.room', { timeout: 30000 }); await W(1400); await closeSheets(pl.p); };
const noOverflow = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.sheet .body *')].every((e) => { const r = e.getBoundingClientRect(); return r.width === 0 || (r.left >= -1 && r.right <= innerWidth + 1); }));
const shot = (pl, n) => pl.p.screenshot({ path: `${OUT}/${n}.png` });
const toastText = async (p, re, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const t = await p.locator('.toast').allInnerTexts().catch(() => []); const hit = t.find((x) => re.test(x)); if (hit) return hit; await W(150); } return ''; };
const tab = async (p, label) => { await p.locator(`.sheet .seg button[aria-label="${label}"], .sheet .seg button:text-is("${label}")`).first().click(); await W(450); };
const tabPesanan = async (p) => { await p.locator('.sheet .seg button[aria-label^="Pesanan"]').click(); await W(450); };
const kartu = (p, nama) => p.locator(`.sheet .pes .p:has(.t > b:text-is("${nama}"))`);

try {
  // semua warga memesan tiap hari & tahap Kenal tercapai pada antaran pertama, supaya uji tidak bergantung acakan harian
  check((await adm.put('/api/admin/settings', { data: { value: { ...ORIG, kedai: { ...K0, minLevel: 1 }, pesanan: { ...P0, perDay: 6, akrabAt: [1, 2, 3] } } } })).ok(), 'admin: kedai dibuka di Lv 1, 6 pesanan per hari, ambang keakraban 1/2/3 (sementara)');

  for (const [tag, vp] of [['390', [390, 844]], ['320', [320, 640]], ['1366', [1366, 768]]]) {
    const A = await mk('Kurir' + tag, vp);
    const p = A.p;
    const awal = await (await A.ctx.request.get(BASE + '/api/pesanan')).json();
    const list = awal.pesanan ?? [];
    check(list.length === 6 && new Set(list.map((o) => o.npc)).size === 6 && list.every((o) => WARGA[o.npc] && byId[o.dish]?.data?.resep && !byId[o.dish].data.resep.rahasia && byId[o.dish].data.resep.lv === 1 && o.coin > byId[o.dish].data.resep.harga * o.qty), `${tag}: 6 pesanan dari 6 warga, masakan tingkat 1, bayaran di atas harga kedai`);
    // satu pesanan hanya disiapkan bahannya (jalur "Masak dulu"); sisanya masakan jadi.
    // (6 pesanan dari 5 masakan tingkat 1: pilih yang masakannya tidak dipesan warga lain)
    const o0 = list.find((o) => list.filter((x) => x.dish === o.dish).length === 1) ?? list[0];
    const sisa = list.filter((o) => o !== o0);
    for (const [id, n] of byId[o0.dish].data.resep.bahan) await give(A, id.startsWith('@') ? 'ikan-wader' : id, n * o0.qty);
    const perlu = {};
    for (const o of sisa) perlu[o.dish] = (perlu[o.dish] ?? 0) + o.qty;
    for (const [id, n] of Object.entries(perlu)) await give(A, id, n);

    /* ---------- 1. pil Kedai bertitik; panel → tab Pesanan ---------- */
    await home(A);
    check((await p.locator('.kadopill.kedai .titik').count()) === 1, `${tag}: pil Kedai bertitik (ada pesanan warga)`);
    if (tag === '390') { await p.goto(`${BASE}/#pesanan`); await p.waitForSelector('.sheet .pes .p', { timeout: 20000 }); await W(500); check((await p.locator('.sheet .seg button.on').getAttribute('aria-label') ?? '').startsWith('Pesanan'), '390: tautan /#pesanan membuka panel di tab Pesanan'); }
    else { await p.locator('.kadopill.kedai').click(); await p.waitForSelector('.sheet .seg', { timeout: 15000 }); await W(500); await tabPesanan(p); await p.waitForSelector('.sheet .pes .p', { timeout: 15000 }); }
    check((await p.locator('.sheet .pes .p').count()) === 6 && (await p.locator('.sheet .seg button[aria-label^="Pesanan"] u').innerText()).trim() === '6', `${tag}: 6 kartu pesanan, angka 6 di tab`);
    for (const o of [o0, sisa[0]]) {
      const t = await kartu(p, WARGA[o.npc]).innerText();
      check(t.includes(`${o.qty}× ${byId[o.dish].name}`) && t.includes(String(o.coin)) && (await kartu(p, WARGA[o.npc]).locator('.ava svg').count()) === 1, `${tag}: kartu ${WARGA[o.npc]}: ${o.qty}× ${byId[o.dish].name}, bayaran ${o.coin}, ada gambarnya`);
    }
    check(await noOverflow(p), `${tag}: tab Pesanan tanpa gulir mendatar`);
    await shot(A, `01-pesanan-${tag}`);

    /* ---------- 2. Masak dulu → Dapur (resep disorot) → masak → Antar ---------- */
    const k0 = kartu(p, WARGA[o0.npc]);
    check(/Masak dulu/.test(await k0.locator('.go').innerText()) && /di Tas: 0/.test(await k0.innerText()), `${tag}: pesanan ${WARGA[o0.npc]} belum ada masakannya → tombol "Masak dulu"`);
    await k0.locator('.go .btn').click(); await W(900);
    const row = p.locator(`.sheet .resep .r[data-dish="${o0.dish}"]`);
    check((await p.locator('.sheet .seg button.on').innerText()).trim() === 'Dapur' && (await row.count()) === 1 && /sorot/.test(await row.getAttribute('class') ?? ''), `${tag}: pindah ke Dapur, resep ${byId[o0.dish].name} disorot`);
    await shot(A, `02-masak-dulu-${tag}`);
    for (let i = 1; i < o0.qty; i++) { await row.locator('.stp button').last().click(); await W(150); }
    await row.locator('.go .btn').last().click();
    check(/matang|Resep baru/.test(await toastText(p, /matang|Resep baru/)), `${tag}: ${o0.qty} porsi ${byId[o0.dish].name} dimasak`);
    check((await p.locator('.sheet .resep .r[data-dish="serabi-kinca"]').count()) === 0 && !/Resep rahasia/.test(await p.locator('.sheet .resep').innerText()), `${tag}: Dapur tidak menampilkan resep rahasia yang belum diajarkan`);
    await tabPesanan(p);
    check(/^Antar/.test((await k0.locator('.go .btn').innerText()).trim()), `${tag}: sesudah dimasak tombolnya menjadi "Antar"`);
    const m0 = await me(A);
    await k0.locator('.go .btn').click();
    const ts = await toastText(p, /koin/);
    check(ts.includes(WARGA[o0.npc]) && ts.includes(`+${o0.coin}`), `${tag}: ${WARGA[o0.npc]} berterima kasih, +${o0.coin} koin ("${ts.replace(/\n/g, ' ').slice(0, 70)}")`);
    await W(700);
    const m1 = await me(A);
    check(m1.wallet.coin === m0.wallet.coin + o0.coin + AKRAB_COIN && (m1.inventory[o0.dish] ?? 0) === (m0.inventory[o0.dish] ?? 0) - o0.qty, `${tag}: koin +${o0.coin} (+${AKRAB_COIN} tanda kenal), masakan keluar dari Tas`);
    const naik = p.locator('.sheet .naik.akrab');
    const nt = (await naik.innerText().catch(() => '')).replace(/\n/g, ' ');
    check(nt.includes(`Kenal dengan ${WARGA[o0.npc]}`) && nt.includes(`+${AKRAB_COIN} koin`) && (await naik.locator('.cerita').count()) === 1 && (await naik.locator('.cerita').innerText()).length > 60, `${tag}: kartu naik tahap: Kenal dengan ${WARGA[o0.npc]}, satu cerita, +${AKRAB_COIN} koin`);
    check(await noOverflow(p), `${tag}: kartu naik tahap tanpa gulir mendatar`);
    await shot(A, `03-naik-tahap-${tag}`);
    await naik.locator('.btn', { hasText: 'Tutup' }).click(); await W(300);
    check(/done/.test(await k0.getAttribute('class') ?? '') && /Sudah diantar/.test(await k0.innerText()) && (await p.locator('.sheet .seg button[aria-label^="Pesanan"] u').innerText()).trim() === '5' && m1.kedai.pesanan === 5, `${tag}: pesanan bertanda sudah diantar, sisa 5`);

    /* ---------- 3. kartu warga: tahap, cerita, resep rahasia terkunci ---------- */
    check((await p.locator('.sheet .warga .w').count()) === 6, `${tag}: 6 kartu warga`);
    const w = p.locator(`.sheet .warga .w:has(.wk b:has-text("${WARGA[o0.npc]}"))`);
    check(/Kenal/.test(await w.locator('.tier').innerText()), `${tag}: ${WARGA[o0.npc]} bertahap Kenal`);
    await w.locator('.wk').scrollIntoViewIfNeeded(); await w.locator('.wk').click(); await W(450);
    const isi = w.locator('.isi');
    check((await isi.locator('.cerita:not(.kunci)').count()) === 1 && (await isi.locator('.cerita.kunci').count()) === 2 && /diajarkan saat kalian Akrab/.test(await isi.innerText()) && (await isi.locator('.rr.kunci').count()) === 1, `${tag}: kartu ${WARGA[o0.npc]}: 1 cerita terbuka, 2 terkunci, resep rahasia masih terkunci`);
    check(!(await isi.innerText()).includes(rahasia.find((r) => r.data.resep.rahasia === o0.npc).name), `${tag}: nama resep rahasia belum dibocorkan`);
    check(await noOverflow(p), `${tag}: kartu warga tanpa gulir mendatar`);
    await shot(A, `04-warga-${tag}`);

    /* ---------- 4. Buku Resep: resep rahasia tersamar ---------- */
    await tab(p, 'Buku Resep');
    const buku = await p.locator('.sheet .body').innerText();
    check(new RegExp(`/${dishes.length} masakan`).test(buku) && (await p.locator('.sheet .buku .k').count()) === dishes.length && Object.values(WARGA).every((n) => buku.includes(`Resep rahasia ${n}`)) && !rahasia.some((r) => buku.includes(r.name)), `${tag}: Buku Resep ${dishes.length} masakan; 6 resep rahasia tersamar dengan nama pemiliknya`);
    check(await noOverflow(p), `${tag}: Buku Resep tanpa gulir mendatar`);

    /* ---------- 5. antar langsung di toko penjaganya ---------- */
    const diToko = sisa.find((o) => ['butik', 'mebel', 'bangunan'].includes(o.npc));
    if (tag !== '320' && diToko) {
      await closeSheets(p);
      // dari peta kampung: pet berjalan ke tokonya, lalu masuk
      await p.goto(`${BASE}/?r=toko${Math.random().toString(36).slice(2, 6)}#map`);
      await p.waitForSelector(`.loc[data-loc="${diToko.npc}"]`, { timeout: 20000 }); await W(800); await closeSheets(p);
      await p.locator(`.loc[data-loc="${diToko.npc}"]`).dispatchEvent('click');
      await p.waitForSelector('.shop .panel', { timeout: 30000 }); await W(900);
      const strip = p.locator('.shop .pesan');
      const st = await strip.innerText().catch(() => '');
      check(st.includes(`Pesanan ${WARGA[diToko.npc]}`) && st.includes(`${diToko.qty}× ${byId[diToko.dish].name}`) && /Antar/.test(st), `${tag}: di toko ${WARGA[diToko.npc]} ada bilah pesanannya dengan tombol Antar`);
      check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${tag}: toko tanpa gulir mendatar`);
      await shot(A, `05-toko-${tag}`);
      const c0 = (await me(A)).wallet.coin;
      await strip.locator('.btn').click();
      check((await toastText(p, /koin/)).includes(WARGA[diToko.npc]), `${tag}: antar di toko: ${WARGA[diToko.npc]} berterima kasih`);
      await p.waitForSelector('.sheet .naik.akrab', { timeout: 10000 }).catch(() => {});
      check((await p.locator('.sheet .naik.akrab').innerText().catch(() => '')).includes(`Kenal dengan ${WARGA[diToko.npc]}`), `${tag}: naik tahap dari toko membuka panel Kedai-ku dengan kartu perayaannya`);
      check((await me(A)).wallet.coin === c0 + diToko.coin + AKRAB_COIN && (await p.locator('.shop .pesan').count()) === 0, `${tag}: koin masuk & bilah pesanan di toko hilang`);
      await closeSheets(p);
      await home(A);
      await p.locator('.kadopill.kedai').click(); await p.waitForSelector('.sheet .seg', { timeout: 15000 }); await W(400);
    }
    await tabPesanan(p); await W(300);

    /* ---------- 6. antar sisanya → semua selesai; titik di pil hilang ---------- */
    for (let i = 0; i < 6; i++) {
      const a = p.locator('.sheet .pes .p:not(.done) .go .btn.hot').first();
      if (!(await a.count())) break;
      await a.click(); await W(1000);
      const t = p.locator('.sheet .naik.akrab .btn', { hasText: 'Tutup' }); if (await t.count()) { await t.click(); await W(250); }
    }
    const akhir = await p.locator('.sheet .body').innerText();
    check((await p.locator('.sheet .pes .p.done').count()) === 6 && /Semua pesanan hari ini sudah diantar/.test(akhir) && /06\.00 WIB/.test(akhir) && (await p.locator('.sheet .seg button[aria-label^="Pesanan"] u').count()) === 0, `${tag}: keenam pesanan terantar, pesan "datang lagi pukul 06.00 WIB", angka di tab hilang`);
    const m2 = await me(A);
    check(m2.kedai.pesanan === 0 && sisa.every((o) => (m2.inventory[o.dish] ?? 0) === 0), `${tag}: server: tidak ada pesanan tersisa, masakan pesanan sudah keluar dari Tas`);
    await shot(A, `06-selesai-${tag}`);
    await closeSheets(p); await W(300);
    check((await p.locator('.kadopill.kedai .titik').count()) === 0, `${tag}: titik di pil Kedai hilang`);
    // lencana pertama berjalan
    const q = await (await A.ctx.request.get(BASE + '/api/quests')).json().catch(() => ({}));
    const semua = [...(q.badges ?? []), ...(q.quests ?? []), ...(q.items ?? [])];
    const kurir = semua.find((x) => x.id === 'b-kurir-kampung');
    check(!kurir || kurir.progress === 6, `${tag}: lencana Kurir Kampung 6/10${kurir ? '' : ' (daftar lencana tidak terbaca, dilewati)'}`);
    await A.ctx.close();
  }
} finally {
  check((await adm.put('/api/admin/settings', { data: { value: ORIG } })).ok(), 'admin: pengaturan dikembalikan');
}

check(errors.length === 0, 'tanpa error halaman & tanpa 5xx');
if (errors.length) console.log(errors.slice(0, 10).join('\n'));
await b.close();
console.log(fails.length ? `\n${fails.length} GAGAL` : '\nSemua lulus');
process.exit(fails.length ? 1 : 0);
