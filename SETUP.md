# Setup jadwal bersama (Supabase)

Tujuan: Anda dan istri login dengan akun masing-masing, melihat dan mengedit jadwal yang sama, dan setiap perubahan langsung muncul di perangkat satunya. Hosting tetap di GitHub Pages. Semua langkah ini gratis.

Estimasi waktu: sekitar 10 menit. Lakukan berurutan.

## 1. Buat proyek Supabase

1. Buka https://supabase.com, masuk (boleh dengan akun GitHub), lalu **New project**.
2. Isi nama (mis. `jadwal-sehat`), buat **Database password** yang kuat dan simpan di password manager (tidak dipakai app), pilih region terdekat (mis. Singapore), paket **Free**.
3. Tunggu proyek selesai dibuat (1–2 menit).

## 2. Buat tabel dan aturan akses

1. Menu kiri **SQL Editor** → **New query**.
2. Salin seluruh isi [`supabase/schema.sql`](supabase/schema.sql), tempel, klik **Run**. Harus muncul "Success".

## 3. Buat dua akun (tanpa pendaftaran terbuka)

1. Menu kiri **Authentication** → **Users** → **Add user** → **Create new user**.
2. Isi email dan password untuk Anda, **centang "Auto Confirm User"**, lalu **Create**. Ulangi untuk istri Anda.
3. Matikan pendaftaran umum: **Authentication** → **Sign In / Providers** (atau **Providers** → **Email**) → matikan **Allow new users to sign up** → **Save**.

## 4. Daftarkan keduanya sebagai anggota

1. **SQL Editor** → New query → tempel isi [`supabase/members.sql`](supabase/members.sql) → **Run**.
2. Hasilnya harus menampilkan tepat **2 baris** (email Anda dan istri). Kalau lebih, hapus akun yang tidak dikenal di Authentication → Users.

## 5. Ambil dua nilai untuk app

1. **Project Settings** (ikon roda gigi) → **API** (atau **Data API**).
2. Salin **Project URL** (bentuknya `https://xxxx.supabase.co`) dan **anon / public key**.
3. Buka [`config.js`](config.js) dan isi:

```js
export const SUPABASE_URL = 'https://xxxx.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJ...';
```

Jangan pernah memakai kunci **service_role** di sini. Kunci anon memang dirancang publik; datanya aman karena dilindungi login dan aturan akses (RLS) dari langkah 2.

## 6. Publikasikan

```bash
cd /Users/wit/RJ
git add -A
git commit -m "Aktifkan jadwal bersama"
git push
```

Tunggu 1–2 menit, buka https://rndjln.github.io/my-routine/ dan masuk dengan akun Anda. Pertama kali masuk, jika ada data lama di perangkat itu, app menawarkan untuk mengimpornya.

## Cara pakai berdua

- Buka link yang sama di ponsel masing-masing, masuk, lalu "Tambahkan ke layar utama".
- Centang, jadwal, olahraga, dan menu tersinkron otomatis. Di setiap kebiasaan yang selesai tampil siapa yang mencentangnya (mis. "✓ Anda" atau nama istri).
- Ubah nama tampilan di tab **Atur → Akun**.
- Tanpa internet, perubahan tetap tersimpan di perangkat dan terkirim otomatis begitu online kembali. Pita di bagian atas menunjukkan status ("Tersinkron", "Offline · 2 perubahan menunggu").

## Keamanan singkat

- Data hanya bisa dibaca akun yang ada di tabel `members`. Orang lain yang tahu link app hanya melihat layar login.
- Password disimpan Supabase (di-hash), bukan di app.
- Jika istri lupa password: Authentication → Users → klik akunnya → **Send password recovery**, atau atur password baru lewat dashboard.
- Pengingat notifikasi di tab Atur berlaku per perangkat dan hanya muncul saat app terbuka.
