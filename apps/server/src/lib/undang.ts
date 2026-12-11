// Ajak Teman Baru: pengundang dapat Mutiara untuk tiap teman BARU yang memakai kode/link undangannya.
// - Dicatat saat teman baru memakai kode (POST /api/friends), paling lambat linkDays hari setelah akunnya dibuat.
// - Hadiah dibayar otomatis (pekerja latar & saat pengundang membuka menu Teman) setelah teman baru aktif:
//   pet-nya mencapai minLevel dan ia main di minDays hari (WIB) berbeda, paling lambat qualifyDays hari.
// - Terlalu banyak teman baru dari jaringan yang sama untuk satu pengundang → ditahan, admin yang memutuskan.
import type { Db } from '../db/index';
import { createHmac, randomBytes } from 'node:crypto';
import { addItem, credit, getSettings, track, type Catalog } from './core';
import { notifyEvent } from './notify';
import { dayKey, undangBerjalan, undangLulus, undangSyarat, type Settings, type UndangCfg, type UndangStatus } from '@kb/shared';

let clock = () => Date.now();
/** untuk uji: geser jam modul ini */
export function setUndangClock(fn: () => number) { clock = fn; }

export const undangCfg = (s: Settings) => (s as any).undang as UndangCfg;
const DAY = 86_400_000;
const ms = (d: Date | string) => new Date(d).getTime();

/** kunci rahasia acak per server untuk sidik jaringan (dibuat sekali, disimpan di settings) */
let netKey: Buffer | null = null;
async function undangKey(db: Db) {
  if (netKey) return netKey;
  let row = await db.one<{ value: any }>(`select value from settings where key = 'undang_key'`);
  if (!row) {
    await db.query(`insert into settings (key, value) values ('undang_key', $1::text::jsonb) on conflict (key) do nothing`, [JSON.stringify({ key: randomBytes(32).toString('base64') })]);
    row = await db.one<{ value: any }>(`select value from settings where key = 'undang_key'`);
  }
  netKey = Buffer.from(row!.value.key, 'base64');
  return netKey;
}
/** sidik jaringan (bukan alamat IP): IPv4 utuh, IPv6 empat blok pertama; HMAC dengan kunci server supaya IP tidak bisa ditebak balik */
export async function netOf(db: Db, ip: string | undefined | null) {
  const raw = String(ip ?? '').trim().replace(/^::ffff:/, '');
  if (!raw) return null;
  const key = raw.includes(':') ? raw.split(':').slice(0, 4).join(':') : raw;
  return createHmac('sha256', await undangKey(db)).update('undang-net:' + key).digest('hex').slice(0, 16);
}

/** nama untuk notifikasi: nama pemain, atau "pemilik <pet>" untuk akun tamu yang belum memberi nama */
async function nameOf(q: Db, uid: string) {
  const r = await q.one<{ display_name: string; pet: string | null }>(`select u.display_name, p.name as pet from users u left join pets p on p.user_id = u.id where u.id = $1`, [uid]);
  return r?.display_name && r.display_name !== 'Tamu' ? r.display_name : r?.pet ? `Pemilik ${r.pet}` : 'Teman baru';
}

/** teks syarat untuk notifikasi, mis. "pet-nya Lv 3 dan ia main 2 hari" */
export function syaratKalimat(c: UndangCfg) {
  const a = c.minLevel > 1 ? `pet-nya Lv ${c.minLevel}` : '';
  const b = c.minDays > 1 ? `main ${c.minDays} hari` : '';
  return a && b ? `${a} dan ia ${b}` : a || (b ? `ia ${b}` : 'ia mulai bermain');
}

/**
 * Catat undangan (dipanggil di dalam transaksi penambahan teman lewat kode; katalog dimuat sebelum transaksi). Mengembalikan hadiah sambutan untuk teman
 * baru, atau null bila tidak memenuhi syarat program (bukan akun baru, sudah punya pengundang, di luar masa program, ...).
 */
export async function linkUndangan(t: Db, s: Settings, cat: Catalog, inviteeId: string, inviterId: string, ip: string | undefined) {
  const c = undangCfg(s);
  const now = clock();
  if (!undangBerjalan(c, now) || inviteeId === inviterId) return null;
  const rows = await t.query<{ id: string; created_at: Date; banned_at: Date | null }>(`select id, created_at, banned_at from users where id = any($1::uuid[])`, [[inviteeId, inviterId]]);
  const me = rows.find((r) => r.id === inviteeId), them = rows.find((r) => r.id === inviterId);
  if (!me || !them || me.banned_at || them.banned_at) return null;
  // teman BARU: akunnya dibuat dalam masa program, kode dipakai dalam linkDays hari, dan pengundang sudah ada lebih dulu
  if (ms(me.created_at) < ms(c.from) || ms(me.created_at) >= ms(c.to)) return null;
  if (now - ms(me.created_at) > c.linkDays * DAY) return null;
  if (ms(them.created_at) >= ms(me.created_at)) return null;
  const net = await netOf(t, ip);
  let flag: string | null = null;
  if (net) {
    const same = (await t.one<{ c: number }>(`select count(*)::int c from undangan where inviter_id = $1 and net = $2 and status <> 'batal'`, [inviterId, net]))!.c;
    if (same >= c.sameNetworkMax) flag = `Jaringan internet sama dengan ${same} teman baru lain dari pengundang ini`;
  }
  const ins = await t.one<{ invitee_id: string }>(
    `insert into undangan (invitee_id, inviter_id, linked_at, source, net, flag) values ($1,$2,$3::timestamptz,'kode',$4,$5)
     on conflict (invitee_id) do nothing returning invitee_id`,
    [inviteeId, inviterId, new Date(now), net, flag],
  );
  if (!ins) return null;
  // hadiah sambutan untuk teman baru (tanpa Mutiara)
  const coins = Math.max(0, Math.round(c.welcomeCoins || 0));
  if (coins) await credit(t, inviteeId, 'coin', coins, 'undang_sambut', inviterId);
  const item = c.welcomeItem && cat.byId.get(c.welcomeItem) ? c.welcomeItem : '';
  if (item && !(await t.one(`select 1 from inventory where user_id = $1 and item_id = $2 and qty > 0`, [inviteeId, item]))) await addItem(t, inviteeId, item, 1);
  await track(t, inviteeId, 'undang_link', { inviter: inviterId, flag: !!flag });
  return { coins, item: item || null, pearls: c.pearls };
}

/** kabari pengundang (di luar transaksi) */
export async function announceLink(db: Db, s: Settings, inviteeId: string, inviterId: string, log?: any) {
  const c = undangCfg(s);
  await notifyEvent(db, inviterId, 'undang_gabung', { teman: await nameOf(db, inviteeId), mutiara: String(c.pearls), syarat: syaratKalimat(c) }, { log });
}

interface Pending { invitee_id: string; inviter_id: string; linked_at: Date; flag: string | null; status: UndangStatus; level: number; days: number; invitee_banned: boolean; inviter_banned: boolean }

/** jumlah hari main teman baru: hari aktif (baris "active" harian) + hari akunnya dibuat */
const DAYS_SQL = `(select count(distinct d)::int from (
    select a.props->>'day' as d from analytics_events a where a.user_id = u.invitee_id and a.name = 'active'
    union select to_char(iu.created_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD')) x)`;

async function pendingRows(q: Db, where: string, args: unknown[]) {
  return q.query<Pending>(
    `select u.invitee_id, u.inviter_id, u.linked_at, u.flag, u.status, coalesce(p.level, 1)::int as level, ${DAYS_SQL} as days,
            (iu.banned_at is not null) as invitee_banned, (ru.banned_at is not null) as inviter_banned
       from undangan u join users iu on iu.id = u.invitee_id join users ru on ru.id = u.inviter_id
       left join pets p on p.user_id = u.invitee_id
      where ${where}`, args);
}

/** Bayar satu undangan (dalam transaksinya sendiri). Hasil: status akhir. */
async function pay(db: Db, s: Settings, inviteeId: string, by: string, allowFrom: UndangStatus[], log?: any): Promise<UndangStatus | null> {
  const c = undangCfg(s);
  const res = await db.tx(async (t) => {
    const row = await t.one<{ inviter_id: string; status: UndangStatus }>(`select inviter_id, status from undangan where invitee_id = $1 for update`, [inviteeId]);
    if (!row || !allowFrom.includes(row.status)) return null;
    // kunci per pengundang supaya batas hadiah tidak terlewati oleh dua pembayaran bersamaan
    await t.query(`select pg_advisory_xact_lock(hashtext($1))`, ['undang:' + row.inviter_id]);
    const paid = (await t.one<{ c: number }>(`select count(*)::int c from undangan where inviter_id = $1 and status = 'dibayar'`, [row.inviter_id]))!.c;
    if (paid >= c.maxRewards || c.pearls <= 0) {
      await t.query(`update undangan set status = 'penuh', decided_at = $2::timestamptz, decided_by = $3 where invitee_id = $1`, [inviteeId, new Date(clock()), by]);
      return { status: 'penuh' as UndangStatus, inviter: row.inviter_id };
    }
    await credit(t, row.inviter_id, 'pearl', c.pearls, 'undang', inviteeId);
    await t.query(`update undangan set status = 'dibayar', pearls = $2, decided_at = $3::timestamptz, decided_by = $4 where invitee_id = $1`, [inviteeId, c.pearls, new Date(clock()), by]);
    await track(t, row.inviter_id, 'undang_hadiah', { invitee: inviteeId, pearls: c.pearls, by });
    return { status: 'dibayar' as UndangStatus, inviter: row.inviter_id };
  });
  if (res?.status === 'dibayar') await notifyEvent(db, res.inviter, 'undang_hadiah', { teman: await nameOf(db, inviteeId), mutiara: String(c.pearls) }, { log });
  return res?.status ?? null;
}

/**
 * Proses undangan yang menunggu: bayar yang sudah memenuhi syarat (atau tahan bila ditandai), kedaluwarsakan yang
 * lewat batas, batalkan bila salah satu akun diblokir. inviterId = hanya undangan pengundang itu.
 */
export async function settleUndangan(db: Db, inviterId?: string, log?: any) {
  const s = await getSettings(db);
  const c = undangCfg(s);
  const rows = await pendingRows(db, `u.status = 'menunggu'${inviterId ? ' and u.inviter_id = $1' : ''}`, inviterId ? [inviterId] : []);
  const now = clock();
  let paid = 0;
  for (const r of rows) {
    if (r.invitee_banned || r.inviter_banned) {
      await db.query(`update undangan set status = 'batal', decided_at = $2::timestamptz, decided_by = 'otomatis', note = 'Akun diblokir' where invitee_id = $1 and status = 'menunggu'`, [r.invitee_id, new Date(now)]);
    } else if (undangLulus(r.level, r.days, c)) {
      if (r.flag) await db.query(`update undangan set status = 'ditahan' where invitee_id = $1 and status = 'menunggu'`, [r.invitee_id]);
      else if ((await pay(db, s, r.invitee_id, 'otomatis', ['menunggu'], log)) === 'dibayar') paid++;
    } else if (now > ms(r.linked_at) + c.qualifyDays * DAY) {
      await db.query(`update undangan set status = 'kedaluwarsa', decided_at = $2::timestamptz, decided_by = 'otomatis' where invitee_id = $1 and status = 'menunggu'`, [r.invitee_id, new Date(now)]);
    }
  }
  return { checked: rows.length, paid };
}

/** keputusan admin untuk undangan yang ditahan / menunggu */
export async function decideUndangan(db: Db, inviteeId: string, action: 'bayar' | 'batal', admin: string, note: string) {
  const s = await getSettings(db);
  if (action === 'bayar') {
    const st = await pay(db, s, inviteeId, admin, ['ditahan', 'menunggu']);
    if (st && note) await db.query(`update undangan set note = $2 where invitee_id = $1`, [inviteeId, note]);
    return st;
  }
  const r = await db.one<{ status: UndangStatus }>(
    `update undangan set status = 'batal', decided_at = $2::timestamptz, decided_by = $3, note = $4 where invitee_id = $1 and status in ('menunggu','ditahan') returning status`,
    [inviteeId, new Date(clock()), admin, note || null]);
  return r ? 'batal' : null;
}

/** Undangan yang terjadi sebelum fitur ini terpasang (sejak program mulai): dihitung dari data pertemanan, sekali saja. */
export async function backfillUndangan(db: Db, log?: any) {
  if (await db.one(`select 1 from settings where key = 'undang_susulan'`)) return 0;
  const s = await getSettings(db);
  const c = undangCfg(s);
  const now = clock();
  let n = 0;
  if (c.on && now >= ms(c.from)) {
    // teman baru (akun dibuat dalam masa program) yang berteman lewat kode dengan akun yang lebih lama, dalam linkDays hari;
    // pertemanan dari ajakan (alun-alun / rumah teman) tidak dihitung. Satu pengundang: pertemanan paling awal.
    const rows = await db.query<{ invitee: string; inviter: string; at: Date }>(
      `select distinct on (f.user_id) f.user_id as invitee, f.friend_id as inviter, f.created_at as at
         from friendships f join users iu on iu.id = f.user_id join users ru on ru.id = f.friend_id
        where iu.created_at >= $1::timestamptz and iu.created_at < $2::timestamptz and ru.created_at < iu.created_at
          and f.created_at >= $1::timestamptz and f.created_at <= iu.created_at + ($3::int * interval '1 day')
          and iu.banned_at is null and ru.banned_at is null
          and not exists (select 1 from friend_requests r where r.status = 'accepted'
                           and ((r.from_id = f.user_id and r.to_id = f.friend_id) or (r.from_id = f.friend_id and r.to_id = f.user_id)))
        order by f.user_id, f.created_at`,
      [new Date(ms(c.from)), new Date(ms(c.to)), c.linkDays]);
    for (const r of rows) {
      const ok = await db.one(`insert into undangan (invitee_id, inviter_id, linked_at, source) values ($1,$2,$3,'susulan') on conflict (invitee_id) do nothing returning 1`, [r.invitee, r.inviter, r.at]);
      if (ok) n++;
    }
  }
  await db.query(`insert into settings (key, value) values ('undang_susulan', $1::text::jsonb) on conflict (key) do nothing`, [JSON.stringify({ at: new Date(now).toISOString(), n })]);
  if (n) log?.info?.({ n }, 'Ajak Teman: undangan susulan dicatat');
  return n;
}

/** Keadaan program untuk menu Teman pemain. */
export async function undangView(db: Db, uid: string) {
  await settleUndangan(db, uid).catch(() => {});
  const s = await getSettings(db);
  const c = undangCfg(s);
  const now = clock();
  const list = await db.query<{ invitee_id: string; status: UndangStatus; linked_at: Date; pearls: number; level: number; days: number; name: string; pet: any }>(
    `select u.invitee_id, u.status, u.linked_at, u.pearls, coalesce(p.level, 1)::int as level, ${DAYS_SQL} as days,
            case when iu.display_name <> 'Tamu' then iu.display_name else coalesce('Pemilik ' || p.name, 'Teman baru') end as name,
            case when p.user_id is null then null else jsonb_build_object('name', p.name, 'color', p.color, 'ear', p.ear, 'pattern', p.pattern, 'eyes', p.eyes, 'tail', p.tail) end as pet
       from undangan u join users iu on iu.id = u.invitee_id left join pets p on p.user_id = u.invitee_id
      where u.inviter_id = $1 order by u.linked_at desc limit 50`, [uid]);
  const me = await db.one<{ created_at: Date }>(`select created_at from users where id = $1`, [uid]);
  const by = await db.one<{ inviter_id: string }>(`select inviter_id from undangan where invitee_id = $1`, [uid]);
  const paid = list.filter((r) => r.status === 'dibayar').length;
  return {
    berjalan: undangBerjalan(c, now),
    from: c.from, to: c.to, pearls: c.pearls, maxRewards: c.maxRewards, minLevel: c.minLevel, minDays: c.minDays,
    linkDays: c.linkDays, qualifyDays: c.qualifyDays, welcomeCoins: c.welcomeCoins, welcomeItem: c.welcomeItem,
    paid, earned: list.reduce((t, r) => t + (r.status === 'dibayar' ? r.pearls : 0), 0),
    list: list.map((r) => ({
      id: r.invitee_id, name: r.name, pet: r.pet, status: r.status, linkedAt: r.linked_at, pearls: r.pearls,
      syarat: r.status === 'menunggu' ? undangSyarat(r.level, r.days, c) : '',
      until: r.status === 'menunggu' ? new Date(ms(r.linked_at) + c.qualifyDays * DAY).toISOString() : null,
    })),
    // pemain ini sendiri teman baru yang masih boleh memasukkan kode pengundang
    bisaPakaiKode: !by && !!me && undangBerjalan(c, now) && ms(me.created_at) >= ms(c.from) && now - ms(me.created_at) <= c.linkDays * DAY,
    diundangOleh: by ? await nameOf(db, by.inviter_id) : null,
    today: dayKey(now),
  };
}
