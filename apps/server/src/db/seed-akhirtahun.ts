// Paket konten 26: Event akhir tahun — Natal di Kampung & Malam Tahun Baru.
// - Barang hadiah event (tidak dijual di toko): Syal Rajut Natal (leher), Pohon Cemara Hias (mebel), Toples Nastar
//   (makanan), Terompet Kertas (dibawa). Gambar orisinal di art-akhirtahun.ts.
// - Dua event sungguhan di tabel events: natal-2026 (20–28 Desember 2026 WIB) dan tahunbaru-2026 (28 Desember 2026 –
//   4 Januari 2027 WIB), dari template di @kb/shared events.ts. Keduanya berulang tiap tahun (admin bisa mengubah tanggal,
//   poin, & hadiah di menu Event).
// - Lencana Saksi Kembang Api 2027 (hadir di alun-alun saat Hitung Mundur), Pemberi Kado, & Rajin Buka Kalender.
// Item, event, dan tugas yang sudah ada (termasuk yang sudah diubah admin) tidak ditimpa (on conflict do nothing).
import type { Db } from './index';
import { EVENT_TEMPLATES } from '@kb/shared';
import { invalidateQuests } from '../lib/quests';

const b = (key: string, colors?: Record<string, string>) => ({ type: 'builtin', key, ...(colors ? { colors } : {}) });

export const AKHIR_ITEMS = [
  { id: 'syal-rajut-natal', kind: 'wear', name: 'Syal Rajut Natal', description: 'Syal rajut hijau berpola zig-zag merah, hangat untuk malam berangin. Hadiah event Natal di Kampung.', sell_coin: 20, art: b('syalnatal'), data: { slot: 'neck' } },
  { id: 'pohon-cemara-hias', kind: 'furniture', name: 'Pohon Cemara Hias', description: 'Cemara mungil dengan lampu kelap-kelip, bola hias, dan bintang di puncaknya. Hadiah event Natal di Kampung.', sell_coin: 40, art: b('cemarahias'), data: { w: 1, d: 1 } },
  { id: 'toples-nastar', kind: 'food', name: 'Toples Nastar', description: 'Kue nastar isi selai nanas, renyah dan lumer. Hadiah event Natal di Kampung.', sell_coin: 6, art: b('toplesnastar'), data: { effects: { kenyang: 18, ceria: 8 } } },
  { id: 'terompet-kertas', kind: 'wear', name: 'Terompet Kertas', description: 'Terompet kertas berpilin dengan rumbai mengilap. Tet-teret! Hadiah event Malam Tahun Baru.', sell_coin: 20, art: b('terompet'), data: { slot: 'hand' } },
];

/** event dari template: id, mulai & selesai (WIB) */
const EVENTS: { id: string; tpl: string; from: string; to: string }[] = [
  { id: 'natal-2026', tpl: 'natal', from: '2026-12-20T00:00:00+07:00', to: '2026-12-28T00:00:00+07:00' },
  { id: 'tahunbaru-2026', tpl: 'tahunbaru', from: '2026-12-28T00:00:00+07:00', to: '2027-01-04T00:00:00+07:00' },
];

type Q = { id: string; title: string; description: string; event: string; filter: Record<string, string>; target: number; coin: number; pearl: number; xp: number; url: string; sort: number };
export const AKHIR_QUESTS: Q[] = [
  { id: 'b-saksi-2027', title: 'Saksi Kembang Api 2027', description: 'Hadir di alun-alun saat pergantian tahun menuju 2027.', event: 'saksi_kembangapi', filter: { year: '2027' }, target: 1, coin: 0, pearl: 2, xp: 20, url: '/#map', sort: 780 },
  { id: 'b-kado-5', title: 'Pemberi Kado', description: 'Taruh 5 kado di bawah pohon rumah teman.', event: 'kado_taruh', filter: {}, target: 5, coin: 60, pearl: 0, xp: 15, url: '/#friends', sort: 781 },
  { id: 'b-kalender-7', title: 'Rajin Buka Kalender', description: 'Buka 7 kotak Kalender Kado.', event: 'kalender_buka', filter: {}, target: 7, coin: 80, pearl: 0, xp: 15, url: '/', sort: 782 },
];

export async function seedPackV26(db: Db) {
  if (await db.one(`select 1 from settings where key = 'pack_akhirtahun'`)) return false;
  await db.tx(async (t) => {
    let sort = (await t.one<{ m: number }>('select coalesce(max(sort), 0)::int m from items'))!.m;
    for (const it of AKHIR_ITEMS) {
      await t.query(
        `insert into items (id, kind, name, description, price_coin, price_pearl, sell_coin, shop, art, data, sort)
         values ($1,$2,$3,$4,0,0,$5,null,$6::text::jsonb,$7::text::jsonb,$8) on conflict (id) do nothing`,
        [it.id, it.kind, it.name, it.description, it.sell_coin, JSON.stringify(it.art), JSON.stringify(it.data), (sort += 10)],
      );
    }
    for (const e of EVENTS) {
      const tpl = EVENT_TEMPLATES.find((x) => x.key === e.tpl)!;
      await t.query(
        `insert into events (id, name, description, starts_at, ends_at, theme, bonus, active, decor, points, milestones, token_name, repeat_yearly, notify_start)
         values ($1,$2,$3,$4,$5,$6::text::jsonb,$7::text::jsonb,true,$8,$9::text::jsonb,$10::text::jsonb,$11,$12,true)
         on conflict (id) do nothing`,
        [e.id, tpl.name, tpl.description, e.from, e.to, JSON.stringify({ color: tpl.color }), JSON.stringify({ coinMultiplier: tpl.multiplier }), tpl.decor,
          JSON.stringify(tpl.points), JSON.stringify(tpl.milestones), tpl.tokenName, tpl.repeatYearly],
      );
    }
    for (const q of AKHIR_QUESTS) {
      await t.query(
        `insert into quests (id, kind, title, description, event, filter, target, reward_coin, reward_pearl, reward_xp, url, sort)
         values ($1,'badge',$2,$3,$4,$5::text::jsonb,$6,$7,$8,$9,$10,$11) on conflict (id) do nothing`,
        [q.id, q.title, q.description, q.event, JSON.stringify(q.filter), q.target, q.coin, q.pearl, q.xp, q.url, q.sort],
      );
    }
    // katalog berubah (barang & event baru): PWA yang menyimpan katalog lama memuat ulang
    await t.query(`insert into settings (key, value) values ('catalog_version', to_jsonb(1)) on conflict (key) do update set value = to_jsonb((settings.value)::text::int + 1), updated_at = now()`);
    await t.query(`insert into settings (key, value) values ('pack_akhirtahun', 'true'::jsonb) on conflict (key) do nothing`);
    await t.query(`insert into settings (key, value) values ('content_pack', '26'::jsonb) on conflict (key) do update set value = to_jsonb(greatest((settings.value)::text::int, 26))`);
  });
  invalidateQuests();
  return true;
}
