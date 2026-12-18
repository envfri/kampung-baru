// Suasana musim akhir tahun di seluruh aplikasi: dihitung dari dekorasi event yang sedang berjalan
// (Natal = dekorasi 'natal', Malam Tahun Baru = dekorasi 'kembangapi'), jadi ikut tanggal event yang diatur admin.
// Dipakai: penjaga toko berbusana musiman & sapaannya, celetukan pet (teks di Pengaturan › speech),
// halaman depan (sapaan & rumah berhias), dan aksen menu bawah.
// Busana hanya kupluk rajut, syal, lonceng, topi pesta, kacamata bintang, terompet kertas: tanpa tokoh atau simbol keagamaan.
import type { ArtSpec, ItemLike } from './art';
import { wibMs } from './akhirtahun';

export type Musim = 'natal' | 'tahunbaru';
/** musim tampilan dari dekorasi event aktif; Tahun Baru didahulukan bila keduanya berjalan bersamaan */
export function musimOf(decors: Iterable<string | null | undefined>): Musim | null {
  const s = new Set(decors);
  return s.has('kembangapi') ? 'tahunbaru' : s.has('natal') ? 'natal' : null;
}
/** sudah lewat detik pergantian tahun (Pengaturan › hitungMundur.at)? */
export function tahunBaruLewat(h: { at?: string } | undefined, now: number) {
  const at = wibMs(h?.at);
  return Number.isFinite(at) && now >= at;
}
/** kunci celetukan pet (Pengaturan › speech) untuk musim ini */
export function musimSpeechKey(m: Musim | null, lewat: boolean): 'natal' | 'jelangtahun' | 'tahunbaru' | null {
  return m === 'natal' ? 'natal' : m === 'tahunbaru' ? (lewat ? 'tahunbaru' : 'jelangtahun') : null;
}

const wear = (key: string, slot: string, colors?: Record<string, string>): ItemLike =>
  ({ id: `musim-${key}-${slot}`, kind: 'wear', name: key, art: { type: 'builtin', key, ...(colors ? { colors } : {}) } as ArtSpec, data: { slot } }) as ItemLike;

interface KeeperMusim { wear: ItemLike[]; greet: string }
/** busana & sapaan penjaga toko per musim (kunci = id lokasi toko); tahunbaru.greet dipakai sebelum pergantian tahun */
export const KEEPER_MUSIM: Record<string, Partial<Record<Musim, KeeperMusim>> & { baru?: string }> = {
  pasar: {
    natal: { wear: [wear('kupluk', 'head', { main: '#2F8A5B', accent: '#F7E7C6' }), wear('syalnatal', 'neck')], greet: 'Selamat Natal! Jajanan hangat siap jadi kado buat teman.' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#3F5FBF', accent: '#F2C94C' }), wear('terompet', 'hand')], greet: 'Sebentar lagi tahun baru! Malam ini ramai di alun-alun, lho.' },
    baru: 'Jajanan hangat, bibit segar! Belanja pertama di tahun baru?',
  },
  mebel: {
    natal: { wear: [wear('syalrajut', 'neck', { main: '#D64545', accent: '#F7E7C6' })], greet: 'Selamat Natal! Rumah makin hangat dengan mebel baru.' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#E0583F', accent: '#F2C94C' })], greet: 'Tahun baru, susunan rumah baru? Pak Jati siap bantu.' },
    baru: 'Tahun baru, susunan rumah baru? Pak Jati siap bantu.',
  },
  butik: {
    natal: { wear: [wear('syalnatal', 'neck')], greet: 'Selamat Natal! Mau tampil manis di musim liburan?' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#9A6FC0', accent: '#F2C94C' }), wear('kacamatabintang', 'face')], greet: 'Siap pesta tahun baru? Coba baju yang paling meriah!' },
    baru: 'Gaya baru untuk tahun baru! Coba yang mana?',
  },
  mutiara: {
    natal: { wear: [wear('kupluk', 'head', { main: '#3F6FBF', accent: '#FFFFFF' }), wear('lonceng', 'neck')], greet: 'Selamat Natal! Ada set musiman yang baru tiba, lho.' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#F2B632', accent: '#3F5FBF' }), wear('kacamatabintang', 'face')], greet: 'Tutup tahun dengan barang istimewa, yuk!' },
    baru: 'Barang istimewa untuk awal tahun, khusus dibeli dengan Mutiara.',
  },
  jamu: {
    natal: { wear: [wear('syalnatal', 'neck')], greet: 'Selamat Natal! Musim hujan, jaga badan tetap hangat, ya.' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#2F8A5B', accent: '#F2C94C' })], greet: 'Mau begadang malam tahun baru? Siapkan jamu biar besok tetap segar!' },
    baru: 'Habis begadang tahun baru? Minum jamu, segar lagi!',
  },
  bangunan: {
    natal: { wear: [wear('kupluk', 'head', { main: '#F2C94C', accent: '#D64545' }), wear('syalrajut', 'neck', { main: '#2F8A5B', accent: '#F7E7C6' })], greet: 'Selamat Natal! Butuh ruangan baru buat pohon Natal?' },
    tahunbaru: { wear: [wear('topipesta', 'head', { main: '#3F5FBF', accent: '#E0583F' })], greet: 'Tahun baru, ruangan baru! Mau tambah atau perluas?' },
    baru: 'Tahun baru, ruangan baru! Mau tambah atau perluas?',
  },
};
/** busana & sapaan penjaga toko saat ini (null = pakai busana & sapaan biasa) */
export function keeperMusim(shopId: string | undefined, m: Musim | null, lewat: boolean, tahun = ''): KeeperMusim | null {
  const k = shopId ? KEEPER_MUSIM[shopId] : undefined;
  const v = m && k?.[m];
  if (!k || !v) return null;
  if (m === 'tahunbaru' && lewat) return { wear: v.wear, greet: `Selamat Tahun Baru${tahun ? ` ${tahun}` : ''}! ${k.baru ?? ''}`.trim() };
  return v;
}
/** busana pet di halaman depan (tiga pet pertama) per musim */
export const HERO_MUSIM: Record<Musim, ItemLike[][]> = {
  natal: [
    [wear('kupluk', 'head', { main: '#2F8A5B', accent: '#F7E7C6' }), wear('syalnatal', 'neck')],
    [wear('syalrajut', 'neck', { main: '#D64545', accent: '#F7E7C6' })],
    [wear('kupluk', 'head', { main: '#3F6FBF', accent: '#FFFFFF' })],
  ],
  tahunbaru: [
    [wear('topipesta', 'head', { main: '#F2B632', accent: '#3F5FBF' }), wear('terompet', 'hand')],
    [wear('topipesta', 'head', { main: '#E0583F', accent: '#F2C94C' })],
    [wear('kacamatabintang', 'face'), wear('topipesta', 'head', { main: '#3F5FBF', accent: '#F2C94C' })],
  ],
};
/** label kecil di halaman depan */
export function musimTag(m: Musim | null, lewat: boolean, tahun = '') {
  if (m === 'natal') return 'Selamat Natal dari Kampung BUPI';
  if (m === 'tahunbaru') return lewat ? `Selamat Tahun Baru${tahun ? ` ${tahun}` : ''}!` : `Sambut tahun baru${tahun ? ` ${tahun}` : ''} di kampung`;
  return '';
}
