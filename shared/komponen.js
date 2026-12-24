// Bagian berinteraksi yang sama di semua tema. Atribut data-* dibaca oleh browser/undangan.js.
import { html } from './html.js';
import { acaraPertama } from './format.js';

export const fotoMempelai = (m) =>
  m.foto && html`<img class="foto" src="${m.foto}" alt="Foto ${m.lengkap}" loading="lazy">`;

export function hitungMundur(data) {
  const kotak = (kunci, label) => html`<div><b data-${kunci}>–</b><span>${label}</span></div>`;
  return html`<div class="hitung" data-hitung-mundur="${acaraPertama(data.acara).mulai}">
${kotak('hari', 'Hari')}${kotak('jam', 'Jam')}${kotak('menit', 'Menit')}${kotak('detik', 'Detik')}
</div>
<p data-hari-tiba hidden>Hari bahagia telah tiba.</p>`;
}

// `titikPeta` berisi koordinat ("-6.2,106.8") atau nama tempat. Tanpa itu, hanya tombol dari `peta` yang tampil.
export function petaAcara({ tempat, peta, titikPeta }, kelas = '') {
  const titik = titikPeta && encodeURIComponent(titikPeta);
  const tujuan = peta ?? (titik && `https://www.google.com/maps/search/?api=1&query=${titik}`);
  if (!tujuan) return '';
  return html`${titik && html`<div class="peta"><iframe src="https://www.google.com/maps?q=${titik}&amp;z=16&amp;hl=id&amp;output=embed" title="Peta ${tempat}" loading="lazy" referrerpolicy="no-referrer" allowfullscreen></iframe></div>`}
<p class="peta-tombol"><a class="${kelas}" href="${tujuan}" target="_blank" rel="noopener">Buka peta</a>
${titik && html`<a class="${kelas}" href="https://www.google.com/maps/dir/?api=1&amp;destination=${titik}" target="_blank" rel="noopener">Petunjuk arah</a>`}</p>`;
}

export function formRsvp(tamu) {
  return html`<form data-rsvp>
<label>Nama<input name="nama" value="${tamu}" autocomplete="name" maxlength="100" required></label>
<label>Kehadiran<select name="hadir"><option value="ya">Insyaallah hadir</option><option value="tidak">Maaf, belum bisa hadir</option></select></label>
<button>Kirim</button>
</form>
<p data-rsvp-pesan role="status"></p>`;
}
