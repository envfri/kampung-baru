// Kabar kampung akhir tahun 2026 (sekali saja): jadwal pengumuman Ajak Teman Baru, diskon Mutiara, Natal di Kampung
// (Kado di Bawah Pohon), kado dibuka, Malam Tahun Baru (Hitung Mundur 2027), dan ucapan Selamat Tahun Baru.
// Pengumuman yang sudah berakhir saat server ini dipasang dilewati; sesudahnya admin bebas mengubah/menghapus di menu
// Pengumuman. Database uji (memori) tidak memasangnya, jadi uji otomatis tidak bergantung tanggal.
import type { Db } from './index';
import { KABAR_AKHIR_TAHUN_2026, type KabarSeed, type KabarRilis } from '@kb/shared';

export const PACK_KABAR_KEY = 'pack_kabar_2026';

export async function seedKabarAkhirTahun(db: Db, list: KabarSeed[] = KABAR_AKHIR_TAHUN_2026, now = Date.now()) {
  if (await db.one(`select 1 from settings where key = $1`, [PACK_KABAR_KEY])) return 0;
  let n = 0;
  await db.tx(async (t) => {
    for (const k of list) {
      if (Date.parse(k.to) <= now) continue;
      await t.query(
        `insert into announcements (title, body, starts_at, ends_at, active, url, cta) values ($1,$2,$3,$4,true,$5,$6)`,
        [k.title, k.body, k.from, k.to, k.url ?? null, k.cta ?? null],
      );
      n++;
    }
    await t.query(`insert into settings (key, value) values ($1, 'true'::jsonb) on conflict (key) do nothing`, [PACK_KABAR_KEY]);
  });
  return n;
}

/**
 * Pengumuman rilis (mis. Paket Rumah Besar): dipasang sekali, hanya setelah semua barang di `needs` ada & aktif di
 * katalog, dan tampil `days` hari sejak dipasang. Sesudahnya admin bebas mengubah/menghapusnya.
 */
export async function seedKabarRilis(db: Db, k: KabarRilis, now = Date.now()) {
  if (await db.one(`select 1 from settings where key = $1`, [k.key])) return false;
  const have = await db.query<{ id: string }>(`select id from items where id = any($1::text[]) and active`, [k.needs]);
  if (have.length < k.needs.length) return false;
  await db.tx(async (t) => {
    await t.query(
      `insert into announcements (title, body, starts_at, ends_at, active, url, cta) values ($1,$2,$3,$4,true,$5,$6)`,
      [k.title, k.body, new Date(now), new Date(now + k.days * 86_400_000), k.url ?? null, k.cta ?? null],
    );
    await t.query(`insert into settings (key, value) values ($1, 'true'::jsonb) on conflict (key) do nothing`, [k.key]);
  });
  return true;
}
