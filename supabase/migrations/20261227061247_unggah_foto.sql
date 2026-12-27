-- Foto tiap mempelai dibedakan, jumlah foto dibatasi, dan pembersihan R2 memakai daftar berkas yang masih dipakai.
alter table public.photos drop constraint photos_jenis_check;
alter table public.photos add constraint photos_jenis_check check (jenis in ('sampul', 'mempelai1', 'mempelai2', 'galeri'));

alter table public.invitations drop constraint slug_bukan_halaman_aplikasi;
alter table public.invitations add constraint slug_bukan_halaman_aplikasi
  check (slug not in ('dashboard', 'demo', 'shared', 'themes', 'contoh', 'taman-anggrek', 'foto'));

create function private.batas_foto() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Kunci baris undangan supaya unggahan bersamaan tidak melewati batas.
  perform 1 from public.invitations where id = new.invitation_id for update;
  if (select count(*) from public.photos p where p.invitation_id = new.invitation_id) >= 30 then
    raise exception 'Foto sudah mencapai batas 30' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger batas_foto before insert on public.photos for each row execute function private.batas_foto();

-- Dipakai pembersihan harian di Worker. Hanya menjawab untuk kunci yang sudah diketahui penanya.
create function public.foto_dipakai(daftar text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(p.kunci), '[]') from public.photos p where p.kunci = any (daftar[1:1000])
$$;
revoke all on function public.foto_dipakai(text[]) from public, anon, authenticated;
grant execute on function public.foto_dipakai(text[]) to anon;

-- Antrean lama belum pernah dipakai dan digantikan fungsi di atas.
drop trigger catat_foto_dihapus on public.photos;
drop function private.catat_foto_dihapus();
drop table private.foto_dihapus;
