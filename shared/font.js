// Font yang boleh dipilih klien. Semuanya dari Google Fonts dan bebas dipakai komersial.
// `rupa` menyamakan ukuran tampak: huruf tulis terlihat lebih kecil pada ukuran yang sama.
const tulis = (url, rupa) => ({ url, jenis: 'tulis', cadangan: 'cursive', rupa });
const serif = (url, rupa = 1) => ({ url, jenis: 'serif', cadangan: 'Georgia, serif', rupa });
const modern = (url, rupa = 1) => ({ url, jenis: 'modern', cadangan: 'Arial, sans-serif', rupa });

export const FONT = {
  'Great Vibes': tulis('Great+Vibes', 1.2),
  'Parisienne': tulis('Parisienne', 1.1),
  'Italianno': tulis('Italianno', 1.45),
  'Alex Brush': tulis('Alex+Brush', 1.2),
  'Allura': tulis('Allura', 1.25),
  'Pinyon Script': tulis('Pinyon+Script', 1.2),
  'Dancing Script': tulis('Dancing+Script:wght@400;700', 1.1),
  'Marcellus': serif('Marcellus'),
  'Cormorant Garamond': serif('Cormorant+Garamond:wght@500;700', 1.12),
  'Playfair Display': serif('Playfair+Display:wght@400;600;800', 0.95),
  'Cinzel': serif('Cinzel:wght@400;600;800', 0.82),
  'Lora': serif('Lora:wght@400;600;700'),
  'Figtree': modern('Figtree:wght@400;600;800'),
  'Schibsted Grotesk': modern('Schibsted+Grotesk:wght@400;600;800'),
  'Poppins': modern('Poppins:wght@400;600;800', 0.92),
  'Nunito Sans': modern('Nunito+Sans:wght@400;600;800'),
};

export const PERAN_FONT = ['judul', 'isi', 'hiasan'];
export const UKURAN_JUDUL = { kecil: 0.85, normal: 1, besar: 1.15 };

// Huruf tulis sulit dibaca untuk alamat dan jam, jadi tidak ditawarkan sebagai font isi.
export const fontUntuk = (peran) =>
  Object.keys(FONT).filter((n) => peran !== 'isi' || FONT[n].jenis !== 'tulis');

// Pasangan siap pakai untuk klien yang tidak ingin memilih satu per satu.
export const PASANGAN_FONT = {
  anggun: { judul: 'Marcellus', hiasan: 'Italianno', isi: 'Figtree' },
  romantis: { judul: 'Great Vibes', hiasan: 'Great Vibes', isi: 'Cormorant Garamond' },
  klasik: { judul: 'Playfair Display', hiasan: 'Pinyon Script', isi: 'Lora' },
  megah: { judul: 'Cinzel', hiasan: 'Alex Brush', isi: 'Cormorant Garamond' },
  manis: { judul: 'Dancing Script', hiasan: 'Dancing Script', isi: 'Nunito Sans' },
  modern: { judul: 'Poppins', hiasan: 'Allura', isi: 'Poppins' },
};

export const urlFont = (nama) =>
  `https://fonts.googleapis.com/css2?${[...new Set(nama)].map((n) => `family=${FONT[n].url}`).join('&')}&display=swap`;

export const susunanFont = (nama) => `"${nama}", ${FONT[nama].cadangan}`;

// Tema dirancang untuk font bawaannya. Font pengganti disesuaikan supaya tampak sama besar.
export const skalaFont = (nama, bawaan, ukuran = 'normal') =>
  Number(((FONT[nama].rupa / FONT[bawaan].rupa) * UKURAN_JUDUL[ukuran]).toFixed(3));
