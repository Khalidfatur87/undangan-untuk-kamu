import { html } from '../../shared/html.js';
import { kelompokAcara, rentangJam } from '../../shared/format.js';
import { fotoMempelai, formRsvp, hitungMundur } from '../../shared/komponen.js';

const bunga = html`<svg class="bunga" viewBox="-60 -60 120 120" aria-hidden="true"><g class="kelopak">${
  [0, 72, 144, 216, 288].map((sudut) => html`<ellipse cy="-28" rx="17" ry="28" transform="rotate(${sudut})"/>`)
}</g><circle r="14"/></svg>`;

export default {
  nama: 'Floral elegan',
  warna: { latar: '#f6f1f0', teks: '#3c2a33', utama: '#a4495f', aksen: '#b08d57', kartu: '#ffffff' },
  font: { judul: 'Great Vibes', isi: 'Cormorant Garamond' },
  skrip: true,

  sampul: (data, tamu) => html`<div class="sampul-isi">
${data.fotoSampul ? html`<img class="foto" src="${data.fotoSampul}" alt="Foto mempelai">` : bunga}
<p>Undangan Pernikahan${data.contoh && html`<br><small>contoh, data fiktif</small>`}</p>
<h1>${data.mempelai[0].panggilan} &amp; ${data.mempelai[1].panggilan}</h1>
<p>Kepada Yth.<br><strong>${tamu}</strong></p>
<button type="button" data-buka>Buka Undangan</button>
</div>`,

  bagian: {
    mempelai: ({ pembuka, mempelai: [a, b] }) => html`<div class="kartu">
<p>${pembuka}</p>
${fotoMempelai(a)}<h2>${a.lengkap}</h2><p>${a.orangTua}</p>
<p>&amp;</p>
${fotoMempelai(b)}<h2>${b.lengkap}</h2><p>${b.orangTua}</p>
</div>`,

    hitungMundur: (data) => html`<h2>Menuju Hari Bahagia</h2>${hitungMundur(data)}`,

    acara: (data) => html`<h2>Acara</h2>${kelompokAcara(data.acara).map((k) => html`<div class="acara">
<p><strong>${k.tanggal}</strong></p>
<p>${k.acara.map((a, i) => html`${i > 0 && html`<br>`}${a.nama}: ${rentangJam(a)}`)}</p>
<p>${k.tempat}${k.alamat && html`<br>${k.alamat}`}</p>
${k.peta && html`<a class="tombol" href="${k.peta}" target="_blank" rel="noopener">Lihat Peta</a>`}
</div>`)}`,

    galeri: ({ galeri }) => html`<h2>Galeri</h2>
<div class="galeri">${galeri?.length
    ? galeri.map((f) => html`<img src="${f.src}" alt="${f.alt}" loading="lazy">`)
    : ['❀', '♡', '❀'].map((s) => html`<div aria-hidden="true">${s}</div>`)}</div>
${!galeri?.length && html`<p><small>Tempat foto mempelai</small></p>`}`,

    rsvp: (data, tamu) => html`<h2>Konfirmasi Hadir</h2>${formRsvp(tamu)}`,
  },
};
