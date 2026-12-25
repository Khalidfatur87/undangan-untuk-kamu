// Perilaku yang sama untuk semua tema.
const cari = (s) => document.querySelector(s);
const akar = document.documentElement;
const isi = cari('main');
const sampul = cari('[data-sampul]');
const tombolMusik = cari('[data-musik]');

akar.classList.add('js', 'terkunci');
isi.inert = true;

// Musik: nada sederhana buatan sendiri, jadi tidak ada urusan lisensi.
const NADA = [392, 494, 587, 494, 440, 523, 659, 523, 370, 440, 587, 440, 392, 494, 587, 784];
let audio, pewaktu, nyala = false, urutan = 0;

function bunyikan() {
  const osilator = audio.createOscillator(), volume = audio.createGain(), t = audio.currentTime;
  osilator.frequency.value = NADA[urutan++ % NADA.length];
  volume.gain.setValueAtTime(0.08, t);
  volume.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
  osilator.connect(volume).connect(audio.destination);
  osilator.start(t);
  osilator.stop(t + 1.5);
}
function jalankanMusik() {
  clearInterval(pewaktu);
  if (nyala && !document.hidden) {
    audio ??= new AudioContext();
    audio.resume();
    pewaktu = setInterval(bunyikan, 450);
  }
}
function aturMusik(aktif) {
  nyala = aktif;
  tombolMusik.textContent = aktif ? '♪ Matikan musik' : '♪ Putar musik';
  jalankanMusik();
}
if (tombolMusik) {
  tombolMusik.addEventListener('click', () => aturMusik(!nyala));
  document.addEventListener('visibilitychange', jalankanMusik);
}

const pengamat = new IntersectionObserver((daftar) => {
  for (const e of daftar) if (e.isIntersecting) {
    e.target.classList.add('tampil');
    pengamat.unobserve(e.target);
  }
});

cari('[data-buka]').addEventListener('click', () => {
  sampul.classList.add('terbuka');
  sampul.inert = true;
  isi.inert = false;
  akar.classList.remove('terkunci');
  isi.focus({ preventScroll: true });
  document.querySelectorAll('section').forEach((s) => pengamat.observe(s));
  if (tombolMusik) {
    tombolMusik.hidden = false;
    try { aturMusik(true); } catch { nyala = false; tombolMusik.hidden = true; }
  }
});

const hitung = cari('[data-hitung-mundur]');
if (hitung) {
  const target = Date.parse(hitung.dataset.hitungMundur);
  const tulis = (k, v) => { hitung.querySelector(`[data-${k}]`).textContent = v; };
  const detak = () => {
    const sisa = Math.floor((target - Date.now()) / 1000);
    if (sisa <= 0) {
      hitung.hidden = true;
      cari('[data-hari-tiba]').hidden = false;
      clearInterval(jam);
      return;
    }
    tulis('hari', Math.floor(sisa / 86400));
    tulis('jam', Math.floor(sisa / 3600) % 24);
    tulis('menit', Math.floor(sisa / 60) % 60);
    tulis('detik', sisa % 60);
  };
  const jam = setInterval(detak, 1000);
  detak();
}

for (const t of document.querySelectorAll('[data-salin]')) {
  const asal = t.textContent;
  t.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(t.dataset.salin);
      t.textContent = 'Nomor tersalin';
    } catch {
      // Sebagian browser di dalam aplikasi menolak menyalin; pilih nomornya supaya bisa disalin manual.
      getSelection().selectAllChildren(t.parentElement.querySelector('.nomor'));
      t.textContent = 'Tekan lama nomor untuk menyalin';
    }
    setTimeout(() => { t.textContent = asal; }, 2500);
  });
}

const PESAN_RSVP = {
  tidak_valid: 'Jawaban belum lengkap. Periksa lagi isiannya.',
  tidak_ada: 'Link ini sudah tidak berlaku. Silakan hubungi pengundang.',
  terlalu_sering: 'Jawaban sudah terlalu sering diubah. Silakan hubungi pengundang.',
};

const rsvp = cari('form[data-rsvp]');
if (rsvp) {
  const { hadir, orang, ucapan } = rsvp.elements;
  const kolomOrang = cari('[data-rsvp-orang]');
  const pesan = cari('[data-rsvp-pesan]');
  const tombol = rsvp.querySelector('button');
  const sesuaikan = () => { if (kolomOrang) kolomOrang.hidden = hadir.value !== 'ya'; };
  hadir.addEventListener('change', sesuaikan);
  sesuaikan();

  rsvp.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (rsvp.dataset.rsvp !== 'simpan') {
      pesan.textContent = `Terima kasih, ${rsvp.elements.nama.value.trim()}. Ini masih contoh, jadi jawaban tidak disimpan.`;
      return;
    }
    tombol.disabled = true;
    pesan.textContent = 'Mengirim jawaban…';
    const akanHadir = hadir.value === 'ya';
    try {
      const r = await fetch(`${location.pathname.replace(/\/$/, '')}/rsvp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ hadir: akanHadir, orang: akanHadir ? Number(orang.value) : null, ucapan: ucapan.value }),
      });
      const { hasil } = await r.json();
      if (hasil === 'tersimpan') {
        pesan.textContent = akanHadir ? 'Terima kasih, jawaban tersimpan. Sampai bertemu di hari bahagia kami.' : 'Terima kasih, jawaban tersimpan. Mohon doanya untuk kami.';
        tombol.textContent = 'Perbarui jawaban';
      } else pesan.textContent = PESAN_RSVP[hasil] ?? 'Jawaban belum tersimpan. Silakan coba lagi sebentar lagi.';
    } catch {
      pesan.textContent = 'Jawaban belum tersimpan. Periksa koneksi internet, lalu coba lagi.';
    }
    tombol.disabled = false;
  });
}
