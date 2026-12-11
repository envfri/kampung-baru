// Panel admin "Ajak Teman": daftar undangan (siapa mengundang siapa), statusnya, ringkasan Mutiara yang dibayar,
// dan keputusan untuk undangan yang ditahan (bayar / batalkan).
import type { FastifyInstance } from 'fastify';
import type { Db } from '../db/index';
import { UNDANG_STATUS, undangBerjalan, undangSyarat, type UndangStatus } from '@kb/shared';
import { bad, getSettings, notFound } from '../lib/core';
import { audit, requireAdmin } from '../lib/auth';
import { oneOf, str } from '../lib/validate';
import { decideUndangan, settleUndangan, undangCfg } from '../lib/undang';
import { listOpts, sendCsv } from './admin-extra';

const UUID = /^[0-9a-f-]{36}$/i;
const like = (s: string) => `%${s.toLowerCase().replace(/[\\%_]/g, (m) => '\\' + m)}%`;

export default async function adminUndangRoutes(app: FastifyInstance, { db }: { db: Db }) {
  const mod = { preHandler: requireAdmin(db, 'moderator') };
  const adm = { preHandler: requireAdmin(db, 'admin') };

  app.get('/api/admin/undang', mod, async (req: any, reply) => {
    await settleUndangan(db, undefined, req.log).catch(() => {});
    const q = req.query ?? {};
    const s = await getSettings(db);
    const c = undangCfg(s);
    const where: string[] = [], params: unknown[] = [];
    const p = (v: unknown) => { params.push(v); return `$${params.length}`; };
    const st = String(q.status ?? '').split(',').filter((x) => (UNDANG_STATUS as string[]).includes(x));
    if (st.length) where.push(`u.status = any(${p(st)}::text[])`);
    if (q.flag === '1') where.push(`u.flag is not null`);
    const text = String(q.q ?? '').trim();
    if (text) {
      const v = p(like(text));
      where.push(`(lower(iu.display_name) like ${v} or lower(ru.display_name) like ${v} or lower(coalesce(ip.name,'')) like ${v} or lower(coalesce(rp.name,'')) like ${v} or lower(iu.friend_code) like ${v} or lower(ru.friend_code) like ${v})`);
    }
    const ws = where.length ? 'where ' + where.join(' and ') : '';
    const o = listOpts(q, { linked: 'u.linked_at', decided: 'u.decided_at', status: 'u.status', level: 'level' }, 'linked');
    const base = `from undangan u join users iu on iu.id = u.invitee_id join users ru on ru.id = u.inviter_id
      left join pets ip on ip.user_id = u.invitee_id left join pets rp on rp.user_id = u.inviter_id ${ws}`;
    const cols = `u.invitee_id, u.inviter_id, u.linked_at, u.source, u.flag, u.status, u.pearls, u.decided_at, u.decided_by, u.note,
      iu.display_name as invitee_name, iu.friend_code as invitee_code, iu.created_at as invitee_created, iu.banned_at is not null as invitee_banned,
      ru.display_name as inviter_name, ru.friend_code as inviter_code, ru.banned_at is not null as inviter_banned,
      ip.name as invitee_pet, rp.name as inviter_pet, coalesce(ip.level, 1)::int as level,
      (select count(distinct d)::int from (select a.props->>'day' as d from analytics_events a where a.user_id = u.invitee_id and a.name = 'active'
        union select to_char(iu.created_at at time zone 'Asia/Jakarta', 'YYYY-MM-DD')) x) as days`;
    if (q.format === 'csv') {
      const rows = await db.query<any>(`select ${cols} ${base} order by ${o.order} limit 20000`, params);
      return sendCsv(reply, 'ajak-teman', [
        ['Teman baru', (r) => r.invitee_name], ['Kode teman baru', (r) => r.invitee_code], ['Pet teman baru', (r) => r.invitee_pet],
        ['Pengundang', (r) => r.inviter_name], ['Kode pengundang', (r) => r.inviter_code], ['Waktu kode dipakai', (r) => r.linked_at],
        ['Sumber', (r) => r.source], ['Level pet', (r) => r.level], ['Hari main', (r) => r.days], ['Status', (r) => r.status],
        ['Mutiara', (r) => r.pearls], ['Ditandai', (r) => r.flag ?? ''], ['Diputuskan oleh', (r) => r.decided_by ?? ''], ['Catatan', (r) => r.note ?? ''],
      ], rows);
    }
    const [rows, total, sum, top] = await Promise.all([
      db.query<any>(`select ${cols} ${base} order by ${o.order} limit ${o.size} offset ${o.offset}`, params),
      db.one<{ c: number }>(`select count(*)::int c ${base}`, params),
      db.query<{ status: UndangStatus; n: number; pearls: number }>(`select status, count(*)::int n, coalesce(sum(pearls), 0)::int pearls from undangan group by status`),
      db.query<any>(`select u.inviter_id, ru.display_name as name, rp.name as pet, count(*)::int n,
                            count(*) filter (where u.status = 'dibayar')::int paid, coalesce(sum(u.pearls), 0)::int pearls
                       from undangan u join users ru on ru.id = u.inviter_id left join pets rp on rp.user_id = u.inviter_id
                      group by u.inviter_id, ru.display_name, rp.name order by n desc limit 10`),
    ]);
    const stats = Object.fromEntries(UNDANG_STATUS.map((k) => [k, 0])) as Record<UndangStatus, number>;
    let pearls = 0;
    for (const r of sum) { stats[r.status] = r.n; pearls += r.pearls; }
    return {
      rows: rows.map((r) => ({ ...r, syarat: r.status === 'menunggu' ? undangSyarat(r.level, r.days, c) : '' })),
      total: total?.c ?? 0, page: o.page, size: o.size, stats, pearls, top,
      cfg: { ...c, berjalan: undangBerjalan(c) },
    };
  });

  /** bayar / batalkan undangan yang ditahan atau menunggu */
  app.post('/api/admin/undang/:id/decide', adm, async (req: any) => {
    const id = String(req.params.id ?? '');
    if (!UUID.test(id)) throw notFound('Undangan tidak ditemukan.');
    const action = oneOf(req.body?.action, 'Tindakan', ['bayar', 'batal'] as const);
    const note = str(req.body?.note ?? '', 'Catatan', { max: 200 }) ?? '';
    const before = await db.one<{ status: string; inviter_id: string }>(`select status, inviter_id from undangan where invitee_id = $1`, [id]);
    if (!before) throw notFound('Undangan tidak ditemukan.');
    const st = await decideUndangan(db, id, action, req.admin!.email, note);
    if (!st) throw bad('invalid_state', `Undangan berstatus "${before.status}" tidak bisa di${action === 'bayar' ? 'bayar' : 'batalkan'}.`);
    await audit(db, req, action === 'bayar' ? 'undang_bayar' : 'undang_batal', id, { inviter: before.inviter_id, from: before.status, to: st, note });
    return { ok: true, status: st };
  });
}
