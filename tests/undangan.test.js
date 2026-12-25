import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { renderUndangan } from '../shared/render.js';
import { periksaUndangan } from '../shared/validasi.js';
import { TEMA } from '../themes/index.js';
import { tangani } from '../scripts/dev.js';
import { FONT, PASANGAN_FONT, skalaFont } from '../shared/font.js';

const folder = new URL('../data/', import.meta.url);
const semua = readdirSync(folder).map((f) => [f, JSON.parse(readFileSync(new URL(f, folder), 'utf8'))]);
const contoh = () => structuredClone(semua.find(([f]) => f === 'raka-sekar.json')[1]);
const idTema = Object.keys(TEMA);

for (const [berkas, data] of semua) {
  for (const tema of idTema) {
    test(`${berkas} bisa tampil dengan tema ${tema}`, () => {
      assert.equal(`${data.slug}.json`, berkas);
      const hasil = renderUndangan({ ...data, tema }, { tamu: 'Bapak Budi' });
      for (const m of data.mempelai) assert.ok(hasil.includes(m.lengkap));
      assert.ok(hasil.includes('<strong>Bapak Budi</strong>'));
      assert.match(hasil, /og:description" content="Kepada Yth. Bapak Budi/);
      assert.doesNotMatch(hasil, /undefined|\[object/);
    });
  }
}

test('tanggal dan jam memakai zona waktu acara', () => {
  const hasil = renderUndangan(contoh());
  assert.ok(hasil.includes('Sabtu, 12 Juni 2027'));
  assert.ok(hasil.includes('11.00–14.00 WIB'));
  const data = contoh();
  data.acara[0].zona = 'WIT';
  assert.ok(renderUndangan(data).includes('10.00 WIT'));
});

test('nama tamu dan isi data tidak bisa menyisipkan HTML', () => {
  const jahat = '"><script>alert(1)</script>';
  const data = contoh();
  data.pembuka = jahat;
  data.acara[0].nama = jahat;
  for (const tema of idTema) {
    assert.ok(!renderUndangan({ ...data, tema }, { tamu: jahat }).includes(jahat));
  }
});

test('warna dan urutan bagian mengikuti data', () => {
  const data = contoh();
  data.tampilan = { warna: { utama: '#123456' }, urutan: ['rsvp', 'acara'] };
  const hasil = renderUndangan(data);
  assert.ok(hasil.includes('--utama:#123456'));
  assert.ok(hasil.indexOf('bagian-rsvp') < hasil.indexOf('bagian-acara'));
  assert.ok(!hasil.includes('bagian-mempelai'));
});

test('semua pasangan font bisa dipakai di semua tema', () => {
  for (const tema of idTema) for (const font of Object.values(PASANGAN_FONT)) {
    const hasil = renderUndangan({ ...contoh(), tema, tampilan: { font, ukuranJudul: 'besar' } });
    assert.ok(hasil.includes(`--font-judul:&quot;${font.judul}&quot;`));
    assert.ok(hasil.includes(`family=${FONT[font.isi].url}`.replaceAll('&', '&amp;')));
  }
});

test('peta memakai titik yang diisi dan aman dari sisipan', () => {
  const data = contoh();
  data.acara = [{ ...data.acara[0], peta: undefined, titikPeta: '-6.2,106.8&output=x"><script>' }];
  for (const tema of idTema) {
    const hasil = renderUndangan({ ...data, tema });
    assert.ok(hasil.includes('maps?q=-6.2%2C106.8%26output%3Dx%22%3E%3Cscript%3E&amp;z=16'));
    assert.ok(hasil.includes('maps/dir/?api=1&amp;destination=-6.2%2C106.8'));
  }
  delete data.acara[0].titikPeta;
  assert.ok(!renderUndangan(data).includes('<iframe'));
});

test('bagian opsional hanya tampil jika diisi', () => {
  const data = contoh();
  for (const tema of idTema) {
    const lengkap = renderUndangan({ ...data, tema });
    for (const b of ['kutipan', 'cerita', 'amplop', 'penutup']) assert.ok(lengkap.includes(`bagian-${b}`), `${tema} ${b}`);
    const kosong = renderUndangan({ ...data, tema, kutipan: undefined, cerita: [], amplop: [], penutup: undefined });
    assert.ok(!/bagian-(kutipan|cerita|amplop|penutup)/.test(kosong));
  }
});

test('nomor rekening tidak tampil tanpa link tamu', () => {
  assert.ok(!renderUndangan(contoh(), { rsvp: { tanpaKode: true } }).includes('0000 0000'));
});

test('ukuran judul bawaan tidak berubah', () => {
  assert.equal(skalaFont('Marcellus', 'Marcellus'), 1);
  assert.ok(skalaFont('Italianno', 'Marcellus') > 1);
});

test('foto klien tampil di semua tema', () => {
  const data = contoh();
  data.fotoSampul = 'https://foto.example/sampul.webp';
  data.mempelai[0].foto = '/foto/raka.webp';
  for (const tema of idTema) {
    const hasil = renderUndangan({ ...data, tema });
    assert.equal(hasil.split('src="https://foto.example/sampul.webp"').length, 2);
    assert.ok(hasil.includes('og:image" content="https://foto.example/sampul.webp"'));
    assert.ok(hasil.includes('src="/foto/raka.webp" alt="Foto Raka Pratama"'));
  }
  data.mempelai[0].foto = 'javascript:alert(1)';
  assert.match(periksaUndangan(data, idTema)[0], /^mempelai\[0\]\.foto/);
});

test('galeri kosong disembunyikan untuk klien sungguhan', () => {
  assert.ok(!renderUndangan({ ...contoh(), contoh: false }).includes('bagian-galeri'));
});

test('data yang salah ditolak dengan pesan jelas', () => {
  const kasus = [
    [(d) => { d.tema = 'constructor'; }, /^tema/],
    [(d) => { d.mempelai.pop(); }, /^mempelai/],
    [(d) => { d.acara[0].mulai = '2027-06-12 08:00'; }, /^acara\[0\]\.mulai/],
    [(d) => { d.acara[0].peta = 'javascript:alert(1)'; }, /^acara\[0\]\.peta/],
    [(d) => { d.acara[0].titikPeta = ' '; }, /^acara\[0\]\.titikPeta/],
    [(d) => { d.amplop[0].nomor = '12<b>'; }, /^amplop\[0\]\.nomor/],
    [(d) => { d.cerita = 'x'; }, /^cerita/],
    [(d) => { d.kutipan = { teks: 'x'.repeat(601) }; }, /^kutipan\.teks/],
    [(d) => { d.galeri = [{ src: '//jahat.example/a.jpg', alt: 'x' }]; }, /^galeri\[0\]\.src/],
    [(d) => { d.tampilan = { warna: { utama: 'red;}' } }; }, /^tampilan\.warna/],
    [(d) => { d.tampilan = { font: { judul: 'toString' } }; }, /^tampilan\.font/],
    [(d) => { d.tampilan = { font: { isi: 'Great Vibes' } }; }, /^tampilan\.font\.isi/],
    [(d) => { d.tampilan = { font: { menu: 'Lora' } }; }, /^tampilan\.font\.menu/],
    [(d) => { d.tampilan = { ukuranJudul: 'raksasa' }; }, /^tampilan\.ukuranJudul/],
    [(d) => { d.tampilan = { urutan: ['rsvp', 'rsvp'] }; }, /^tampilan\.urutan/],
  ];
  assert.deepEqual(periksaUndangan(contoh(), idTema), []);
  for (const [rusak, pesan] of kasus) {
    const data = contoh();
    rusak(data);
    const salah = periksaUndangan(data, idTema);
    assert.equal(salah.length, 1, String(rusak));
    assert.match(salah[0], pesan);
  }
});

test('server pratinjau: kode tamu, 404, dan berkas internal', async () => {
  assert.ok((await tangani('/raka-sekar/k7Qm2xPa')).isi.includes('Bapak Budi Santoso'));
  assert.ok((await tangani('/raka-sekar/salah')).isi.includes('Tamu Undangan'));
  assert.equal((await tangani('/tidak-ada')).status, 404);
  assert.equal((await tangani('/themes/floral/style.css')).status, 200);
  assert.equal((await tangani('/contoh/senja.svg')).tipe, 'image/svg+xml');
  assert.equal((await tangani('/themes/floral/template.js')).status, 404);
  assert.equal((await tangani('/data/raka-sekar.json')).status, 404);
});
