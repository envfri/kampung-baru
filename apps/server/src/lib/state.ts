import { GAMES, NEW_ITEM_DAYS, kuisPublicCfg, applyNeedDelta, chubOf, decayNeeds, kerjaCostScaled, needsWithSleep, NEED_KEYS, sickOnset, wakeAt, weightNow, type Needs, type Settings } from '@kb/shared';
import type { Db } from '../db/index';
import { maskPhone } from './klikflow';
import { bad, getCatalog, getSettings, activeEvents, today, counter, track, weekKey, type Catalog, type CatalogItem } from './core';
import { questSummary } from './quests';
import { kerjaState } from './kerja';
import { kedaiSummary } from './kedai';
import { pesananOpen } from './pesanan';
import { sahabatState } from './sahabat';
import { akhirState } from './akhirtahun';

export const J = (v: unknown) => JSON.stringify(v ?? null);

export interface PetRow {
  user_id: string; name: string; color: string; ear: string; wear: Record<string, string>;
  level: number; xp: number; kenyang: number; bersih: number; ceria: number; energi: number; needs_at: Date;
  sleep_from: Date | null; sick_at: Date | null; weight: number; crumbs_at: Date;
  /** Kerja Sambilan: kebutuhan dibekukan sampai work_until, lalu work_cost (negatif) dikenakan sekali */
  work_until?: Date | null; work_cost?: Partial<Needs> | null; work_job?: string | null;
}

const ms = (d: Date | null | undefined) => (d ? new Date(d).getTime() : 0);
const stored = (p: PetRow): Needs => ({ kenyang: p.kenyang, bersih: p.bersih, ceria: p.ceria, energi: p.energi });
const sleepRule = (s: Settings) => (s as any).sleep as { energiPerHour: number; otherDecayMult: number; maxEnergiToSleep: number; badgeMinMinutes: number };

/** Kapan pet yang sedang tidur bangun sendiri (energi penuh); 0 bila tidak tidur. */
export function petWakeAt(p: PetRow, s: Settings) {
  return p.sleep_from ? wakeAt(p.energi, ms(p.needs_at), sleepRule(s)) : 0;
}

/** Sedang kerja sambilan (waktu kerjanya belum habis): kebutuhan tidak turun, pet tidak bisa sakit karena dibiarkan. */
export const isWorking = (p: Pick<PetRow, 'work_until'> | null | undefined, now = Date.now()) => !!p?.work_until && ms(p.work_until) > now;

export function currentNeeds(p: PetRow, s: Settings, now = Date.now()): Needs {
  // kerja sambilan: beku selama kerja; setelah waktunya habis biaya dikenakan sekali lalu turun normal lagi
  const until = ms(p.work_until);
  if (until) return now < until ? stored(p) : decayNeeds(applyNeedDelta(stored(p), p.work_cost ?? {}), until, now, s.needs.decayPerHour);
  return needsWithSleep(stored(p), ms(p.needs_at), now, s.needs.decayPerHour, p.sleep_from ? sleepRule(s) : null);
}
export const currentWeight = (p: PetRow, s: Settings, now = Date.now()) => weightNow(p.weight ?? 0, ms(p.needs_at), now, (s as any).weight);

/** Sakit sekarang? (tercatat, atau baru saja melewati batas karena dibiarkan). */
export function isSick(p: PetRow, s: Settings, now = Date.now()) {
  if (p.sick_at) return true;
  if (p.sleep_from && petWakeAt(p, s) > now) return false;
  if (isWorking(p, now)) return false;
  const from = settleFrom(p, s);
  return sickOnset(currentNeeds(p, s, from), from, s.needs.decayPerHour, (s as any).health) <= now;
}
/** sejak kapan kebutuhan turun biasa lagi (setelah bangun tidur / pulang kerja) */
const settleFrom = (p: PetRow, s: Settings) => Math.max(ms(p.needs_at), petWakeAt(p, s), ms(p.work_until));
export const isAsleep = (p: PetRow, s: Settings, now = Date.now()) => !!p.sleep_from && petWakeAt(p, s) > now;

/** Remah & bulu rontok di lantai saat ini. */
export function crumbsNow(p: PetRow, s: Settings, now = Date.now()) {
  const c = (s as any).crumbs;
  return Math.max(0, Math.min(c.max, Math.floor((now - ms(p.crumbs_at)) / (c.everyMinutes * 60_000))));
}

/**
 * Kunci baris pet untuk diubah. Sekalian merapikan keadaan yang berubah karena waktu:
 * pet yang sudah waktunya bangun dibangunkan, dan pet yang dibiarkan terlalu lama ditandai sakit.
 */
export async function lockPet(db: Db, userId: string) {
  const p = await db.one<PetRow>(`select * from pets where user_id = $1 for update`, [userId]);
  if (!p) return p;
  const s = await getSettings(db);
  return settlePet(db, p, s);
}

export async function settlePet(db: Db, p: PetRow, s: Settings, now = Date.now()) {
  // pulang kerja sambilan: biaya kebutuhan dikenakan sekali pada saat waktu kerja habis
  if (p.work_until && ms(p.work_until) <= now) await endWork(db, p, s, ms(p.work_until));
  if (p.sleep_from) {
    const wake = petWakeAt(p, s);
    if (wake <= now) await wakePet(db, p, s, wake);
  }
  if (!p.sick_at && isSick(p, s, now)) {
    const from = settleFrom(p, s);
    const onset = Math.min(now, sickOnset(currentNeeds(p, s, from), from, s.needs.decayPerHour, (s as any).health));
    await db.query(`update pets set sick_at = $2 where user_id = $1`, [p.user_id, new Date(onset)]);
    p.sick_at = new Date(onset);
  }
  return p;
}

/**
 * Selesai kerja sambilan (waktunya habis, atau dipanggil pulang pada `at` dengan `frac` = bagian waktu yang dijalani):
 * kebutuhan yang dibekukan dikurangi biaya kerja (sebanding `frac`), lalu turun biasa lagi mulai `at`.
 */
export async function endWork(db: Db, p: PetRow, s: Settings, at = Date.now(), frac = 1) {
  const n = applyNeedDelta(stored(p), kerjaCostScaled(p.work_cost, frac));
  const w = currentWeight(p, s, at);
  await db.query(
    `update pets set kenyang = $2, bersih = $3, ceria = $4, energi = $5, weight = $6, needs_at = $7, work_until = null, work_cost = null, work_job = null where user_id = $1`,
    [p.user_id, n.kenyang, n.bersih, n.ceria, n.energi, w, new Date(at)],
  );
  Object.assign(p, n, { weight: w, needs_at: new Date(at), work_until: null, work_cost: null, work_job: null });
  return n;
}

/** Bangunkan pet: simpan kebutuhan saat bangun, catat tidur (untuk lencana) bila cukup lama. */
export async function wakePet(db: Db, p: PetRow, s: Settings, at = Date.now()) {
  const n = currentNeeds(p, s, at);
  const w = currentWeight(p, s, at);
  const slept = (at - ms(p.needs_at)) / 60_000;
  await db.query(
    `update pets set kenyang = $2, bersih = $3, ceria = $4, energi = $5, weight = $6, needs_at = $7, sleep_from = null where user_id = $1`,
    [p.user_id, n.kenyang, n.bersih, n.ceria, n.energi, w, new Date(at)],
  );
  Object.assign(p, n, { weight: w, needs_at: new Date(at), sleep_from: null });
  if (slept >= sleepRule(s).badgeMinMinutes) await track(db, p.user_id, 'sleep', { minutes: Math.round(slept) });
  return n;
}

/** Tolak aksi yang butuh pet bangun / sehat, dengan pesan yang ramah. */
export function assertAwake(p: PetRow, s: Settings) {
  if (isAsleep(p, s)) throw bad('asleep', `${p.name} sedang tidur. Bangunkan dulu, ya.`);
}
export function assertHealthy(p: PetRow, s: Settings) {
  if (isSick(p, s)) throw bad('sick', `${p.name} lagi kurang enak badan. Kasih jamu dulu, ya.`);
}

export async function savePet(db: Db, userId: string, fields: Partial<{ needs: Needs; level: number; xp: number; weight: number }>) {
  const n = fields.needs;
  const s = await getSettings(db);
  const loss = Number((s as any).weight?.lossPerDay ?? 0);
  await db.query(
    `update pets set
       weight = case when $2::real is null then coalesce($8, weight)
                     else least(100, greatest(0, coalesce($8, weight - $9::float8 * extract(epoch from now() - needs_at) / 86400))) end,
       kenyang = coalesce($2, kenyang), bersih = coalesce($3, bersih), ceria = coalesce($4, ceria), energi = coalesce($5, energi),
       needs_at = case when $2::real is null then needs_at else now() end,
       level = coalesce($6, level), xp = coalesce($7, xp)
     where user_id = $1`,
    [userId, n?.kenyang ?? null, n?.bersih ?? null, n?.ceria ?? null, n?.energi ?? null, fields.level ?? null, fields.xp ?? null, fields.weight ?? null, loss],
  );
}

export function petView(p: PetRow, s: Settings) {
  const now = Date.now();
  const needs = currentNeeds(p, s, now);
  for (const k of NEED_KEYS) needs[k] = Math.round(needs[k] * 10) / 10;
  const weight = Math.round(currentWeight(p, s, now) * 10) / 10;
  const asleep = isAsleep(p, s, now);
  return {
    name: p.name, color: p.color, ear: p.ear, pattern: (p as any).pattern ?? 'polos', eyes: (p as any).eyes ?? 'bulat', tail: (p as any).tail ?? 'bulat', wear: p.wear ?? {}, level: p.level, xp: p.xp,
    needs, needsAt: now,
    // tidur: client menghitung energi naik dari sini sampai wakeAt
    sleep: asleep ? { from: ms(p.needs_at), wakeAt: petWakeAt(p, s), needs: stored(p) } : null,
    sick: isSick(p, s, now),
    weight, chub: Math.round(chubOf(weight, (s as any).weight) * 100) / 100,
    crumbsAt: ms(p.crumbs_at),
    // kerja sambilan: kebutuhan beku sampai `until`, lalu `cost` dikenakan (client menghitung tampilannya)
    work: isWorking(p, now) ? { until: ms(p.work_until), job: p.work_job ?? null, cost: p.work_cost ?? {} } : null,
  };
}

/** Ukuran & tema ruangan ditentukan item jenis 'room'-nya (kamar awal: ukuran dari pengaturan). */
export function roomMeta(roomItem: string | null | undefined, cat: Catalog, s: Settings, sizeOverride?: number | null) {
  const it = roomItem ? cat.byId.get(roomItem) : undefined;
  const h: any = (s as any).house ?? {};
  const maxSize = Math.max(6, Math.min(14, Number(h.maxSize) || 12));
  const base = Math.max(4, Math.min(10, Math.round(Number(it?.data?.size ?? s.room.size)) || s.room.size));
  const size = sizeOverride ? Math.max(base, Math.min(maxSize, Math.round(sizeOverride))) : base;
  // perluasan berikutnya (null bila sudah maksimal)
  const step = Math.max(1, Math.min(4, Number(h.expandStep) || 2));
  const prices: number[] = Array.isArray(h.expandCoins) && h.expandCoins.length ? h.expandCoins.map((n: any) => Math.max(0, Math.round(Number(n) || 0))) : [1500];
  const done = Math.ceil((size - base) / step);
  const next = size < maxSize ? { size: Math.min(maxSize, size + step), coins: prices[Math.min(done, prices.length - 1)] } : null;
  return { size, base, theme: it?.data?.theme === 'luar' ? 'luar' : 'dalam', expand: next };
}
/** Batas barang di satu ruangan: ikut membesar sebanding luas lantai. */
export const maxItemsFor = (s: Settings, size: number) => Math.max(s.room.maxItems, Math.round((s.room.maxItems * size * size) / 36));

/** Semua ruangan rumah pemain, urut (kamar awal dulu). */
export async function loadRooms(db: Db, userId: string, cat: Catalog, s: Settings, withVersion = true) {
  const rows = await db.query<any>(`select id, room_item, name, layout, wall, floor, version, size, gx, gy from rooms where user_id = $1 order by sort, id`, [userId]);
  return rows.map((r) => {
    const meta = roomMeta(r.room_item, cat, s, r.size);
    // gx, gy: letak di denah rumah yang diatur pemain (null = disusun otomatis di client)
    return { id: r.id, item: r.room_item, name: r.name, layout: r.layout ?? [], wall: r.wall, floor: r.floor, ...(withVersion ? { version: r.version, expand: meta.expand } : {}), size: meta.size, theme: meta.theme, maxItems: maxItemsFor(s, meta.size), gx: r.gx ?? null, gy: r.gy ?? null };
  });
}

/** Semua yang dibutuhkan client setelah masuk. */
export async function playerState(db: Db, userId: string) {
  const [s, cat] = await Promise.all([getSettings(db), getCatalog(db)]);
  const [user, pet, wallet, inv, rooms, plots, gifts, visitors, daily, friendsCount, identities] = await Promise.all([
    db.one<any>(`select id, display_name, friend_code, is_guest, created_at, wa_phone, wa_verified_at, show_online, live_visits, facility_visits, friend_requests, friend_prompt_at, featured_photo, guestbook_seen_at, garden_level from users where id = $1`, [userId]),
    db.one<PetRow>(`select * from pets where user_id = $1`, [userId]),
    db.one<{ coin: number; pearl: number }>(`select coin, pearl from wallets where user_id = $1`, [userId]),
    db.query<{ item_id: string; qty: number }>(`select item_id, qty from inventory where user_id = $1 and qty > 0`, [userId]),
    loadRooms(db, userId, cat, s),
    db.query(`select slot, seed_id, planted_at, ready_at, watered_at, fertilized_at from garden_plots where user_id = $1 order by slot`, [userId]),
    db.one<{ c: number }>(`select count(*)::int as c from gifts where to_id = $1 and opened_at is null and kind <> 'kado'`, [userId]),
    db.query(
      `select u.display_name as name, v.created_at from visits v join users u on u.id = v.visitor_id
        where v.host_id = $1 and v.created_at > now() - interval '2 days' order by v.created_at desc limit 10`,
      [userId],
    ),
    db.one<{ day: string; streak: number }>(`select day::text as day, streak from daily_claims where user_id = $1 order by day desc limit 1`, [userId]),
    db.one<{ c: number }>(`select count(*)::int as c from friendships where user_id = $1`, [userId]),
    db.query<{ provider: string; email: string | null }>(`select provider, email from auth_identities where user_id = $1`, [userId]),
  ]);
  const announcements = await db.query(
    `select id, title, body, starts_at, url, cta from announcements where active and starts_at <= now() and (ends_at is null or ends_at > now()) order by starts_at desc limit 5`,
  );
  const [plays, casts, unread, prefs, likes, duels, book, photo, asks] = await Promise.all([
    counter(db, userId, 'karung'),
    counter(db, userId, 'fishing'),
    db.one<{ c: number }>(`select count(*)::int c from notifications where user_id = $1 and read_at is null`, [userId]),
    db.one<{ notify_prefs: any }>(`select notify_prefs from users where id = $1`, [userId]),
    db.one<{ c: number }>(`select count(*)::int c from house_likes where host_id = $1 and week = $2`, [userId, weekKey()]),
    // duel yang menunggu giliranku (ditantang, atau tantanganku yang belum kumainkan)
    db.one<{ c: number }>(
      `select count(*)::int c from duels where status in ('open','live') and expires_at > now()
         and ((opponent_id = $1 and o_score is null) or (challenger_id = $1 and c_score is null))`, [userId]),
    db.one<{ c: number }>(`select count(*)::int c from visit_acts where host_id = $1 and created_at > $2`, [userId, user?.guestbook_seen_at ?? new Date()]),
    user?.featured_photo ? db.one<any>(`select id, pose, members, scene from photos where id = $1`, [user.featured_photo]) : null,
    // ajakan berteman yang menunggu jawaban (14 hari)
    db.one<{ c: number }>(`select count(*)::int c from friend_requests where to_id = $1 and status = 'pending' and created_at > now() - interval '14 days'`, [userId]),
  ]);
  return {
    serverNow: Date.now(),
    catalogVersion: cat.version,
    user: {
      ...user, wa_phone: undefined, wa_verified_at: undefined, guestbook_seen_at: undefined, featured_photo: undefined, garden_level: undefined,
      wa: user?.wa_verified_at ? { phone: maskPhone(user.wa_phone), verified: true } : null,
      identities: identities.map((i) => ({ provider: i.provider, email: i.email })),
    },
    pet: pet ? petView(pet, s) : null,
    wallet: wallet ?? { coin: 0, pearl: 0 },
    inventory: Object.fromEntries(inv.map((r) => [r.item_id, r.qty])),
    rooms,
    // klien lama (sebelum rumah multi-ruangan) membaca `room`
    room: rooms[0] ?? { layout: [], wall: null, floor: null, version: 1 },
    garden: plots,
    /** tingkat kebun (jumlah petak & kegunaan dari pengaturan garden.levels) */
    gardenLevel: user?.garden_level ?? 1,
    giftsUnread: gifts?.c ?? 0,
    visitors,
    friendsCount: friendsCount?.c ?? 0,
    daily: { claimedToday: daily?.day === today(), streak: daily?.streak ?? 0, lastDay: daily?.day ?? null },
    limits: {
      karungLeft: Math.max(0, s.karung.playsPerDay - plays),
      fishingLeft: Math.max(0, s.fishing.castsPerDay - casts),
      games: Object.fromEntries(await Promise.all(Object.keys(GAMES).map(async (id) => [id, Math.max(0, Number((s as any).games?.[id]?.playsPerDay ?? 0) - (await counter(db, userId, 'game_' + id)))]))),
    },
    announcements,
    events: activeEvents(cat),
    notificationsUnread: unread?.c ?? 0,
    quests: await questSummary(db, userId),
    notifyPrefs: prefs?.notify_prefs ?? {},
    likesWeek: likes?.c ?? 0,
    duelsPending: duels?.c ?? 0,
    guestbookUnread: book?.c ?? 0,
    friendAsks: asks?.c ?? 0,
    /** foto bareng yang dipajang di lukisan rumah */
    photo: photo ?? null,
    /** ikan rahasia yang sudah terbuka (tidak ada di katalog umum) */
    revealed: await revealedItems(db, userId, cat),
    /** kerja sambilan: shift yang sedang berjalan / menunggu gaji diterima, jam kerja hari ini */
    kerja: await kerjaState(db, userId, s),
    /** Dapur & Kedai-ku: ringkasan untuk tombol Kedai & gerobak di pekarangan (laci, stok, tingkat) */
    kedai: await kedaiSummary(db, userId, s, cat, pet?.level ?? 1, pesananOpen),
    /** Sahabat Mungil: sahabat milik pemain, anak ayam di pintu, pipit di Halaman, oleh-oleh hari ini */
    sahabat: await sahabatState(db, userId, s, cat),
    /** event akhir tahun: kado di bawah pohonku & kotak Kalender Kado hari ini */
    akhir: await akhirState(db, userId, s),
  };
}

/** Bentuk item untuk client. Petunjuk ikan rahasia (data.hint) tidak pernah dikirim lewat item. */
export function publicItem(i: CatalogItem) {
  const { hint, ...data } = (i.data ?? {}) as Record<string, any>;
  void hint;
  return {
    id: i.id, kind: i.kind, name: i.name, description: i.description,
    price_coin: i.price_coin, price_pearl: i.price_pearl, sell_coin: i.sell_coin, shop: i.shop,
    art: i.art, data, event_id: i.event_id,
    available_from: i.available_from, available_to: i.available_to,
  };
}

/** Item rahasia (ikan rahasia) yang sudah terbuka untuk pemain: pernah ditangkap atau ada di Tas. */
export async function revealedItems(q: Db, uid: string, cat: Catalog) {
  const secret = cat.items.filter((i) => i.data?.secret).map((i) => i.id);
  if (!secret.length) return [];
  const rows = await q.query<{ id: string }>(
    `select fish_id id from fish_collection where user_id = $1 and count > 0 and fish_id = any($2::text[])
     union select item_id from inventory where user_id = $1 and qty > 0 and item_id = any($2::text[])`, [uid, secret]);
  const got = new Set(rows.map((r) => r.id));
  return cat.items.filter((i) => got.has(i.id)).map(publicItem);
}

/** Data publik: katalog + pengaturan yang perlu diketahui client. Di-cache oleh client & service worker. */
export function publicCatalog(cat: Catalog, s: Settings) {
  const now = Date.now();
  // barang baru = ditambahkan sesudah katalog awal; lencana "Baru" di toko sampai new_until (ms)
  const created = (i: Catalog['items'][number]) => (i.created_at ? new Date(i.created_at).getTime() : 0);
  const first = cat.items.reduce((m, i) => Math.min(m, created(i) || Infinity), Infinity);
  const newMs = NEW_ITEM_DAYS * 86_400_000;
  return {
    version: cat.version,
    // ikan rahasia tidak ikut katalog umum (nama, gambar & waktunya baru terbuka setelah tertangkap: lihat revealed)
    items: cat.items
      .filter((i) => i.active && !i.data?.secret)
      .map((i) => ({ ...publicItem(i), ...(created(i) > first + 3_600_000 && now - created(i) < newMs ? { new_until: created(i) + newMs } : {}) })),
    locations: cat.locations.filter((l) => l.enabled),
    events: cat.events.filter((e) => e.active && new Date(e.ends_at).getTime() > now - 86_400_000),
    packages: cat.packages.filter((p) => p.active),
    activities: cat.activities.filter((a) => a.active).map(({ active, sort, ...a }) => a),
    settings: {
      needs: s.needs,
      actions: s.actions,
      economy: { xpBase: s.economy.xpBase, xpStep: s.economy.xpStep },
      social: s.social,
      daily: s.daily,
      karung: s.karung,
      games: (s as any).games,
      fishing: { castsPerDay: s.fishing.castsPerDay, energi: s.fishing.energi, pearlDailyCap: s.fishing.pearlDailyCap },
      sleep: (s as any).sleep,
      health: (s as any).health,
      weight: (s as any).weight,
      crumbs: (s as any).crumbs,
      speech: (s as any).speech,
      ajakAlun: (s as any).ajakAlun,
      // duel: hadiah & lama tantangan sebelum batal otomatis (untuk teks di daftar duel)
      duel: (() => { const d = (s as any).duel ?? {}; return { winCoins: d.winCoins, drawCoins: d.drawCoins, loseCoins: d.loseCoins, perDay: d.perDay, expireHours: d.expireHours }; })(),
      // kerja sambilan: angka papan lowongan dimuat lewat GET /api/kerja; di sini cukup nyala/mati & syarat
      kerja: (() => { const k = (s as any).kerja ?? {}; return { on: k.on !== false, minEnergi: k.minEnergi, minKenyang: k.minKenyang, ronda: { fromHour: k.ronda?.fromHour, toHour: k.ronda?.toHour } }; })(),
      // Sahabat Mungil: angka keakraban & jam kunang-kunang untuk tampilan (oleh-oleh & peluang kura-kura tetap di server)
      sahabat: (() => { const k = (s as any).sahabat ?? {}; return { on: k.on !== false, points: k.points, mainPerDay: k.mainPerDay, akrabAt: k.akrabAt, sejatiAt: k.sejatiAt, kunang: k.kunang, maxResting: k.maxResting }; })(),
      // Cerdas Cermat Kampung: angka untuk tampilan (kunci jawaban tidak pernah ada di sini)
      kuis: kuisPublicCfg(s as any),
      // event akhir tahun: tanggal WIB & batas untuk tampilan (hadiah Kalender Kado dimuat lewat GET /api/kalender)
      kado: s.kado,
      kalender: { on: s.kalender.on, start: s.kalender.start, n: s.kalender.rewards.length },
      hitungMundur: { on: s.hitungMundur.on, at: s.hitungMundur.at, beforeMin: s.hitungMundur.beforeMin, afterMin: s.hitungMundur.afterMin, tahun: s.hitungMundur.tahun },
      garden: s.garden,
      room: s.room,
      house: (s as any).house,
      // obrolan rumah & alun-alun: frasa siap pakai & aturan ketik bebas (tanpa angka hadiah internal)
      visit: (() => { const v = (s as any).visit ?? {}; return { together: v.together, maxLive: v.maxLive, freeChat: v.freeChat, chatMax: v.chatMax, phrases: v.phrases }; })(),
      square: (() => { const q = (s as any).square ?? {}; return { enabled: q.enabled, max: q.max, freeChat: q.freeChat, chatMax: q.chatMax, phrases: q.phrases, actsPerDay: q.actsPerDay, snacksPerDay: q.snacksPerDay }; })(),
      // paket set premium + promo diskon Mutiara (harga di layar dihitung dengan rumus yang sama dengan server)
      premium: (() => { const k = (s as any).premium ?? {}; return { bundleDiscount: k.bundleDiscount, bonusMin: k.bonusMin }; })(),
      promo: { on: (s as any).promo?.on !== false, list: ((s as any).promo?.list ?? []).filter((p: any) => p && !p.off && new Date(p.to).getTime() > now) },
      // Ajak Teman Baru: aturan untuk teks bagikan & panel Teman (angka detail via GET /api/undang)
      undang: (() => { const k = (s as any).undang ?? {}; return { on: k.on !== false, from: k.from, to: k.to, pearls: k.pearls, maxRewards: k.maxRewards, welcomeCoins: k.welcomeCoins, welcomeItem: k.welcomeItem }; })(),
      features: s.features,
    },
  };
}
