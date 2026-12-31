// Plays each silent preview while it is on the screen. Visitors who ask for less motion see the still picture.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const seen = new IntersectionObserver(items => items.forEach(({ target, isIntersecting }) =>
    isIntersecting ? target.play().catch(() => {}) : target.pause()), { threshold: 0.25 });
  document.querySelectorAll('.view video').forEach(film => seen.observe(film));
}
