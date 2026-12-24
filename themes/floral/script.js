// Kelopak berguguran.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  for (let i = 0; i < 18; i++) {
    const kelopak = document.createElement('i');
    kelopak.className = 'kelopak-jatuh';
    kelopak.style.left = `${Math.random() * 100}vw`;
    kelopak.style.animationDuration = `${7 + Math.random() * 8}s`;
    kelopak.style.animationDelay = `-${Math.random() * 12}s`;
    document.body.append(kelopak);
  }
}
