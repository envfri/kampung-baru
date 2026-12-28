-- Pesanan Warga (paket konten 33).
-- pesanan = pesanan harian tiap pemain (dibuat saat pertama dibuka hari itu, supaya tidak berubah bila tingkat kedai
--   naik di tengah hari); day = hari kedai (berganti 06.00 WIB). done_at terisi saat pesanan diantar.
create table if not exists pesanan (
  user_id uuid not null references users(id) on delete cascade,
  day text not null,
  slot int not null,
  npc text not null,
  dish text not null,
  qty int not null,
  coin int not null,
  line int not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, day, slot)
);
-- keakraban dengan tiap warga: jumlah pesanan terantar & tahap yang sudah dirayakan (cerita / resep rahasia terbuka)
create table if not exists warga_akrab (
  user_id uuid not null references users(id) on delete cascade,
  npc text not null,
  orders int not null default 0,
  tier int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, npc)
);
