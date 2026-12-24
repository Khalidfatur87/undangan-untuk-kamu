// Font yang boleh dipilih klien. Semuanya dari Google Fonts.
export const FONT = {
  'Great Vibes': { url: 'Great+Vibes', cadangan: 'cursive' },
  'Cormorant Garamond': { url: 'Cormorant+Garamond:wght@500;700', cadangan: 'Georgia, serif' },
  'Schibsted Grotesk': { url: 'Schibsted+Grotesk:wght@400;600;800', cadangan: 'Arial, sans-serif' },
  'Parisienne': { url: 'Parisienne', cadangan: 'cursive' },
  'Marcellus': { url: 'Marcellus', cadangan: 'Georgia, serif' },
  'Figtree': { url: 'Figtree:wght@400;600;800', cadangan: 'Arial, sans-serif' },
};

export const urlFont = (nama) =>
  `https://fonts.googleapis.com/css2?${[...new Set(nama)].map((n) => `family=${FONT[n].url}`).join('&')}&display=swap`;

export const susunanFont = (nama) => `"${nama}", ${FONT[nama].cadangan}`;
