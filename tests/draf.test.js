import test from 'node:test';
import assert from 'node:assert/strict';
import { buatSlug, csvTamu, gabungWaktu, isiAwal, pasang, pisahWaktu, rapikanIsi } from '../shared/draf.js';
import { periksaUndangan } from '../shared/validasi.js';
import { TEMA } from '../themes/index.js';

test('undangan baru langsung valid di semua tema', () => {
  const isi = isiAwal({ satu: 'Réza', dua: "Nur'aini", tanggal: '2027-06-12' });
  for (const tema of Object.keys(TEMA)) {
    assert.deepEqual(periksaUndangan({ ...isi, slug: buatSlug('Réza', "Nur'aini"), tema }, Object.keys(TEMA)), []);
  }
  assert.equal(buatSlug('Réza', "Nur'aini"), 'reza-nur-aini');
});

test('waktu acara bolak-balik tanpa bergeser', () => {
  const iso = gabungWaktu('2027-06-12', '08:30', 'WITA');
  assert.equal(iso, '2027-06-12T08:30:00+08:00');
  assert.deepEqual(pisahWaktu(iso), { tanggal: '2027-06-12', jam: '08:30' });
  assert.equal(gabungWaktu('2027-06-12', '', 'WIB'), undefined);
});

test('isian kosong dibuang dari isi', () => {
  const isi = { acara: [{ alamat: 'x' }], cerita: [], kutipan: { sumber: 'y' } };
  pasang(isi, 'acara.0.alamat', '');
  pasang(isi, 'acara.0.tempat', 'Gedung');
  assert.deepEqual(rapikanIsi(isi), { acara: [{ tempat: 'Gedung' }] });
});

test('CSV aman dibuka di Excel', () => {
  const csv = csvTamu([{ nama: '=1+1', batas_orang: 2, rsvps: { hadir: true, jumlah_orang: 2, ucapan: 'Kata "indah"' } }, { nama: 'Budi', batas_orang: 1, rsvps: null }], () => 'https://x');
  assert.ok(csv.includes(`"'=1+1"`) && csv.includes('"Kata ""indah"""') && csv.includes('"Belum menjawab"'));
});
