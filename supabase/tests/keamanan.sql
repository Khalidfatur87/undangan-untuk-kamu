-- Uji peran dan masa aktif. Semua data uji dibatalkan di akhir (rollback).
begin;
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000001', 'admin@contoh.test'),
  ('00000000-0000-4000-8000-000000000002', 'klien-a@contoh.test'),
  ('00000000-0000-4000-8000-000000000003', 'klien-b@contoh.test');
update public.profiles set peran = 'super_admin' where id = '00000000-0000-4000-8000-000000000001';

create function pg_temp.sebagai(n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', case when n = 0 then '' else
    json_build_object('sub', '00000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text end, true);
  perform set_config('role', case when n = 0 then 'anon' else 'authenticated' end, true);
end $$;
create function pg_temp.cek(benar boolean, pesan text) returns void language plpgsql as $$
begin if benar is not true then raise exception 'GAGAL: %', pesan; end if; end $$;
create function pg_temp.ditolak(q text, pesan text) returns void language plpgsql as $$
begin
  begin execute q; exception when insufficient_privilege or check_violation or unique_violation or raise_exception then return; end;
  raise exception 'GAGAL, seharusnya ditolak: %', pesan;
end $$;

do $$
declare
  a constant uuid := '10000000-0000-4000-8000-00000000000a';
  b constant uuid := '10000000-0000-4000-8000-00000000000b';
  k text; n int; j jsonb;
begin
  perform pg_temp.sebagai(1);
  insert into invitations (id, slug, tema, isi, aktif_sampai, kuota_tamu) values
    (a, 'uji-a', 'floral', '{"pembuka":"A","amplop":[{"nomor":"1"}]}', now() + interval '30 days', 3),
    (b, 'uji-b', 'potret', '{"pembuka":"B"}', now() + interval '30 days', 300);
  insert into invitation_members values (a, '00000000-0000-4000-8000-000000000002'), (b, '00000000-0000-4000-8000-000000000003');
  insert into guests (invitation_id, nama) values (b, 'Tamu B');

  perform pg_temp.sebagai(2);
  perform pg_temp.cek((select count(*) from invitations) = 1, 'klien hanya melihat undangannya');
  perform pg_temp.cek((select count(*) from guests) = 0, 'klien tidak melihat tamu orang lain');
  perform pg_temp.cek((select count(*) from profiles) = 1, 'klien hanya melihat profilnya');
  insert into guests (invitation_id, nama) values (a, 'Budi'), (a, 'Siti');
  perform pg_temp.ditolak(format('insert into guests (invitation_id, nama) values (%L, ''X'')', b), 'tamu ke undangan lain');
  perform pg_temp.ditolak(format('insert into guests (invitation_id, nama) values (%L, ''budi'')', a), 'nama ganda');
  perform pg_temp.ditolak(format('insert into guests (invitation_id, nama) values (%L, ''C''), (%L, ''D'')', a, a), 'melewati kuota');
  perform pg_temp.ditolak('update guests set kode = ''mudah''', 'mengubah kode');
  perform pg_temp.ditolak('update profiles set peran = ''super_admin''', 'menaikkan peran');
  perform pg_temp.ditolak(format('insert into invitation_members values (%L, ''00000000-0000-4000-8000-000000000002'')', b), 'menambah diri ke undangan lain');
  update invitations set aktif_sampai = now() + interval '9 years';
  get diagnostics n = row_count;
  perform pg_temp.cek(n = 0, 'klien tidak bisa memperpanjang masa aktif');
  perform pg_temp.ditolak(format('select pilih_tema(%L, ''potret'', ''{}'')', a), 'pilih tema tanpa izin');
  perform pg_temp.ditolak(format('insert into photos (invitation_id, kunci, jenis) values (%L, %L, ''galeri'')', a, b || '/x.webp'), 'foto dari folder orang lain');
  insert into photos (invitation_id, kunci, jenis) values (a, a || '/x.webp', 'galeri');
  perform pg_temp.ditolak(format('insert into photos (invitation_id, kunci, jenis) select %L, %L || g || ''.webp'', ''galeri'' from generate_series(1, 30) g', a, a || '/'), 'melewati batas foto');
  perform pg_temp.ditolak('select private.hapus_kedaluwarsa()', 'menjalankan penghapusan');
  select kode into k from guests where nama = 'Budi';
  perform pg_temp.cek(k ~ '^[A-HJ-NP-Za-km-z2-9]{10}$', 'bentuk kode');

  perform pg_temp.sebagai(0);
  perform pg_temp.ditolak('select * from guests', 'anonim membaca tamu');
  perform pg_temp.ditolak('select * from invitations', 'anonim membaca undangan');
  perform pg_temp.ditolak('select * from photos', 'anonim membaca daftar foto');
  perform pg_temp.cek(foto_dipakai(array[a || '/x.webp', 'lain']) = jsonb_build_array(a || '/x.webp'), 'daftar foto yang dipakai');
  perform pg_temp.cek(kirim_rsvp('uji-a', 'salah', true, 1) = 'tidak_ada', 'kode salah');
  perform pg_temp.cek(kirim_rsvp('uji-b', k, true, 1) = 'tidak_ada', 'kode milik undangan lain');
  perform pg_temp.cek(kirim_rsvp('uji-a', k, true, 9) = 'tidak_valid', 'melebihi batas orang');
  perform pg_temp.cek(kirim_rsvp('uji-a', k, true, 2, '<b>Selamat</b>') = 'tersimpan', 'RSVP');
  j := buka_undangan('uji-a', k);
  perform pg_temp.cek(j->>'status' = 'aktif' and j->'tamu'->>'nama' = 'Budi' and j->'tamu'->'rsvp'->>'jumlah_orang' = '2'
    and jsonb_array_length(j->'ucapan') = 1 and jsonb_array_length(j->'foto') = 1, 'membuka link tamu');
  j := buka_undangan('uji-a');
  perform pg_temp.cek(j->'tamu' = 'null' and j->'ucapan' = '[]', 'tanpa kode tidak ada data tamu');
  perform pg_temp.cek(not (j->'isi') ? 'amplop' and (buka_undangan('uji-a', k)->'isi') ? 'amplop', 'rekening hanya lewat link tamu');
  perform pg_temp.ditolak(format('select ubah_isi(%L, ''{}'')', a), 'anonim mengubah isi');
  for i in 1..9 loop perform kirim_rsvp('uji-a', k, false, null); end loop;
  perform pg_temp.cek(kirim_rsvp('uji-a', k, false, null) = 'terlalu_sering', 'batas kirim');

  perform pg_temp.sebagai(1);
  update invitations set klien_pilih_tema = true, klien_kelola_tamu = false where id = a;
  perform pg_temp.sebagai(2);
  perform pilih_tema(a, 'minimalis', '{"font":{"judul":"Lora"}}');
  perform pg_temp.cek((select tema from invitations) = 'minimalis', 'pilih tema dengan izin');
  perform ubah_isi(a, '{"pembuka":"Baru"}');
  perform pg_temp.cek((select isi->>'pembuka' from invitations) = 'Baru', 'ubah isi dengan izin');
  perform pg_temp.ditolak(format('select ubah_isi(%L, ''{}'')', b), 'mengubah isi undangan lain');
  perform pg_temp.ditolak('select * from private.calon_super_admin', 'membaca calon super admin');
  perform pg_temp.ditolak(format('insert into guests (invitation_id, nama) values (%L, ''E'')', a), 'izin tamu dicabut');

  perform pg_temp.sebagai(1);
  update invitations set aktif_mulai = now() - interval '9 days', aktif_sampai = now() - interval '1 day', klien_kelola_tamu = true where id = a;
  perform pg_temp.sebagai(0);
  perform pg_temp.cek(buka_undangan('uji-a', k) = '{"status":"berakhir"}', 'kedaluwarsa menutup isi');
  perform pg_temp.cek(kirim_rsvp('uji-a', k, true, 1) = 'tidak_ada', 'RSVP setelah kedaluwarsa');
  perform pg_temp.sebagai(2);
  perform pg_temp.cek((select count(*) from guests) = 2, 'klien masih bisa membaca');
  perform pg_temp.ditolak(format('insert into guests (invitation_id, nama) values (%L, ''F'')', a), 'mengubah setelah kedaluwarsa');
  perform pg_temp.ditolak(format('select ubah_isi(%L, ''{}'')', a), 'mengubah isi setelah kedaluwarsa');

  perform set_config('role', 'postgres', true);
  perform private.hapus_kedaluwarsa();
  perform pg_temp.cek(exists (select 1 from invitations where id = a), 'belum dihapus sebelum masa simpan');
  update invitations set aktif_mulai = now() - interval '90 days', aktif_sampai = now() - interval '31 days' where id = a;
  perform private.hapus_kedaluwarsa();
  perform pg_temp.cek(not exists (select 1 from guests where invitation_id = a)
    and exists (select 1 from invitations where id = b)
    and foto_dipakai(array[a || '/x.webp']) = '[]', 'penghapusan setelah masa simpan');
end $$;
rollback;
select 'semua lulus' as hasil;
