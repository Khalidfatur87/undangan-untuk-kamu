// Fungsi murni tanpa API khusus Node, supaya nanti bisa langsung dipakai Cloudflare Worker.
import { html } from './html.js';
import { BAGIAN_UMUM, tampilkan } from './bagian.js';
import { BAGIAN, periksaUndangan } from './validasi.js';
import { skalaFont, susunanFont, urlFont } from './font.js';
import { acaraPertama, tanggalPanjang } from './format.js';
import { TEMA } from '../themes/index.js';

export function renderUndangan(data, { tamu, rsvp, asal } = {}) {
  const salah = periksaUndangan(data, Object.keys(TEMA));
  if (salah.length) throw new Error(`Data undangan tidak valid:\n- ${salah.join('\n- ')}`);

  const tema = TEMA[data.tema];
  const warna = { ...tema.warna, ...data.tampilan?.warna };
  const font = { ...tema.font, ...data.tampilan?.font };
  if (!tema.font.hiasan) delete font.hiasan; // tidak semua tema punya huruf hiasan
  const urutan = (data.tampilan?.urutan ?? BAGIAN)
    .filter((b) => tampilkan(b, { ...data, rsvp }));
  const isiBagian = (b) => {
    const lengkap = { ...data, rsvp };
    if (tema.bagian[b]) return tema.bagian[b](lengkap, tamu);
    const umum = BAGIAN_UMUM[b](lengkap);
    return tema.bungkus ? tema.bungkus(umum) : umum;
  };

  // WhatsApp hanya bisa mengambil gambar pratinjau dari alamat lengkap.
  const pratinjau = asal && data.fotoSampul?.startsWith('/') ? asal + data.fotoSampul : data.fotoSampul;
  const pasangan = data.mempelai.map((m) => m.panggilan).join(' & ');
  const utama = acaraPertama(data.acara);
  const tanggal = tanggalPanjang(utama.mulai, utama.zona);
  const judul = `Undangan Pernikahan ${pasangan}`;
  const ringkasan = tamu ? `Kepada Yth. ${tamu}. ${tanggal}` : tanggal;
  const variabel = [
    ...Object.entries(warna).map(([k, v]) => `--${k}:${v}`),
    ...Object.entries(font).map(([k, v]) => `--font-${k}:${susunanFont(v)}`),
    `--skala-judul:${skalaFont(font.judul, tema.font.judul, data.tampilan?.ukuranJudul)}`,
    `--skala-isi:${skalaFont(font.isi, tema.font.isi)}`,
  ].join(';');

  return html`<!DOCTYPE html>
<html lang="id" style="${variabel}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${judul}</title>
<meta name="description" content="${ringkasan}">
<meta property="og:title" content="${judul}">
<meta property="og:description" content="${ringkasan}">
<meta property="og:type" content="website">
${/^https?:/.test(pratinjau ?? '') && html`<meta property="og:image" content="${pratinjau}">`}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${urlFont(Object.values(font))}">
<link rel="stylesheet" href="/shared/browser/dasar.css">
<link rel="stylesheet" href="/themes/${data.tema}/style.css">
<noscript><style>[data-sampul]{display:none!important}main{visibility:visible!important}</style></noscript>
<script type="module" src="/shared/browser/undangan.js"></script>
${tema.skrip && html`<script type="module" src="/themes/${data.tema}/script.js"></script>`}
</head>
<body>
${tema.latar?.(data)}
<div id="sampul" class="${data.fotoSampul && 'berfoto'}" data-sampul>${tema.sampul(data, tamu || 'Tamu Undangan')}</div>
<main tabindex="-1">
${urutan.map((b) => html`<section class="bagian-${b}">${isiBagian(b)}</section>
`)}</main>
${data.musik && html`<button id="musik" type="button" data-musik hidden>♪ Putar musik</button>`}
</body>
</html>`.toString();
}
