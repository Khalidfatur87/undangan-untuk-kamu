// Mengecilkan foto di perangkat pengguna. Menggambar ulang di canvas juga membuang data lokasi dari foto.
const SISI_MAKS = 1600;
const TARGET = 1.5 * 1024 * 1024;

const jadiBerkas = (kanvas, tipe, mutu) => new Promise((ya) => { kanvas.toBlob(ya, tipe, mutu); });

export async function kecilkan(berkas) {
  let gambar;
  try { gambar = await createImageBitmap(berkas, { imageOrientation: 'from-image' }); } catch {
    throw new Error(`${berkas.name} tidak bisa dibaca. Pakai foto JPG, PNG, atau WebP.`);
  }
  const skala = Math.min(1, SISI_MAKS / Math.max(gambar.width, gambar.height));
  const kanvas = document.createElement('canvas');
  kanvas.width = Math.max(1, Math.round(gambar.width * skala));
  kanvas.height = Math.max(1, Math.round(gambar.height * skala));
  const c = kanvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, kanvas.width, kanvas.height);
  c.imageSmoothingQuality = 'high';
  c.drawImage(gambar, 0, 0, kanvas.width, kanvas.height);
  gambar.close();
  for (const mutu of [0.82, 0.65, 0.5]) {
    let b = await jadiBerkas(kanvas, 'image/webp', mutu);
    // Safari lama tidak bisa membuat WebP dan diam-diam memberi PNG.
    if (b?.type !== 'image/webp') b = await jadiBerkas(kanvas, 'image/jpeg', mutu);
    if (b && b.size <= TARGET) return { isi: b, akhiran: b.type === 'image/webp' ? 'webp' : 'jpg' };
  }
  throw new Error(`${berkas.name} masih terlalu besar setelah dikecilkan.`);
}
