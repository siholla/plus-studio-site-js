// Stacking sticky cards. Replaces sticky-cards.js.
// Same attributes and default offsets; breakpoints now come from
// gsap.matchMedia, so crossing a breakpoint tears down and rebuilds cleanly
// without scanning every ScrollTrigger on the page.

const TIERS = {
  desktop: {
    query: '(min-width: 992px)',
    flag: 'stackingCardsDesktop',
    x: ['0em', '-1.25em', '1.25em'],
    y: ['0em', '0.8em', '1.6em'],
    attr: 'desktop'
  },
  tablet: {
    query: '(min-width: 768px) and (max-width: 991px)',
    flag: 'stackingCardsTablet',
    x: ['0em', '-0.75em', '0.75em'],
    y: ['0em', '0.6em', '1.2em'],
    attr: 'tablet'
  },
  mobile: {
    query: '(max-width: 767px)',
    flag: 'stackingCardsMobile',
    x: ['0em', '-0.35em', '0.35em'],
    y: ['0em', '0.4em', '0.8em'],
    attr: 'mobile'
  }
};

function values(section, attr, fallback) {
  const raw = section.getAttribute(attr);
  if (!raw) return fallback;
  const list = raw.split(',').map((v) => v.trim()).filter(Boolean);
  return list.length ? list : fallback;
}

export default {
  name: 'sticky-cards',
  selector: '[data-stacking-cards-init]',

  init({ gsap }) {
    const mm = gsap.matchMedia();
    const sections = [...document.querySelectorAll('[data-stacking-cards-init]')];

    for (const tier of Object.values(TIERS)) {
      mm.add(tier.query, () => {
        sections.forEach((section) => {
          if (section.dataset[tier.flag] !== 'true') return;
          const cards = [...section.querySelectorAll('[data-stacking-card]')];
          if (!cards.length) return;
          const xs = values(section, `data-stacking-cards-${tier.attr}-x`, tier.x);
          const ys = values(section, `data-stacking-cards-${tier.attr}-y`, tier.y);

          cards.forEach((card, i) => {
            const target = card.querySelector('[data-stacking-card-target]');
            if (!target) return;
            gsap.set(target, { zIndex: cards.length - i });
            gsap.fromTo(
              target,
              { x: 0, y: 0, rotation: 0 },
              {
                x: xs[i % xs.length],
                y: ys[i % ys.length],
                ease: 'none',
                scrollTrigger: {
                  trigger: card,
                  start: 'top 75%',
                  // sticky "top" offset is read at every refresh
                  end: () => `top-=${parseFloat(getComputedStyle(card).top) || 0} top`,
                  scrub: true,
                  invalidateOnRefresh: true
                }
              }
            );
          });
        });
      });
    }
    return () => mm.revert();
  }
};
