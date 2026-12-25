// Logika dashboard yang tidak bergantung pada browser, supaya mudah diuji.
const SELISIH = { WIB: '+07:00', WITA: '+08:00', WIT: '+09:00' };

export const buatSlug = (...nama) => nama.join(' ').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export const gabungWaktu = (tanggal, jam, zona) => (tanggal && jam ? `${tanggal}T${jam}:00${SELISIH[zona]}` : undefined);

// Waktu selalu disimpan dengan selisih zona acaranya, jadi cukup dipotong.
export const pisahWaktu = (iso = '') => ({ tanggal: iso.slice(0, 10), jam: iso.slice(11, 16) });

export function isiAwal({ satu, dua, tanggal }) {
  const zona = 'WIB';
  return {
    pembuka: 'Dengan penuh rasa syukur, kami mengundang Anda untuk hadir di pernikahan kami.',
    mempelai: [
      { panggilan: satu, lengkap: satu, orangTua: 'Putra Bapak … & Ibu …' },
      { panggilan: dua, lengkap: dua, orangTua: 'Putri Bapak … & Ibu …' },
    ],
    acara: [
      { nama: 'Akad', mulai: gabungWaktu(tanggal, '08:00', zona), zona, tempat: 'Tempat acara' },
      { nama: 'Resepsi', mulai: gabungWaktu(tanggal, '11:00', zona), selesai: gabungWaktu(tanggal, '14:00', zona), zona, tempat: 'Tempat acara' },
    ],
    penutup: 'Merupakan kebahagiaan bagi kami jika Anda berkenan hadir dan memberikan doa restu.',
  };
}

// Ubah nilai di dalam objek lewat jalur seperti "acara.0.tempat".
export function pasang(objek, jalur, nilai) {
  const kunci = jalur.split('.');
  const akhir = kunci.pop();
  let o = objek;
  for (const k of kunci) o = o[k] ??= {};
  if (nilai === '' || nilai === undefined) delete o[akhir];
  else o[akhir] = nilai;
}

// Bagian opsional yang kosong dibuang supaya tidak ikut tampil di undangan.
export function rapikanIsi(isi) {
  const hasil = structuredClone(isi);
  if (!hasil.kutipan?.teks) delete hasil.kutipan;
  for (const k of ['cerita', 'amplop']) if (!hasil[k]?.length) delete hasil[k];
  return hasil;
}

// Sel yang diawali = + - @ bisa dijalankan sebagai rumus oleh Excel, jadi diberi tanda petik.
const sel = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replaceAll('"', '""')}"`;
};

export function csvTamu(tamu, link) {
  const baris = [['Nama', 'Link', 'Batas orang', 'Kehadiran', 'Jumlah orang', 'Ucapan']];
  for (const t of tamu) {
    const r = t.rsvps;
    baris.push([t.nama, link(t), t.batas_orang, r ? (r.hadir ? 'Hadir' : 'Tidak hadir') : 'Belum menjawab', r?.jumlah_orang ?? '', r?.ucapan ?? '']);
  }
  return `\ufeff${baris.map((b) => b.map(sel).join(',')).join('\r\n')}\r\n`;
}
