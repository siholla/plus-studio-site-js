// Keep the visitor's place across layout changes.
//
// A resize, fullscreen toggle or orientation change re-measures every pin.
// Pinned sections above the visitor get taller or shorter, but the browser
// keeps the same pixel scroll position, so the visitor suddenly sits somewhere
// else on the page. Near a colour change, the background appears to flip.
// Before each ScrollTrigger refresh we note which section is at the top of
// the viewport and how far through it the visitor is; afterwards we put them
// back at the same point.

const SECTIONS = '.section-resource, [data-scroll-anchor]';

export function createAnchor({ ScrollTrigger, scroll }) {
  let saved = null;

  function remember() {
    saved = null;
    if (window.scrollY < 2) return; // at the very top: nothing to keep
    for (const el of document.querySelectorAll(SECTIONS)) {
      const r = el.getBoundingClientRect();
      if (r.top <= 0 && r.bottom > 0 && r.height > 0) {
        saved = { el, fraction: -r.top / r.height };
        return;
      }
    }
  }

  function restore() {
    if (!saved || !saved.el.isConnected) return;
    const r = saved.el.getBoundingClientRect();
    const target = window.scrollY + r.top + saved.fraction * r.height;
    saved = null;
    if (Math.abs(target - window.scrollY) > 1) scroll.scrollTo(target, { immediate: true, force: true });
  }

  ScrollTrigger.addEventListener('refreshInit', remember);
  ScrollTrigger.addEventListener('refresh', restore);

  return {
    /** Skip restoring once, e.g. when the refresh comes from deliberate navigation. */
    forget: () => (saved = null),
    destroy() {
      ScrollTrigger.removeEventListener('refreshInit', remember);
      ScrollTrigger.removeEventListener('refresh', restore);
    }
  };
}
