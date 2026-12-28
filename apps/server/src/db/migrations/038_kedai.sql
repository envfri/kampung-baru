-- Dapur & Kedai-ku (paket konten 32).
-- kedai = satu baris per pemain: tingkat (yang sudah dirayakan), isi rak, waktu pembeli berikutnya, pembeli hari ini
--   (hari kedai berganti 06.00 WIB), koin di laci, porsi terjual sejak laci terakhir diambil & seumur kedai.
--   Pembeli dihitung saat dibuka (kedaiSettle di @kb/shared), bukan oleh pekerjaan latar.
--   empty_at = perkiraan stok habis, untuk notifikasi "kedai kehabisan stok" (sekali per habis).
create table if not exists kedai (
  user_id uuid primary key references users(id) on delete cascade,
  level int not null default 1,
  stock jsonb not null default '[]',
  next_sale_at timestamptz,
  sold_day text not null default '',
  sold_today int not null default 0,
  till int not null default 0,
  pending int not null default 0,
  sold_total int not null default 0,
  earned_total bigint not null default 0,
  empty_at timestamptz,
  empty_notified boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists kedai_empty on kedai (empty_at) where empty_notified = false and empty_at is not null;

-- Buku Resep: masakan yang pernah dimasak & berapa porsi.
create table if not exists resep_log (
  user_id uuid not null references users(id) on delete cascade,
  dish text not null,
  cooked int not null default 0,
  first_at timestamptz not null default now(),
  primary key (user_id, dish)
);

-- Jajan di kedai teman: satu porsi per pembeli per kedai per hari kedai.
create table if not exists kedai_jajan (
  id bigserial primary key,
  owner_id uuid not null references users(id) on delete cascade,
  buyer_id uuid not null references users(id) on delete cascade,
  dish text not null,
  coin int not null,
  tip int not null default 0,
  day text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists kedai_jajan_pair on kedai_jajan (owner_id, buyer_id, day);
create index if not exists kedai_jajan_owner on kedai_jajan (owner_id, day);
