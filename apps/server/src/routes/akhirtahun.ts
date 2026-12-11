// Rute event akhir tahun: Kado di Bawah Pohon & Kalender Kado (Hitung Mundur ada di rute alun-alun).
import type { FastifyInstance } from 'fastify';
import { dayKey, kadoWindow, wibLabel } from '@kb/shared';
import type { Db } from '../db/index';
import { bad, forbidden, getCatalog, getSettings } from '../lib/core';
import { requireUser } from '../lib/auth';
import { str } from '../lib/validate';
import { grantXp, patch } from './game';
import { notifyEvent } from '../lib/notify';
import { akhirNow, kadoOpen, kadoPlace, kadoReceived, kalenderClaim, kalenderView } from '../lib/akhirtahun';

const UUID = /^[0-9a-f-]{36}$/i;

export default async function akhirTahunRoutes(app: FastifyInstance, { db }: { db: Db }) {
  const auth = { preHandler: requireUser(db) };
  const isFriend = async (a: string, b: string) => !!(await db.one(`select 1 from friendships where user_id = $1 and friend_id = $2`, [a, b]));
  async function clean(msg: string) {
    const words = (await db.query<{ word: string }>('select word from banned_words')).map((r) => r.word);
    let out = msg;
    for (const w of words) out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '*'.repeat(w.length));
    return out;
  }

  /* ---------------- Kado di Bawah Pohon ---------------- */

  /** kado di bawah pohonku (jumlah, pengirim, boleh dibuka?) */
  app.get('/api/kado', auth, async (req) => kadoReceived(db, req.user!.id, await getSettings(db)));

  /** saat berkunjung: boleh menaruh kado untuk teman ini? berapa kado di bawah pohonnya? */
  app.get('/api/kado/for/:id', auth, async (req: any) => {
    const me = req.user!.id, to = String(req.params.id);
    if (!UUID.test(to)) throw bad('invalid', 'Teman tidak valid.');
    const s = await getSettings(db);
    const w = kadoWindow(s.kado, akhirNow());
    const [mine, all, todayRow] = await Promise.all([
      db.one<{ c: number }>(`select count(*)::int c from gifts where kind = 'kado' and from_id = $1 and to_id = $2 and season = $3`, [me, to, w.season]),
      db.one<{ c: number }>(`select count(*)::int c from gifts where kind = 'kado' and to_id = $1 and season = $2 and opened_at is null`, [to, w.season]),
      db.one<{ count: number }>(`select count from daily_counters where user_id = $1 and key = 'kado' and day = $2`, [me, dayKey(akhirNow())]),
    ]);
    return {
      on: w.on && s.features.gifts !== false, canPlace: w.canPlace && s.features.gifts !== false, from: w.from, until: w.until, openAt: w.openAt,
      friend: me !== to && (await isFriend(me, to)),
      placed: mine?.c ?? 0, perPair: s.kado.perPair, perDay: s.kado.perDay, usedToday: todayRow?.count ?? 0, under: all?.c ?? 0,
    };
  });

  app.post('/api/kado', { ...auth, config: { rateLimit: { max: 20, timeWindow: '10 minutes' } } }, async (req: any) => {
    const me = req.user!;
    const s = await getSettings(db);
    if (s.features.gifts === false) throw forbidden('Fitur hadiah sedang tidak tersedia.');
    const to = String(req.body?.to ?? '');
    if (!UUID.test(to) || to === me.id) throw bad('invalid', 'Penerima tidak valid.');
    if (!(await isFriend(me.id, to))) throw forbidden('Kado hanya bisa ditaruh di rumah teman.');
    const itemId = str(req.body?.itemId, 'Barang', { max: 64 })!;
    const cat = await getCatalog(db);
    const it = cat.byId.get(itemId);
    if (!it?.active || ['wallpaper', 'floor', 'room'].includes(it.kind)) throw bad('invalid_item', 'Barang ini tidak bisa dijadikan kado.');
    const message = await clean(str(req.body?.message, 'Pesan', { max: 60, optional: true }) ?? '');
    return db.tx(async (t) => {
      const r = await kadoPlace(t, me.id, to, itemId, message, s);
      return { ok: true, ...r, ...(await patch(t, me.id, ['inventory'])) };
    }).then((res) => {
      void notifyEvent(db, to, 'kado', { teman: me.display_name, buka: wibLabel(kadoWindow(s.kado, akhirNow()).openAt) }, { log: req.log });
      return res;
    });
  });

  app.post('/api/kado/:id/open', auth, async (req: any) => {
    const me = req.user!.id;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw bad('invalid', 'Kado tidak valid.');
    const s = await getSettings(db);
    return db.tx(async (t) => {
      const r = await kadoOpen(t, me, id, s);
      return { ok: true, ...r, ...(await patch(t, me, ['inventory'])) };
    });
  });

  /* ---------------- Kalender Kado ---------------- */

  app.get('/api/kalender', auth, async (req) => kalenderView(db, req.user!.id, await getSettings(db)));

  app.post('/api/kalender/buka', { ...auth, config: { rateLimit: { max: 20, timeWindow: '1 minute' } } }, async (req: any) => {
    const me = req.user!.id;
    const box = Number(req.body?.box);
    if (!Number.isInteger(box) || box < 1 || box > 31) throw bad('invalid', 'Kotak tidak valid.');
    const s = await getSettings(db);
    // katalog & pengaturan dimuat di luar transaksi (PGlite: query lewat db di dalam tx = macet)
    await getCatalog(db);
    const r = await db.tx(async (t) => {
      const c = await kalenderClaim(t, me, box, s, grantXp);
      return { ...c, ...(await patch(t, me, ['wallet', 'inventory', 'pet'])) };
    });
    return { ok: true, ...r, kalender: await kalenderView(db, me, s) };
  });
}
