import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaDaftarNama, buatKode, buatPesan, linkTamu, linkWhatsApp } from '../shared/tamu.js';

test('daftar nama dirapikan dan nama ganda dilaporkan', () => {
  const hasil = bacaDaftarNama('1. Bapak  Budi\r\n2) Ibu Siti & Keluarga\n\nbapak budi\nPak Joko\n' + 'x'.repeat(101), ['Pak Joko']);
  assert.deepEqual(hasil.nama, ['Bapak Budi', 'Ibu Siti & Keluarga']);
  assert.deepEqual(hasil.ganda, ['bapak budi', 'Pak Joko']);
  assert.equal(hasil.terlaluPanjang.length, 1);
});

test('kode tamu unik dan cocok dengan rute', () => {
  const kode = Array.from({ length: 5000 }, buatKode);
  assert.equal(new Set(kode).size, 5000);
  assert.ok(kode.every((k) => /^[A-Za-z2-9]{10}$/.test(k)));
});

test('pesan WhatsApp memuat nama dan link dengan benar', () => {
  const link = linkTamu('https://contoh.id', 'raka-sekar', 'k7Qm2xPaBc');
  assert.equal(link, 'https://contoh.id/raka-sekar/k7Qm2xPaBc');
  const pesan = buatPesan({ nama: 'Ibu $& {link}', pasangan: 'Raka & Sekar', link });
  assert.ok(pesan.startsWith('Kepada Yth. Ibu $& {link}\n'));
  assert.equal(new URL(linkWhatsApp(pesan)).searchParams.get('text'), pesan);
});
