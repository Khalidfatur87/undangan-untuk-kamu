// Bagian opsional yang susunannya sama di semua tema. Tema boleh menggantinya dengan `bagian` miliknya sendiri.
// Bagian hanya tampil jika datanya diisi.
import { html } from './html.js';

export const BAGIAN_UMUM = {
  kutipan: ({ kutipan }) => html`<figure class="kutipan"><blockquote>${kutipan.teks}</blockquote>${
    kutipan.sumber && html`<figcaption>${kutipan.sumber}</figcaption>`}</figure>`,

  cerita: ({ cerita }) => html`<h2>Cerita kami</h2><ol class="cerita">${cerita.map((c) => html`<li>
${c.waktu && html`<p class="cerita-waktu">${c.waktu}</p>`}<h3>${c.judul}</h3><p>${c.isi}</p></li>`)}</ol>`,

  amplop: ({ amplop }) => html`<h2>Amplop digital</h2>
<p>Doa Anda sudah menjadi hadiah bagi kami. Jika ingin memberi tanda kasih, Anda bisa mengirimnya ke:</p>
${amplop.map((r) => html`<div class="rekening"><p><strong>${r.bank}</strong></p><p class="nomor">${r.nomor}</p><p>a.n. ${r.nama}</p>
<button type="button" data-salin="${r.nomor.replace(/\D/g, '')}">Salin nomor</button></div>`)}`,

  penutup: ({ penutup, mempelai }) => html`<p>${penutup}</p><h2>${mempelai[0].panggilan} &amp; ${mempelai[1].panggilan}</h2>`,
};

const terisi = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v));

export function tampilkan(bagian, data) {
  if (bagian === 'galeri') return terisi(data.galeri) || Boolean(data.contoh);
  // Nomor rekening hanya untuk tamu yang membuka lewat link pribadinya.
  if (bagian === 'amplop' && data.rsvp?.tanpaKode) return false;
  return !Object.hasOwn(BAGIAN_UMUM, bagian) || terisi(data[bagian]);
}
