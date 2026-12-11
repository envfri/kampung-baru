// Program akhir tahun 2026 (sekali saja): jadwal promo diskon Mutiara (12.12, Diskon Akhir Tahun, Flash Malam Natal,
// Flash Malam Tahun Baru) dan menyalakan Ajak Teman Baru (12–31 Desember). Ditulis sebagai ubahan pengaturan supaya
// setelah ini admin bebas mengubah/menghapus di halaman Promo Mutiara & Ajak Teman; pengaturan yang sudah diubah admin
// tidak ditimpa. Database uji (memori) tidak memasangnya, jadi harga & dompet di uji otomatis tidak bergantung tanggal.
import type { Db } from './index';
import { PROMO_AKHIR_TAHUN_2026 } from '@kb/shared';
import { invalidateCaches } from '../lib/core';

export const PACK_PROMO_KEY = 'pack_promo_2026';

export async function seedProgramAkhirTahun(db: Db) {
  if (await db.one(`select 1 from settings where key = $1`, [PACK_PROMO_KEY])) return false;
  const row = await db.one<{ value: any }>(`select value from settings where key = 'game'`);
  const v = row?.value && typeof row.value === 'object' ? { ...row.value } : {};
  const promo = v.promo && typeof v.promo === 'object' ? { ...v.promo } : {};
  if (!Array.isArray(promo.list)) promo.list = PROMO_AKHIR_TAHUN_2026.map((p) => ({ ...p }));
  v.promo = promo;
  const undang = v.undang && typeof v.undang === 'object' ? { ...v.undang } : {};
  if (typeof undang.on !== 'boolean') undang.on = true;
  v.undang = undang;
  await db.query(
    `insert into settings (key, value) values ('game', $1::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [JSON.stringify(v)],
  );
  await db.query(`insert into settings (key, value) values ($1, 'true'::jsonb) on conflict (key) do nothing`, [PACK_PROMO_KEY]);
  invalidateCaches();
  return true;
}
