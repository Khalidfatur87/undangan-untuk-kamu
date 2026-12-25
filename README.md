# undangan-untuk-kamu

Undangan pernikahan digital: satu aplikasi, banyak tema, nama tamu otomatis, dan masa kedaluwarsa.

**Status: tahap 2.** Link tamu, masa aktif, RSVP, dan ucapan sudah memakai database. Login dan dashboard belum ada.

**Deploy:** `npm run build` membuat demo statis di `dist/`. `npx wrangler deploy` menjalankan tes, build, lalu mengunggahnya ke Cloudflare sesuai `wrangler.jsonc`.

## Menjalankan

Butuh Node.js 20 atau lebih baru, tanpa instalasi paket.

    npm run dev     # buka http://localhost:3000
    npm test

## Struktur

- `data/<slug>.json`: isi undangan satu klien. Semua contoh di sini fiktif; jangan simpan data klien asli di repo.
- `themes/<tema>/`: `template.js` (susunan HTML), `style.css`, dan `script.js` jika perlu animasi khusus.
- `contoh/`: gambar ilustrasi pengganti foto untuk undangan contoh.
- `shared/`: format data, validasi, dan perakit halaman yang dipakai semua tema.
- `shared/browser/`: CSS dan JavaScript yang berjalan di HP tamu.
- `shared/tamu.js`: membaca daftar nama, membuat kode tamu, link, dan pesan WhatsApp. Belum punya halaman sendiri.
- `docs/arsitektur.md`: peran, model data, dan penyimpanan foto.
- `src/worker.js`: melayani link tamu `/<slug>/<kode>` dan menyimpan RSVP.
- `supabase/`: skema database dan uji keamanannya.
- `docs/konsep-tema/index.html`: papan konsep tema berikutnya, bisa dibuka langsung di browser.
- `scripts/dev.js`: server pratinjau lokal dengan tamu contoh.

## Menambah klien

Salin salah satu berkas di `data/`, lalu ganti isinya. `slug` harus sama dengan nama berkas. Bagian `tampilan` opsional:

- `warna`: `latar`, `teks`, `utama`, `aksen`, `kartu`. Tulisan tombol selalu putih, jadi `utama` sebaiknya gelap.
- `font`: `judul`, `isi`, dan `hiasan` (jika temanya memakai huruf hiasan). Pilihan font dan pasangan siap pakainya ada di `shared/font.js`.
- `ukuranJudul`: `kecil`, `normal`, atau `besar`.
- `urutan`: `kutipan`, `mempelai`, `hitungMundur`, `acara`, `cerita`, `galeri`, `rsvp`, `amplop`, `penutup`. Bagian yang tidak ditulis akan disembunyikan.

Peta: isi `titikPeta` pada tiap acara dengan koordinat (`-6.2,106.8`) atau nama tempat. Peta dan tombol petunjuk arah muncul otomatis. `peta` opsional, berisi link https untuk tombol "Buka peta".

Bagian opsional, hanya tampil jika diisi: `kutipan` (`teks`, `sumber`), `cerita` (`waktu`, `judul`, `isi`), `amplop` (`bank`, `nomor`, `nama`), dan `penutup`. Nomor rekening hanya terlihat lewat link tamu.

Foto opsional: `fotoSampul`, `foto` pada tiap mempelai, dan `galeri` (`src` dan `alt`). Isinya alamat foto, bukan berkas fotonya. `fotoSampul` berupa link https juga menjadi gambar pratinjau WhatsApp.

Tema `potret` memakai `fotoSampul` sebagai latar layar penuh, lalu berganti ke foto `galeri` di tiap bagian. Pilih foto tegak dengan wajah di tengah atas.

## Menambah tema

Salin folder tema, ubah isinya, lalu daftarkan di `themes/index.js`. Tes otomatis mencoba setiap tema dengan semua data contoh.
