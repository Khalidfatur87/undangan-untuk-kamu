// Server pratinjau lokal. Bukan untuk produksi; perannya diganti Cloudflare Worker di tahap 2.
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { html } from '../shared/html.js';
import { renderUndangan } from '../shared/render.js';
import { TEMA } from '../themes/index.js';

const AKAR = new URL('../', import.meta.url);
// Hanya berkas untuk browser yang boleh diakses, bukan template atau data.
const ASET = /^\/(shared\/browser\/[a-z]+|themes\/[a-z0-9-]+\/(style|script)|contoh\/[a-z]+)\.(css|js|svg)$/;
const TIPE = { css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml' };
// Tamu contoh, meniru link final. Di tahap 2 daftar ini berasal dari database.
const TAMU = { k7Qm2xPa: 'Bapak Budi Santoso', r4Tn9wLc: 'Ibu Siti & Keluarga' };

const baca = (jalur) => readFile(new URL(jalur, AKAR), 'utf8');

async function daftarIsi() {
  const berkas = (await readdir(new URL('data/', AKAR))).filter((f) => f.endsWith('.json'));
  return html`<!DOCTYPE html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Pratinjau undangan</title><h1>Pratinjau undangan</h1>
${berkas.map((f) => f.slice(0, -5)).map((slug) => html`<h2>${slug}</h2><ul>
<li><a href="/${slug}">Tanpa nama tamu</a></li>
${Object.entries(TAMU).map(([kode, nama]) => html`<li><a href="/${slug}/${kode}">${nama}</a></li>`)}
${Object.entries(TEMA).map(([id, t]) => html`<li><a href="/${slug}/k7Qm2xPa?tema=${id}">Coba tema ${t.nama}</a></li>`)}
</ul>`)}`.toString();
}

export async function tangani(alamat) {
  const url = new URL(alamat, 'http://localhost');
  if (url.pathname === '/') return { status: 200, tipe: 'text/html', isi: await daftarIsi() };

  try {
    const aset = url.pathname.match(ASET);
    if (aset) return { status: 200, tipe: TIPE[aset[3]], isi: await baca(url.pathname.slice(1)) };

    const cocok = url.pathname.match(/^\/([a-z0-9-]+)(?:\/([A-Za-z0-9]+))?$/);
    if (cocok) {
      const data = JSON.parse(await baca(`data/${cocok[1]}.json`));
      const tema = url.searchParams.get('tema');
      if (tema) {
        // Lihat tema dengan warna dan font bawaannya.
        data.tema = tema;
        data.tampilan = { urutan: data.tampilan?.urutan };
      }
      const tamu = Object.hasOwn(TAMU, cocok[2] ?? '') ? TAMU[cocok[2]] : undefined;
      return { status: 200, tipe: 'text/html', isi: renderUndangan(data, { tamu }) };
    }
  } catch (e) {
    if (e.code !== 'ENOENT') return { status: 500, tipe: 'text/plain', isi: e.message };
  }
  return { status: 404, tipe: 'text/plain', isi: 'Tidak ditemukan' };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.PORT ?? 3000);
  createServer(async (req, res) => {
    const { status, tipe, isi } = await tangani(req.url)
      .catch((e) => ({ status: 500, tipe: 'text/plain', isi: e.message }));
    res.writeHead(status, { 'content-type': `${tipe}; charset=utf-8`, 'cache-control': 'no-store' }).end(isi);
  }).listen(port, '127.0.0.1', () => console.log(`Pratinjau: http://localhost:${port}`));
}
