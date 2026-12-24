import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';

const env = { SUPABASE_URL: 'https://db.test', SUPABASE_KUNCI_PUBLIK: 'publik' };
const { slug, tema, ...isi } = JSON.parse(readFileSync(new URL('../data/raka-sekar.json', import.meta.url), 'utf8'));
const aktif = {
  status: 'aktif', slug, tema, isi, tampilan: {}, foto: [],
  tamu: { nama: 'Ibu <Siti>', batas_orang: 3, rsvp: { hadir: true, jumlah_orang: 2, ucapan: 'Bahagia selalu' } },
  ucapan: [{ nama: 'Pak Joko', ucapan: '<img src=x onerror=alert(1)>' }],
};

// Ganti fetch dengan database tiruan dan catat apa yang dikirim.
async function minta(jalur, jawaban, opsi) {
  const asli = globalThis.fetch;
  const kirim = [];
  globalThis.fetch = async (alamat, o) => {
    kirim.push({ alamat, ...o, isi: JSON.parse(o.body) });
    if (jawaban instanceof Error) throw jawaban;
    return Response.json(jawaban);
  };
  try {
    const r = await worker.fetch(new Request(`https://undangan.test${jalur}`, opsi), env);
    return { status: r.status, header: r.headers, teks: await r.text(), kirim };
  } finally { globalThis.fetch = asli; }
}
const post = (isi, tipe = 'application/json') => ({ method: 'POST', headers: { 'content-type': tipe }, body: JSON.stringify(isi) });

test('link tamu menampilkan nama, jawaban lama, dan ucapan sebagai teks', async () => {
  const r = await minta('/raka-sekar/k7Qm2xPaBc', aktif);
  assert.equal(r.status, 200);
  assert.deepEqual(r.kirim[0].isi, { slug_undangan: 'raka-sekar', kode_tamu: 'k7Qm2xPaBc' });
  assert.ok(r.teks.includes('Ibu &lt;Siti&gt;'));
  assert.ok(r.teks.includes('<option value="2" selected>2 orang</option>'));
  assert.ok(!r.teks.includes('4 orang'));
  assert.ok(r.teks.includes('&lt;img src=x') && !r.teks.includes('<img src=x'));
  assert.equal(r.header.get('cache-control'), 'private, no-store');
  assert.equal(r.header.get('referrer-policy'), 'no-referrer');
});

test('tanpa kode, formulir RSVP tidak ditampilkan', async () => {
  const r = await minta('/raka-sekar', { ...aktif, tamu: null, ucapan: [] });
  assert.equal(r.status, 200);
  assert.ok(!r.teks.includes('<form') && r.teks.includes('link pribadi'));
});

test('status undangan dan gangguan punya halaman yang jelas', async () => {
  assert.equal((await minta('/raka-sekar/salah', { ...aktif, tamu: null })).status, 404);
  assert.equal((await minta('/x/abc', { status: 'tidak_ada' })).status, 404);
  assert.equal((await minta('/x/abc', { status: 'berakhir' })).status, 410);
  assert.equal((await minta('/x/abc', { status: 'belum_aktif' })).status, 403);
  assert.equal((await minta('/x/abc', new Error('putus'))).status, 503);
  const aneh = await minta('/A/../<x>', aktif);
  assert.equal(aneh.status, 404);
  assert.equal(aneh.kirim.length, 0);
});

test('RSVP yang benar diteruskan ke database', async () => {
  const r = await minta('/raka-sekar/k7Qm2xPaBc/rsvp', 'tersimpan', post({ hadir: true, orang: 2, ucapan: 'Selamat' }));
  assert.equal(r.status, 200);
  assert.deepEqual(r.kirim[0].isi, { slug_undangan: 'raka-sekar', kode_tamu: 'k7Qm2xPaBc', akan_hadir: true, orang: 2, pesan: 'Selamat' });
  assert.equal((await minta('/a/b/rsvp', 'terlalu_sering', post({ hadir: false }))).status, 429);
  assert.equal((await minta('/a/b/rsvp', new Error('putus'), post({ hadir: false }))).status, 503);
});

test('RSVP yang salah ditolak sebelum sampai ke database', async () => {
  for (const [opsi, status] of [
    [post({ hadir: 'ya', orang: 1 }), 400],
    [post({ hadir: true, orang: 1.5 }), 400],
    [post({ hadir: true, orang: 1, ucapan: 5 }), 400],
    [post({ hadir: true }, 'text/plain'), 415],
    [post({ hadir: true, orang: 1, ucapan: 'x'.repeat(5000) }), 413],
    [{ method: 'GET' }, 405],
  ]) {
    const r = await minta('/a/b/rsvp', 'tersimpan', opsi);
    assert.equal(r.status, status);
    assert.equal(r.kirim.length, 0);
  }
});
