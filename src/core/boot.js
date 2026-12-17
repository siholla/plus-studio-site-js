// Boot: wait for Webflow's GSAP, set up scroll, then start every module in order.
//
// Module contract (src/modules/*.js):
//   export default {
//     name: 'theme',
//     selector: '.about-section',     // optional: skip when not on the page
//     init(ctx) { ...; return () => cleanup() }   // cleanup is optional
//   }
// init runs inside gsap.context(), so every tween / ScrollTrigger / SplitText
// it creates is reverted automatically by destroy(). Responsive or
// reduced-motion variants use ctx.gsap.matchMedia() inside init.
import { Observer } from 'gsap/Observer';
import { createScroll } from './scroll.js';
import { createAnchor } from './anchor.js';

const EASE = '0.60, 0.02, 0.20, 0.97'; // the site's house curve

export function boot(modules, { version }) {
  // Section 12: a signed-in visitor is being sent to the app; do nothing.
  if (window.__PLUS_AUTH_REDIRECT__) return;
  if (window.__PLUS_SITE__) return; // never initialise twice

  const { gsap, ScrollTrigger, SplitText, CustomEase } = window;
  const docEl = document.documentElement;

  if (!gsap || !ScrollTrigger) {
    // Webflow's GSAP is missing (interactions turned off?). Show content, skip motion.
    docEl.classList.add('plus-no-motion');
    console.error('[plus] Webflow GSAP / ScrollTrigger not found. Enable GSAP in Site settings → GSAP.');
    return;
  }

  gsap.registerPlugin(ScrollTrigger, Observer);
  if (SplitText) gsap.registerPlugin(SplitText);
  if (CustomEase) {
    gsap.registerPlugin(CustomEase);
    CustomEase.create('plusEase', EASE);
  }

  // Mobile address-bar show/hide changes only the height on touch devices;
  // don't recalculate every trigger for it.
  ScrollTrigger.config({ ignoreMobileResize: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  docEl.classList.toggle('plus-reduced-motion', reducedMotion);

  const scroll = createScroll({ gsap, ScrollTrigger, reducedMotion });

  const ctx = {
    gsap,
    ScrollTrigger,
    SplitText,
    Observer,
    scroll,
    reducedMotion,
    ease: CustomEase ? 'plusEase' : 'power3.out',
    emitWebflow(eventName) {
      if (!eventName) return;
      try {
        window.Webflow?.require?.('ix3')?.emit(eventName);
      } catch (err) {
        console.warn('[plus] Webflow event failed:', eventName, err);
      }
    }
  };

  const running = [];
  for (const mod of modules) {
    if (mod.selector && !document.querySelector(mod.selector)) continue;
    try {
      let cleanup;
      const gctx = gsap.context(() => {
        cleanup = mod.init(ctx);
      });
      running.push({ name: mod.name, gctx, cleanup });
    } catch (err) {
      // One broken module must never take the rest of the site down.
      console.error(`[plus] module "${mod.name}" failed to start`, err);
    }
  }

  // Keep the visitor's place when pins are re-measured (resize, fullscreen).
  // Created after the modules so its refresh listener runs after theirs.
  const anchor = createAnchor({ ScrollTrigger, scroll });

  // Positions depend on web fonts; recalculate once they are in.
  document.fonts?.ready?.then(() => ScrollTrigger.refresh());

  ScrollTrigger.sort();
  ScrollTrigger.refresh();
  docEl.classList.add('plus-ready');

  window.__PLUS_SITE__ = {
    version,
    scroll,
    modules: running.map((m) => m.name),
    destroy() {
      for (const m of running.reverse()) {
        try {
          m.cleanup?.();
          m.gctx.revert();
        } catch (err) {
          console.warn(`[plus] cleanup of "${m.name}" failed`, err);
        }
      }
      anchor.destroy();
      scroll.destroy();
      delete window.__PLUS_SITE__;
    }
  };
}
