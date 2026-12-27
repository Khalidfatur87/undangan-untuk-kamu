// Melayani link tamu: /<slug>/<kode>. Berkas statis di dist/ dilayani Cloudflare sebelum sampai ke sini.
import { html } from '../shared/html.js';
import { SUPABASE_KUNCI_PUBLIK, SUPABASE_URL } from '../shared/config.js';
import { pasangFoto } from '../shared/foto.js';
import { renderUndangan } from '../shared/render.js';
import { bersihkanFoto, layaniFoto } from './foto.js';

const JALUR = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/([A-Za-z0-9]{1,20}))?\/?$/;
const JALUR_RSVP = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/([A-Za-z0-9]{1,20})\/rsvp$/;

const KEAMANAN = {
  'cache-control': 'private, no-store',
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    + "font-src https://fonts.gstatic.com; img-src 'self' https:; media-src 'self'; connect-src 'self'; "
    + "frame-src https://www.google.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  // Kode tamu ada di alamat halaman, jadi jangan ikut terkirim ke situs lain.
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};

const PESAN = {
  tidak_ada: [404, 'Undangan tidak ditemukan', 'Periksa lagi link yang Anda terima, atau minta link baru kepada pengundang.'],
  belum_aktif: [403, 'Undangan belum dibuka', 'Silakan coba lagi nanti.'],
  berakhir: [410, 'Undangan sudah berakhir', 'Terima kasih atas perhatian dan doa Anda.'],
  gangguan: [503, 'Undangan belum bisa dibuka', 'Sedang ada gangguan. Silakan coba lagi beberapa menit lagi.'],
};

function halamanPesan(jenis) {
  const [status, judul, isi] = PESAN[jenis];
  const badan = html`<!DOCTYPE html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${judul}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:24px;background:#fbf6ec;color:#4d3b28;font:400 1.0625rem/1.6 system-ui,sans-serif}h1{font:400 2rem/1.2 Georgia,serif;margin:0 0 12px}p{margin:0;max-width:26rem}</style>
</head><body><h1>${judul}</h1><p>${isi}</p></body></html>`;
  return new Response(badan.toString(), { status, headers: { ...KEAMANAN, 'content-type': 'text/html; charset=utf-8' } });
}

const json = (status, isi) =>
  new Response(JSON.stringify(isi), { status, headers: { ...KEAMANAN, 'content-type': 'application/json; charset=utf-8' } });

async function panggil(env, fungsi, isi) {
  const r = await fetch(`${env.SUPABASE_URL ?? SUPABASE_URL}/rest/v1/rpc/${fungsi}`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KUNCI_PUBLIK, 'content-type': 'application/json' },
    body: JSON.stringify(isi),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error(`${fungsi}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

async function bukaUndangan(env, asal, slug, kode) {
  const u = await panggil(env, 'buka_undangan', { slug_undangan: slug, kode_tamu: kode ?? null });
  if (u.status !== 'aktif') return halamanPesan(Object.hasOwn(PESAN, u.status) ? u.status : 'gangguan');
  // Link dengan kode yang salah tidak dibuka sebagai undangan umum, supaya salah salin cepat ketahuan.
  if (kode && !u.tamu) return halamanPesan('tidak_ada');
  const data = { ...pasangFoto(u.isi, u.foto), slug: u.slug, tema: u.tema, tampilan: u.tampilan };
  const rsvp = u.tamu ? { batas: u.tamu.batas_orang, jawaban: u.tamu.rsvp, ucapan: u.ucapan } : { tanpaKode: true };
  const isi = renderUndangan(data, { tamu: u.tamu?.nama, rsvp, asal });
  return new Response(isi, { headers: { ...KEAMANAN, 'content-type': 'text/html; charset=utf-8' } });
}

async function simpanRsvp(permintaan, env, slug, kode) {
  if (!permintaan.headers.get('content-type')?.startsWith('application/json')) return json(415, { hasil: 'tidak_valid' });
  const mentah = await permintaan.text();
  if (mentah.length > 4000) return json(413, { hasil: 'tidak_valid' });
  let d;
  try { d = JSON.parse(mentah); } catch { d = null; }
  if (typeof d?.hadir !== 'boolean' || (d.hadir && !Number.isInteger(d.orang)) || typeof (d.ucapan ?? '') !== 'string') {
    return json(400, { hasil: 'tidak_valid' });
  }
  const hasil = await panggil(env, 'kirim_rsvp', {
    slug_undangan: slug, kode_tamu: kode, akan_hadir: d.hadir, orang: d.hadir ? d.orang : null, pesan: d.ucapan ?? '',
  });
  return json({ tersimpan: 200, tidak_ada: 404, terlalu_sering: 429 }[hasil] ?? 400, { hasil });
}

export default {
  async fetch(permintaan, env) {
    const url = new URL(permintaan.url);
    const { pathname } = url;
    if (pathname.startsWith('/foto/')) return layaniFoto(permintaan, env, url);
    const rsvp = pathname.match(JALUR_RSVP);
    try {
      if (rsvp) {
        return permintaan.method === 'POST' ? await simpanRsvp(permintaan, env, rsvp[1], rsvp[2]) : json(405, { hasil: 'tidak_valid' });
      }
      const cocok = pathname.match(JALUR);
      if (!cocok || !['GET', 'HEAD'].includes(permintaan.method)) return halamanPesan('tidak_ada');
      return await bukaUndangan(env, url.origin, cocok[1], cocok[2]);
    } catch (e) {
      // Alamat tidak dicatat karena memuat kode tamu.
      console.error(e.message);
      return rsvp ? json(503, { hasil: 'gangguan' }) : halamanPesan('gangguan');
    }
  },
  async scheduled(_, env) {
    console.log(`Foto dibersihkan: ${await bersihkanFoto(env)}`);
  },
};
