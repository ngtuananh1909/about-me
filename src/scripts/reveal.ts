/**
 * Lightweight IntersectionObserver scroll-reveal for [data-reveal] elements.
 * Marks elements visible immediately when reduced motion is preferred or IntersectionObserver
 * is unavailable, so content is never stuck hidden.
 */
export function setupReveal(): void {
  const targets = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
  if (targets.length === 0) return;

  const prefersReduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (prefersReduced || typeof IntersectionObserver === 'undefined') {
    for (const el of targets) el.dataset.visible = 'true';
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.dataset.visible = 'true';
        observer.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -32px 0px', threshold: 0.05 },
  );

  for (const el of targets) {
    const delay = el.dataset.revealDelay;
    if (delay) el.style.setProperty('--reveal-delay', `${delay}ms`);
    // Elements already in the initial viewport reveal immediately without waiting for scroll.
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95) {
      el.dataset.visible = 'true';
    } else {
      el.classList.add('reveal');
      observer.observe(el);
    }
  }
}
