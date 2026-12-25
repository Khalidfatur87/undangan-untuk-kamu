-- Izin klien mengubah isi, penunjukan super admin, dan hak untuk fungsi kelola-klien.
alter table public.invitations add column klien_ubah_isi boolean not null default true;
alter table public.invitations add constraint slug_bukan_halaman_aplikasi
  check (slug not in ('dashboard', 'demo', 'shared', 'themes', 'contoh', 'taman-anggrek'));

create or replace function private.boleh(undangan uuid, izin text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.super_admin() or exists (
    select 1 from public.invitations i
    join public.invitation_members m on m.invitation_id = i.id and m.user_id = auth.uid()
    where i.id = undangan and now() < i.aktif_sampai and case izin
      when 'tamu' then i.klien_kelola_tamu
      when 'foto' then i.klien_kelola_foto
      when 'tema' then i.klien_pilih_tema
      when 'isi' then i.klien_ubah_isi
      when 'ucapan' then true
      else false end)
$$;

create function public.ubah_isi(undangan uuid, isi_baru jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.boleh(undangan, 'isi') then
    raise exception 'Tidak diizinkan mengubah isi' using errcode = '42501';
  end if;
  update public.invitations set isi = isi_baru where id = undangan;
end $$;
revoke all on function public.ubah_isi(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.ubah_isi(uuid, jsonb) to authenticated;

-- Email di tabel ini menjadi super admin, tetapi hanya setelah emailnya terkonfirmasi.
create table private.calon_super_admin (email text primary key check (email = lower(email)));
alter table private.calon_super_admin enable row level security;

create or replace function private.akun_baru() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  if new.email_confirmed_at is not null
    and exists (select 1 from private.calon_super_admin c where c.email = lower(new.email)) then
    update public.profiles set peran = 'super_admin' where id = new.id;
  end if;
  return new;
end $$;
drop trigger akun_baru on auth.users;
create trigger akun_baru after insert or update of email, email_confirmed_at on auth.users
  for each row execute function private.akun_baru();

-- Dipakai Edge Function kelola-klien; browser tidak pernah memakai peran ini.
grant select on public.profiles to service_role;
grant select, insert on public.invitation_members to service_role;
