import type { FastifyInstance } from 'fastify';
import { SAHABAT_BELI, SAHABAT_BY_ITEM, SAHABAT_INFO, SAHABAT_NAME_MAX, UMANG_DEFAULT, edisiLabel, isEdisi, tanggalWIB, WEAR_SLOTS, ACTIVITY_ANIMS, ACTIVITY_SPOTS, activityFits, activityMessage, addXp, GAMES, applyNeedDelta, fits, NEED_KEYS, rotOf, PET_COLORS, PET_PARTS, PREMIUM_SET_BY_KEY, partLevel, planProblem, pearlPrice, promosOf, setPrice, type Needs } from '@kb/shared';

const PART_LABEL = { ear: 'Telinga', pattern: 'Motif', eyes: 'Mata', tail: 'Ekor' } as const;
/** Validasi bagian tubuh pet: harus dikenal dan sudah terbuka di level pet sekarang. */
function partFor(kind: keyof typeof PART_LABEL, value: unknown, level: number) {
  const key = oneOf(value, PART_LABEL[kind], PET_PARTS[kind].map((p) => p[0]));
  const need = partLevel(kind, key);
  if (level < need) throw bad('locked', `${PART_LABEL[kind]} ini terbuka di Lv ${need}.`);
  return key;
}
import type { Db } from '../db/index';
import {
  addItem, bad, checkName, coinMultiplier, cooldown, counter, credit, getCatalog, getSettings,
  HttpError, notFound, purchasable, today, track, yesterday, bumpCounter, type Catalog, type CatalogItem,
} from '../lib/core';
import type { Settings } from '@kb/shared';
import { claimFurniture, occupyMs } from '../lib/facility';
import { requireUser } from '../lib/auth';
import { J, loadRooms, lockPet, maxItemsFor, petView, playerState, publicCatalog, roomMeta, savePet, currentNeeds, currentWeight, assertAwake, assertHealthy, isAsleep, isSick, wakePet, crumbsNow } from '../lib/state';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const roomIdOf = (v: unknown) => {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v !== 'string' || !UUID.test(v)) throw bad('invalid_room', 'Ruangan tidak valid.');
  return v;
};
import { int, obj, oneOf, reqId, str } from '../lib/validate';
import { claimQuest, questEvent, questList, questSummary } from '../lib/quests';
import { forgetHouseRooms } from './house';
import { assertNotWorking } from '../lib/kerja';
import { buddyView, grantBuddy, sahabatState } from '../lib/sahabat';

/** Jalankan mutasi sekali saja per requestId (aman dari klik ganda / retry di sinyal lemah). */
export async function once<T>(db: Db, userId: string, requestId: string | undefined, fn: (t: Db) => Promise<T>): Promise<T> {
  if (requestId) {
    const prev = await db.one<{ response: T }>(`select response from idempotency where user_id = $1 and request_id = $2`, [userId, requestId]);
    if (prev) return prev.response;
  }
  try {
    return await db.tx(async (t) => {
      const res = await fn(t);
      if (requestId) await t.query(`insert into idempotency (user_id, request_id, response) values ($1,$2,$3::text::jsonb)`, [userId, requestId, J(res)]);
      return res;
    });
  } catch (e: any) {
    if (requestId && e?.code === '23505') {
      const prev = await db.one<{ response: T }>(`select response from idempotency where user_id = $1 and request_id = $2`, [userId, requestId]);
      if (prev) return prev.response;
    }
    throw e;
  }
}

/** Bagian state yang berubah setelah aksi, supaya respons tetap kecil. */
export async function patch(db: Db, userId: string, parts: ('pet' | 'wallet' | 'inventory' | 'room' | 'garden' | 'limits')[]) {
  const out: Record<string, unknown> = {};
  const s = await getSettings(db);
  if (parts.includes('pet')) {
    const p = await db.one(`select * from pets where user_id = $1`, [userId]);
    out.pet = p ? petView(p, s) : null;
  }
  if (parts.includes('wallet')) out.wallet = await db.one(`select coin, pearl from wallets where user_id = $1`, [userId]);
  if (parts.includes('inventory')) {
    const rows = await db.query<{ item_id: string; qty: number }>(`select item_id, qty from inventory where user_id = $1 and qty > 0`, [userId]);
    out.inventory = Object.fromEntries(rows.map((r) => [r.item_id, r.qty]));
  }
  if (parts.includes('room')) {
    const rooms = await loadRooms(db, userId, await getCatalog(db), s);
    out.rooms = rooms;
    out.room = rooms[0];
  }
  if (parts.includes('garden')) {
    out.garden = await db.query(`select slot, seed_id, planted_at, ready_at, watered_at, fertilized_at from garden_plots where user_id = $1 order by slot`, [userId]);
    out.gardenLevel = (await db.one<{ garden_level: number }>(`select garden_level from users where id = $1`, [userId]))?.garden_level ?? 1;
  }
  if (parts.includes('limits')) {
    const [k, f] = await Promise.all([counter(db, userId, 'karung'), counter(db, userId, 'fishing')]);
    out.limits = { karungLeft: Math.max(0, s.karung.playsPerDay - k), fishingLeft: Math.max(0, s.fishing.castsPerDay - f), games: await gamesLeft(db, userId, s) };
  }
  out.quests = await questSummary(db, userId);
  out.serverNow = Date.now();
  return out;
}

/** Sisa jatah main hari ini untuk tiap mini-game Balai Main. */
export async function gamesLeft(db: Db, userId: string, s: any) {
  const ids = Object.keys(GAMES);
  const used = await Promise.all(ids.map((id) => counter(db, userId, 'game_' + id)));
  return Object.fromEntries(ids.map((id, i) => [id, Math.max(0, Number(s.games?.[id]?.playsPerDay ?? 0) - used[i])]));
}

/** Tempat aktivitas: mebel ke-`index` (atau bagian ruangan `spot`) di ruangan `roomId` milik `ownerId`. */
export type ActivityPlace = { ownerId: string; roomId: string | null; index: number; spot: string | null; itemId?: string };

/**
 * Satu aktivitas di rumah (pakai mebel, lihat jendela/lukisan): di rumah sendiri, atau di rumah teman saat berkunjung
 * (`ownerId` = tuan rumah). Efeknya selalu ke pet pemain `uid`; cooldown & batas harian memakai kunci yang sama
 * (`act:<id>`) di rumah mana pun. Perabot dengan pose "naik ke mebel" (tidur, duduk, berendam, gowes, ...) hanya untuk
 * satu pet sekaligus per rumah. Dipanggil di dalam transaksi `once()`.
 */
export async function useActivity(t: Db, uid: string, act: any, w: ActivityPlace, o: { s: Settings; cat: Catalog; etaMs?: unknown; host?: string }) {
  const { s, cat } = o;
  const room = await t.one<{ id: string; room_item: string | null; layout: any[] }>(
    `select id, room_item, layout from rooms where user_id = $1 and ($2::uuid is null or id = $2::uuid) order by sort, id limit 1`, [w.ownerId, w.roomId]);
  if (!room) throw notFound('Ruangan tidak ditemukan.');
  let target = '', itemId: string | null = null;
  if (w.spot) {
    if (roomMeta(room.room_item, cat, s).theme === 'luar' || !activityFits(act.targets, null, w.spot)) throw bad('invalid_target', 'Aktivitas ini tidak bisa dilakukan di situ.');
    target = ACTIVITY_SPOTS[w.spot].toLowerCase();
  } else {
    const placed = (room.layout ?? [])[w.index];
    // denah di layar sudah usang (tuan rumah memindah / menjual perabot): mebel di indeks itu bukan yang diketuk
    if (w.itemId !== undefined && placed?.i !== w.itemId) throw bad('furniture_moved', 'Perabot sudah dipindah.');
    const it = placed ? cat.byId.get(placed.i) : undefined;
    if (!it || !activityFits(act.targets, it as any)) throw bad('invalid_target', 'Mebel itu tidak bisa dipakai untuk aktivitas ini.');
    target = it.name;
    itemId = it.id;
  }
  const pet = await lockPet(t, uid);
  if (!pet) throw bad('no_pet', 'Buat pet dulu.');
  // pet yang memakai perabot (di rumah sendiri atau rumah teman) tidak sedang kerja sambilan
  await assertNotWorking(t, uid, 'Pakai perabot', pet);
  if (pet.level < (act.min_level ?? 1)) throw bad('locked', `Aktivitas ini terbuka di Lv ${act.min_level}.`);
  assertAwake(pet, s);
  let needs = currentNeeds(pet, s);
  const delta: Partial<Needs> = {};
  for (const k of NEED_KEYS) { const v = Math.round(Number(act.effects?.[k]) || 0); if (v) delta[k] = v; }
  const berat = Math.round(Number(act.effects?.berat) || 0);
  if ((delta.energi ?? 0) < 0 || berat < 0) assertHealthy(pet, s);
  if ((delta.energi ?? 0) < 0 && needs.energi + (delta.energi ?? 0) < 0) throw bad('tired', `${pet.name} kecapekan. Tidur dulu.`);
  // satu pet per perabot: diperiksa & ditandai sekaligus, dilepas lagi bila aktivitas gagal di bawah
  const anim = Object.hasOwn(ACTIVITY_ANIMS, act.anim) ? ACTIVITY_ANIMS[act.anim] : null;
  let release: (() => void) | null = null;
  if (anim?.on) {
    const c = claimFurniture(w.ownerId, `${room.id}:${w.spot ? 's:' + w.spot : w.index}`, uid, pet.name, occupyMs(anim.ms, o.etaMs));
    if (!c.ok) throw bad('occupied', `${target.charAt(0).toUpperCase()}${target.slice(1)} sedang dipakai ${c.by}.`, { by: c.by });
    release = c.release;
  }
  try {
    await cooldown(t, uid, 'act:' + act.id, act.cooldown_sec);
    if (act.daily_limit > 0) await bumpCounter(t, uid, 'act:' + act.id, act.daily_limit);
    const before = needs;
    needs = applyNeedDelta(needs, delta);
    const lv = act.xp ? await grantXp(t, uid, pet, act.xp) : { level: pet.level, xp: pet.xp, levelsGained: 0 };
    const coins = act.coins ? Math.round(act.coins * coinMultiplier(cat)) : 0;
    if (coins) await credit(t, uid, 'coin', coins, 'activity', act.id);
    const rewardItem = act.reward_item && cat.byId.get(act.reward_item) ? act.reward_item : null;
    if (rewardItem) await addItem(t, uid, rewardItem, 1);
    const weight = berat ? Math.max(0, Math.min(100, currentWeight(pet, s) + berat)) : undefined;
    await savePet(t, uid, { needs, level: lv.level, xp: lv.xp, weight });
    await track(t, uid, 'activity', { id: act.id, anim: act.anim, ...(o.host ? { host: o.host } : {}) });
    if (berat < 0) await track(t, uid, 'exercise', { id: act.id });
    // perubahan kebutuhan yang benar-benar terjadi (dibatasi 0–100), untuk ditampilkan saat kebutuhan tidak terlihat
    const gained: Record<string, number> = {};
    for (const k of Object.keys(delta) as (keyof Needs)[]) { const d = Math.round(needs[k] - before[k]); if (d) gained[k] = d; }
    return {
      pet, target, itemId, coins, rewardItem,
      result: { id: act.id, coins, xp: act.xp, item: rewardItem, cooldownSec: act.cooldown_sec, levelUp: lv.levelsGained > 0 ? lv.level : null, message: activityMessage(act, pet.name, target), gained },
    };
  } catch (e) {
    release?.();
    throw e;
  }
}

/** Tambah XP pet (dan bonus koin saat naik level). Dipakai di banyak tempat. */
export async function grantXp(t: Db, userId: string, pet: { level: number; xp: number }, gain: number) {
  const s = await getSettings(t);
  const r = addXp(pet.level, pet.xp, gain, s.economy);
  if (r.levelsGained > 0 && s.economy.levelUpCoins > 0) await credit(t, userId, 'coin', s.economy.levelUpCoins * r.levelsGained, 'level_up', String(r.level));
  if (r.levelsGained > 0) await track(t, userId, 'level_up', { level: r.level });
  return r;
}

/**
 * Barang bonus sebuah item ruangan (data.bonusItems): id item yang ada di katalog & aktif, bukan ruangan, tanpa dobel,
 * paling banyak 8. Diberikan sekali saat ruangan dibeli (mebel khas, dinding & lantai khusus ruangan Mutiara).
 */
export function roomBonus(cat: Catalog, item: CatalogItem) {
  const raw: unknown = item.data?.bonusItems;
  if (!Array.isArray(raw)) return [] as string[];
  const out: string[] = [];
  for (const id of raw) {
    if (typeof id !== 'string' || out.includes(id)) continue;
    const it = cat.byId.get(id);
    if (it && it.active && it.kind !== 'room') out.push(id);
    if (out.length >= 8) break;
  }
  return out;
}

/** Item yang dimiliki pemain: di tas, terpasang di ruangan, atau dipakai sebagai dinding/lantai. */
async function ownedOf(q: Db, uid: string, ids: string[]) {
  const [inv, placed, deco] = await Promise.all([
    q.query<{ item_id: string }>(`select item_id from inventory where user_id = $1 and qty > 0 and item_id = any($2::text[])`, [uid, ids]),
    q.query<{ i: string }>(`select distinct p->>'i' as i from rooms r, jsonb_array_elements(r.layout) p where r.user_id = $1 and p->>'i' = any($2::text[])`, [uid, ids]),
    q.query<{ wall: string | null; floor: string | null }>(`select wall, floor from rooms where user_id = $1`, [uid]),
  ]);
  const own = new Set<string>([...inv.map((r) => r.item_id), ...placed.map((r) => r.i)]);
  for (const r of deco) { if (r.wall && ids.includes(r.wall)) own.add(r.wall); if (r.floor && ids.includes(r.floor)) own.add(r.floor); }
  return own;
}

export default async function gameRoutes(app: FastifyInstance, { db }: { db: Db }) {
  const auth = { preHandler: requireUser(db) };

  app.get('/api/catalog', async (req, reply) => {
    const [cat, s] = await Promise.all([getCatalog(db), getSettings(db)]);
    const etag = `"cat-${cat.version}-${JSON.stringify(s).length}"`;
    reply.header('ETag', etag).header('Cache-Control', 'no-cache');
    if (req.headers['if-none-match'] === etag) return reply.code(304).send();
    return publicCatalog(cat, s);
  });

  /* ---------------- pet ---------------- */

  app.post('/api/pet', auth, async (req: any) => {
    const u = req.user!;
    const name = await checkName(db, str(req.body?.name, 'Nama pet')!);
    const owner = req.body?.ownerName ? await checkName(db, str(req.body.ownerName, 'Nama kamu')!) : null;
    const color = oneOf(req.body?.color, 'Warna', PET_COLORS);
    const ear = partFor('ear', req.body?.ear, 1);
    const s = await getSettings(db);
    const st = s.needs.start;
    const r = await db.one(
      `insert into pets (user_id, name, color, ear, kenyang, bersih, ceria, energi) values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (user_id) do nothing returning user_id`,
      [u.id, name, color, ear, st.kenyang, st.bersih, st.ceria, st.energi],
    );
    if (!r) throw new HttpError(409, 'pet_exists', 'Kamu sudah punya pet.');
    // tanpa nama pemilik, pakai nama pet (bukan "Tamu") supaya mudah dikenali teman
    await db.query(`update users set display_name = $2 where id = $1 and ($3::boolean or display_name = 'Tamu')`, [u.id, owner ?? name, !!owner]);
    await track(db, u.id, 'pet_created', { color, ear });
    return { ok: true, state: await playerState(db, u.id) };
  });

  app.post('/api/pet/look', auth, async (req: any) => {
    const u = req.user!;
    const body = obj(req.body, 'body');
    const cat = await getCatalog(db);
    return db.tx(async (t) => {
      const pet = await lockPet(t, u.id);
      if (!pet) throw bad('no_pet', 'Buat pet dulu.');
      const color = body.color !== undefined ? oneOf(body.color, 'Warna', PET_COLORS) : pet.color;
      const ear = body.ear !== undefined ? partFor('ear', body.ear, pet.level) : pet.ear;
      const pattern = body.pattern !== undefined ? partFor('pattern', body.pattern, pet.level) : (pet as any).pattern;
      const eyes = body.eyes !== undefined ? partFor('eyes', body.eyes, pet.level) : (pet as any).eyes;
      const tail = body.tail !== undefined ? partFor('tail', body.tail, pet.level) : (pet as any).tail;
      const wear: Record<string, string> = { ...(pet.wear ?? {}) };
      if (body.wear !== undefined) {
        const w = obj(body.wear, 'wear');
        for (const slot of WEAR_SLOTS) {
          if (!(slot in w)) continue;
          const id = w[slot];
          if (id === null) { delete wear[slot]; continue; }
          const item = cat.byId.get(String(id));
          if (!item || item.kind !== 'wear' || (item.data?.slot ?? 'head') !== slot) throw bad('invalid_wear', 'Pakaian tidak cocok untuk bagian itu.');
          const own = await t.one(`select qty from inventory where user_id = $1 and item_id = $2 and qty > 0`, [u.id, item.id]);
          if (!own) throw bad('not_owned', 'Kamu belum punya pakaian itu.');
          wear[slot] = item.id;
        }
      }
      await t.query(`update pets set color = $2, ear = $3, wear = $4::text::jsonb, pattern = $5, eyes = $6, tail = $7 where user_id = $1`, [u.id, color, ear, J(wear), pattern, eyes, tail]);
      if (body.wear !== undefined && Object.values(obj(body.wear, 'wear')).some((v) => v)) await track(t, u.id, 'wear');
      return { ok: true, ...(await patch(t, u.id, ['pet'])) };
    });
  });

  /* ---------------- tugas ---------------- */

  app.get('/api/quests', auth, async (req: any) => questList(db, req.user!.id));

  app.post('/api/quests/:id/claim', auth, async (req: any) => {
    const u = req.user!;
    const id = String(req.params.id);
    if (!/^[a-z0-9-]{1,48}$/.test(id)) throw bad('invalid', 'Tugas tidak valid.');
    return db.tx(async (t) => {
      const r = await claimQuest(t, u.id, id);
      return { ok: true, ...r, list: await questList(t, u.id), ...(await patch(t, u.id, ['wallet', 'pet'])) };
    });
  });

  app.post('/api/pet/name', auth, async (req: any) => {
    const name = await checkName(db, str(req.body?.name, 'Nama pet')!);
    await db.query(`update pets set name = $2 where user_id = $1`, [req.user!.id, name]);
    return { ok: true, ...(await patch(db, req.user!.id, ['pet'])) };
  });

  app.post('/api/me/name', auth, async (req: any) => {
    const name = await checkName(db, str(req.body?.name, 'Nama kamu')!);
    await db.query(`update users set display_name = $2 where id = $1`, [req.user!.id, name]);
    return { ok: true, displayName: name };
  });

  /* ---------------- aksi di rumah ---------------- */

  app.post('/api/action', auth, async (req: any) => {
    const u = req.user!;
    const type = oneOf(req.body?.type, 'Aksi', ['makan', 'mandi', 'main', 'tidur', 'elus'] as const);
    // 'tidur' kini = matikan lampu (tidur sungguhan); tetap diterima dari PWA versi lama
    if (type === 'tidur') return sleepStart(u, reqId(req.body?.requestId));
    const itemId = req.body?.itemId ? String(req.body.itemId) : undefined;
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const mult = coinMultiplier(cat);
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      const pet = await lockPet(t, u.id);
      if (!pet) throw bad('no_pet', 'Buat pet dulu.');
      // pet sedang kerja sambilan: rawat pet (makan, mandi, main, elus) setelah pulang
      await assertNotWorking(t, u.id, ({ makan: 'Makan', mandi: 'Mandi', main: 'Main', elus: 'Mengelus' } as const)[type], pet);
      let needs: Needs = currentNeeds(pet, s);
      let delta: Partial<Needs> = {};
      let xp = 0;
      let coins = 0;
      let weight: number | undefined;
      let cured = false;
      const a = s.actions;
      if (type !== 'elus') assertAwake(pet, s);
      if (type === 'makan') {
        const item = itemId ? cat.byId.get(itemId) : undefined;
        if (!item || item.kind !== 'food') throw bad('invalid_item', 'Pilih makanan dari tas.');
        const cure = !!item.data?.cure;
        if (needs.kenyang >= 99 && !(cure && isSick(pet, s))) throw bad('full', `${pet.name} masih kenyang.`);
        await addItem(t, u.id, item.id, -1);
        delta = item.data?.effects ?? {};
        xp = a.makan.xp;
        // kebanyakan makan → berat bertambah (tampak gembul)
        const excess = Math.max(0, needs.kenyang + Number(delta.kenyang ?? 0) - 100);
        weight = Math.min(100, currentWeight(pet, s) + excess * Number((s as any).weight.perExcess ?? 0));
        if (cure && pet.sick_at) {
          await t.query(`update pets set sick_at = null where user_id = $1`, [u.id]);
          cured = true;
          await track(t, u.id, 'cure', { itemId: item.id });
        }
      } else if (type === 'mandi') {
        await cooldown(t, u.id, 'mandi', a.mandi.cooldownSec);
        delta = { bersih: a.mandi.bersih };
        xp = a.mandi.xp;
      } else if (type === 'main') {
        assertHealthy(pet, s);
        if (needs.energi < a.main.minEnergi) throw bad('tired', `${pet.name} kecapekan. Tidur dulu.`);
        await cooldown(t, u.id, 'main', a.main.cooldownSec);
        delta = { ceria: a.main.ceria, energi: a.main.energi, kenyang: a.main.kenyang };
        xp = a.main.xp;
        coins = Math.round(a.main.coins * mult);
      } else {
        // elus: tidak pernah gagal, tapi XP dibatasi per hari dan per beberapa detik
        const cd = await t.one<{ until: Date }>(`select until from cooldowns where user_id = $1 and key = 'elus'`, [u.id]);
        if (!cd || new Date(cd.until).getTime() <= Date.now()) {
          await cooldown(t, u.id, 'elus', a.elus.cooldownSec);
          delta = { ceria: a.elus.ceria };
          const used = await counter(t, u.id, 'elus_xp');
          if (used < a.elus.dailyXpCap) {
            xp = a.elus.xp;
            await bumpCounter(t, u.id, 'elus_xp', Number.MAX_SAFE_INTEGER, xp);
          }
        }
      }
      for (const k of Object.keys(delta)) if (!(NEED_KEYS as readonly string[]).includes(k)) delete (delta as any)[k];
      needs = applyNeedDelta(needs, delta);
      const lv = xp ? await grantXp(t, u.id, pet, xp) : { level: pet.level, xp: pet.xp, levelsGained: 0 };
      if (coins) await credit(t, u.id, 'coin', coins, 'action:' + type);
      // elus saat tidur: hanya membelai, kebutuhan (dan hitungan tidur) tidak diubah
      if (type === 'elus' && isAsleep(pet, s)) return { ok: true, result: { type, coins: 0, xp: 0, levelUp: null, asleep: true }, ...(await patch(t, u.id, ['pet'])) };
      await savePet(t, u.id, { needs, level: lv.level, xp: lv.xp, weight });
      if (type !== 'elus') await track(t, u.id, 'action', { type });
      else if (xp || Object.keys(delta).length) await questEvent(t, u.id, 'action', { type });
      return { ok: true, result: { type, coins, xp, cured, levelUp: lv.levelsGained > 0 ? lv.level : null }, ...(await patch(t, u.id, ['pet', 'wallet', 'inventory'])) };
    });
  });

  /* ---------------- tidur dengan lampu mati ---------------- */

  async function sleepStart(u: { id: string }, requestId?: string) {
    const s = await getSettings(db);
    return once(db, u.id, requestId, async (t) => {
      const pet = await lockPet(t, u.id);
      if (!pet) throw bad('no_pet', 'Buat pet dulu.');
      await assertNotWorking(t, u.id, 'Tidur', pet);
      if (isAsleep(pet, s)) return { ok: true, result: { type: 'tidur', coins: 0, xp: 0, levelUp: null }, ...(await patch(t, u.id, ['pet'])) };
      const needs = currentNeeds(pet, s);
      if (needs.energi >= (s as any).sleep.maxEnergiToSleep) throw bad('not_sleepy', `${pet.name} belum ngantuk. Main dulu, yuk!`);
      await savePet(t, u.id, { needs });
      await t.query(`update pets set sleep_from = now() where user_id = $1`, [u.id]);
      await track(t, u.id, 'sleep_start');
      return { ok: true, result: { type: 'tidur', coins: 0, xp: 0, levelUp: null }, ...(await patch(t, u.id, ['pet'])) };
    });
  }

  app.post('/api/sleep', auth, async (req: any) => {
    const u = req.user!;
    const on = req.body?.on !== false;
    if (on) return sleepStart(u, reqId(req.body?.requestId));
    const s = await getSettings(db);
    return db.tx(async (t) => {
      const pet = await lockPet(t, u.id);
      if (!pet) throw bad('no_pet', 'Buat pet dulu.');
      if (pet.sleep_from) await wakePet(t, pet, s);
      return { ok: true, ...(await patch(t, u.id, ['pet'])) };
    });
  });

  /* ---------------- sapu remah & bulu rontok ---------------- */

  app.post('/api/sweep', auth, async (req: any) => {
    const u = req.user!;
    const s = await getSettings(db);
    const c = (s as any).crumbs;
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      const pet = await lockPet(t, u.id);
      if (!pet) throw bad('no_pet', 'Buat pet dulu.');
      const n = crumbsNow(pet, s);
      if (n <= 0) throw bad('no_crumbs', 'Lantainya sudah bersih.');
      // sisa remah tetap di lantai: geser dasar hitungan
      await t.query(`update pets set crumbs_at = now() - ($2::float8 * interval '1 minute') where user_id = $1`, [u.id, (n - 1) * c.everyMinutes]);
      const used = await counter(t, u.id, 'sweep');
      const coins = used < c.dailyMax ? c.coins : 0;
      await bumpCounter(t, u.id, 'sweep', Number.MAX_SAFE_INTEGER);
      if (coins) await credit(t, u.id, 'coin', coins, 'sweep');
      await track(t, u.id, 'sweep');
      return { ok: true, coins, ...(await patch(t, u.id, ['pet', 'wallet'])) };
    });
  });

  /* ---------------- toko ---------------- */

  app.post('/api/shop/buy', auth, async (req: any) => {
    const u = req.user!;
    const itemId = str(req.body?.itemId, 'Item', { max: 64 })!;
    const qty = int(req.body?.qty, 'Jumlah', { min: 1, max: 20, def: 1 });
    const currency = oneOf(req.body?.currency ?? 'coin', 'Mata uang', ['coin', 'pearl'] as const);
    const cat = await getCatalog(db);
    const item = cat.byId.get(itemId);
    if (!purchasable(cat, item)) {
      // edisi terbatas di luar masa jualnya: sebut kapan berakhir / mulai (pemilik lama tetap menyimpan barangnya)
      const now = Date.now();
      if (item?.active && isEdisi(item)) {
        const what = `${item.name} (${edisiLabel(item)})`;
        if (item.available_to && new Date(item.available_to).getTime() <= now) throw bad('not_for_sale', `Masa jual ${what} sudah berakhir pada ${tanggalWIB(item.available_to, true)}. Nantikan edisi berikutnya, ya!`);
        if (item.available_from && new Date(item.available_from).getTime() > now) throw bad('not_for_sale', `${what} baru dijual mulai ${tanggalWIB(item.available_from, true)}. Tunggu sebentar lagi, ya!`);
      }
      throw bad('not_for_sale', 'Barang ini sedang tidak dijual.');
    }
    // harga Mutiara setelah promo (Pengaturan › promo); sama dengan yang ditampilkan game
    const pp = currency === 'pearl' ? pearlPrice(item, promosOf(await getSettings(db))) : null;
    const price = currency === 'coin' ? item!.price_coin : pp!.price;
    if (!price) throw bad('wrong_currency', currency === 'coin' ? 'Barang ini dibeli dengan Mutiara.' : 'Barang ini dibeli dengan koin.');
    // harga berubah sejak dilihat (mis. promo baru mulai / berakhir): minta konfirmasi ulang
    const expect = req.body?.price === undefined || req.body?.price === null ? NaN : Number(req.body.price);
    if (Number.isFinite(expect) && expect !== price) throw bad('price_changed', `Harga ${item!.name} sekarang ${price} ${currency === 'coin' ? 'koin' : 'Mutiara'}. Cek lagi, lalu beli.`, { price });
    const promoTag = pp?.promo ? { promo: pp.promo.id, base: pp.base } : {};
    // bibit kebun yang terkunci level pet (data.minLevel)
    const minLv = item!.kind === 'seed' ? Number(item!.data?.minLevel) || 1 : 1;
    if (minLv > 1 && ((await db.one<{ level: number }>(`select level from pets where user_id = $1`, [u.id]))?.level ?? 1) < minLv) throw bad('locked', `${item!.name} terbuka di Lv ${minLv}.`);
    // Sahabat Mungil (Pondok Sahabat / Toko Mutiara): satu per jenis, langsung jadi sahabat (bukan barang di Tas)
    if (item!.kind === 'sahabat') {
      const sp = SAHABAT_BY_ITEM[itemId];
      if (!sp || !SAHABAT_BELI.includes(sp)) throw bad('not_for_sale', 'Sahabat ini tidak dijual di toko.');
      const s = await getSettings(db);
      if ((s as any).sahabat?.on === false) throw bad('sahabat_off', 'Pondok Sahabat sedang tutup. Coba lagi nanti, ya.');
      if (qty !== 1) throw bad('invalid', 'Sahabat diadopsi satu per satu.');
      const name = req.body?.name ? await checkName(db, String(req.body.name).slice(0, 40)) : SAHABAT_INFO[sp].nama[0];
      if (name.length > SAHABAT_NAME_MAX) throw bad('name_length', `Nama sahabat paling panjang ${SAHABAT_NAME_MAX} huruf.`);
      return once(db, u.id, reqId(req.body?.requestId), async (t) => {
        if (!(await t.one(`select 1 from pets where user_id = $1`, [u.id]))) throw bad('no_pet', 'Buat pet dulu.');
        if (await t.one(`select 1 from pet_buddies where user_id = $1 and species = $2`, [u.id, sp])) throw bad('owned', `Kamu sudah punya ${item!.name}.`);
        await credit(t, u.id, currency, -price, 'buy', `${itemId}x1`);
        const b = await grantBuddy(t, u.id, sp, name, 'beli', sp === 'umang' ? UMANG_DEFAULT : null);
        await track(t, u.id, 'purchase', { itemId, kind: 'sahabat', currency, total: price, ...promoTag });
        return { ok: true, buddy: buddyView(b, (s as any).sahabat), sahabat: await sahabatState(t, u.id, s), ...(await patch(t, u.id, ['wallet'])) };
      });
    }
    if (item!.kind === 'room') {
      const s = await getSettings(db);
      return once(db, u.id, reqId(req.body?.requestId), async (t) => {
        if (await t.one(`select 1 from rooms where user_id = $1 and room_item = $2`, [u.id, itemId])) throw bad('owned', 'Ruangan ini sudah ada di rumahmu.');
        const n = (await t.one<{ c: number; m: number }>(`select count(*)::int c, coalesce(max(sort), 0)::int m from rooms where user_id = $1`, [u.id]))!;
        const max = Number((s as any).house?.maxRooms ?? 12);
        if (n.c >= max) throw bad('max_rooms', `Rumahmu sudah punya ${max} ruangan (batas maksimal).`);
        await credit(t, u.id, currency, -price, 'buy', `${itemId}x1`);
        const deco = (id: unknown, kind: string) => (typeof id === 'string' && cat.byId.get(id)?.kind === kind ? id : null);
        const room = (await t.one<{ id: string }>(
          `insert into rooms (user_id, room_item, name, layout, wall, floor, sort) values ($1,$2,$3,'[]'::jsonb,$4,$5,$6) returning id`,
          [u.id, itemId, item!.name, deco(item!.data?.wall, 'wallpaper'), deco(item!.data?.floor, 'floor'), n.m + 1],
        ))!;
        // barang bonus ruangan (mebel khas, dinding & lantai khususnya) masuk Tas di transaksi yang sama: sekali per ruangan
        // (ruangan hanya bisa dibeli sekali; requestId yang sama mengembalikan hasil pertama)
        const bonus = roomBonus(cat, item!);
        for (const id of bonus) await addItem(t, u.id, id, 1);
        await track(t, u.id, 'purchase', { itemId, kind: 'room', currency, total: price, ...promoTag, ...(bonus.length ? { bonus } : {}) });
        forgetHouseRooms(u.id);
        return { ok: true, roomId: room.id, bonus, ...(await patch(t, u.id, bonus.length ? ['wallet', 'room', 'inventory'] : ['wallet', 'room'])) };
      });
    }
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      await credit(t, u.id, currency, -price * qty, 'buy', `${itemId}x${qty}`);
      await addItem(t, u.id, itemId, qty);
      await track(t, u.id, 'purchase', { itemId, kind: item!.kind, currency, total: price * qty, ...promoTag });
      return { ok: true, ...(await patch(t, u.id, ['wallet', 'inventory'])) };
    });
  });

  /**
   * Paket set premium: semua item set yang belum dimiliki sekaligus, dengan diskon (Ekonomi & fitur › premium).
   * "Dimiliki" = ada di tas, terpasang di ruangan, atau dipakai sebagai dinding/lantai.
   */
  app.post('/api/shop/bundle', { ...auth, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req: any) => {
    const u = req.user!;
    const set = PREMIUM_SET_BY_KEY[String(req.body?.set ?? '')];
    if (!set) throw bad('invalid', 'Paket tidak ditemukan.');
    // katalog & pengaturan dimuat di luar transaksi (PGlite)
    const [cat, s] = await Promise.all([getCatalog(db), getSettings(db)]);
    const items = set.items.map((id) => cat.byId.get(id)).filter((it) => purchasable(cat, it) && (it?.price_pearl ?? 0) > 0) as CatalogItem[];
    if (!items.length) throw bad('not_for_sale', 'Paket ini sedang tidak dijual.');
    const expect = Number(req.body?.price);
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      const own = await ownedOf(t, u.id, items.map((i) => i.id));
      const missing = items.filter((i) => !own.has(i.id));
      if (!missing.length) throw bad('owned', 'Kamu sudah punya semua item di set ini.');
      // diskon paket & promo tidak ditumpuk: pemain mendapat yang lebih murah
      const sp = setPrice(missing, Number((s as any).premium?.bundleDiscount ?? 20), promosOf(s));
      const price = sp.price;
      // harga berubah sejak dilihat (mis. item lain baru dibeli): minta konfirmasi ulang
      if (Number.isFinite(expect) && expect !== price) throw bad('price_changed', `Harga paket sekarang ${price} Mutiara. Coba lagi.`);
      await credit(t, u.id, 'pearl', -price, 'buy', `set:${set.key}`);
      for (const it of missing) await addItem(t, u.id, it.id, 1);
      await track(t, u.id, 'purchase', { bundle: set.key, items: missing.map((i) => i.id), currency: 'pearl', total: price, via: sp.via });
      return { ok: true, items: missing.map((i) => i.id), price, ...(await patch(t, u.id, ['wallet', 'inventory'])) };
    });
  });

  /**
   * Kaca Pas (Butik): beli semua pakaian yang dicoba sekaligus. Satu transaksi: koin & Mutiara dicek untuk total
   * keranjang, jadi kalau kurang tidak ada satu pun yang terbeli. Pakaian cukup satu, yang sudah dimiliki ditolak.
   */
  app.post('/api/shop/buy-many', auth, async (req: any) => {
    const u = req.user!;
    const raw = req.body?.items;
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > WEAR_SLOTS.length * 2) throw bad('invalid', 'Pilih barang yang mau dibeli.');
    const ids = raw.map((x: unknown) => str(x, 'Item', { max: 64 })!);
    if (new Set(ids).size !== ids.length) throw bad('invalid', 'Ada barang yang dobel.');
    const [cat, st] = await Promise.all([getCatalog(db), getSettings(db)]);
    const promos = promosOf(st);
    const total = { coin: 0, pearl: 0 };
    const lines = ids.map((id: string) => {
      const it = cat.byId.get(id);
      if (!purchasable(cat, it) || it!.kind !== 'wear') throw bad('not_for_sale', `${it?.name ?? 'Barang ini'} sedang tidak dijual.`);
      const currency: 'coin' | 'pearl' = it!.price_coin > 0 ? 'coin' : 'pearl';
      const price = currency === 'coin' ? it!.price_coin : pearlPrice(it, promos).price;
      total[currency] += price;
      return { it: it!, currency, price };
    });
    // harga berubah sejak dilihat: minta konfirmasi ulang
    const expect = req.body?.total;
    if (expect && typeof expect === 'object' && (Number(expect.coin ?? 0) !== total.coin || Number(expect.pearl ?? 0) !== total.pearl)) {
      throw bad('price_changed', 'Harga berubah. Cek lagi totalnya, lalu beli.');
    }
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      const own = await ownedOf(t, u.id, ids);
      const dup = lines.find((l: (typeof lines)[number]) => own.has(l.it.id));
      if (dup) throw bad('owned', `Kamu sudah punya ${dup.it.name}.`);
      if (total.coin) await credit(t, u.id, 'coin', -total.coin, 'buy', `kacapas:${ids.join(',').slice(0, 200)}`);
      if (total.pearl) await credit(t, u.id, 'pearl', -total.pearl, 'buy', `kacapas:${ids.join(',').slice(0, 200)}`);
      for (const l of lines) {
        await addItem(t, u.id, l.it.id, 1);
        await track(t, u.id, 'purchase', { itemId: l.it.id, kind: l.it.kind, currency: l.currency, total: l.price });
      }
      return { ok: true, items: ids, total, ...(await patch(t, u.id, ['wallet', 'inventory'])) };
    });
  });

  app.post('/api/shop/sell', auth, async (req: any) => {
    const u = req.user!;
    const itemId = str(req.body?.itemId, 'Item', { max: 64 })!;
    const qty = int(req.body?.qty, 'Jumlah', { min: 1, max: 99, def: 1 });
    const cat = await getCatalog(db);
    const item = cat.byId.get(itemId);
    if (!item || item.sell_coin <= 0) throw bad('not_sellable', 'Barang ini tidak bisa dijual.');
    return once(db, u.id, reqId(req.body?.requestId), async (t) => {
      await addItem(t, u.id, itemId, -qty);
      await credit(t, u.id, 'coin', item.sell_coin * qty, 'sell', `${itemId}x${qty}`);
      await track(t, u.id, 'sell', { itemId, qty });
      return { ok: true, earned: item.sell_coin * qty, ...(await patch(t, u.id, ['wallet', 'inventory'])) };
    });
  });

  /* ---------------- ruangan ---------------- */

  app.post('/api/room', auth, async (req: any) => {
    const u = req.user!;
    const body = obj(req.body, 'body');
    const version = int(body.version, 'Versi', { min: 1 });
    const roomId = roomIdOf(body.roomId);
    if (!Array.isArray(body.layout)) throw bad('invalid', 'Susunan ruangan tidak valid.');
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const target = await db.one<{ id: string; room_item: string | null; size: number | null }>(
      `select id, room_item, size from rooms where user_id = $1 and ($2::uuid is null or id = $2::uuid) order by sort, id limit 1`, [u.id, roomId]);
    if (!target) throw notFound('Ruangan tidak ditemukan.');
    const size = roomMeta(target.room_item, cat, s, target.size).size;
    const maxItems = maxItemsFor(s, size);
    if (body.layout.length > maxItems) throw bad('too_many', `Maksimal ${maxItems} barang di ruangan ini.`);
    // r: arah perabot (kosong / 0 = awal, 1–3 = seperempat putaran); 0 tidak disimpan supaya susunan lama tetap sama
    const layout: { i: string; x: number; y: number; r?: number }[] = body.layout.map((p: any) => {
      const q: { i: string; x: number; y: number; r?: number } = { i: String(p?.i ?? ''), x: int(p?.x, 'x', { min: 0, max: size - 1 }), y: int(p?.y, 'y', { min: 0, max: size - 1 }) };
      if (p?.r !== undefined && p?.r !== null && ![0, 1, 2, 3].includes(p.r)) throw bad('invalid', 'Arah perabot tidak valid.');
      if (p?.r) q.r = p.r;
      return q;
    });
    const items: Record<string, any> = {};
    for (const p of layout) {
      const it = cat.byId.get(p.i);
      if (!it || it.kind !== 'furniture') throw bad('invalid_item', 'Ada barang yang bukan mebel.');
      // arah yang tidak tersedia untuk barang ini (putar dimatikan admin / tanpa tampak belakang): kembali ke awal
      if (p.r && !rotOf(it, p.r)) delete p.r;
      items[it.id] = it;
    }
    // cek tabrakan satu per satu (perabot yang diputar memakai ukuran petak yang ditukar)
    const placed: typeof layout = [];
    for (const p of layout) {
      if (!fits(items[p.i], p.x, p.y, placed, items, size, -1, p.r ?? 0)) throw bad('overlap', 'Ada barang yang bertumpuk atau keluar ruangan.');
      placed.push(p);
    }
    return db.tx(async (t) => {
      const room = await t.one<{ layout: any[]; version: number; wall: string | null; floor: string | null }>(`select layout, version, wall, floor from rooms where id = $1 and user_id = $2 for update`, [target.id, u.id]);
      if (!room) throw notFound('Ruangan tidak ditemukan.');
      if (room.version !== version) throw new HttpError(409, 'room_conflict', 'Ruangan diubah dari perangkat lain. Memuat ulang.', { room: { ...room, id: target.id } });
      const count = (arr: any[]) => arr.reduce((m: Record<string, number>, p: any) => ((m[p.i] = (m[p.i] ?? 0) + 1), m), {});
      const before = count(room.layout ?? []), after = count(layout);
      for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
        const diff = (after[id] ?? 0) - (before[id] ?? 0);
        if (diff !== 0) await addItem(t, u.id, id, -diff);
      }
      const theme = async (key: 'wall' | 'floor', kind: string) => {
        const v = body[key];
        if (v === undefined) return room[key];
        if (v === null) return null;
        const it = cat.byId.get(String(v));
        if (!it || it.kind !== kind) throw bad('invalid_item', 'Dekorasi tidak valid.');
        if (v !== room[key]) {
          const own = await t.one(`select 1 from inventory where user_id = $1 and item_id = $2 and qty > 0`, [u.id, it.id]);
          if (!own) throw bad('not_owned', 'Kamu belum punya dekorasi itu.');
        }
        return it.id;
      };
      const wall = await theme('wall', 'wallpaper');
      const floor = await theme('floor', 'floor');
      await t.query(`update rooms set layout = $2::text::jsonb, wall = $3, floor = $4, version = version + 1, updated_at = now() where id = $1`, [target.id, J(layout), wall, floor]);
      await track(t, u.id, 'room_save', { items: layout.length });
      return { ok: true, ...(await patch(t, u.id, ['room', 'inventory'])) };
    });
  });

  /** Denah buatan pemain masih sah? Bila tidak (bertumpuk / terpisah), semua ruangan kembali disusun otomatis. */
  async function resetPlanIfBroken(t: Db, userId: string, cat: any, s: any) {
    const rows = await t.query<{ id: string; room_item: string | null; size: number | null; gx: number | null; gy: number | null }>(
      `select id, room_item, size, gx, gy from rooms where user_id = $1 order by sort, id`, [userId]);
    const fixed = rows.filter((r) => r.gx !== null && r.gy !== null);
    if (!fixed.length) return false;
    const problem = planProblem(fixed.map((r) => ({ id: r.id, size: roomMeta(r.room_item, cat, s, r.size).size, gx: r.gx!, gy: r.gy! })));
    if (!problem) return false;
    await t.query(`update rooms set gx = null, gy = null where user_id = $1`, [userId]);
    return true;
  }

  /** Atur denah sendiri: simpan letak semua ruangan (harus tidak bertumpuk & saling menempel), atau kembali otomatis. */
  app.post('/api/room/plan', auth, async (req: any) => {
    const u = req.user!;
    const body = obj(req.body ?? {}, 'Denah');
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return db.tx(async (t) => {
      const rows = await t.query<{ id: string; room_item: string | null; size: number | null }>(
        `select id, room_item, size from rooms where user_id = $1 order by sort, id for update`, [u.id]);
      if (body.auto === true) {
        await t.query(`update rooms set gx = null, gy = null where user_id = $1`, [u.id]);
        return { ok: true, ...(await patch(t, u.id, ['room'])) };
      }
      const list = Array.isArray(body.rooms) ? body.rooms : null;
      if (!list || list.length !== rows.length) throw bad('invalid', 'Denah harus berisi semua ruanganmu.');
      const pos = new Map<string, { gx: number; gy: number }>();
      for (const p of list) {
        const id = String(p?.id ?? '');
        if (!rows.some((r) => r.id === id) || pos.has(id)) throw bad('invalid', 'Ruangan di denah tidak dikenal.');
        pos.set(id, { gx: int(p?.gx, 'Letak', { min: -1000, max: 1000 }), gy: int(p?.gy, 'Letak', { min: -1000, max: 1000 }) });
      }
      const plan = rows.map((r) => ({ id: r.id, size: roomMeta(r.room_item, cat, s, r.size).size, ...pos.get(r.id)! }));
      const problem = planProblem(plan);
      if (problem === 'overlap') throw bad('plan_overlap', 'Ada ruangan yang bertumpuk. Geser dulu supaya tidak menumpuk.');
      if (problem === 'apart') throw bad('plan_apart', 'Semua ruangan harus menempel ke ruangan lain supaya ada pintunya.');
      if (problem) throw bad('invalid', 'Letak ruangan tidak valid.');
      // simpan relatif terhadap pojok belakang rumah
      const x0 = Math.min(...plan.map((r) => r.gx)), y0 = Math.min(...plan.map((r) => r.gy));
      for (const r of plan) await t.query(`update rooms set gx = $2, gy = $3, updated_at = now() where id = $1`, [r.id, r.gx - x0, r.gy - y0]);
      await track(t, u.id, 'house_plan', { rooms: plan.length });
      return { ok: true, ...(await patch(t, u.id, ['room'])) };
    });
  });

  /** Perluas ruangan: lantai bertambah di sisi depan, mebel yang sudah ada tetap di tempatnya. */
  app.post('/api/room/expand', auth, async (req: any) => {
    const u = req.user!;
    const roomId = roomIdOf(req.body?.roomId);
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return db.tx(async (t) => {
      const room = await t.one<{ id: string; room_item: string | null; size: number | null; name: string }>(
        `select id, room_item, size, name from rooms where user_id = $1 and ($2::uuid is null or id = $2::uuid) order by sort, id limit 1 for update`, [u.id, roomId]);
      if (!room) throw notFound('Ruangan tidak ditemukan.');
      const meta = roomMeta(room.room_item, cat, s, room.size);
      if (!meta.expand) throw bad('max_size', `${room.name} sudah seluas mungkin (${meta.size}×${meta.size}).`);
      if (meta.expand.coins) await credit(t, u.id, 'coin', -meta.expand.coins, 'room_expand', `${room.id}:${meta.expand.size}`);
      await t.query(`update rooms set size = $2, version = version + 1, updated_at = now() where id = $1`, [room.id, meta.expand.size]);
      await track(t, u.id, 'room_expand', { size: meta.expand.size, coins: meta.expand.coins });
      // denah buatan pemain yang jadi bertumpuk / terpisah karena ruangan membesar: kembali disusun otomatis
      const planReset = await resetPlanIfBroken(t, u.id, cat, s);
      forgetHouseRooms(u.id);
      return { ok: true, roomId: room.id, size: meta.expand.size, coins: meta.expand.coins, planReset, ...(await patch(t, u.id, ['wallet', 'room'])) };
    });
  });

  /* ---------------- aktivitas di rumah (pakai mebel, lihat jendela/lukisan) ---------------- */

  app.post('/api/activity', auth, async (req: any) => {
    const u = req.user!;
    const b = obj(req.body, 'body');
    const id = str(b.activityId, 'Aktivitas', { max: 48 })!;
    const roomId = roomIdOf(b.roomId);
    const spot = b.spot !== undefined && b.spot !== null ? oneOf(b.spot, 'Bagian ruangan', Object.keys(ACTIVITY_SPOTS)) : null;
    const index = spot ? -1 : int(b.index, 'Mebel', { min: 0, max: 500 });
    // client baru mengirim id mebel yang diketuk: ditolak bila susunannya sudah berubah (mis. diatur di HP lain)
    const itemId = spot ? undefined : str(b.itemId, 'Mebel', { max: 64, optional: true });
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    const act = cat.activities.find((a) => a.id === id && a.active);
    if (!act) throw bad('invalid_activity', 'Aktivitas ini sedang tidak tersedia.');
    return once(db, u.id, reqId(b.requestId), async (t) => {
      const r = await useActivity(t, u.id, act, { ownerId: u.id, roomId, index, spot, itemId }, { s, cat, etaMs: b.etaMs });
      return { ok: true, result: r.result, ...(await patch(t, u.id, ['pet', 'wallet', 'inventory'])) };
    });
  });

  /* ---------------- hadiah harian ---------------- */

  app.post('/api/daily', auth, async (req: any) => {
    const u = req.user!;
    const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
    return db.tx(async (t) => {
      const last = await t.one<{ day: string; streak: number }>(`select day::text as day, streak from daily_claims where user_id = $1 order by day desc limit 1`, [u.id]);
      if (last?.day === today()) throw bad('claimed', 'Hadiah hari ini sudah diambil.');
      const streak = last?.day === yesterday() ? last.streak + 1 : 1;
      await t.query(`insert into daily_claims (user_id, day, streak) values ($1,$2,$3)`, [u.id, today(), streak]);
      const list = s.daily.coins.length ? s.daily.coins : [20];
      const idx = (streak - 1) % list.length;
      const coins = Math.round(list[idx] * coinMultiplier(cat));
      await credit(t, u.id, 'coin', coins, 'daily', String(streak));
      let pearls = 0;
      if (idx === list.length - 1 && s.daily.day7Pearls > 0) {
        pearls = s.daily.day7Pearls;
        await credit(t, u.id, 'pearl', pearls, 'daily', String(streak));
      }
      await track(t, u.id, 'daily_claim', { streak });
      return { ok: true, streak, coins, pearls, daily: { claimedToday: true, streak, lastDay: today() }, ...(await patch(t, u.id, ['wallet'])) };
    });
  });

  /* ---------------- analitik dari client ---------------- */

  const CLIENT_EVENTS = new Set(['session_start', 'tutorial_done', 'open_shop', 'open_map', 'install_prompt', 'installed', 'share_invite', 'open_pearls', 'save_nudge', 'save_nudge_later', 'ajak_alun', 'kerja_ajak']);
  app.post('/api/track', { ...auth, config: { rateLimit: { max: 60, timeWindow: '1 minute' } } }, async (req: any) => {
    const list = Array.isArray(req.body?.events) ? req.body.events.slice(0, 20) : [];
    for (const e of list) {
      if (typeof e?.name === 'string' && CLIENT_EVENTS.has(e.name)) await track(db, req.user!.id, e.name, typeof e.props === 'object' ? e.props : undefined);
    }
    return { ok: true };
  });
}
