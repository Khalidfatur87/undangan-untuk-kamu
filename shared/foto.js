// Menggabungkan daftar foto dari database ke isi undangan.
export const alamatFoto = (kunci) => `/foto/${kunci}`;

export function pasangFoto(isi, foto = []) {
  if (!foto.length) return isi;
  const hasil = { ...isi, mempelai: isi.mempelai?.map((m) => ({ ...m })) };
  // Jika ada dua foto untuk satu tempat (penggantian terputus di tengah), yang terakhir yang dipakai.
  const terakhir = (jenis) => foto.findLast((f) => f.jenis === jenis);
  const sampul = terakhir('sampul');
  if (sampul) hasil.fotoSampul = alamatFoto(sampul.kunci);
  hasil.mempelai?.forEach((m, i) => {
    const f = terakhir(`mempelai${i + 1}`);
    if (f) m.foto = alamatFoto(f.kunci);
  });
  const galeri = foto.filter((f) => f.jenis === 'galeri');
  const nama = hasil.mempelai?.map((m) => m.panggilan).join(' dan ');
  if (galeri.length) hasil.galeri = galeri.map((f) => ({ src: alamatFoto(f.kunci), alt: f.alt || `Foto ${nama || 'mempelai'}` }));
  return hasil;
}
