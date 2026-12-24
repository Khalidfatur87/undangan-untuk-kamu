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

// Penyimpanan RSVP dikerjakan di tahap 2. Sampai saat itu, jangan memberi kesan sudah tersimpan.
cari('[data-rsvp]')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const nama = new FormData(e.target).get('nama').trim();
  cari('[data-rsvp-pesan]').textContent = `Terima kasih, ${nama}. Ini masih contoh, jadi jawaban belum disimpan.`;
});
