import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pasangFoto } from '../shared/foto.js';
import { renderUndangan } from '../shared/render.js';
import { bersihkanFoto } from '../src/foto.js';
import worker from '../src/worker.js';

const U = '10000000-0000-4000-8000-00000000000a';
const KUNCI = `${U}/20000000-0000-4000-8000-00000000000b.webp`;
const WEBP = new TextEncoder().encode('RIFF1234WEBPisi');

function r2() {
  const isi = new Map();
  return {
    isi,
    async put(k, v) { isi.set(k, { v, uploaded: new Date() }); },
    async delete(k) { for (const x of [k].flat()) isi.delete(x); },
    async get(k) { return isi.has(k) ? { body: isi.get(k).v, httpEtag: '"x"' } : null; },
    async list() { return { objects: [...isi].map(([key, o]) => ({ key, uploaded: o.uploaded })), truncated: false }; },
  };
}
async function minta(env, jalur, opsi, jawab) {
  const asli = globalThis.fetch;
  const kirim = [];
  globalThis.fetch = async (a, o) => { kirim.push({ a, ...o }); return jawab(); };
  try { return { r: await worker.fetch(new Request(`https://u.test${jalur}`, opsi), env), kirim }; } finally { globalThis.fetch = asli; }
}
const put = (body = WEBP) => ({ method: 'PUT', body, headers: { authorization: 'Bearer t' } });
const tersimpan = () => Response.json([{ kunci: KUNCI }], { status: 201 });

test('foto tersimpan memakai izin pengguna, lalu bisa dilihat', async () => {
  const env = { FOTO: r2() };
  const { r, kirim } = await minta(env, `/foto/${KUNCI}?jenis=sampul`, put(), tersimpan);
  assert.equal(r.status, 201);
  assert.equal(kirim[0].headers.authorization, 'Bearer t');
  assert.deepEqual(JSON.parse(kirim[0].body), { invitation_id: U, kunci: KUNCI, jenis: 'sampul', urutan: 0 });
  const lihat = (await minta(env, `/foto/${KUNCI}`)).r;
  assert.equal(lihat.headers.get('content-type'), 'image/webp');
  assert.match(lihat.headers.get('cache-control'), /immutable/);
});

test('unggahan yang tidak sah tidak menyimpan berkas', async () => {
  const env = { FOTO: r2() };
  const ke = async (jalur, opsi, jawab = tersimpan) => (await minta(env, jalur, opsi, jawab)).r.status;
  assert.equal(await ke(`/foto/${KUNCI}?jenis=sampul`, { method: 'PUT', body: WEBP }), 401);
  assert.equal(await ke(`/foto/${KUNCI}?jenis=sampul`, put('<svg onload=alert(1)>')), 415);
  assert.equal(await ke(`/foto/${KUNCI}?jenis=sampul`, put(new Uint8Array(2 * 1024 * 1024 + 1))), 413);
  assert.equal(await ke(`/foto/${KUNCI}?jenis=lain`, put()), 400);
  assert.equal(await ke(`/foto/${U}/../x.webp?jenis=sampul`, put()), 404);
  assert.equal(await ke(`/foto/${KUNCI}?jenis=sampul`, put(), () => Response.json({ code: '42501' }, { status: 403 })), 403);
  assert.equal(env.FOTO.isi.size, 0);
});

test('berkas tidak dihapus jika database menolak', async () => {
  const env = { FOTO: r2() };
  await env.FOTO.put(KUNCI, WEBP);
  const { r } = await minta(env, `/foto/${KUNCI}`, { method: 'DELETE', headers: { authorization: 'Bearer t' } }, () => Response.json([]));
  assert.equal(r.status, 403);
  assert.equal(env.FOTO.isi.size, 1);
});

test('tanpa R2, unggah foto memberi pesan jelas', async () => {
  assert.equal((await minta({}, `/foto/${KUNCI}?jenis=sampul`, put(), tersimpan)).r.status, 503);
  assert.deepEqual(await (await minta({}, '/foto/status')).r.json(), { aktif: false });
});

test('pembersihan hanya membuang berkas lama yang tidak dipakai', async () => {
  const env = { FOTO: r2() };
  for (const k of ['dipakai', 'yatim']) await env.FOTO.put(k, WEBP);
  const asli = globalThis.fetch;
  const lusa = Date.now() + 2 * 864e5;
  try {
    globalThis.fetch = async () => Response.json({ message: 'x' }, { status: 500 });
    await assert.rejects(bersihkanFoto(env, lusa));
    assert.equal(env.FOTO.isi.size, 2);
    globalThis.fetch = async () => Response.json(['dipakai']);
    assert.equal(await bersihkanFoto(env), 0); // masih baru
    assert.equal(await bersihkanFoto(env, lusa), 1);
    assert.deepEqual([...env.FOTO.isi.keys()], ['dipakai']);
  } finally { globalThis.fetch = asli; }
});

test('foto dari database masuk ke undangan dan pratinjau WhatsApp', () => {
  const data = JSON.parse(readFileSync(new URL('../data/raka-sekar.json', import.meta.url), 'utf8'));
  const foto = ['sampul', 'mempelai1', 'mempelai2', 'galeri'].map((jenis) => ({ jenis, kunci: `${U}/${jenis}.webp`, alt: '' }));
  for (const tema of ['floral', 'minimalis', 'potret']) {
    const isi = renderUndangan({ ...pasangFoto(data, foto), tema }, { asal: 'https://u.test' });
    for (const f of foto) assert.ok(isi.includes(`src="/foto/${f.kunci}"`), `${tema} ${f.jenis}`);
    assert.ok(isi.includes(`og:image" content="https://u.test/foto/${U}/sampul.webp"`));
  }
  assert.equal(data.fotoSampul, undefined);
});
