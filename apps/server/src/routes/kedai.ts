// Dapur & Kedai-ku: memasak, mengisi rak kedai, mengambil uang laci, jajan di kedai teman.
//  - masak: bahan dari Tas terpakai (kelompok ikan: yang termurah dulu), masakan masuk Tas; resep terkunci menurut tingkat kedai;
//  - kedai: pembeli dihitung setiap kedai dibuka / diubah (kedaiSettle), semua perubahan dalam satu transaksi dengan baris terkunci;
//  - ambil: koin laci masuk dompet (sekali), naik tingkat dirayakan di sini;
//  - jajan: teman membeli 1 porsi per kedai per hari kedai; pemilik mendapat harga + tip, pembeli mendapat masakannya.
import type { FastifyInstance } from 'fastify';
import { AKRAB_RESEP, MASAK_MAX, WARGA_BY_ID, akrabTier, bahanPakai, kedaiCaps, kedaiDay, kedaiLevel, kedaiStokTotal, kedaiTahap, resepOf } from '@kb/shared';
import type { Db } from '../db/index';
import { addItem, bad, counter, bumpCounter, credit, forbidden, getCatalog, getSettings, track } from '../lib/core';
import { requireUser } from '../lib/auth';
import { lockPet, savePet } from '../lib/state';
import { int, reqId } from '../lib/validate';
import { dishOf, hargaOf, kedaiCfg, kedaiClock, kedaiView, lockKedai, rowState, saveKedai, settleKedai } from '../lib/kedai';
import { notifyEvent } from '../lib/notify';
import { akrabOf, ensurePesanan, pesananCfg, pesananView, rahasiaTerbuka } from '../lib/pesanan';
import { grantXp, once, patch } from './game';

export default async function kedaiRoutes(app: FastifyInstance, { db }: { db: Db }) {
  const auth = { preHandler: requireUser(db) };
  const isFriend = async (t: Db, a: string, b: string) => !!(await t.one(`select 1 from friendships where user_id = $1 and friend_id = $2`, [a, b]));
  const jajanCount = async (t: Db, owner: string) => (await t.one<{ c: number }>(`select count(*)::int c from kedai_jajan where owner_id = $1 and day = $2`, [owner, kedaiDay(kedaiClock())]))?.c ?? 0;
  const resepLog = async (t: Db, uid: string) => Object.fromEntries((await t.query<{ dish: string; cooked: number }>(`select dish, cooked from resep_log where user_id = $1`, [uid])).map((r) => [r.dish, r.cooked]));

  /** pet pemain sudah cukup level & fitur menyala */
  async function gate(t: Db, uid: string, s: any) {
    const k = kedaiCfg(s);
    if (!k.on) throw bad('kedai_off', 'Dapur & Kedai sedang tutup. Coba lagi nanti, ya.');
    const pet = await lockPet(t, uid);
    if (!pet) throw bad('no_pet', 'Buat pet dulu.');
    if (pet.level < k.minLevel) throw bad('locked', `Dapur & Kedai terbuka saat ${pet.name} mencapai Lv ${k.minLevel}.`);
    return { k, pet };
  }

  app.get('/api/kedai', auth, async (req: any) => {
    const uid = req.user!.id;
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return db.tx(async (t) => {
      const { k } = await gate(t, uid, s);
      const { row, state } = await settleKedai(t, uid, s, cat);
      await saveKedai(t, uid, state, { k, cat, levelNow: row.level });
      return { kedai: kedaiView(state, row.level, k, cat, await jajanCount(t, uid)), resep: await resepLog(t, uid), rahasia: await rahasiaTerbuka(t, uid), serverNow: kedaiClock() };
    });
  });

  /* ---------------- Dapur: memasak ---------------- */

  app.post('/api/dapur/masak', auth, async (req: any) => {
    const uid = req.user!.id;
    const b = req.body ?? {};
    const qty = int(Number(b.qty ?? 1), 'Jumlah porsi', { min: 1, max: MASAK_MAX });
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const d = dishOf(cat, String(b.dish ?? ''));
    if (!d) throw bad('invalid', 'Resep tidak dikenal.');
    return once(db, uid, reqId(b.requestId), async (t) => {
      const { k, pet } = await gate(t, uid, s);
      const row = await lockKedai(t, uid);
      if (d.resep.lv > row.level) throw bad('resep_locked', `Resep ${d.item.name} terbuka di kedai tingkat ${d.resep.lv}.`);
      // resep rahasia seorang warga: terbuka setelah akrab dengannya (Pesanan Warga)
      if (d.resep.rahasia && !(await rahasiaTerbuka(t, uid)).includes(d.resep.rahasia)) {
        throw bad('resep_rahasia', `${d.item.name} adalah resep rahasia ${WARGA_BY_ID[d.resep.rahasia]?.name ?? 'warga'}. Antar pesanannya sampai kalian akrab, nanti resepnya diajarkan.`);
      }
      const inv = Object.fromEntries((await t.query<{ item_id: string; qty: number }>(`select item_id, qty from inventory where user_id = $1 and qty > 0 for update`, [uid])).map((r) => [r.item_id, r.qty]));
      const use = bahanPakai(d.resep, qty, inv, cat.items);
      if (!use) throw bad('bahan_kurang', `Bahan untuk ${qty} porsi ${d.item.name} belum cukup.`);
      for (const u of use) await addItem(t, uid, u.id, -u.n);
      await addItem(t, uid, d.item.id, qty);
      const log = (await t.one<{ cooked: number; baru: boolean }>(
        `insert into resep_log (user_id, dish, cooked) values ($1,$2,$3)
         on conflict (user_id, dish) do update set cooked = resep_log.cooked + excluded.cooked returning cooked, (xmax = 0) as baru`, [uid, d.item.id, qty]))!;
      // XP pet per porsi, dibatasi per hari
      let levelUp: number | null = null;
      const used = await counter(t, uid, 'masak_xp');
      const xp = Math.max(0, Math.min(k.masakXp * qty, k.masakXpPerDay - used));
      if (xp > 0) {
        await bumpCounter(t, uid, 'masak_xp', k.masakXpPerDay, xp);
        const lv = await grantXp(t, uid, pet, xp);
        await savePet(t, uid, { level: lv.level, xp: lv.xp });
        if (lv.levelsGained) levelUp = lv.level;
      }
      for (let i = 0; i < qty; i++) await track(t, uid, 'masak', { dish: d.item.id });
      return { ok: true, dish: d.item.id, qty, xp, levelUp, baru: !!log.baru, cooked: log.cooked, used: use, ...(await patch(t, uid, ['pet', 'wallet', 'inventory'])) };
    });
  });

  /* ---------------- Kedai: isi rak, tarik, ambil laci ---------------- */

  app.post('/api/kedai/stok', auth, async (req: any) => {
    const uid = req.user!.id;
    const b = req.body ?? {};
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const d = dishOf(cat, String(b.dish ?? ''));
    if (!d) throw bad('invalid', 'Hanya masakan dari Dapur yang bisa dijual di kedai.');
    return once(db, uid, reqId(b.requestId), async (t) => {
      const { k } = await gate(t, uid, s);
      const { row, state } = await settleKedai(t, uid, s, cat);
      const caps = kedaiCaps(row.level, k);
      const slot = int(Number(b.slot), 'Rak', { min: 0, max: caps.slots - 1 });
      const cur = state.stock[slot] ?? null;
      if (cur && cur.dish !== d.item.id) throw bad('slot_isi', 'Rak itu masih berisi masakan lain. Tunggu habis atau tarik dulu.');
      // satu masakan satu rak (supaya rak tidak diisi masakan yang sama semua)
      if (state.stock.some((x, i) => x && i !== slot && x.dish === d.item.id)) throw bad('sudah_ada', `${d.item.name} sudah ada di rak lain.`);
      const room = caps.stack - (cur?.qty ?? 0);
      if (room <= 0) throw bad('rak_penuh', 'Rak itu sudah penuh.');
      // tanpa jumlah: isi sebanyak yang ada di Tas, sampai rak penuh
      const punya = (await t.one<{ qty: number }>(`select qty from inventory where user_id = $1 and item_id = $2 for update`, [uid, d.item.id]))?.qty ?? 0;
      if (punya < 1) throw bad('not_owned', `${d.item.name} tidak ada di Tas. Masak dulu di Dapur.`);
      const qty = b.qty === undefined || b.qty === null ? Math.min(room, punya) : int(Number(b.qty), 'Jumlah porsi', { min: 1, max: 99 });
      if (qty > room) throw bad('rak_penuh', `Rak itu hanya muat ${room} porsi lagi.`);
      await addItem(t, uid, d.item.id, -qty);
      while (state.stock.length <= slot) state.stock.push(null);
      state.stock[slot] = { dish: d.item.id, qty: (cur?.qty ?? 0) + qty };
      // pembeli pertama datang satu jeda sesudah rak pertama terisi
      if (state.nextSaleAt === null) state.nextSaleAt = kedaiClock() + k.intervalMin * 60_000;
      await saveKedai(t, uid, state, { k, cat, levelNow: row.level });
      await track(t, uid, 'kedai_stok', { dish: d.item.id, qty });
      return { ok: true, kedai: kedaiView(state, row.level, k, cat, await jajanCount(t, uid)), ...(await patch(t, uid, ['inventory'])) };
    });
  });

  app.post('/api/kedai/tarik', auth, async (req: any) => {
    const uid = req.user!.id;
    const b = req.body ?? {};
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return once(db, uid, reqId(b.requestId), async (t) => {
      const { k } = await gate(t, uid, s);
      const { row, state } = await settleKedai(t, uid, s, cat);
      const slot = int(Number(b.slot), 'Rak', { min: 0, max: 7 });
      const cur = state.stock[slot];
      if (!cur) throw bad('kosong', 'Rak itu sudah kosong.');
      state.stock[slot] = null;
      if (!kedaiStokTotal(state)) state.nextSaleAt = null;
      // masakan yang sudah tidak ada di katalog tidak dikembalikan (raknya tetap dikosongkan)
      if (cat.byId.get(cur.dish)) await addItem(t, uid, cur.dish, cur.qty);
      await saveKedai(t, uid, state, { k, cat, levelNow: row.level });
      return { ok: true, kedai: kedaiView(state, row.level, k, cat, await jajanCount(t, uid)), ...(await patch(t, uid, ['inventory'])) };
    });
  });

  app.post('/api/kedai/ambil', auth, async (req: any) => {
    const uid = req.user!.id;
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return once(db, uid, reqId(req.body?.requestId), async (t) => {
      const { k } = await gate(t, uid, s);
      const { row, state } = await settleKedai(t, uid, s, cat);
      const coin = state.till, porsi = state.pending;
      if (coin <= 0 && porsi <= 0) throw bad('laci_kosong', 'Laci kedai masih kosong. Isi rak dulu, nanti warga datang membeli.');
      state.till = 0; state.pending = 0;
      if (coin > 0) await credit(t, uid, 'coin', coin, 'kedai', kedaiDay(kedaiClock()));
      // naik tingkat (bisa lebih dari satu sekaligus) dirayakan saat laci diambil
      const lv = kedaiLevel(state.soldTotal, k);
      const levelUp = lv.level > row.level ? lv.level : null;
      await saveKedai(t, uid, state, { k, cat, level: levelUp ?? undefined, earned: coin, levelNow: levelUp ?? row.level });
      for (let i = 0; i < Math.min(porsi, 60); i++) await track(t, uid, 'kedai_jual', {});
      if (levelUp) await track(t, uid, 'kedai_naik', { level: levelUp });
      const level = levelUp ?? row.level;
      return {
        ok: true, coin, porsi,
        levelUp: levelUp ? { level, tahap: kedaiTahap(level), tahapBaru: kedaiTahap(level) > kedaiTahap(row.level), caps: kedaiCaps(level, k), resep: cat.items.filter((i) => { const r = resepOf(i); return i.active && i.kind === 'food' && !!r && !r.rahasia && r.lv > row.level && r.lv <= level; }).map((i) => i.id) } : null,
        kedai: kedaiView(state, level, k, cat, await jajanCount(t, uid)), ...(await patch(t, uid, ['wallet'])),
      };
    });
  });

  /* ---------------- Pesanan Warga ---------------- */

  app.get('/api/pesanan', auth, async (req: any) => {
    const uid = req.user!.id;
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const cfg = pesananCfg(s);
    return db.tx(async (t) => {
      await gate(t, uid, s);
      if (!cfg.on) return { on: false, pesanan: [], akrab: await akrabOf(t, uid, cfg), serverNow: kedaiClock() };
      return { on: true, pesanan: pesananView(await ensurePesanan(t, uid, s, cat)), akrab: await akrabOf(t, uid, cfg), akrabAt: cfg.akrabAt, serverNow: kedaiClock() };
    });
  });

  app.post('/api/pesanan/antar', auth, async (req: any) => {
    const uid = req.user!.id;
    const b = req.body ?? {};
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const cfg = pesananCfg(s);
    if (!cfg.on) throw bad('pesanan_off', 'Pesanan warga sedang libur. Coba lagi nanti, ya.');
    const slot = int(Number(b.slot), 'Pesanan', { min: 0, max: 20 });
    return once(db, uid, reqId(b.requestId), async (t) => {
      const { pet } = await gate(t, uid, s);
      await ensurePesanan(t, uid, s, cat);
      const day = kedaiDay(kedaiClock());
      const o = await t.one<{ npc: string; dish: string; qty: number; coin: number; done_at: Date | null }>(
        `select npc, dish, qty, coin, done_at from pesanan where user_id = $1 and day = $2 and slot = $3 for update`, [uid, day, slot]);
      const w = o ? WARGA_BY_ID[o.npc] : undefined;
      if (!o || !w) throw bad('invalid', 'Pesanan itu sudah tidak ada. Pesanan berganti tiap pukul 06.00.');
      if (o.done_at) throw bad('sudah_diantar', `Pesanan ${w.name} sudah kamu antar.`);
      const dish = cat.byId.get(o.dish);
      const punya = (await t.one<{ qty: number }>(`select qty from inventory where user_id = $1 and item_id = $2 for update`, [uid, o.dish]))?.qty ?? 0;
      if (punya < o.qty) throw bad('belum_cukup', `${w.name} memesan ${o.qty} ${dish?.name ?? 'masakan'}; di Tas baru ada ${punya}. Masak dulu di Dapur, ya.`);
      await addItem(t, uid, o.dish, -o.qty);
      await t.query(`update pesanan set done_at = now() where user_id = $1 and day = $2 and slot = $3`, [uid, day, slot]);
      await credit(t, uid, 'coin', o.coin, 'pesanan', `${day}:${o.npc}`);
      let levelUp: number | null = null;
      if (cfg.xp > 0) { const lv = await grantXp(t, uid, pet, cfg.xp); await savePet(t, uid, { level: lv.level, xp: lv.xp }); if (lv.levelsGained) levelUp = lv.level; }
      // keakraban +1; naik tahap: cerita terbuka + hadiah (koin / resep rahasia / Mutiara)
      const ak = (await t.one<{ orders: number; tier: number }>(
        `insert into warga_akrab (user_id, npc, orders) values ($1,$2,1)
         on conflict (user_id, npc) do update set orders = warga_akrab.orders + 1, updated_at = now() returning orders, tier`, [uid, o.npc]))!;
      const tier = akrabTier(ak.orders, cfg).tier;
      let naik: null | { npc: string; tier: number; cerita: string[]; coin: number; pearl: number; resep: string[] } = null;
      if (tier > ak.tier) {
        await t.query(`update warga_akrab set tier = $3 where user_id = $1 and npc = $2`, [uid, o.npc, tier]);
        naik = { npc: o.npc, tier, cerita: [], coin: 0, pearl: 0, resep: [] };
        for (let k = ak.tier + 1; k <= tier; k++) {
          naik.cerita.push(w.cerita[k - 1] ?? '');
          if (k === 1 && cfg.akrabCoin > 0) { await credit(t, uid, 'coin', cfg.akrabCoin, 'akrab', o.npc); naik.coin += cfg.akrabCoin; }
          if (k === AKRAB_RESEP) naik.resep.push(...cat.items.filter((i) => i.active && i.kind === 'food' && resepOf(i)?.rahasia === o.npc).map((i) => i.id));
          if (k === 3 && cfg.akrabPearl > 0) { await credit(t, uid, 'pearl', cfg.akrabPearl, 'akrab', o.npc); naik.pearl += cfg.akrabPearl; }
          await track(t, uid, 'warga_akrab', { npc: o.npc, tier: k });
        }
      }
      await track(t, uid, 'pesanan', { npc: o.npc, dish: o.dish });
      return {
        ok: true, npc: o.npc, coin: o.coin, xp: cfg.xp, levelUp, naik,
        pesanan: pesananView(await ensurePesanan(t, uid, s, cat)), akrab: await akrabOf(t, uid, cfg), rahasia: await rahasiaTerbuka(t, uid),
        ...(await patch(t, uid, ['pet', 'wallet', 'inventory'])),
      };
    });
  });

  /* ---------------- jajan di kedai teman ---------------- */

  /** kedai seorang teman, untuk tamu: isi rak & harga, boleh jajan atau tidak */
  app.get('/api/kedai/of/:id', auth, async (req: any) => {
    const me = req.user!.id, owner = String(req.params.id);
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const k = kedaiCfg(s);
    if (!k.on) return { on: false };
    return db.tx(async (t) => {
      const has = await t.one(`select 1 from kedai where user_id = $1`, [owner]);
      if (!has) return { on: true, ada: false };
      const { row, state } = await settleKedai(t, owner, s, cat);
      await saveKedai(t, owner, state, { k, cat, levelNow: row.level });
      const friend = me !== owner && (await isFriend(t, me, owner));
      const day = kedaiDay(kedaiClock());
      const sudah = !!(await t.one(`select 1 from kedai_jajan where owner_id = $1 and buyer_id = $2 and day = $3`, [owner, me, day]));
      const hari = await jajanCount(t, owner);
      return {
        on: true, ada: true, level: row.level, tahap: kedaiTahap(row.level), stok: kedaiStokTotal(state),
        stock: state.stock.map((x, i) => (x ? { slot: i, dish: x.dish, qty: x.qty, harga: hargaOf(cat)(x.dish) } : null)).filter(Boolean),
        jajan: { on: k.jajan.on, friend, sudah, penuh: hari >= k.jajan.perDay, boleh: k.jajan.on && friend && !sudah && hari < k.jajan.perDay },
      };
    });
  });

  app.post('/api/kedai/jajan', auth, async (req: any) => {
    const me = req.user!;
    const b = req.body ?? {};
    const owner = String(b.owner ?? '');
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const k = kedaiCfg(s);
    if (!k.on || !k.jajan.on) throw bad('kedai_off', 'Jajan di kedai teman sedang ditutup.');
    if (!owner || owner === me.id) throw bad('invalid', 'Jajan hanya bisa di kedai teman.');
    const res = await once(db, me.id, reqId(b.requestId), async (t) => {
      if (!(await isFriend(t, me.id, owner))) throw forbidden('Jajan hanya bisa di kedai teman.');
      const has = await t.one(`select 1 from kedai where user_id = $1`, [owner]);
      if (!has) throw bad('kosong', 'Temanmu belum membuka kedai.');
      const { row, state } = await settleKedai(t, owner, s, cat);
      const slot = int(Number(b.slot), 'Rak', { min: 0, max: 7 });
      const cur = state.stock[slot];
      const d = cur ? dishOf(cat, cur.dish) : null;
      if (!cur || !d) throw bad('kosong', 'Masakan itu baru saja habis.');
      const day = kedaiDay(kedaiClock());
      if (await t.one(`select 1 from kedai_jajan where owner_id = $1 and buyer_id = $2 and day = $3`, [owner, me.id, day])) throw bad('jajan_sudah', 'Hari ini kamu sudah jajan di kedai ini. Besok lagi, ya!');
      if ((await jajanCount(t, owner)) >= k.jajan.perDay) throw bad('jajan_penuh', 'Kedai ini sudah ramai dijajani hari ini. Coba lagi besok.');
      const harga = d.resep.harga, tip = Math.round((harga * k.jajan.tipPct) / 100);
      await credit(t, me.id, 'coin', -harga, 'jajan', owner);
      await addItem(t, me.id, d.item.id, 1);
      cur.qty--;
      if (cur.qty <= 0) state.stock[slot] = null;
      if (!kedaiStokTotal(state)) state.nextSaleAt = null;
      state.till += harga + tip; state.pending++; state.soldTotal++;
      await saveKedai(t, owner, state, { k, cat, levelNow: row.level });
      // indeks unik (owner, buyer, day): dua permintaan bersamaan hanya satu yang lolos
      await t.query(`insert into kedai_jajan (owner_id, buyer_id, dish, coin, tip, day) values ($1,$2,$3,$4,$5,$6)`, [owner, me.id, d.item.id, harga, tip, day]);
      await track(t, me.id, 'jajan', { dish: d.item.id });
      await track(t, owner, 'kedai_dijajani', { dish: d.item.id });
      return { ok: true, dish: d.item.id, harga, tip, ...(await patch(t, me.id, ['wallet', 'inventory'])) };
    });
    // kabari pemilik (di luar transaksi; gagal kirim tidak membatalkan jajan)
    notifyEvent(db, owner, 'kedai_jajan', { teman: me.display_name ?? 'Temanmu', masakan: cat.byId.get(res.dish)?.name ?? 'masakan', koin: res.harga + res.tip }, { log: app.log }).catch(() => {});
    return res;
  });
}
