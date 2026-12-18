-- Kabar kampung: pengumuman bisa punya tombol yang membuka bagian game (mis. /#friends) dengan teks tombol sendiri.
alter table announcements add column if not exists url text;
alter table announcements add column if not exists cta text;
