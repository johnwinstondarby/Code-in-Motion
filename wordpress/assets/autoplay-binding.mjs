// ADR 0062: a short visit should see the console move. When the Player first comes into view it
// presses the Player's own Play control, and after each beat's reading stop (ADR 0058) it presses
// Play again after a short dwell, through to the last beat. The engine, transport, limn and risk
// badges work exactly as they do for a learner. Any learner interaction ends it for good, after
// which the normal beat-paced behaviour applies. Reduced motion or autoplay="off" prevents it.
export const AUTOPLAY_START_DELAY_MS = 600;
export const AUTOPLAY_DWELL_MS = 3500;

export function createWordPressAutoplayBinding({ root, onError = () => {} }) {
  const document = root.ownerDocument;
  const view = document.defaultView;
  let disposed = false;
  let done = false;
  let started = false;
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
  const clearTimer = () => { if (timer !== null) { view.clearTimeout(timer); timer = null; } };
  const schedule = (fn, ms) => { clearTimer(); timer = view.setTimeout(() => { timer = null; fn(); }, ms); };
  const standDown = () => {
    done = true;
    clearTimer();
    if (observer) { observer.disconnect(); observer = null; }
  };
  // Only trusted events count as the learner; the binding's own clicks are untrusted.
  const touched = event => { if (!done && event.isTrusted !== false) standDown(); };
  const control = name => root.querySelector(`[data-cim-transport-controls] [data-cim-control="${name}"]`);
  const atEnd = () => { const end = control('end'); return !end || end.disabled; };
  const idle = button => button.getAttribute('data-cim-action') === 'play' ||
    /^play$/i.test((button.getAttribute('aria-label') || button.textContent || '').trim());
  function tick() {
    if (disposed || done) return;
    try {
      const button = control('playback');
      if (root.getAttribute('data-cim-state') !== 'ready' || !button) { schedule(tick, 250); return; }
      if (!started) {
        if (!visible) return;
        if (button.disabled || !idle(button)) { standDown(); return; }
        started = true;
        button.click();
        schedule(tick, 500);
        return;
      }
      if (!idle(button)) { schedule(tick, 250); return; }   // a beat is still playing
      if (atEnd() || button.disabled) { standDown(); return; }
      schedule(() => {
        if (disposed || done) return;
        const again = control('playback');
        if (!again || again.disabled || !idle(again) || atEnd()) { standDown(); return; }
        again.click();
        // A press that starts nothing means the lesson has finished: stand down.
        schedule(() => { if (!disposed && !done) { const b = control('playback'); if (!b || idle(b)) standDown(); else tick(); } }, 1500);
      }, AUTOPLAY_DWELL_MS);
    } catch (error) { standDown(); onError(error); }
  }
  if (root.getAttribute('data-cim-autoplay') === 'off' || reduced() || typeof view.IntersectionObserver !== 'function') {
    done = true;
  } else {
    root.addEventListener('pointerdown', touched, true);
    root.addEventListener('keydown', touched, true);
    observer = new view.IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible && !started && timer === null && !done) schedule(tick, AUTOPLAY_START_DELAY_MS);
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
