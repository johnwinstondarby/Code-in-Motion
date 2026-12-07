// ADR 0062: start playback once when the Player first comes into view, so a short visit sees the
// console move. It presses the Player's own Play control, so the engine, transport and limn work
// exactly as they do for a learner. It never acts after the learner has touched the Player, never
// acts for reduced motion, and stands down for good after one start.
export function createWordPressAutoplayBinding({ root, onError = () => {} }) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  let disposed = false;
  let done = false;
  let visible = false;
  let timer = null;
  let observer = null;
  const reduced = () => {
    try {
      return view.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        new URL(view.location.href).searchParams.get('cim-motion-policy') === 'reduce' ||
        [...document.querySelectorAll('script[data-cim-motion-policy]')]
          .some(script => script.getAttribute('data-cim-motion-policy') === 'reduce');
    } catch { return true; }
  };
  const standDown = () => {
    done = true;
    if (observer) { observer.disconnect(); observer = null; }
    if (timer !== null) { view.clearTimeout(timer); timer = null; }
  };
  const touched = () => { if (!done) standDown(); };
  function attempt() {
    timer = null;
    if (disposed || done || !visible) return;
    try {
      const button = root.querySelector('[data-cim-transport-controls] [data-cim-control="playback"]');
      if (root.getAttribute('data-cim-state') !== 'ready' || !button || button.disabled) {
        timer = view.setTimeout(attempt, 250);
        return;
      }
      const label = (button.getAttribute('aria-label') || button.textContent || '').trim();
      standDown();
      if (/^play$/i.test(label)) button.click();
    } catch (error) { standDown(); onError(error); }
  }
  if (root.getAttribute('data-cim-autoplay') === 'off' || reduced() || typeof view.IntersectionObserver !== 'function') {
    done = true;
  } else {
    root.addEventListener('pointerdown', touched, true);
    root.addEventListener('keydown', touched, true);
    observer = new view.IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible && timer === null && !done) timer = view.setTimeout(attempt, 600);
    }, { threshold: 0.35 });
    observer.observe(root);
  }
  return Object.freeze({
    dispose() {
      if (disposed) return;
      disposed = true;
      standDown();
      root.removeEventListener('pointerdown', touched, true);
      root.removeEventListener('keydown', touched, true);
    }
  });
}
