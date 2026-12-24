# Keputusan arsitektur

Status: disusun 24 Desember 2026. Bagian bertanda (rencana) belum dibuat.

## Gambaran

Satu Cloudflare Worker (`src/worker.js`) melayani semua klien. Untuk setiap link `/<slug>/<kode>`, Worker memeriksa masa aktif, mencari nama tamu, lalu memanggil `renderUndangan()` yang sudah ada di `shared/render.js`. Browser tamu tidak mengakses database secara langsung.

- Database dan login: Supabase paket Free. Perlu kunjungan rutin dan backup sendiri, karena proyek bisa dijeda dan tidak ada backup otomatis.
- Foto: Cloudflare R2. Database hanya menyimpan alamat dan keterangan foto.

## Peran

| Tindakan | Super admin | Klien |
|---|---|---|
| Membuat undangan, mengatur masa aktif dan kuota | Semua undangan | Tidak |
| Memilih tema, warna, dan font | Semua undangan | Undangannya sendiri, jika diizinkan |
| Menambah, mengubah, menghapus tamu | Semua undangan | Undangannya sendiri, jika diizinkan |
| Mengunggah foto | Semua undangan | Undangannya sendiri, jika diizinkan |
| Melihat dan mengunduh RSVP | Semua undangan | Undangannya sendiri |
| Mengundang atau mencabut akses klien | Ya | Tidak |

- Izin tamu, foto, dan tema diatur per undangan, jadi super admin bisa mengerjakan semuanya, menyerahkannya ke klien, atau berbagi.
- Satu undangan bisa punya beberapa akun klien, misalnya kedua mempelai.
- Klien masuk lewat link di email, tanpa kata sandi. Pendaftaran umum ditutup.
- Aturan ditegakkan oleh Row Level Security di database, bukan hanya dengan menyembunyikan tombol.
- Setelah masa aktif habis, klien hanya bisa membaca dan mengunduh sampai data dihapus.

## Model data

Skema lengkapnya ada di `supabase/migrations/`, dan uji perannya di `supabase/tests/keamanan.sql`. Halaman login dan dashboard belum dibuat.

- `profiles`: akun dan perannya. Akun baru selalu `klien`; super admin ditunjuk langsung di database.
- `invitations`: slug, tema, isi, tampilan, masa aktif, lama simpan data, kuota tamu, dan izin klien
- `invitation_members`: akun klien yang boleh mengakses undangan
- `guests`: nama, kode unik, dan batas orang
- `rsvps`: satu jawaban per tamu, ucapan, dan pilihan menyembunyikan ucapan
- `photos`: kunci R2 dan keterangan foto

Tamu tidak membaca tabel. Worker memanggil `buka_undangan` dan `kirim_rsvp` dengan kunci publik, sehingga *service role key* tidak diperlukan. Keduanya sengaja bisa dipanggil tanpa login: isi undangan hanya keluar selama masa aktif, dan RSVP membutuhkan kode tamu, dengan batas 10 kali kirim.

Setiap pukul 02.17 WIB, undangan yang masa simpannya habis (bawaan 30 hari setelah masa aktif) dihapus bersama tamu, RSVP, dan fotonya. Kunci foto masuk antrean `private.foto_dihapus` agar berkasnya di R2 ikut dihapus Worker (rencana). Unduh cadangan sebelum itu.

## Foto (rencana)

1. Browser mengecilkan foto sebelum diunggah. Proses ini juga membuang lokasi GPS yang tersimpan di foto.
2. Worker memeriksa izin, tipe berkas, ukuran, dan jumlah, lalu menyimpannya ke R2 dengan nama acak.
3. Foto dikirim lewat Worker, sehingga ikut tertutup saat undangan kedaluwarsa.
4. Penghapusan data undangan juga menghapus fotonya di R2.

## Transisi dan animasi di aplikasi

Berlaku untuk semua tema yang dibangun berikutnya. Contoh geraknya ada di `docs/konsep-tema/index.html`.

- Pembuka: setiap tema punya cara terbuka sendiri (pintu, tirai, kabut, kartu, kaca), selesai dalam 2,5 detik.
- Saat digulir: latar, hiasan, dan isi bergerak bersama. Di ujung atas dan bawah guliran berhenti mentok, layar tidak boleh ikut tertarik.
- Antarbagian: isi muncul bertahap saat digulir, dengan gerak yang sesuai temanya.
- Gerak halus: daun, kelopak, kabut, atau air berjalan pelan di latar dan tidak menutupi tulisan.
- Ringan: hanya memakai `transform` dan `opacity`; efek buram punya cadangan panel polos; animasi berhenti saat bagiannya tidak terlihat.
- Tamu yang menyalakan mode kurangi gerak langsung melihat isi undangan tanpa animasi.
