// Membuat versi demo statis di dist/. Belum memakai database; tamu dan datanya fiktif.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { html } from '../shared/html.js';
import { renderUndangan } from '../shared/render.js';
import { SUPABASE_URL } from '../shared/config.js';
import { TEMA } from '../themes/index.js';

const AKAR = new URL('../', import.meta.url);
const TAMU = 'Bapak Budi Santoso';
// Contoh data untuk tiap tema.
const DATA = { floral: 'raka-sekar', minimalis: 'dimas-laras', potret: 'arga-nadia' };

const katalog = () => html`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Demo undangan digital</title>
<style>
body{margin:0;background:#fbf6ec;color:#4d3b28;font:400 1.0625rem/1.6 system-ui,sans-serif}
main{max-width:40rem;margin:auto;padding:3rem 1.25rem}
h1{font:400 2.25rem/1.2 Georgia,serif;margin:0 0 .5rem}
ul{list-style:none;padding:0;margin:2rem 0;display:grid;gap:.75rem}
a{display:block;padding:1.1rem 1.25rem;border:1px solid #d9c6a3;border-radius:12px;background:#fffdf8;color:inherit;font-weight:600;text-decoration:none}
a:hover{border-color:#7a5b38}a:focus-visible{outline:3px solid #7a5b38;outline-offset:2px}
small{display:block;font-weight:400;font-size:.9375rem}
</style></head><body><main>
<h1>Demo undangan digital</h1>
<p>Pilih tema untuk mencobanya. Semua nama dan tempat di sini fiktif.</p>
<ul>
<li><a href="/taman-anggrek/">Taman Anggrek<small>Contoh gaya baru, lengkap dengan pilihan font</small></a></li>
${Object.entries(TEMA).map(([id, t]) => html`<li><a href="/demo/${id}/">${t.nama}<small>Tema yang sudah berjalan di aplikasi</small></a></li>
`)}</ul>
</main></body></html>`.toString();

export async function build(tujuan = new URL('dist/', AKAR)) {
  await rm(tujuan, { recursive: true, force: true });
  const tulis = async (jalur, isi) => {
    const berkas = new URL(jalur, tujuan);
    await mkdir(new URL('./', berkas), { recursive: true });
    await writeFile(berkas, isi);
  };
  const salin = (dari, ke = dari) => cp(new URL(dari, AKAR), new URL(ke, tujuan), { recursive: true });

  await tulis('index.html', katalog());
  await tulis('_headers', `/*
  X-Robots-Tag: noindex
  X-Content-Type-Options: nosniff
/dashboard/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' https:; connect-src 'self' ${SUPABASE_URL}; frame-src 'self' https://www.google.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'
  Referrer-Policy: no-referrer
  Cache-Control: no-cache
/shared/*
  Cache-Control: no-cache
/themes/*
  Cache-Control: no-cache
`);
  for (const tema of Object.keys(TEMA)) {
    const data = JSON.parse(await readFile(new URL(`data/${DATA[tema] ?? 'raka-sekar'}.json`, AKAR), 'utf8'));
    await tulis(`demo/${tema}/index.html`, renderUndangan({ ...data, tema }, { tamu: TAMU }));
  }
  // Dashboard memakai perakit halaman yang sama untuk pratinjau, jadi modulnya ikut disalin.
  await salin('dashboard');
  await salin('shared');
  await salin('themes');
  await salin('contoh');
  await salin('docs/konsep-tema/taman-anggrek', 'taman-anggrek');
  await rm(new URL('taman-anggrek/SUMBER.md', tujuan));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await build();
