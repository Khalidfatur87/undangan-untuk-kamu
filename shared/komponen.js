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

const BATAS_UCAPAN = 500;
const pilihan = (nilai, label, terpilih) => html`<option value="${nilai}"${terpilih && html` selected`}>${label}</option>`;

// `rsvp` diisi Worker dari database. Tanpa itu, formulir hanya contoh dan tidak menyimpan apa pun.
export function formRsvp(tamu, rsvp) {
  if (rsvp?.tanpaKode) return html`<p>Untuk mengonfirmasi kehadiran, buka undangan lewat link pribadi yang Anda terima.</p>`;
  const { batas = 2, jawaban, ucapan = [] } = rsvp ?? {};
  const orang = Array.from({ length: batas }, (_, i) => i + 1);
  return html`<form data-rsvp="${rsvp ? 'simpan' : 'contoh'}">
${rsvp ? html`<p>Atas nama <strong>${tamu}</strong></p>`
    : html`<label>Nama<input name="nama" value="${tamu}" autocomplete="name" maxlength="100" required></label>`}
<label>Kehadiran<select name="hadir">${pilihan('ya', 'Insyaallah hadir')}${pilihan('tidak', 'Maaf, belum bisa hadir', jawaban?.hadir === false)}</select></label>
${batas > 1 ? html`<label data-rsvp-orang>Jumlah orang<select name="orang">${orang.map((n) => pilihan(n, `${n} orang`, n === jawaban?.jumlah_orang))}</select></label>`
    : html`<input type="hidden" name="orang" value="1">`}
<label>Ucapan dan doa<textarea name="ucapan" rows="4" maxlength="${BATAS_UCAPAN}">${jawaban?.ucapan}</textarea></label>
<button>${jawaban ? 'Perbarui jawaban' : 'Kirim'}</button>
</form>
<p data-rsvp-pesan role="status">${jawaban && 'Jawaban Anda sudah tersimpan. Anda masih bisa mengubahnya.'}</p>
${ucapan.length > 0 && html`<div class="ucapan" tabindex="0" role="group" aria-label="Ucapan tamu">${ucapan.map((u) => html`<blockquote><p>${u.ucapan}</p><footer>${u.nama}</footer></blockquote>`)}</div>`}`;
}
