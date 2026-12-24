import { html } from '../../shared/html.js';
import { acaraPertama, bagianTanggal, kelompokAcara, rentangJam } from '../../shared/format.js';
import { fotoMempelai, formRsvp, hitungMundur } from '../../shared/komponen.js';

export default {
  nama: 'Minimalis modern',
  warna: { latar: '#f8f6fa', teks: '#3b3a4a', utama: '#666d92', aksen: '#efc4b4', kartu: '#ffffff' },
  font: { judul: 'Schibsted Grotesk', isi: 'Schibsted Grotesk' },

  sampul: (data, tamu) => {
    const utama = acaraPertama(data.acara);
    const t = bagianTanggal(utama.mulai, utama.zona);
    return html`<div class="panel panel-atas">${data.fotoSampul && html`<img src="${data.fotoSampul}" alt="Foto mempelai">`}
<p>Undangan pernikahan${data.contoh && ' (contoh, data fiktif)'}</p>
<h1>${data.mempelai[0].panggilan}<br>&amp; ${data.mempelai[1].panggilan}</h1>
</div>
<div class="panel panel-bawah">
<p class="tanggal-besar">${t.hari}.${t.bulan}.${t.tahun}</p>
<p>Kepada Yth.<br><strong>${tamu}</strong></p>
<button type="button" data-buka>Buka Undangan</button>
</div>`;
  },

  bagian: {
    mempelai: ({ pembuka, mempelai }) => html`<p class="pembuka">${pembuka}</p>
${mempelai.map((m) => html`<div class="orang">${fotoMempelai(m)}<h2>${m.lengkap}</h2><p>${m.orangTua}</p></div>`)}`,

    hitungMundur: (data) => html`<h2>Menuju hari bahagia</h2>${hitungMundur(data)}`,

    acara: (data) => html`<h2>Acara</h2>${kelompokAcara(data.acara).map((k) => html`<div class="acara">
<p class="hari">${k.tanggal}</p>
<dl>${k.acara.map((a) => html`<div><dt>${a.nama}</dt><dd>${rentangJam(a)}</dd></div>`)}</dl>
<p>${k.tempat}${k.alamat && html`<br>${k.alamat}`}</p>
${k.peta && html`<a href="${k.peta}" target="_blank" rel="noopener">Lihat peta</a>`}
</div>`)}`,

    galeri: ({ galeri }) => html`<h2>Galeri</h2>
<div class="galeri">${galeri?.length
    ? galeri.map((f) => html`<img src="${f.src}" alt="${f.alt}" loading="lazy">`)
    : [1, 2, 3].map(() => html`<div aria-hidden="true"></div>`)}</div>
${!galeri?.length && html`<p>Tempat foto mempelai</p>`}`,

    rsvp: (data, tamu) => html`<h2>Konfirmasi hadir</h2>${formRsvp(tamu)}`,
  },
};
