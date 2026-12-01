-- Jalankan SETELAH kedua akun dibuat di Authentication > Users.
-- Mendaftarkan semua akun yang ada sebagai anggota jadwal bersama.
-- Nama tampilan diambil dari bagian depan email; bisa diubah nanti di tab Atur.
insert into public.members (user_id, name)
select id, initcap(split_part(email, '@', 1))
from auth.users
on conflict (user_id) do nothing;

-- Pastikan hanya 2 baris (Anda dan istri):
select u.email, m.name from public.members m join auth.users u on u.id = m.user_id;
