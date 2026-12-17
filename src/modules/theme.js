// Theme: background, logo and border colours across the page.
// Replaces background-scroll.js.
//
// Why it was rewritten: the old file ran three scrubbed timelines on the same
// `body` background. On every ScrollTrigger.refresh() (resize, fullscreen,
// breakpoint) all three re-rendered in creation order and the last one won,
// so What's Inside turned black. Here the colour is a pure function of the
// scroll position: zones only store where they start and end, and one render
// works out the colour from scratch. Refreshing, resizing or jumping to an
// anchor always lands on the same colour.

const THEMES = {
  dark: { bg: '#151515', logo: '#F3F2EC', border: '#FFFFFF' },
  light: { bg: '#F3F2EC', logo: '#151515', border: '#000000' }
};

// Same timings as the original SETTINGS. `distance` is a share of the viewport
// height over which the blend happens. Start positions follow ScrollTrigger
// syntax ("top 33%" = section top reaches 33% down the viewport).
const ZONES = [
  { trigger: '.about-section', start: 'top 33%', distance: 0.25, to: 'light' },
  { trigger: '.people-section', start: 'top 82%', distance: 0.45, to: 'dark' }, // was 0.2: too abrupt
  { trigger: '.price-section', start: 'top 86%', distance: 0.55, to: 'light' }
];

const INITIAL = 'dark';

export default {
  name: 'theme',
  selector: '.about-section',

  init({ gsap, ScrollTrigger }) {
    const body = document.body;
    const mix = (a, b, t) => gsap.utils.interpolate(a, b, t);

    const zones = ZONES.map((z) => {
      const el = document.querySelector(z.trigger);
      if (!el) return null;
      // A trigger with no animation: it only measures start/end on refresh.
      const st = ScrollTrigger.create({
        trigger: el,
        start: z.start,
        end: () => `+=${window.innerHeight * z.distance}`,
        invalidateOnRefresh: true
      });
      return { ...z, st };
    }).filter(Boolean);

    let last = '';

    function colourAt(y) {
      let from = THEMES[INITIAL];
      // Zones in page order; each one either is fully passed, is being
      // blended, or has not started yet (and neither have the ones after it).
      const ordered = [...zones].sort((a, b) => a.st.start - b.st.start);
      for (const z of ordered) {
        const to = THEMES[z.to];
        if (y >= z.st.end) {
          from = to;
          continue;
        }
        if (y > z.st.start) {
          const t = (y - z.st.start) / Math.max(1, z.st.end - z.st.start);
          return {
            bg: mix(from.bg, to.bg, t),
            logo: mix(from.logo, to.logo, t),
            border: mix(from.border, to.border, t)
          };
        }
        break;
      }
      return from;
    }

    function render() {
      const c = colourAt(window.scrollY);
      const key = c.bg + c.logo + c.border;
      if (key === last) return; // nothing changed: no style writes
      last = key;
      body.style.backgroundColor = c.bg;
      body.style.setProperty('--logo-color', c.logo);
      body.style.setProperty('--plus-border-color', c.border);
    }

    // One page-length trigger drives rendering while scrolling.
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: render });
    // …and every refresh re-renders from the new positions.
    ScrollTrigger.addEventListener('refresh', render);
    render();

    return () => {
      ScrollTrigger.removeEventListener('refresh', render);
      body.style.removeProperty('background-color');
      body.style.removeProperty('--logo-color');
      body.style.removeProperty('--plus-border-color');
    };
  }
};

// Exported for tests.
export { THEMES, ZONES, INITIAL };
