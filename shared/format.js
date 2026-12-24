// Tanggal selalu ditampilkan menurut zona waktu acara, bukan zona waktu tamu.
export const ZONA = { WIB: 'Asia/Jakarta', WITA: 'Asia/Makassar', WIT: 'Asia/Jayapura' };

function format(iso, zona, opsi) {
  return new Intl.DateTimeFormat('id-ID', { timeZone: ZONA[zona], ...opsi }).format(new Date(iso));
}

export const tanggalPanjang = (iso, zona) =>
  format(iso, zona, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function bagianTanggal(iso, zona) {
  return {
    hari: format(iso, zona, { day: '2-digit' }),
    bulan: format(iso, zona, { month: '2-digit' }),
    tahun: format(iso, zona, { year: 'numeric' }),
  };
}

export function rentangJam({ mulai, selesai, zona }) {
  const jam = (iso) => format(iso, zona, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return `${jam(mulai)}${selesai ? `–${jam(selesai)}` : ''} ${zona}`;
}

export function acaraPertama(acara) {
  return acara.reduce((a, b) => (new Date(b.mulai) < new Date(a.mulai) ? b : a));
}

// Acara berurutan dengan hari dan tempat yang sama cukup menampilkan tempatnya sekali.
export function kelompokAcara(acara) {
  const kelompok = [];
  for (const a of acara) {
    const tanggal = tanggalPanjang(a.mulai, a.zona);
    const akhir = kelompok.at(-1);
    if (akhir && akhir.tanggal === tanggal && akhir.tempat === a.tempat && akhir.alamat === a.alamat && akhir.peta === a.peta && akhir.titikPeta === a.titikPeta) {
      akhir.acara.push(a);
    } else {
      kelompok.push({ tanggal, tempat: a.tempat, alamat: a.alamat, peta: a.peta, titikPeta: a.titikPeta, acara: [a] });
    }
  }
  return kelompok;
}
