// Penghubung ke Supabase. Semua izin ditegakkan di database, bukan di sini.
import { SUPABASE_KUNCI_PUBLIK, SUPABASE_URL } from '/shared/config.js';

const KUNCI_SESI = 'undangan-sesi';
let sesi = JSON.parse(localStorage.getItem(KUNCI_SESI) ?? 'null');
let penyegaran;

export class SalahApi extends Error {
  constructor(pesan, status, kode) { super(pesan); this.status = status; this.kode = kode; }
}

function simpanSesi(d) {
  sesi = d && { akses: d.access_token, segar: d.refresh_token, habis: Date.now() + d.expires_in * 1000, id: d.user.id, email: d.user.email };
  if (sesi) localStorage.setItem(KUNCI_SESI, JSON.stringify(sesi));
  else localStorage.removeItem(KUNCI_SESI);
}
export const pengguna = () => sesi && { id: sesi.id, email: sesi.email };

async function kirim(jalur, { metode = 'GET', isi, header = {}, token } = {}) {
  let r;
  try {
    r = await fetch(SUPABASE_URL + jalur, {
      method: metode,
      headers: { apikey: SUPABASE_KUNCI_PUBLIK, 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }), ...header },
      body: isi === undefined ? undefined : JSON.stringify(isi),
    });
  } catch { throw new SalahApi('Tidak bisa terhubung. Periksa koneksi internet, lalu coba lagi.', 0); }
  const teks = await r.text();
  let d = null;
  try { d = teks ? JSON.parse(teks) : null; } catch { /* bukan JSON */ }
  if (!r.ok) throw new SalahApi(d?.salah ?? d?.message ?? d?.msg ?? d?.error_description ?? 'Permintaan gagal. Coba lagi.', r.status, d?.error_code ?? d?.code);
  return d;
}

async function token() {
  if (!sesi) throw new SalahApi('Silakan masuk lagi.', 401);
  if (sesi.habis - Date.now() < 60_000) {
    // Satu penyegaran untuk semua permintaan yang berjalan bersamaan.
    penyegaran ??= kirim('/auth/v1/token?grant_type=refresh_token', { metode: 'POST', isi: { refresh_token: sesi.segar } })
      .then(simpanSesi)
      .catch((e) => { if (e.status >= 400 && e.status < 500) { simpanSesi(null); throw new SalahApi('Sesi berakhir. Silakan masuk lagi.', 401); } throw e; })
      .finally(() => { penyegaran = undefined; });
    await penyegaran;
  }
  return sesi.akses;
}
const minta = async (jalur, opsi) => kirim(jalur, { ...opsi, token: await token() });

export async function masuk(email, sandi) {
  try {
    simpanSesi(await kirim('/auth/v1/token?grant_type=password', { metode: 'POST', isi: { email, password: sandi } }));
  } catch (e) {
    if (e.kode === 'invalid_credentials') throw new SalahApi('Email atau kata sandi salah.', 400);
    throw e;
  }
}
export async function keluar() {
  const t = sesi?.akses;
  simpanSesi(null);
  if (t) await kirim('/auth/v1/logout?scope=local', { metode: 'POST', token: t }).catch(() => {});
}
export const gantiSandi = (sandi) => minta('/auth/v1/user', { metode: 'PUT', isi: { password: sandi } });

export const baca = (jalur) => minta(`/rest/v1/${jalur}`);
// Supabase membatasi 1000 baris sekali ambil.
export async function bacaSemua(jalur) {
  const semua = [];
  for (;;) {
    const d = await baca(`${jalur}&limit=1000&offset=${semua.length}`);
    semua.push(...d);
    if (d.length < 1000) return semua;
  }
}
export const tambah = (tabel, isi) => minta(`/rest/v1/${tabel}`, { metode: 'POST', isi, header: { prefer: 'return=representation' } });
async function pastiAda(janji) {
  // Aturan database yang menolak perubahan terlihat sebagai nol baris, bukan kesalahan.
  const d = await janji;
  if (!d?.length) throw new SalahApi('Perubahan ditolak. Izin Anda mungkin sudah berubah atau masa aktif sudah habis.', 403);
  return d;
}
export const ubah = (jalur, isi) => pastiAda(minta(`/rest/v1/${jalur}`, { metode: 'PATCH', isi, header: { prefer: 'return=representation' } }));
export const hapus = (jalur) => pastiAda(minta(`/rest/v1/${jalur}`, { metode: 'DELETE', header: { prefer: 'return=representation' } }));
export const fungsi = (nama, isi) => minta(`/rest/v1/rpc/${nama}`, { metode: 'POST', isi });
// Foto lewat Worker di alamat yang sama, bukan langsung ke Supabase.
async function foto(kunci, opsi) {
  const t = await token();
  let r;
  try { r = await fetch(`/foto/${kunci}`, { ...opsi, headers: { authorization: `Bearer ${t}` } }); } catch {
    throw new SalahApi('Tidak bisa terhubung. Periksa koneksi internet, lalu coba lagi.', 0);
  }
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new SalahApi(d?.salah ?? 'Foto gagal diproses. Coba lagi.', r.status);
  return d;
}
export const unggahFoto = (undangan, { isi, akhiran }, jenis, urutan = 0) =>
  foto(`${undangan}/${crypto.randomUUID()}.${akhiran}?jenis=${jenis}&urutan=${urutan}`, { method: 'PUT', body: isi });
export const hapusFoto = (kunci) => foto(kunci, { method: 'DELETE' });
export const fotoAktif = async () => (await fetch('/foto/status').then((r) => r.json()).catch(() => null))?.aktif === true;
export const kelolaKlien = (isi) => minta('/functions/v1/kelola-klien', { metode: 'POST', isi });
