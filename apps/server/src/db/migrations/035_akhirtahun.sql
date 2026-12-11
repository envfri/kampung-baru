-- Event akhir tahun (paket konten 26): Kado di Bawah Pohon, Kalender Kado, Hitung Mundur Tahun Baru.

-- Kado di Bawah Pohon memakai tabel hadiah yang sama: kind = 'kado' (hadiah biasa = 'hadiah').
-- season = musim kado (tahun WIB dari pengaturan kado.from) untuk batas satu kado per teman per musim.
alter table gifts add column if not exists kind text not null default 'hadiah';
alter table gifts add column if not exists season text;
create index if not exists gifts_kado_to on gifts (to_id, season) where kind = 'kado';
create index if not exists gifts_kado_from on gifts (from_id, to_id, season) where kind = 'kado';

-- Kalender Kado: satu kotak per pemain per hari WIB. season = tahun WIB dari kalender.start.
create table if not exists kalender_claims (
  user_id uuid not null references users(id) on delete cascade,
  season text not null,
  box int not null,
  -- hari WIB saat kotak dibuka (YYYY-MM-DD): sekali buka per hari
  day text not null,
  reward jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, season, box)
);
create unique index if not exists kalender_claims_day on kalender_claims (user_id, day);

-- Hitung Mundur Tahun Baru: pemain yang hadir di alun-alun saat pergantian tahun (dicek server).
create table if not exists countdown_witness (
  user_id uuid not null references users(id) on delete cascade,
  year int not null,
  inst int not null default 1,
  at timestamptz not null default now(),
  primary key (user_id, year)
);
