-- Nomor rekening tidak dikirim jika undangan dibuka tanpa kode tamu yang sah.
create or replace function public.buka_undangan(slug_undangan text, kode_tamu text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u public.invitations; t public.guests;
begin
  select * into u from public.invitations where slug = slug_undangan;
  if not found then return jsonb_build_object('status', 'tidak_ada'); end if;
  if now() < u.aktif_mulai then return jsonb_build_object('status', 'belum_aktif'); end if;
  if now() >= u.aktif_sampai then return jsonb_build_object('status', 'berakhir'); end if;

  select * into t from public.guests where kode = kode_tamu and invitation_id = u.id;
  return jsonb_build_object(
    'status', 'aktif', 'slug', u.slug, 'tema', u.tema, 'tampilan', u.tampilan,
    'isi', case when t.id is null then u.isi - 'amplop' else u.isi end,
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
