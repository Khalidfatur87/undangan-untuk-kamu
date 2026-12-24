# Keputusan arsitektur

Status: disusun 24 Desember 2026. Bagian bertanda (rencana) belum dibuat.

## Gambaran

Satu Cloudflare Worker (rencana) melayani semua klien. Untuk setiap link `/<slug>/<kode>`, Worker memeriksa masa aktif, mencari nama tamu, lalu memanggil `renderUndangan()` yang sudah ada di `shared/render.js`. Browser tamu tidak mengakses database secara langsung.

- Database dan login: Supabase paket Free. Perlu kunjungan rutin dan backup sendiri, karena proyek bisa dijeda dan tidak ada backup otomatis.
- Foto: Cloudflare R2. Database hanya menyimpan alamat dan keterangan foto.

## Peran (rencana)

| Tindakan | Super admin | Klien |
|---|---|---|
| Membuat undangan, mengatur masa aktif dan kuota | Semua undangan | Tidak |
| Memilih tema | Semua undangan | Tidak |
| Menambah, mengubah, menghapus tamu | Semua undangan | Undangannya sendiri, jika diizinkan |
| Mengunggah foto | Semua undangan | Undangannya sendiri, jika diizinkan |
| Melihat dan mengunduh RSVP | Semua undangan | Undangannya sendiri |
| Mengundang atau mencabut akses klien | Ya | Tidak |

- Izin tamu dan foto diatur per undangan, jadi super admin bisa mengerjakan semuanya, menyerahkannya ke klien, atau berbagi.
- Satu undangan bisa punya beberapa akun klien, misalnya kedua mempelai.
- Klien masuk lewat link di email, tanpa kata sandi. Pendaftaran umum ditutup.
- Aturan ditegakkan oleh Row Level Security di database, bukan hanya dengan menyembunyikan tombol.
- Setelah masa aktif habis, klien hanya bisa membaca dan mengunduh sampai data dihapus.

## Model data (rencana)

- `profiles`: id akun, peran (`super_admin` atau `klien`)
- `invitations`: id, slug, tema, isi, tampilan, aktif_mulai, aktif_sampai, hapus_pada, kuota_tamu, klien_kelola_tamu, klien_kelola_foto
- `invitation_members`: invitation_id, id akun
- `guests`: id, invitation_id, nama, kode unik, batas_orang, dibuat_oleh
- `rsvps`: guest_id unik, hadir, jumlah_orang, ucapan, waktu
- `photos`: id, invitation_id, kunci R2, jenis (sampul, mempelai, galeri), alt, urutan

## Foto (rencana)

1. Browser mengecilkan foto sebelum diunggah. Proses ini juga membuang lokasi GPS yang tersimpan di foto.
2. Worker memeriksa izin, tipe berkas, ukuran, dan jumlah, lalu menyimpannya ke R2 dengan nama acak.
3. Foto dikirim lewat Worker, sehingga ikut tertutup saat undangan kedaluwarsa.
4. Penghapusan data undangan juga menghapus fotonya di R2.
