// Ganti foto latar mengikuti bagian yang sedang dibaca.
const foto = [...document.querySelectorAll('#latar img')];
const bagian = [...document.querySelectorAll('section')];

if (foto.length > 1) {
  document.querySelector('[data-buka]').addEventListener('click', () => {
    for (const f of foto) if (f.dataset.src) f.src = f.dataset.src;
    const pengamat = new IntersectionObserver((daftar) => {
      const e = daftar.find((d) => d.isIntersecting);
      if (!e) return;
      const pilih = foto[bagian.indexOf(e.target) % foto.length];
      foto.forEach((f) => f.classList.toggle('aktif', f === pilih));
    }, { rootMargin: '-50% 0px' });
    bagian.forEach((b) => pengamat.observe(b));
  });
}
