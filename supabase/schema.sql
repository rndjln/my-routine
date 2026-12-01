-- Jadwal Sehat: skema Supabase untuk dua pengguna (Anda dan istri).
-- Jalankan SELURUH file ini sekali di Supabase > SQL Editor > New query > Run.

-- 1. Tabel ------------------------------------------------------------------
create table if not exists public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  name    text not null
);

create table if not exists public.kv (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);

create table if not exists public.checks (
  day      date not null,
  habit_id text not null,
  by_user  uuid default auth.uid(),
  at       timestamptz not null default now(),
  primary key (day, habit_id)
);

-- 2. Hanya anggota terdaftar yang boleh membaca/menulis ---------------------
create or replace function public.is_member()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.members where user_id = auth.uid());
$$;

alter table public.members enable row level security;
alter table public.kv      enable row level security;
alter table public.checks  enable row level security;

drop policy if exists members_select on public.members;
drop policy if exists members_update on public.members;
create policy members_select on public.members for select to authenticated using (public.is_member());
create policy members_update on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists kv_all on public.kv;
create policy kv_all on public.kv for all to authenticated
  using (public.is_member()) with check (public.is_member());

drop policy if exists checks_all on public.checks;
create policy checks_all on public.checks for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- Anonim (belum login) tidak boleh menyentuh apa pun.
revoke all on public.members, public.kv, public.checks from anon;

-- Hak akses eksplisit untuk yang sudah login. Perlu jika opsi
-- "Grant API access to new tables automatically" dimatikan saat membuat proyek.
-- Baris mana yang boleh dilihat tetap ditentukan oleh policy RLS di atas.
grant usage on schema public to authenticated;
grant select, update on public.members to authenticated;
grant select, insert, update, delete on public.kv, public.checks to authenticated;
grant execute on function public.is_member() to authenticated;

-- 3. Realtime: perubahan langsung muncul di perangkat lain ------------------
do $$
begin
  begin alter publication supabase_realtime add table public.kv;      exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.checks;  exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.members; exception when duplicate_object then null; end;
end $$;
