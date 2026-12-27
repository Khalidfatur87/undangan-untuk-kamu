// Foto undangan di R2. Izin selalu diputuskan database memakai token pengguna; Worker tidak punya kunci khusus.
import { SUPABASE_KUNCI_PUBLIK, SUPABASE_URL } from '../shared/config.js';

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const JALUR = new RegExp(`^/foto/((${UUID})/${UUID}\\.(webp|jpg))$`);
const TIPE = { webp: 'image/webp', jpg: 'image/jpeg' };
const JENIS = ['sampul', 'mempelai1', 'mempelai2', 'galeri'];
export const UKURAN_MAKS = 2 * 1024 * 1024;

const jawab = (status, isi) => Response.json(isi, {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex' },
});

// Isi berkas diperiksa langsung, tidak percaya pada nama atau tipe yang dikirim.
export function jenisBerkas(b) {
  const teks = (a, z) => String.fromCharCode(...b.subarray(a, z));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  return teks(0, 4) === 'RIFF' && teks(8, 12) === 'WEBP' ? 'webp' : undefined;
}

const db = (env, jalur, opsi) => fetch(`${env.SUPABASE_URL ?? SUPABASE_URL}/rest/v1/${jalur}`, {
  ...opsi,
  headers: { apikey: SUPABASE_KUNCI_PUBLIK, 'content-type': 'application/json', ...opsi.headers },
  signal: AbortSignal.timeout(8000),
});

async function unggah(permintaan, env, [, kunci, undangan, akhiran], cari, auth) {
  if (Number(permintaan.headers.get('content-length')) > UKURAN_MAKS) return jawab(413, { salah: 'Ukuran foto terlalu besar.' });
  const isi = new Uint8Array(await permintaan.arrayBuffer());
  if (isi.length > UKURAN_MAKS) return jawab(413, { salah: 'Ukuran foto terlalu besar.' });
  if (jenisBerkas(isi) !== akhiran) return jawab(415, { salah: 'Berkas ini bukan foto yang didukung.' });
  const jenis = cari.get('jenis');
  const urutan = Number(cari.get('urutan') ?? 0);
  if (!JENIS.includes(jenis) || !Number.isInteger(urutan) || Math.abs(urutan) > 1e6) return jawab(400, { salah: 'Tujuan foto tidak dikenal.' });

  // Baris dibuat dulu: kalau database menolak, tidak ada berkas yang tersimpan.
  const r = await db(env, 'photos?select=id,kunci,jenis,alt,urutan,dibuat', {
    method: 'POST', headers: { authorization: auth, prefer: 'return=representation' },
    body: JSON.stringify({ invitation_id: undangan, kunci, jenis, urutan }),
  });
  if (!r.ok) {
    const s = await r.json().catch(() => ({}));
    if (s.code === 'P0001') return jawab(409, { salah: s.message });
    if (r.status === 401) return jawab(401, { salah: 'Silakan masuk lagi.' });
    if (r.status === 403) return jawab(403, { salah: 'Anda tidak punya izin untuk mengubah foto undangan ini.' });
    throw new Error(`simpan foto: ${r.status} ${s.code ?? ''}`);
  }
  try {
    await env.FOTO.put(kunci, isi, { httpMetadata: { contentType: TIPE[akhiran] } });
  } catch (e) {
    await db(env, `photos?kunci=eq.${kunci}`, { method: 'DELETE', headers: { authorization: auth } }).catch(() => {});
    throw e;
  }
  return jawab(201, (await r.json())[0]);
}

async function hapus(env, kunci, auth) {
  const r = await db(env, `photos?kunci=eq.${kunci}`, { method: 'DELETE', headers: { authorization: auth, prefer: 'return=representation' } });
  if (r.status === 401) return jawab(401, { salah: 'Silakan masuk lagi.' });
  if (!r.ok) throw new Error(`hapus foto: ${r.status}`);
  if (!(await r.json()).length) return jawab(403, { salah: 'Foto tidak ditemukan atau Anda tidak punya izin menghapusnya.' });
  // Kalau langkah ini gagal, pembersihan harian yang menghapus berkasnya.
  await env.FOTO.delete(kunci).catch((e) => console.error(e.message));
  return jawab(200, { hasil: 'terhapus' });
}

async function tampilkan(permintaan, env, kunci) {
  const o = await env.FOTO.get(kunci, { onlyIf: permintaan.headers });
  if (!o) return new Response('Foto tidak ditemukan', { status: 404, headers: { 'cache-control': 'no-store' } });
  const header = {
    'content-type': TIPE[kunci.split('.').pop()], etag: o.httpEtag,
    // Nama berkas tidak pernah dipakai ulang, jadi aman disimpan lama di HP tamu.
    'cache-control': 'public, max-age=2592000, immutable',
    'x-content-type-options': 'nosniff', 'x-robots-tag': 'noindex', 'content-security-policy': "default-src 'none'",
  };
  return 'body' in o ? new Response(o.body, { headers: header }) : new Response(null, { status: 304, headers: header });
}

export async function layaniFoto(permintaan, env, url) {
  if (url.pathname === '/foto/status') return jawab(200, { aktif: Boolean(env.FOTO) });
  const cocok = url.pathname.match(JALUR);
  if (!cocok) return jawab(404, { salah: 'Foto tidak ditemukan.' });
  if (!env.FOTO) return jawab(503, { salah: 'Penyimpanan foto belum aktif.' });
  try {
    if (['GET', 'HEAD'].includes(permintaan.method)) return await tampilkan(permintaan, env, cocok[1]);
    const auth = permintaan.headers.get('authorization') ?? '';
    if (!/^Bearer \S+$/.test(auth)) return jawab(401, { salah: 'Silakan masuk lagi.' });
    if (permintaan.method === 'PUT') return await unggah(permintaan, env, cocok, url.searchParams, auth);
    if (permintaan.method === 'DELETE') return await hapus(env, cocok[1], auth);
    return jawab(405, { salah: 'Metode tidak didukung.' });
  } catch (e) {
    console.error(e.message);
    return jawab(503, { salah: 'Foto belum bisa diproses. Coba lagi sebentar lagi.' });
  }
}

// Menghapus berkas yang sudah tidak tercatat di database, misalnya milik undangan yang masa simpannya habis.
export async function bersihkanFoto(env, kini = Date.now()) {
  if (!env.FOTO) return 0;
  let cursor;
  let jumlah = 0;
  do {
    const h = await env.FOTO.list({ cursor, limit: 500 });
    // Berkas baru dilewati supaya unggahan yang sedang berjalan tidak ikut terhapus.
    const lama = h.objects.filter((o) => kini - o.uploaded.getTime() > 864e5).map((o) => o.key);
    if (lama.length) {
      const r = await db(env, 'rpc/foto_dipakai', { method: 'POST', body: JSON.stringify({ daftar: lama }) });
      const dipakai = r.ok ? await r.json() : null;
      // Tanpa jawaban yang jelas dari database, jangan hapus apa pun.
      if (!Array.isArray(dipakai)) throw new Error(`pembersihan foto dibatalkan: ${r.status}`);
      const buang = lama.filter((k) => !dipakai.includes(k));
      if (buang.length) await env.FOTO.delete(buang);
      jumlah += buang.length;
    }
    cursor = h.truncated ? h.cursor : undefined;
  } while (cursor);
  return jumlah;
}
