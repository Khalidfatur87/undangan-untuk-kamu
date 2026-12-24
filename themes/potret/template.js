// Foto mempelai memenuhi layar, isi undangan bergulir di atasnya.
import { html } from '../../shared/html.js';
import { acaraPertama, kelompokAcara, rentangJam, tanggalPanjang } from '../../shared/format.js';
import { fotoMempelai, formRsvp, hitungMundur } from '../../shared/komponen.js';

const isi = (konten) => html`<div class="isi"><div class="kolom">${konten}</div></div>`;

export default {
  nama: 'Potret layar penuh',
  warna: { latar: '#43334a', teks: '#ffffff', utama: '#8d6f93', aksen: '#fde0bf', kartu: '#ffffff' },
  font: { judul: 'Marcellus', isi: 'Figtree' },
  skrip: true,

  // Foto kedua dan seterusnya baru dimuat setelah undangan dibuka, supaya sampul cepat tampil.
  latar: ({ fotoSampul, galeri = [] }) => {
    const foto = [...new Set([fotoSampul, ...galeri.map((f) => f.src)].filter(Boolean))];
    return html`<div id="latar" aria-hidden="true">${foto.map((src, i) => (i === 0
      ? html`<img class="aktif" src="${src}" alt="" fetchpriority="high">`
      : html`<img data-src="${src}" alt="">`))}</div>`;
  },

  sampul: (data, tamu) => {
    const utama = acaraPertama(data.acara);
    return html`<div class="sampul-atas">
<p>Undangan pernikahan${data.contoh && ' (contoh, data fiktif)'}</p>
<h1>${data.mempelai[0].panggilan} &amp; ${data.mempelai[1].panggilan}</h1>
<p>${tanggalPanjang(utama.mulai, utama.zona)}</p>
</div>
<div class="sampul-bawah">
<p>Kepada Yth.<br><strong>${tamu}</strong></p>
<button type="button" data-buka>Buka Undangan</button>
</div>`;
  },

  bagian: {
    mempelai: ({ pembuka, mempelai }) => isi(html`<p>${pembuka}</p>
${mempelai.map((m) => html`<div class="orang">${fotoMempelai(m)}<div><h2>${m.lengkap}</h2><p>${m.orangTua}</p></div></div>`)}`),

    hitungMundur: (data) => isi(html`<h2>Menuju hari bahagia</h2>${hitungMundur(data)}`),

    acara: (data) => isi(html`<h2>Acara</h2>${kelompokAcara(data.acara).map((k) => html`<div class="acara">
<p><strong>${k.tanggal}</strong></p>
<p>${k.acara.map((a, i) => html`${i > 0 && html`<br>`}${a.nama}: ${rentangJam(a)}`)}</p>
<p>${k.tempat}${k.alamat && html`<br>${k.alamat}`}</p>
${k.peta && html`<a class="tombol" href="${k.peta}" target="_blank" rel="noopener">Lihat peta</a>`}
</div>`)}`),

    galeri: ({ galeri }) => isi(html`<h2>Galeri</h2>${galeri?.length
      ? html`<div class="galeri" tabindex="0" role="group" aria-label="Foto, geser ke samping">${galeri.map((f) => html`<img src="${f.src}" alt="${f.alt}" loading="lazy">`)}</div>`
      : html`<p>Tempat foto mempelai</p>`}`),

    rsvp: (data, tamu) => isi(html`<h2>Konfirmasi hadir</h2>${formRsvp(tamu)}`),
  },
};
