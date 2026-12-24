// Logika daftar tamu, dipakai sama oleh super admin dan klien.
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'; // tanpa 0 O 1 l I
export const PANJANG_KODE = 10;
const NAMA_MAKS = 100;

const rapikan = (s) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const kunci = (s) => rapikan(s).toLocaleLowerCase('id');

// Tempelan satu nama per baris. Nomor urut di depan ("1. ", "2) ") dibuang.
export function bacaDaftarNama(tempelan, sudahAda = []) {
  const dikenal = new Set(sudahAda.map(kunci));
  const hasil = { nama: [], ganda: [], terlaluPanjang: [] };
  for (const baris of tempelan.split(/\r?\n/)) {
    const nama = rapikan(baris.replace(/^\s*\d+[.)]\s+/, ''));
    if (!nama) continue;
    if (nama.length > NAMA_MAKS) hasil.terlaluPanjang.push(nama);
    else if (dikenal.has(kunci(nama))) hasil.ganda.push(nama);
    else {
      dikenal.add(kunci(nama));
      hasil.nama.push(nama);
    }
  }
  return hasil;
}

// Kode acak kriptografis, supaya link tamu lain tidak bisa ditebak.
export function buatKode() {
  let kode = '';
  while (kode.length < PANJANG_KODE) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      // Buang nilai di atas kelipatan terakhir agar peluang tiap huruf sama.
      if (b < 256 - (256 % HURUF.length) && kode.length < PANJANG_KODE) kode += HURUF[b % HURUF.length];
    }
  }
  return kode;
}

export const linkTamu = (alamat, slug, kode) => new URL(`/${slug}/${kode}`, alamat).href;

export const POLA_PESAN = `Kepada Yth. {nama}

Kami mengundang Anda untuk hadir di pernikahan {pasangan}. Undangan lengkapnya ada di sini:
{link}`;

// Pola boleh diubah super admin atau klien. Penanda yang tidak dikenal dibiarkan apa adanya.
export const buatPesan = (nilai, pola = POLA_PESAN) =>
  pola.replace(/\{(nama|pasangan|link)\}/g, (_, k) => nilai[k]);

export const linkWhatsApp = (pesan) => `https://wa.me/?text=${encodeURIComponent(pesan)}`;
