// Ajak Teman Baru (program undangan berhadiah Mutiara). Aturan & angka di Pengaturan › undang.
// Server: apps/server/src/lib/undang.ts. Game: kartu "Ajak Teman Baru" di menu Teman. Admin: menu Ajak Teman.

export type UndangStatus = 'menunggu' | 'ditahan' | 'dibayar' | 'penuh' | 'kedaluwarsa' | 'batal';
export const UNDANG_STATUS: UndangStatus[] = ['menunggu', 'ditahan', 'dibayar', 'penuh', 'kedaluwarsa', 'batal'];

/** label untuk pemain (menu Teman) */
export const UNDANG_STATUS_PEMAIN: Record<UndangStatus, string> = {
  menunggu: 'Menunggu',
  ditahan: 'Sedang dicek',
  dibayar: 'Dapat hadiah',
  penuh: 'Batas hadiah tercapai',
  kedaluwarsa: 'Lewat batas waktu',
  batal: 'Tidak dihitung',
};
/** label untuk admin */
export const UNDANG_STATUS_ADMIN: Record<UndangStatus, string> = {
  menunggu: 'Menunggu syarat',
  ditahan: 'Ditahan (periksa)',
  dibayar: 'Dibayar',
  penuh: 'Batas pengundang penuh',
  kedaluwarsa: 'Kedaluwarsa',
  batal: 'Dibatalkan',
};

export interface UndangCfg {
  on: boolean; from: string; to: string; pearls: number; maxRewards: number; minLevel: number; minDays: number;
  linkDays: number; qualifyDays: number; welcomeCoins: number; welcomeItem: string; sameNetworkMax: number;
}

const t = (s: string) => new Date(s).getTime();
/** program sedang berjalan (kode bisa dipakai untuk hadiah) */
export const undangBerjalan = (c: Partial<UndangCfg> | undefined, now = Date.now()) =>
  !!c?.on && Number(c.pearls) > 0 && t(String(c.from)) <= now && now < t(String(c.to));

/** progres syarat teman baru, mis. "Lv 2/3 · main 1/2 hari" */
export function undangSyarat(level: number, days: number, c: Pick<UndangCfg, 'minLevel' | 'minDays'>) {
  const parts: string[] = [];
  if (c.minLevel > 1) parts.push(`Lv ${Math.min(level, c.minLevel)}/${c.minLevel}`);
  if (c.minDays > 1) parts.push(`main ${Math.min(days, c.minDays)}/${c.minDays} hari`);
  return parts.join(' · ');
}
/** syarat terpenuhi? */
export const undangLulus = (level: number, days: number, c: Pick<UndangCfg, 'minLevel' | 'minDays'>) => level >= c.minLevel && days >= c.minDays;

/** Periksa angka & tanggal pengaturan undang dari admin; melempar pesan berbahasa Indonesia. */
export function checkUndang(c: UndangCfg) {
  if (!Number.isFinite(t(c.from)) || !Number.isFinite(t(c.to))) throw new Error('Ajak Teman: tanggal mulai dan berakhir harus tanggal yang valid (mis. 2026-12-12T00:00:00+07:00).');
  if (t(c.to) <= t(c.from)) throw new Error('Ajak Teman: tanggal berakhir harus setelah tanggal mulai.');
  const rng = (k: keyof UndangCfg, min: number, max: number, name: string) => {
    const n = Math.round(Number(c[k]));
    if (!(n >= min && n <= max)) throw new Error(`Ajak Teman: ${name} harus ${min}–${max}.`);
    (c as any)[k] = n;
  };
  rng('pearls', 0, 100, 'Mutiara per teman');
  rng('maxRewards', 0, 100, 'batas teman yang dihadiahi');
  rng('minLevel', 1, 50, 'level pet minimal');
  rng('minDays', 1, 30, 'jumlah hari main');
  rng('linkDays', 1, 60, 'batas hari memakai kode');
  rng('qualifyDays', 1, 90, 'batas hari memenuhi syarat');
  rng('welcomeCoins', 0, 5000, 'koin selamat datang');
  rng('sameNetworkMax', 0, 100, 'batas teman dari jaringan yang sama');
  c.welcomeItem = String(c.welcomeItem ?? '').trim();
  return c;
}
