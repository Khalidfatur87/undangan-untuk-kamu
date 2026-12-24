// Template HTML yang aman: semua nilai di-escape, kecuali hasil html`` lain.
class HtmlAman {
  constructor(isi) { this.isi = isi; }
  toString() { return this.isi; }
}

const PENGGANTI = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function keHtml(nilai) {
  if (nilai === null || nilai === undefined || nilai === false) return '';
  if (nilai instanceof HtmlAman) return nilai.isi;
  if (Array.isArray(nilai)) return nilai.map(keHtml).join('');
  return String(nilai).replace(/[&<>"']/g, (c) => PENGGANTI[c]);
}

export function html(potongan, ...nilai) {
  return new HtmlAman(potongan.reduce((hasil, p, i) => hasil + keHtml(nilai[i - 1]) + p));
}
