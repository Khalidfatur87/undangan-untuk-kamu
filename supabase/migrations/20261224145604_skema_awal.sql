-- Skema awal: undangan, tamu, RSVP, foto, dua peran, dan masa aktif.
-- Semua tabel memakai Row Level Security. Browser tamu tidak membaca tabel;
-- mereka hanya lewat fungsi buka_undangan dan kirim_rsvp.

create extension if not exists pg_cron;
create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Kode acak 10 huruf tanpa karakter yang mirip (0 O 1 l I).
create function private.buat_kode() returns text
language plpgsql volatile set search_path = '' as $$
declare
  huruf constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  n constant int := length(huruf);
  acak bytea; b int; kode text := '';
begin
  while length(kode) < 10 loop
    acak := extensions.gen_random_bytes(16);
    for i in 0..15 loop
      b := get_byte(acak, i);
      if b < 256 - (256 % n) and length(kode) < 10 then
        kode := kode || substr(huruf, b % n + 1, 1);
      end if;
    end loop;
  end loop;
  return kode;
end $$;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  peran text not null default 'klien' check (peran in ('super_admin', 'klien')),
  dibuat timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  tema text not null check (tema ~ '^[a-z0-9-]{1,40}$'),
  isi jsonb not null check (jsonb_typeof(isi) = 'object' and length(isi::text) <= 60000),
  tampilan jsonb not null default '{}' check (jsonb_typeof(tampilan) = 'object' and length(tampilan::text) <= 5000),
  aktif_mulai timestamptz not null default now(),
  aktif_sampai timestamptz not null,
  simpan_hari int not null default 30 check (simpan_hari between 0 and 365),
  kuota_tamu int not null default 300 check (kuota_tamu between 0 and 10000),
  klien_kelola_tamu boolean not null default true,
  klien_kelola_foto boolean not null default true,
  klien_pilih_tema boolean not null default false,
  dibuat timestamptz not null default now(),
  check (aktif_sampai > aktif_mulai)
);
comment on column public.invitations.simpan_hari is 'Jumlah hari data disimpan setelah masa aktif habis, lalu dihapus otomatis.';

create table public.invitation_members (
  invitation_id uuid references public.invitations on delete cascade,
  user_id uuid references public.profiles on delete cascade,
  primary key (invitation_id, user_id)
);
create index on public.invitation_members (user_id);

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations on delete cascade,
  nama text not null check (nama = btrim(nama) and length(nama) between 1 and 100),
  kode text not null unique default private.buat_kode(),
  batas_orang int not null default 2 check (batas_orang between 1 and 20),
  dibuat_oleh uuid default auth.uid() references public.profiles on delete set null,
  dibuat timestamptz not null default now()
);
create unique index guests_nama_unik on public.guests (invitation_id, lower(nama));
create index on public.guests (dibuat_oleh);

create table public.rsvps (
  guest_id uuid primary key references public.guests on delete cascade,
  hadir boolean not null,
  jumlah_orang int not null check (jumlah_orang between 0 and 20),
  ucapan text not null default '' check (length(ucapan) <= 500),
  tampil boolean not null default true,
  jumlah_kirim int not null default 1,
  waktu timestamptz not null default now(),
  check (hadir = (jumlah_orang > 0))
);
comment on column public.rsvps.tampil is 'Matikan untuk menyembunyikan ucapan dari undangan.';

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations on delete cascade,
  -- Kunci R2 wajib berada di folder undangannya sendiri.
  kunci text not null unique check (starts_with(kunci, invitation_id::text || '/') and length(kunci) <= 200 and kunci !~ '\.\.'),
  jenis text not null check (jenis in ('sampul', 'mempelai', 'galeri')),
  alt text not null default '' check (length(alt) <= 200),
  urutan int not null default 0,
  dibuat timestamptz not null default now()
);
create index on public.photos (invitation_id, jenis, urutan);

-- Antrean berkas R2 yang harus dihapus setelah baris fotonya hilang.
create table private.foto_dihapus (
  kunci text primary key,
  waktu timestamptz not null default now()
);
alter table private.foto_dihapus enable row level security;

---------------------------------------------------------------- pemicu

create function private.akun_baru() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Peran selalu klien. Super admin hanya ditunjuk langsung di database.
  insert into public.profiles (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger akun_baru after insert or update of email on auth.users
  for each row execute function private.akun_baru();

create function private.cek_kuota() returns trigger
language plpgsql security definer set search_path = '' as $$
declare u record;
begin
  -- Kunci undangan supaya dua penambahan bersamaan tidak melewati kuota.
  for u in
    select i.id, i.kuota_tamu from public.invitations i
    where i.id in (select invitation_id from baru) order by i.id for update
  loop
    if (select count(*) from public.guests g where g.invitation_id = u.id) > u.kuota_tamu then
      raise exception 'Kuota tamu (%) sudah penuh', u.kuota_tamu using errcode = 'P0001';
    end if;
  end loop;
  return null;
end $$;
create trigger cek_kuota after insert on public.guests
  referencing new table as baru for each statement execute function private.cek_kuota();

create function private.catat_foto_dihapus() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.foto_dihapus (kunci) values (old.kunci) on conflict do nothing;
  return null;
end $$;
create trigger catat_foto_dihapus after delete on public.photos
  for each row execute function private.catat_foto_dihapus();

---------------------------------------------------------------- hak akses

create function private.super_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and peran = 'super_admin')
$$;

create function private.anggota(undangan uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.invitation_members where invitation_id = undangan and user_id = auth.uid())
$$;

-- Klien hanya boleh mengubah selama undangan belum habis dan izinnya menyala.
create function private.boleh(undangan uuid, izin text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.super_admin() or exists (
    select 1 from public.invitations i
    join public.invitation_members m on m.invitation_id = i.id and m.user_id = auth.uid()
    where i.id = undangan and now() < i.aktif_sampai and case izin
      when 'tamu' then i.klien_kelola_tamu
      when 'foto' then i.klien_kelola_foto
      when 'tema' then i.klien_pilih_tema
      when 'ucapan' then true
      else false end)
$$;

create function private.undangan_tamu(tamu uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select invitation_id from public.guests where id = tamu
$$;

revoke all on all functions in schema private from public;
grant execute on function private.super_admin(), private.anggota(uuid), private.boleh(uuid, text),
  private.undangan_tamu(uuid), private.buat_kode() to authenticated;

alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.invitation_members enable row level security;
alter table public.guests enable row level security;
alter table public.rsvps enable row level security;
alter table public.photos enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.invitations, public.invitation_members to authenticated;
-- Kode tamu, pembuat, dan undangannya tidak bisa diubah dari dashboard.
grant insert (invitation_id, nama, batas_orang), update (nama, batas_orang), delete on public.guests to authenticated;
grant update (tampil) on public.rsvps to authenticated;
grant insert (invitation_id, kunci, jenis, alt, urutan), update (jenis, alt, urutan), delete on public.photos to authenticated;

create policy baca on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.super_admin()));

create policy baca on public.invitations for select to authenticated
  using ((select private.super_admin()) or private.anggota(id));
create policy tambah on public.invitations for insert to authenticated with check ((select private.super_admin()));
create policy ubah on public.invitations for update to authenticated
  using ((select private.super_admin())) with check ((select private.super_admin()));
create policy hapus on public.invitations for delete to authenticated using ((select private.super_admin()));

create policy baca on public.invitation_members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.super_admin()));
create policy tambah on public.invitation_members for insert to authenticated with check ((select private.super_admin()));
create policy ubah on public.invitation_members for update to authenticated
  using ((select private.super_admin())) with check ((select private.super_admin()));
create policy hapus on public.invitation_members for delete to authenticated using ((select private.super_admin()));

create policy baca on public.guests for select to authenticated
  using ((select private.super_admin()) or private.anggota(invitation_id));
create policy tambah on public.guests for insert to authenticated with check (private.boleh(invitation_id, 'tamu'));
create policy ubah on public.guests for update to authenticated
  using (private.boleh(invitation_id, 'tamu')) with check (private.boleh(invitation_id, 'tamu'));
create policy hapus on public.guests for delete to authenticated using (private.boleh(invitation_id, 'tamu'));

create policy baca on public.rsvps for select to authenticated
  using ((select private.super_admin()) or private.anggota(private.undangan_tamu(guest_id)));
create policy ubah on public.rsvps for update to authenticated
  using (private.boleh(private.undangan_tamu(guest_id), 'ucapan'))
  with check (private.boleh(private.undangan_tamu(guest_id), 'ucapan'));

create policy baca on public.photos for select to authenticated
  using ((select private.super_admin()) or private.anggota(invitation_id));
create policy tambah on public.photos for insert to authenticated with check (private.boleh(invitation_id, 'foto'));
create policy ubah on public.photos for update to authenticated
  using (private.boleh(invitation_id, 'foto')) with check (private.boleh(invitation_id, 'foto'));
create policy hapus on public.photos for delete to authenticated using (private.boleh(invitation_id, 'foto'));

---------------------------------------------------------------- fungsi untuk aplikasi

-- Klien memilih tema, warna, dan font tanpa hak mengubah kolom undangan lainnya.
create function public.pilih_tema(undangan uuid, tema_baru text, tampilan_baru jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.boleh(undangan, 'tema') then
    raise exception 'Tidak diizinkan memilih tema' using errcode = '42501';
  end if;
  update public.invitations set tema = tema_baru, tampilan = tampilan_baru where id = undangan;
end $$;

-- Dipanggil Worker untuk membuka link tamu. Di luar masa aktif, isinya tidak dikirim.
create function public.buka_undangan(slug_undangan text, kode_tamu text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u public.invitations; t public.guests;
begin
  select * into u from public.invitations where slug = slug_undangan;
  if not found then return jsonb_build_object('status', 'tidak_ada'); end if;
  if now() < u.aktif_mulai then return jsonb_build_object('status', 'belum_aktif'); end if;
  if now() >= u.aktif_sampai then return jsonb_build_object('status', 'berakhir'); end if;

  select * into t from public.guests where kode = kode_tamu and invitation_id = u.id;
  return jsonb_build_object(
    'status', 'aktif', 'slug', u.slug, 'tema', u.tema, 'isi', u.isi, 'tampilan', u.tampilan,
    'foto', coalesce((select jsonb_agg(jsonb_build_object('kunci', p.kunci, 'jenis', p.jenis, 'alt', p.alt)
      order by p.urutan, p.dibuat) from public.photos p where p.invitation_id = u.id), '[]'),
    'tamu', case when t.id is not null then jsonb_build_object('nama', t.nama, 'batas_orang', t.batas_orang,
      'rsvp', (select jsonb_build_object('hadir', r.hadir, 'jumlah_orang', r.jumlah_orang, 'ucapan', r.ucapan)
        from public.rsvps r where r.guest_id = t.id)) end,
    -- Ucapan tamu lain hanya terlihat lewat link tamu yang sah.
    'ucapan', case when t.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('nama', x.nama, 'ucapan', x.ucapan) order by x.waktu desc) from (
        select g.nama, r.ucapan, r.waktu from public.rsvps r join public.guests g on g.id = r.guest_id
        where g.invitation_id = u.id and r.tampil and r.ucapan <> '' order by r.waktu desc limit 100) x), '[]') end);
end $$;

-- Satu jawaban per tamu, bisa diperbaiki paling banyak 10 kali kirim. Kode acak menjadi pelindung spam.
create function public.kirim_rsvp(slug_undangan text, kode_tamu text, akan_hadir boolean, orang int, pesan text default '')
returns text language plpgsql security definer set search_path = '' as $$
declare t record; n int;
begin
  select g.id, g.batas_orang into t from public.guests g join public.invitations i on i.id = g.invitation_id
    where g.kode = kode_tamu and i.slug = slug_undangan and now() >= i.aktif_mulai and now() < i.aktif_sampai;
  if not found then return 'tidak_ada'; end if;
  if akan_hadir is null or length(coalesce(pesan, '')) > 500
    or (akan_hadir and (orang is null or orang < 1 or orang > t.batas_orang)) then return 'tidak_valid'; end if;

  insert into public.rsvps as r (guest_id, hadir, jumlah_orang, ucapan)
  values (t.id, akan_hadir, case when akan_hadir then orang else 0 end, btrim(coalesce(pesan, '')))
  on conflict (guest_id) do update set hadir = excluded.hadir, jumlah_orang = excluded.jumlah_orang,
    ucapan = excluded.ucapan, waktu = now(), jumlah_kirim = r.jumlah_kirim + 1
    where r.jumlah_kirim < 10;
  get diagnostics n = row_count;
  return case when n = 1 then 'tersimpan' else 'terlalu_sering' end;
end $$;

revoke all on function public.pilih_tema(uuid, text, jsonb), public.buka_undangan(text, text),
  public.kirim_rsvp(text, text, boolean, int, text) from public, anon, authenticated;
grant execute on function public.pilih_tema(uuid, text, jsonb) to authenticated;
grant execute on function public.buka_undangan(text, text), public.kirim_rsvp(text, text, boolean, int, text) to anon, authenticated;

---------------------------------------------------------------- penghapusan otomatis

-- Menghapus undangan ikut menghapus tamu, RSVP, dan foto di database.
create function private.hapus_kedaluwarsa() returns void
language sql security definer set search_path = '' as $$
  delete from public.invitations where aktif_sampai + make_interval(days => simpan_hari) < now()
$$;
revoke all on function private.hapus_kedaluwarsa() from public;
select cron.schedule('hapus-undangan-kedaluwarsa', '17 19 * * *', 'select private.hapus_kedaluwarsa()');
