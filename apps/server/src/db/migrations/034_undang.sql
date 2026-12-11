-- Ajak Teman Baru: siapa mengundang siapa (satu pengundang per teman baru) & status hadiahnya.
create table if not exists undangan (
  invitee_id uuid primary key references users(id) on delete cascade,
  inviter_id uuid not null references users(id) on delete cascade,
  linked_at timestamptz not null default now(),
  -- kode | susulan (dihitung ulang dari data pertemanan sebelum fitur ini terpasang)
  source text not null default 'kode',
  -- sidik jaringan teman baru saat kode dipakai (hash, bukan alamat IP)
  net text,
  -- alasan ditahan untuk admin (mis. jaringan sama), kosong = aman
  flag text,
  status text not null default 'menunggu' check (status in ('menunggu','ditahan','dibayar','penuh','kedaluwarsa','batal')),
  pearls int not null default 0,
  decided_at timestamptz,
  decided_by text,
  note text
);
create index if not exists undangan_inviter on undangan(inviter_id, status);
create index if not exists undangan_status on undangan(status, linked_at);
