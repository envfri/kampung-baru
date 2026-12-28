-- Paket Rumah Besar (paket konten 28–30): enam ruangan koin baru di Toko Bangunan, jadi batas ruangan per rumah naik
-- 12 -> 18 (kamar + 10 ruangan koin + 7 ruangan Mutiara). Hanya bila pengaturan yang tersimpan masih memakai bawaan
-- lama (12); angka lain yang sudah diatur admin tetap.
update settings set value = jsonb_set(value, '{house,maxRooms}', '18'::jsonb), updated_at = now()
  where key = 'game' and value #>> '{house,maxRooms}' = '12';
