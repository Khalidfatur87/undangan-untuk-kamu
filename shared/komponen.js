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

export function formRsvp(tamu) {
  return html`<form data-rsvp>
<label>Nama<input name="nama" value="${tamu}" autocomplete="name" maxlength="100" required></label>
<label>Kehadiran<select name="hadir"><option value="ya">Insyaallah hadir</option><option value="tidak">Maaf, belum bisa hadir</option></select></label>
<button>Kirim</button>
</form>
<p data-rsvp-pesan role="status"></p>`;
}
