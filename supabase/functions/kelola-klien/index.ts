// Membuat akun klien dan sandi barunya. Hanya super admin yang bisa memanggilnya.
// Kunci layanan disediakan Supabase saat berjalan dan tidak pernah keluar dari sini.
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type',
  'access-control-allow-methods': 'POST, OPTIONS',
};
const jawab = (status: number, isi: unknown) =>
  new Response(JSON.stringify(isi), { status, headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });

const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
function sandiAcak() {
  let s = '';
  while (s.length < 14) {
    for (const b of crypto.getRandomValues(new Uint8Array(20))) {
      if (b < 256 - (256 % HURUF.length) && s.length < 14) s += HURUF[b % HURUF.length];
    }
  }
  return s;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return jawab(405, { salah: 'Metode tidak didukung' });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const token = req.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
    const { data: masuk } = await db.auth.getUser(token);
    if (!masuk?.user) return jawab(401, { salah: 'Silakan masuk lagi' });
    const { data: saya } = await db.from('profiles').select('peran').eq('id', masuk.user.id).maybeSingle();
    if (saya?.peran !== 'super_admin') return jawab(403, { salah: 'Hanya super admin yang bisa mengelola akun klien' });

    const { aksi, email: mentah, undangan } = await req.json().catch(() => ({}));
    const email = typeof mentah === 'string' ? mentah.trim().toLowerCase() : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return jawab(400, { salah: 'Alamat email tidak valid' });
    const { data: ada, error: salahCari } = await db.from('profiles').select('id, peran').eq('email', email).maybeSingle();
    if (salahCari) throw salahCari;

    if (aksi === 'sandi-baru') {
      if (!ada || ada.peran !== 'klien') return jawab(404, { salah: 'Akun klien tidak ditemukan' });
      const sandi = sandiAcak();
      const { error } = await db.auth.admin.updateUserById(ada.id, { password: sandi });
      if (error) throw error;
      return jawab(200, { sandi });
    }

    if (aksi === 'tambah') {
      let id = ada?.id;
      let sandi: string | undefined;
      if (!id) {
        sandi = sandiAcak();
        const { data, error } = await db.auth.admin.createUser({ email, password: sandi, email_confirm: true });
        if (error) throw error;
        id = data.user.id;
      }
      const { error } = await db.from('invitation_members').insert({ invitation_id: undangan, user_id: id });
      if (error && error.code !== '23505') throw error;
      return jawab(200, { sandi });
    }
    return jawab(400, { salah: 'Aksi tidak dikenal' });
  } catch (e) {
    console.error(e instanceof Error ? e.message : JSON.stringify(e));
    return jawab(500, { salah: 'Gagal memproses akun. Coba lagi.' });
  }
});
