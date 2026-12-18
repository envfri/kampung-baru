// Event akhir tahun (paket konten 26): Kado di Bawah Pohon, Kalender Kado, Hitung Mundur Tahun Baru.
// Semua tanggal & batas datang dari pengaturan (kado, kalender, hitungMundur) sehingga admin & uji bisa menggesernya.
// Jam modul bisa diganti di uji (setAkhirClock), seperti setKuisClock.
import { applyNeedDelta, dayKey, hitungPhase, kadoWindow, kalenderReward, kalenderToday, wibJam, type Needs, type Settings } from '@kb/shared';
import type { Db } from '../db/index';
import { addItem, bad, credit, getSettings, track } from './core';
import { currentNeeds, lockPet, savePet } from './state';
import { notifyEvent, notifyMany } from './notify';

let clock = () => Date.now();
/** uji: jam event akhir tahun */
export function setAkhirClock(fn: () => number) { clock = fn; }
export const akhirNow = () => clock();

type AkhirCfg = Pick<Settings, 'kado' | 'kalender' | 'hitungMundur'>;

/** Ringkasan untuk keadaan pemain (pil kado & tanda Kalender Kado di rumah). */
export async function akhirState(db: Db, uid: string, s: AkhirCfg) {
  const now = clock();
  const w = kadoWindow(s.kado, now);
  const k = kalenderToday(s.kalender, now);
  const [kado, kal] = await Promise.all([
    db.one<{ c: number; openable: number }>(
      `select count(*)::int c, count(*) filter (where coalesce(season, '') <> $2 or $3::boolean)::int openable
         from gifts where to_id = $1 and kind = 'kado' and opened_at is null`, [uid, w.season, w.canOpen]),
    k.box ? db.one(`select 1 from kalender_claims where user_id = $1 and day = $2`, [uid, k.day]) : null,
  ]);
  return {
    kado: { unopened: kado?.c ?? 0, openable: kado?.openable ?? 0, canPlace: w.canPlace, canOpen: w.canOpen, openAt: w.openAt, from: w.from, until: w.until },
    kalender: { box: k.box, n: k.n, claimed: !!kal },
  };
}

/* ---------------- Kado di Bawah Pohon ---------------- */

/** Kado yang diterima pemain: musim ini & kado musim lalu yang belum dibuka. Isi kado baru terlihat setelah dibuka. */
export async function kadoReceived(db: Db, uid: string, s: AkhirCfg) {
  const now = clock();
  const w = kadoWindow(s.kado, now);
  const rows = await db.query<{ id: number; item_id: string; qty: number; message: string; created_at: Date; opened_at: Date | null; season: string | null; from_id: string | null; from_name: string | null }>(
    `select g.id, g.item_id, g.qty, g.message, g.created_at, g.opened_at, g.season, g.from_id, u.display_name as from_name
       from gifts g left join users u on u.id = g.from_id
      where g.to_id = $1 and g.kind = 'kado' and (g.opened_at is null or g.season = $2)
      order by g.created_at asc limit 60`, [uid, w.season]);
  return {
    window: { canPlace: w.canPlace, canOpen: w.canOpen, from: w.from, until: w.until, openAt: w.openAt, season: w.season, now },
    kado: rows.map((r) => {
      const openable = !r.opened_at && ((r.season ?? '') !== w.season || w.canOpen);
      return {
        id: r.id, from: r.from_name ?? 'Teman lama', fromId: r.from_id, at: r.created_at, opened: !!r.opened_at, openable,
        // kejutan: isi & pesan baru dikirim setelah kado dibuka
        ...(r.opened_at ? { itemId: r.item_id, qty: r.qty, message: r.message } : {}),
      };
    }),
  };
}

/** Taruh kado (barang dari tas) di bawah pohon rumah teman. Dipanggil di dalam transaksi. */
export async function kadoPlace(t: Db, me: string, to: string, itemId: string, message: string, s: AkhirCfg) {
  const w = kadoWindow(s.kado, clock());
  if (!w.on) throw bad('closed', 'Kado di Bawah Pohon sedang tidak tersedia.');
  if (!w.canPlace) throw bad('closed', clock() < w.from ? 'Kado baru bisa ditaruh saat event Natal dimulai.' : 'Waktu menaruh kado sudah lewat.');
  // kunci dompet pengirim: dua permintaan bersamaan tidak bisa melewati batas per teman
  await t.query(`select 1 from wallets where user_id = $1 for update`, [me]);
  const pair = await t.one<{ c: number }>(`select count(*)::int c from gifts where kind = 'kado' and from_id = $1 and to_id = $2 and season = $3`, [me, to, w.season]);
  if ((pair?.c ?? 0) >= Math.max(1, s.kado.perPair)) throw bad('kado_pair', s.kado.perPair > 1 ? `Kamu sudah menaruh ${s.kado.perPair} kado untuk teman ini.` : 'Kamu sudah menaruh kado untuk teman ini.');
  const day = dayKey(clock());
  const r = await t.one<{ count: number }>(
    `insert into daily_counters (user_id, key, day, count) values ($1, 'kado', $2, 1)
     on conflict (user_id, key, day) do update set count = daily_counters.count + 1 returning count`, [me, day]);
  if (r!.count > Math.max(0, s.kado.perDay)) throw bad('daily_limit', `Maksimal ${s.kado.perDay} kado per hari. Coba lagi besok.`);
  await addItem(t, me, itemId, -1);
  const g = await t.one<{ id: number }>(
    `insert into gifts (from_id, to_id, item_id, qty, message, kind, season) values ($1,$2,$3,1,$4,'kado',$5) returning id`, [me, to, itemId, message, w.season]);
  // dihitung sebagai "Kirim hadiah" untuk poin event & tugas
  await track(t, me, 'gift_sent', { itemId, kado: true });
  await track(t, me, 'kado_taruh', { to });
  return { id: g!.id, placed: (pair?.c ?? 0) + 1, perPair: s.kado.perPair, leftToday: Math.max(0, s.kado.perDay - r!.count) };
}

/** Buka satu kado: hanya penerima, hanya setelah waktu buka (kado musim lalu selalu boleh). Di dalam transaksi. */
export async function kadoOpen(t: Db, me: string, id: number, s: AkhirCfg) {
  const w = kadoWindow(s.kado, clock());
  const g = await t.one<{ item_id: string; qty: number; season: string | null; message: string; from_name: string | null }>(
    `select g.item_id, g.qty, g.season, g.message, u.display_name as from_name from gifts g left join users u on u.id = g.from_id
      where g.id = $1 and g.to_id = $2 and g.kind = 'kado' and g.opened_at is null for update of g`, [id, me]);
  if (!g) throw bad('opened', 'Kado ini sudah dibuka.');
  if ((g.season ?? '') === w.season && !w.canOpen) throw bad('not_yet', 'Sabar, ya! Kado baru boleh dibuka nanti.', { openAt: w.openAt });
  await t.query(`update gifts set opened_at = now() where id = $1`, [id]);
  await addItem(t, me, g.item_id, g.qty);
  return { itemId: g.item_id, qty: g.qty, message: g.message, from: g.from_name ?? 'Teman lama' };
}

/* ---------------- Kalender Kado ---------------- */

export async function kalenderView(db: Db, uid: string, s: AkhirCfg) {
  const now = clock();
  const k = kalenderToday(s.kalender, now);
  const rows = k.season ? await db.query<{ box: number; day: string; reward: any }>(`select box, day, reward from kalender_claims where user_id = $1 and season = $2 order by box`, [uid, k.season]) : [];
  const got = new Map(rows.map((r) => [r.box, r]));
  const big = (b: number) => { const r = kalenderReward(s.kalender, b); return r.pearl > 0 || r.items.length > 0 || r.coin >= 100; };
  return {
    on: !!s.kalender.on, start: k.start, n: k.n, today: k.box, day: k.day, before: !!k.before, after: !!k.after,
    claimedToday: rows.some((r) => r.day === k.day),
    boxes: Array.from({ length: k.n }, (_, i) => {
      const b = i + 1, c = got.get(b);
      return { box: b, big: big(b), state: c ? 'open' : b === k.box ? 'today' : k.box && b < k.box ? 'missed' : k.after ? 'missed' : 'locked', ...(c ? { reward: c.reward } : {}) };
    }),
  };
}

/** Buka kotak hari ini. Satu kotak per pemain per hari WIB (dijaga tabel: kunci user+season+box & user+day). Di dalam transaksi. */
export async function kalenderClaim(t: Db, uid: string, box: number, s: AkhirCfg, grantXp: (t: Db, uid: string, pet: any, xp: number) => Promise<{ level: number; xp: number; levelsGained: number }>) {
  const now = clock();
  const k = kalenderToday(s.kalender, now);
  if (!s.kalender.on || !k.n) throw bad('closed', 'Kalender Kado sedang tidak tersedia.');
  if (!k.box) throw bad('closed', k.before ? 'Kalender Kado belum dimulai.' : 'Kalender Kado sudah selesai. Sampai jumpa tahun depan!');
  if (box !== k.box) throw bad('not_today', box < k.box ? 'Kotak hari itu sudah lewat dan tetap tertutup.' : 'Kotak ini belum boleh dibuka. Tunggu harinya, ya.');
  const r = kalenderReward(s.kalender, box);
  const reward = { coin: r.coin, xp: r.xp, pearl: r.pearl, items: r.items };
  const ins = await t.one<{ box: number }>(
    `insert into kalender_claims (user_id, season, box, day, reward) values ($1,$2,$3,$4,$5::text::jsonb) on conflict do nothing returning box`,
    [uid, k.season, box, k.day, JSON.stringify(reward)]);
  if (!ins) throw bad('claimed', 'Kotak hari ini sudah kamu buka. Datang lagi besok, ya!');
  if (r.coin) await credit(t, uid, 'coin', r.coin, 'kalender', `${k.season}:${box}`);
  if (r.pearl) await credit(t, uid, 'pearl', r.pearl, 'kalender', `${k.season}:${box}`);
  for (const it of r.items) await addItem(t, uid, it.item, it.qty);
  let levelUp: number | null = null;
  if (r.xp) {
    const pet = await lockPet(t, uid);
    if (pet) { const lv = await grantXp(t, uid, pet, r.xp); await savePet(t, uid, { level: lv.level, xp: lv.xp }); if (lv.levelsGained > 0) levelUp = lv.level; }
  }
  await track(t, uid, 'kalender_buka', { box });
  return { box, reward, levelUp };
}

/* ---------------- Hitung Mundur Tahun Baru ---------------- */

/** fase hitung mundur saat ini (dengan jam modul) */
export function hitungNow(s: AkhirCfg) {
  const now = clock();
  return { ...hitungPhase(s.hitungMundur, now), now, tahun: s.hitungMundur.tahun };
}

/**
 * Catat saksi pergantian tahun: pemain yang hadir (dicek server dari sinkron alun-alun) saat detik `at`.
 * Lencana lewat track('saksi_kembangapi', {year}); ceria untuk pet. Aman dipanggil ulang (kunci user+tahun).
 */
export async function recordWitnesses(db: Db, present: { id: string; inst: number }[], s: AkhirCfg) {
  const year = s.hitungMundur.tahun, ceria = Math.max(0, s.hitungMundur.ceria);
  const done: string[] = [];
  for (const p of present) {
    try {
      const ok = await db.tx(async (t) => {
        const ins = await t.one(`insert into countdown_witness (user_id, year, inst) values ($1,$2,$3) on conflict do nothing returning 1 as ok`, [p.id, year, p.inst]);
        if (!ins) return false;
        await track(t, p.id, 'saksi_kembangapi', { year: String(year) });
        if (ceria) {
          const pet = await lockPet(t, p.id);
          if (pet) await savePet(t, p.id, { needs: applyNeedDelta(currentNeeds(pet, await getSettings(t)), { ceria } as Partial<Needs>) });
        }
        return true;
      });
      if (ok) done.push(p.id);
    } catch { /* satu pemain gagal tidak menghentikan yang lain */ }
  }
  return done;
}

export async function isWitness(db: Db, uid: string, year: number) {
  return !!(await db.one(`select 1 from countdown_witness where user_id = $1 and year = $2`, [uid, year]));
}

/* ---------------- Pengingat otomatis (pekerja latar) ---------------- */

/** kado boleh dibuka: pengingat dikirim sekali, paling lambat sekian lama sesudah openAt (server yang mati sebentar tetap menyusul) */
export const KADO_REMIND_LATE_MS = 12 * 3_600_000;
/** hitung mundur: pengingat dikirim sekali, mulai sekian menit sebelum layar hitung mundur tampil (sampai detik pergantian) */
export const HITUNG_REMIND_MIN = 20;

/** tandai sekali saja (kunci di tabel settings); true = baru ditandai sekarang */
async function once(db: Db, key: string) {
  return !!(await db.one(`insert into settings (key, value) values ($1, 'true'::jsonb) on conflict (key) do nothing returning key`, [key]));
}

/**
 * Notifikasi musiman yang dikirim pekerja latar (tiap menit):
 * - "Kado di bawah pohonmu bisa dibuka!" sekali saat kado.openAt, hanya untuk penerima kado musim ini yang belum dibuka;
 * - "Hitung mundur sebentar lagi!" sekali, HITUNG_REMIND_MIN menit sebelum hitung mundur tampil, untuk pemain aktif 30 hari.
 * Teks & saluran diatur admin di Pusat notifikasi (kado_buka, hitung_mundur).
 */
export async function akhirReminders(db: Db, s: AkhirCfg, log?: any) {
  const now = clock();
  const out = { kado: 0, hitung: 0 };
  const w = kadoWindow(s.kado, now);
  if (Number.isFinite(w.openAt) && now >= w.openAt && now - w.openAt < KADO_REMIND_LATE_MS && (await once(db, `notif_kado_buka:${w.season}:${w.openAt}`))) {
    const rows = await db.query<{ id: string; n: number }>(
      `select g.to_id as id, count(*)::int n from gifts g join users u on u.id = g.to_id
        where g.kind = 'kado' and g.opened_at is null and g.season = $1 and u.banned_at is null group by g.to_id`,
      [w.season],
    );
    for (const r of rows) if (await notifyEvent(db, r.id, 'kado_buka', { jumlah: r.n }, { log })) out.kado++;
    log?.info?.({ penerima: rows.length }, 'pengingat kado bisa dibuka terkirim');
  }
  const h = hitungPhase(s.hitungMundur, now);
  if (Number.isFinite(h.from) && now < h.at && h.from - now <= HITUNG_REMIND_MIN * 60_000 && (await once(db, `notif_hitung:${s.hitungMundur.tahun}:${h.at}`))) {
    const ids = (await db.query<{ id: string }>(`select id from users where banned_at is null and last_seen_at > now() - interval '30 days'`)).map((r) => r.id);
    const r = await notifyMany(db, ids, 'hitung_mundur', { tahun: s.hitungMundur.tahun, jam: wibJam(h.from) }, { tag: `hitung-${s.hitungMundur.tahun}`, log });
    out.hitung = r.recipients;
    log?.info?.({ tahun: s.hitungMundur.tahun, ...r }, 'pengingat hitung mundur terkirim');
  }
  return out;
}
