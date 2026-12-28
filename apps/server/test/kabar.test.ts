// Kabar kampung akhir tahun (v0.52): tombol tujuan di pengumuman (validasi admin, ikut di state pemain), jadwal
// pengumuman akhir tahun (dipasang sekali, yang sudah lewat dilewati), dan notifikasi otomatis dari pekerja latar:
// "kado bisa dibuka" (sekali, hanya penerima kado yang belum dibuka) & "hitung mundur sebentar lagi" (sekali, 20 menit
// sebelum layar hitung mundur). Tema musim (Natal / Tahun Baru): penjaga toko, celetukan pet, halaman depan.
// Jam modul akhir tahun diganti lewat setAkhirClock.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../src/config';

config.paymentProvider = 'mock';
config.adminEmail = 'owner@test.local';
config.adminPassword = 'rahasia-sekali-123';
const { buildApp } = await import('../src/app');
const { invalidateCaches, getSettings } = await import('../src/lib/core');
const { setAkhirClock, akhirReminders, HITUNG_REMIND_MIN, KADO_REMIND_LATE_MS } = await import('../src/lib/akhirtahun');
const { seedKabarAkhirTahun, seedKabarRilis, PACK_KABAR_KEY } = await import('../src/db/seed-kabar');
const { DEFAULT_SETTINGS, KABAR_LINKS, KABAR_LINK_LABEL, KABAR_AKHIR_TAHUN_2026, KABAR_RUMAH_BESAR, kabarCta, NOTIFY_EVENTS, wibMs, musimOf, musimSpeechKey, tahunBaruLewat, keeperMusim, musimTag, KEEPER_MUSIM, HERO_MUSIM, builtinCatalog, renderPet } = await import('@kb/shared');

let app: any;
let db: any;
before(async () => {
  ({ app, db } = await buildApp({ memoryDb: true, logger: false, rateLimit: false, worker: false }));
  await db.query(`update events set active = false`);
  invalidateCaches();
});
after(async () => { setAkhirClock(() => Date.now()); await app?.close(); });
let now = wibMs('2026-12-21 10:00');
setAkhirClock(() => now);
const at = (s: string) => { now = wibMs(s); };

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
    return { status: res.statusCode, body: res.body ? (() => { try { return JSON.parse(res.body); } catch { return res.body; } })() : null };
  };
  return { call, get: (u: string) => call('GET', u), post: (u: string, b?: unknown) => call('POST', u, b ?? {}), put: (u: string, b?: unknown) => call('PUT', u, b ?? {}) };
}
type P = { c: ReturnType<typeof client>; id: string; code: string; name: string };
async function player(name: string): Promise<P> {
  const c = client();
  await c.post('/api/auth/guest');
  const p = await c.post('/api/pet', { name, color: '#F6B7A8', ear: 'kucing', ownerName: name });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  return { c, id: p.body.state.user.id as string, code: p.body.state.user.friend_code, name };
}
async function owner() {
  const c = client();
  assert.equal((await c.post('/api/admin/login', { email: 'owner@test.local', password: 'rahasia-sekali-123' })).status, 200);
  return c;
}
async function setSec(sec: 'kado' | 'hitungMundur', patch: Record<string, unknown>) {
  const row = await db.one(`select value from settings where key = 'game'`);
  const v = row?.value ?? {};
  v[sec] = { ...structuredClone((DEFAULT_SETTINGS as any)[sec]), ...patch };
  await db.query(`insert into settings (key, value) values ('game', $1::text::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(v)]);
  invalidateCaches();
}
const inbox = async (id: string, title: string) => (await db.query(`select title, body, url from notifications where user_id = $1 and title = $2`, [id, title])) as { title: string; body: string; url: string }[];
const remind = async () => akhirReminders(db, (await getSettings(db)) as any);

/* ---------------- jadwal pengumuman ---------------- */

test('jadwal pengumuman akhir tahun: tujuan tombol dikenal, tanggal benar, teks muat di batas admin', () => {
  const urls = new Set(KABAR_LINKS.map((l) => l[0]));
  assert.equal(urls.size, KABAR_LINKS.length, 'tujuan tombol tidak dobel');
  assert.ok(KABAR_AKHIR_TAHUN_2026.length >= 5);
  for (const k of KABAR_AKHIR_TAHUN_2026) {
    assert.ok(Number.isFinite(Date.parse(k.from)) && Number.isFinite(Date.parse(k.to)), k.key);
    assert.ok(Date.parse(k.to) > Date.parse(k.from), `${k.key}: selesai sesudah mulai`);
    assert.ok(k.title.length >= 2 && k.title.length <= 80, `${k.key}: judul`);
    assert.ok(k.body.length >= 2 && k.body.length <= 600, `${k.key}: isi`);
    if (k.url) assert.ok(urls.has(k.url), `${k.key}: tujuan ${k.url} ada di daftar`);
    if (k.cta) assert.ok(k.cta.length <= 24, `${k.key}: teks tombol`);
  }
  // Natal tampil sampai kado boleh dibuka, lalu diganti "Kado sudah bisa dibuka!"
  const natal = KABAR_AKHIR_TAHUN_2026.find((k) => k.key === 'natal')!, kado = KABAR_AKHIR_TAHUN_2026.find((k) => k.key === 'kado')!;
  assert.equal(Date.parse(natal.to), wibMs((DEFAULT_SETTINGS as any).kado.openAt));
  assert.equal(Date.parse(kado.from), Date.parse(natal.to));
  assert.equal(kabarCta({ url: '/#kado', cta: '' }), KABAR_LINK_LABEL['/#kado']);
  assert.equal(kabarCta({ url: '/#kado', cta: 'Buka kado' }), 'Buka kado');
  assert.equal(kabarCta({ url: '/#tidakada' }), 'Buka');
});

test('jadwal pengumuman dipasang sekali; yang sudah berakhir dilewati', async () => {
  const count = async () => Number((await db.one(`select count(*)::int n from announcements`)).n);
  const n0 = await count();
  const t = Date.parse('2026-12-29T00:00:00+07:00');
  const want = KABAR_AKHIR_TAHUN_2026.filter((k) => Date.parse(k.to) > t);
  assert.ok(want.length < KABAR_AKHIR_TAHUN_2026.length, 'ada yang sudah lewat pada 29 Des');
  assert.equal(await seedKabarAkhirTahun(db, KABAR_AKHIR_TAHUN_2026, t), want.length);
  assert.equal(await count(), n0 + want.length);
  // diulang (server dinyalakan ulang): tidak menambah lagi, juga bila admin sudah menghapusnya
  assert.equal(await seedKabarAkhirTahun(db, KABAR_AKHIR_TAHUN_2026, t), 0);
  await db.query(`delete from announcements`);
  assert.equal(await seedKabarAkhirTahun(db, KABAR_AKHIR_TAHUN_2026, t), 0);
  assert.equal(await count(), 0);
  assert.ok(await db.one(`select 1 from settings where key = $1`, [PACK_KABAR_KEY]));
  // tanggal & tombol tersimpan apa adanya
  await db.query(`delete from settings where key = $1`, [PACK_KABAR_KEY]);
  await seedKabarAkhirTahun(db, KABAR_AKHIR_TAHUN_2026, t);
  const row = await db.one(`select starts_at, ends_at, url, cta from announcements where title = $1`, [want[0].title]);
  assert.equal(new Date(row.starts_at).getTime(), Date.parse(want[0].from));
  assert.equal(new Date(row.ends_at).getTime(), Date.parse(want[0].to));
  assert.equal(row.url, want[0].url ?? null);
  assert.equal(row.cta, want[0].cta ?? null);
  await db.query(`delete from announcements`);
});

test('pengumuman rilis: dipasang sekali, hanya setelah semua barangnya ada di katalog', async () => {
  const count = async () => Number((await db.one(`select count(*)::int n from announcements`)).n);
  const n0 = await count();
  const k = { ...KABAR_RUMAH_BESAR, key: 'pack_kabar_uji', needs: ['ruang-tamu', 'belum-ada-barang-ini'] };
  assert.ok(KABAR_RUMAH_BESAR.title.length <= 80 && KABAR_RUMAH_BESAR.body.length <= 600 && (KABAR_RUMAH_BESAR.cta ?? '').length <= 24);
  assert.ok(KABAR_LINKS.some((l: [string, string]) => l[0] === KABAR_RUMAH_BESAR.url), 'tujuan tombol ada di daftar');
  // barangnya belum lengkap: belum dipasang, penanda belum ada (dicoba lagi saat server menyala berikutnya)
  assert.equal(await seedKabarRilis(db, k), false);
  assert.equal(await count(), n0);
  assert.equal(await db.one(`select 1 from settings where key = 'pack_kabar_uji'`), undefined);
  // lengkap: dipasang sekali, tampil `days` hari
  const t = Date.parse('2027-01-06T03:00:00Z');
  const ok = { ...k, needs: ['ruang-tamu', 'dapur'] };
  assert.equal(await seedKabarRilis(db, ok, t), true);
  const row = await db.one(`select starts_at, ends_at, url, cta, active from announcements where title = $1`, [k.title]);
  assert.equal(new Date(row.starts_at).getTime(), t);
  assert.equal(new Date(row.ends_at).getTime(), t + k.days * 86_400_000);
  assert.deepEqual([row.url, row.cta, row.active], [k.url, k.cta, true]);
  assert.equal(await seedKabarRilis(db, ok, t), false, 'tidak dobel');
  await db.query(`delete from announcements`);
  assert.equal(await seedKabarRilis(db, ok, t), false, 'yang sudah dihapus admin tidak dipasang lagi');
  await db.query(`delete from settings where key = 'pack_kabar_uji'`);
});

/* ---------------- admin & state ---------------- */

test('admin pengumuman: tujuan tombol dari daftar, teks tombol ≤ 24, selesai sesudah mulai; pemain menerima tombolnya', async () => {
  const o = await owner();
  const base = { title: 'Kabar uji', body: 'Isi kabar uji.', active: true };
  const bad1 = await o.post('/api/admin/announcements', { ...base, url: 'https://contoh.test' });
  assert.equal(bad1.status, 400, 'tautan luar ditolak');
  const bad2 = await o.post('/api/admin/announcements', { ...base, url: '/#kado', cta: 'x'.repeat(25) });
  assert.equal(bad2.status, 400, 'teks tombol kepanjangan');
  const bad3 = await o.post('/api/admin/announcements', { ...base, starts_at: '2026-12-20T00:00:00Z', ends_at: '2026-12-19T00:00:00Z' });
  assert.equal(bad3.status, 400, 'selesai sebelum mulai');
  assert.equal((await o.post('/api/admin/announcements', { ...base, title: 'Dengan tombol', url: '/#kado', cta: 'Buka kado' })).status, 200);
  // teks tombol tanpa tujuan diabaikan
  assert.equal((await o.post('/api/admin/announcements', { ...base, title: 'Tanpa tombol', cta: 'Abaikan' })).status, 200);
  const list = (await o.get('/api/admin/announcements')).body.announcements;
  const id = list.find((a: any) => a.title === 'Dengan tombol').id;
  assert.deepEqual([list.find((a: any) => a.title === 'Tanpa tombol').url, list.find((a: any) => a.title === 'Tanpa tombol').cta], [null, null]);
  const p = await player('Sari');
  const ann = (await p.c.get('/api/me')).body.announcements;
  const a = ann.find((x: any) => x.title === 'Dengan tombol');
  assert.deepEqual([a.url, a.cta], ['/#kado', 'Buka kado']);
  // ubah: tombol dihapus
  assert.equal((await o.put(`/api/admin/announcements/${id}`, { ...base, title: 'Dengan tombol', url: '' })).status, 200);
  const b = (await p.c.get('/api/me')).body.announcements.find((x: any) => x.title === 'Dengan tombol');
  assert.deepEqual([b.url, b.cta], [null, null]);
  await db.query(`delete from announcements`);
});

/* ---------------- notifikasi otomatis ---------------- */

test('templat notifikasi baru terdaftar & punya contoh variabel', () => {
  for (const key of ['kado_buka', 'hitung_mundur']) {
    const d = NOTIFY_EVENTS.find((e: any) => e.key === key);
    assert.ok(d, key);
    assert.ok(d.defaults.enabled && d.defaults.channels.inbox && d.defaults.channels.push, `${key}: kotak masuk & push`);
    for (const v of Object.keys(d.vars ?? {})) assert.ok(d.defaults.body.includes(`{${v}}`) || d.defaults.title.includes(`{${v}}`), `${key}: {${v}} dipakai`);
  }
});

test('pengingat "kado bisa dibuka": sekali saat openAt, hanya penerima kado yang belum dibuka', async () => {
  await setSec('kado', { from: '2026-12-20 00:00', until: '2026-12-25 06:00', openAt: '2026-12-25 06:00' });
  await setSec('hitungMundur', { on: false });
  at('2026-12-21 10:00');
  const a = await player('Ayu'), b = await player('Bima'), c = await player('Citra'), d = await player('Dodi');
  for (const x of [b, c]) await x.c.post('/api/friends', { code: a.code });
  await d.c.post('/api/friends', { code: b.code });
  const food = (await db.one(`select id from items where kind = 'food' and active order by price_coin limit 1`)).id;
  for (const x of [b, c, d]) await db.query(`insert into inventory (user_id, item_id, qty) values ($1,$2,3) on conflict (user_id, item_id) do update set qty = 3`, [x.id, food]);
  assert.equal((await b.c.post('/api/kado', { to: a.id, itemId: food })).status, 200);
  assert.equal((await c.c.post('/api/kado', { to: a.id, itemId: food })).status, 200);
  assert.equal((await d.c.post('/api/kado', { to: b.id, itemId: food })).status, 200);
  const T = 'Kado di bawah pohonmu bisa dibuka!';
  at('2026-12-25 05:59');
  assert.equal((await remind()).kado, 0, 'belum waktunya');
  at('2026-12-25 06:01');
  // Bima membuka kadonya duluan (mis. tepat 06.00): tidak diingatkan lagi
  const g = await db.one(`select id from gifts where kind = 'kado' and to_id = $1`, [b.id]);
  await db.query(`update gifts set opened_at = now() where id = $1`, [g.id]);
  assert.equal((await remind()).kado, 1);
  const got = await inbox(a.id, T);
  assert.equal(got.length, 1);
  assert.match(got[0].body, /Ada 2 kado/);
  assert.equal(got[0].url, '/#kado');
  for (const x of [b, c, d]) assert.equal((await inbox(x.id, T)).length, 0, `${x.name} tidak punya kado tertutup`);
  // pekerja jalan lagi (tiap menit) / dua server: tetap sekali
  at('2026-12-25 06:02');
  assert.equal((await remind()).kado, 0);
  assert.equal((await inbox(a.id, T)).length, 1);
  // server baru menyala jauh sesudahnya: tidak mengirim pengingat basi
  await db.query(`delete from settings where key like 'notif_kado_buka:%'`);
  now = wibMs('2026-12-25 06:00') + KADO_REMIND_LATE_MS + 60_000;
  assert.equal((await remind()).kado, 0);
});

test('pengingat hitung mundur: sekali, 20 menit sebelum layar hitung mundur, untuk pemain aktif', async () => {
  await setSec('kado', { on: false });
  await setSec('hitungMundur', { on: true, at: '2027-01-01 00:00', beforeMin: 5, afterMin: 5, tahun: '2027' });
  const p = await player('Eka');
  const T = 'Hitung mundur 2027 sebentar lagi!';
  at('2026-12-31 23:34');
  assert.equal((await remind()).hitung, 0, 'terlalu awal');
  at(`2026-12-31 23:${String(55 - HITUNG_REMIND_MIN + 1).padStart(2, '0')}`);
  const r = await remind();
  assert.ok(r.hitung >= 1, 'terkirim');
  const got = await inbox(p.id, T);
  assert.equal(got.length, 1);
  assert.match(got[0].body, /pukul 23\.55 WIB/);
  assert.equal(got[0].url, '/#alun');
  at('2026-12-31 23:50');
  assert.equal((await remind()).hitung, 0, 'tidak dikirim dua kali');
  // pemain yang lama tidak main tidak diganggu
  const q = await player('Fajar');
  await db.query(`update users set last_seen_at = now() - interval '40 days' where id = $1`, [q.id]);
  await db.query(`delete from settings where key like 'notif_hitung:%'`);
  await remind();
  assert.equal((await inbox(q.id, T)).length, 0);
  assert.equal((await inbox(p.id, T)).length, 2);
  // sesudah detik pergantian: tidak ada pengingat
  await db.query(`delete from settings where key like 'notif_hitung:%'`);
  at('2027-01-01 00:01');
  assert.equal((await remind()).hitung, 0);
});

/* ---------------- tema musim ---------------- */

test('tema musim: dari dekorasi event, celetukan & sapaan sebelum/sesudah pergantian tahun', () => {
  assert.equal(musimOf([]), null);
  assert.equal(musimOf(['bendera', 'natal']), 'natal');
  assert.equal(musimOf(['natal', 'kembangapi']), 'tahunbaru', 'Tahun Baru didahulukan');
  const h = (DEFAULT_SETTINGS as any).hitungMundur;
  assert.equal(tahunBaruLewat(h, wibMs('2026-12-31 23:59')), false);
  assert.equal(tahunBaruLewat(h, wibMs('2027-01-01 00:00')), true);
  assert.equal(tahunBaruLewat({ at: 'bukan tanggal' }, Date.now()), false);
  assert.deepEqual([musimSpeechKey('natal', false), musimSpeechKey('tahunbaru', false), musimSpeechKey('tahunbaru', true), musimSpeechKey(null, true)], ['natal', 'jelangtahun', 'tahunbaru', null]);
  // celetukan musiman ada di pengaturan bawaan (bisa diubah admin)
  for (const k of ['natal', 'jelangtahun', 'tahunbaru']) assert.ok((DEFAULT_SETTINGS as any).speech[k].length >= 3, k);
  assert.ok(!(DEFAULT_SETTINGS as any).speech.tahunbaru.some((t: string) => /sebentar lagi/i.test(t)), 'sesudah pergantian tidak bilang "sebentar lagi"');
  // penjaga toko
  assert.equal(keeperMusim('pasar', null, false), null);
  assert.equal(keeperMusim('tidak-ada', 'natal', false), null);
  assert.match(keeperMusim('pasar', 'natal', false)!.greet, /Natal/);
  assert.match(keeperMusim('pasar', 'tahunbaru', false)!.greet, /Sebentar lagi tahun baru/);
  assert.match(keeperMusim('pasar', 'tahunbaru', true, '2027')!.greet, /^Selamat Tahun Baru 2027! /);
  assert.equal(musimTag('tahunbaru', true, '2027'), 'Selamat Tahun Baru 2027!');
  assert.equal(musimTag(null, false), '');
});

test('tema musim: semua busana penjaga & pet halaman depan memakai gambar bawaan di bagian tubuh yang benar', () => {
  const wear = new Map(builtinCatalog().wear.map((w: any) => [w.key, w.slot]));
  const all = [...Object.values(KEEPER_MUSIM).flatMap((k: any) => [k.natal, k.tahunbaru].filter(Boolean).flatMap((v: any) => v.wear)), ...Object.values(HERO_MUSIM).flat(2)];
  assert.ok(all.length > 10);
  for (const w of all as any[]) {
    assert.ok(wear.has(w.art.key), `gambar ${w.art.key} ada`);
    assert.equal(w.data.slot, wear.get(w.art.key), `${w.art.key} di ${wear.get(w.art.key)}`);
  }
  // tiap penjaga: satu barang per bagian tubuh, dan bisa digambar
  for (const [id, k] of Object.entries(KEEPER_MUSIM) as [string, any][])
    for (const m of ['natal', 'tahunbaru']) {
      const slots = k[m].wear.map((w: any) => w.data.slot);
      assert.equal(new Set(slots).size, slots.length, `${id}/${m}`);
      assert.ok(renderPet({ color: '#F6B7A8', ear: 'kucing' } as any, k[m].wear).includes('<'), `${id}/${m} tergambar`);
    }
});

test('/api/config: musim mengikuti event berdekorasi yang sedang berjalan', async () => {
  const c = client();
  assert.equal((await c.get('/api/config')).body.musim, null);
  const ev = await db.one(`select id from events where decor = 'natal' limit 1`);
  assert.ok(ev, 'event Natal tersedia');
  await db.query(`update events set active = true, starts_at = now() - interval '1 hour', ends_at = now() + interval '1 day' where id = $1`, [ev.id]);
  invalidateCaches();
  const m = (await c.get('/api/config')).body.musim;
  assert.equal(m.key, 'natal');
  assert.equal(m.tahun, String((DEFAULT_SETTINGS as any).hitungMundur.tahun));
  await db.query(`update events set active = false where id = $1`, [ev.id]);
  invalidateCaches();
});
