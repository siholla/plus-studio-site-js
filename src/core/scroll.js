// One smooth-scroll instance, driven by Webflow's GSAP ticker.
// With reduced motion, native scrolling is used and Lenis is never created.
import Lenis from 'lenis';

export function createScroll({ gsap, ScrollTrigger, reducedMotion }) {
  let lenis = null;

  if (!reducedMotion) {
    lenis = new Lenis({
      lerp: 0.08,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      syncTouch: false, // touch keeps native momentum scrolling
      autoRaf: false
    });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    // Pins change the page height after Lenis has measured it. Without this,
    // Lenis keeps a stale scroll limit and clamps scrolling short of the end.
    ScrollTrigger.addEventListener('refresh', resize);
  }

  function resize() {
    lenis?.resize();
  }

  function raf(time) {
    lenis.raf(time * 1000);
  }

  /** Scroll to an element, selector or y position, through Lenis when active. */
  function scrollTo(target, { offset = 0, immediate = false, force = false, onComplete } = {}) {
    if (lenis) {
      lenis.scrollTo(target, { offset, immediate, force, onComplete, duration: immediate ? 0 : 1.2 });
      return;
    }
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    const y =
      typeof el === 'number' ? el : el ? el.getBoundingClientRect().top + window.scrollY + offset : 0;
    window.scrollTo({ top: y, behavior: immediate || reducedMotion ? 'auto' : 'smooth' });
    if (onComplete) setTimeout(onComplete, immediate ? 0 : 600);
  }

  function stop() {
    lenis?.stop();
  }

  function start() {
    lenis?.start();
  }

  function destroy() {
    if (!lenis) return;
    gsap.ticker.remove(raf);
    ScrollTrigger.removeEventListener('refresh', resize);
    lenis.destroy();
    lenis = null;
  }

  return {
    get lenis() {
      return lenis;
    },
    scrollTo,
    stop,
    start,
    destroy
  };
}
