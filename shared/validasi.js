import { fontUntuk, PERAN_FONT, UKURAN_JUDUL } from './font.js';
import { ZONA } from './format.js';

export const BAGIAN = ['kutipan', 'mempelai', 'hitungMundur', 'acara', 'cerita', 'galeri', 'rsvp', 'amplop', 'penutup'];
export const WARNA = ['latar', 'teks', 'utama', 'aksen', 'kartu'];

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?(Z|[+-]\d\d:\d\d)$/;
const FOTO = /^(https:\/\/|\/(?!\/))/;
const teks = (v) => typeof v === 'string' && v.trim() !== '';
const pendek = (v, maks) => teks(v) && v.length <= maks;
const objek = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const waktu = (v) => teks(v) && ISO.test(v) && !Number.isNaN(Date.parse(v));

// Mengembalikan daftar kesalahan. Daftar kosong berarti data siap ditampilkan.
export function periksaUndangan(data, idTema) {
  if (!objek(data)) return ['data harus berupa objek'];
  const salah = [];
  const cek = (benar, pesan) => { if (!benar) salah.push(pesan); };

  const daftar = (kunci, maks, periksa) => {
    const v = data[kunci] ?? [];
    if (!Array.isArray(v) || v.length > maks) salah.push(`${kunci}: harus berupa daftar, paling banyak ${maks}`);
    else v.forEach((x, i) => periksa(x, `${kunci}[${i}]`));
  };

  cek(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.slug ?? ''), 'slug: hanya huruf kecil, angka, dan tanda hubung');
  cek(idTema.includes(data.tema), `tema: harus salah satu dari ${idTema.join(', ')}`);
  cek(teks(data.pembuka), 'pembuka: wajib diisi');

  if (Array.isArray(data.mempelai) && data.mempelai.length === 2) {
    data.mempelai.forEach((m, i) => {
      for (const k of ['panggilan', 'lengkap', 'orangTua']) cek(teks(m?.[k]), `mempelai[${i}].${k}: wajib diisi`);
    });
  } else salah.push('mempelai: harus berisi tepat dua orang');

  if (Array.isArray(data.acara) && data.acara.length) {
    data.acara.forEach((a, i) => {
      const di = `acara[${i}]`;
      cek(teks(a?.nama), `${di}.nama: wajib diisi`);
      cek(teks(a?.tempat), `${di}.tempat: wajib diisi`);
      cek(Object.hasOwn(ZONA, a?.zona ?? ''), `${di}.zona: harus WIB, WITA, atau WIT`);
      cek(waktu(a?.mulai), `${di}.mulai: pakai format 2027-06-12T08:00:00+07:00`);
      if (a?.selesai !== undefined) {
        cek(waktu(a.selesai) && Date.parse(a.selesai) > Date.parse(a.mulai), `${di}.selesai: harus setelah waktu mulai`);
      }
      if (a?.peta !== undefined) cek(/^https:\/\//.test(a.peta), `${di}.peta: harus link https`);
      if (a?.titikPeta !== undefined) cek(teks(a.titikPeta) && a.titikPeta.length <= 200, `${di}.titikPeta: isi koordinat atau nama tempat`);
    });
  } else salah.push('acara: minimal satu acara');

  data.mempelai?.forEach?.((m, i) => {
    if (m?.foto !== undefined) cek(FOTO.test(m.foto), `mempelai[${i}].foto: harus link https atau diawali satu garis miring`);
  });
  if (data.fotoSampul !== undefined) cek(FOTO.test(data.fotoSampul), 'fotoSampul: harus link https atau diawali satu garis miring');

  const galeri = data.galeri ?? [];
  if (Array.isArray(galeri)) {
    galeri.forEach((f, i) => {
      cek(FOTO.test(f?.src ?? ''), `galeri[${i}].src: harus link https atau diawali satu garis miring`);
      cek(teks(f?.alt), `galeri[${i}].alt: isi keterangan foto`);
    });
  } else salah.push('galeri: harus berupa daftar');

  if (data.kutipan !== undefined) {
    cek(pendek(data.kutipan?.teks, 600), 'kutipan.teks: wajib diisi, paling panjang 600 huruf');
    cek(data.kutipan?.sumber === undefined || pendek(data.kutipan.sumber, 100), 'kutipan.sumber: paling panjang 100 huruf');
  }
  daftar('cerita', 10, (c, di) => {
    cek(pendek(c?.judul, 100), `${di}.judul: wajib diisi, paling panjang 100 huruf`);
    cek(pendek(c?.isi, 600), `${di}.isi: wajib diisi, paling panjang 600 huruf`);
    cek(c?.waktu === undefined || pendek(c.waktu, 50), `${di}.waktu: paling panjang 50 huruf`);
  });
  daftar('amplop', 5, (r, di) => {
    cek(pendek(r?.bank, 50), `${di}.bank: wajib diisi`);
    cek(pendek(r?.nama, 100), `${di}.nama: wajib diisi`);
    cek(/^\d[\d -]{4,28}\d$/.test(r?.nomor ?? ''), `${di}.nomor: hanya angka, spasi, dan tanda hubung`);
  });
  if (data.penutup !== undefined) cek(pendek(data.penutup, 600), 'penutup: paling panjang 600 huruf');

  const { warna = {}, font = {}, urutan = BAGIAN, ukuranJudul = 'normal' } = data.tampilan ?? {};
  for (const [k, v] of Object.entries(warna)) {
    cek(WARNA.includes(k), `tampilan.warna.${k}: tidak dikenal`);
    cek(/^#[0-9a-f]{6}$/i.test(v), `tampilan.warna.${k}: pakai format #a4495f`);
  }
  for (const [k, v] of Object.entries(font)) {
    if (!PERAN_FONT.includes(k)) salah.push(`tampilan.font.${k}: tidak dikenal`);
    else cek(fontUntuk(k).includes(v), `tampilan.font.${k}: pilih ${fontUntuk(k).join(', ')}`);
  }
  cek(Object.hasOwn(UKURAN_JUDUL, ukuranJudul), `tampilan.ukuranJudul: pilih ${Object.keys(UKURAN_JUDUL).join(', ')}`);
  cek(
    Array.isArray(urutan) && urutan.every((b) => BAGIAN.includes(b)) && new Set(urutan).size === urutan.length,
    `tampilan.urutan: pilih dari ${BAGIAN.join(', ')} tanpa pengulangan`,
  );
  return salah;
}
