// What's Inside: pinned horizontal panels. Replaces hoz-scroll.js.
//
// Same choreography as before (700px entry hold, 250px holds between panels,
// 450px end hold, sine.inOut moves, ~0.4s smoothing, panel events at 25% of
// each move). What changed:
//  - Panel position is a pure function of how far into the pin you are, so a
//    resize or fullscreen change mid-animation can't leave it in a bad state.
//  - Distances are re-measured inside ScrollTrigger's own refresh cycle; no
//    extra resize listeners, ResizeObserver or setTimeout rebuilds.
//  - ScrollTrigger creates the pin spacing; the section height is no longer
//    written by hand (the old pinSpacing:false + style.height combination went
//    stale after resizes and shifted everything below).
//  - Short viewports (default under 560px tall) and reduced motion get the
//    stacked layout instead of a pin, so nothing is ever clipped or hidden.
//
// Markup (unchanged):
//   [data-horizontal-scroll-wrap]
//     data-horizontal-scroll-disable="mobile|mobileLandscape|tablet"  (optional)
//     data-horizontal-scroll-min-height="560"                         (optional, new)
//     [data-horizontal-scroll-panel] data-panel-event="webflow-event-name"

const ENTRY_HOLD = 700;
const PANEL_HOLD = 250;
const END_HOLD = 450;
const EVENT_POINT = 0.25;
const SMOOTHING = 0.4;
const DEFAULT_MIN_HEIGHT = 560;
const DISABLE_BELOW = { mobile: 479, mobileLandscape: 767, tablet: 991 };

const sineInOut = (p) => -(Math.cos(Math.PI * p) - 1) / 2;

/**
 * Pure layout maths, exported for tests.
 * Returns the timeline in scroll pixels and a function from offset → x.
 */
export function buildPlan(panelCount, distance) {
  const moves = Math.max(0, panelCount - 1);
  const step = moves ? distance / moves : 0;
  const segments = [];
  const events = [{ panel: 0, at: 1 }];
  let t = ENTRY_HOLD;
  for (let i = 0; i < moves; i++) {
    segments.push({ start: t, length: step, from: -step * i || 0, to: -step * (i + 1) || 0 });
    events.push({ panel: i + 1, at: t + step * EVENT_POINT });
    t += step;
    if (i < moves - 1) t += PANEL_HOLD;
  }
  const total = t + END_HOLD;

  function xAt(offset) {
    if (!segments.length) return 0;
    for (const s of segments) {
      if (offset < s.start) return s.from;
      if (offset < s.start + s.length) {
        return s.from + (s.to - s.from) * sineInOut((offset - s.start) / Math.max(1, s.length));
      }
    }
    return segments[segments.length - 1].to;
  }

  return { total, events, xAt };
}

function playPanelVideos(panel) {
  if (!window.matchMedia('(min-width: 768px)').matches) return; // mobile: media module
  panel.querySelectorAll('.fc-v video').forEach((video) => {
    video.muted = true;
    video.playsInline = true;
    try {
      video.currentTime = 0;
    } catch (e) {}
    video.play()?.catch(() => {});
  });
}

export default {
  name: 'horizontal-scroll',
  selector: '[data-horizontal-scroll-wrap]',

  init({ gsap, ScrollTrigger, emitWebflow }) {
    const mm = gsap.matchMedia();

    document.querySelectorAll('[data-horizontal-scroll-wrap]').forEach((wrap) => {
      const panels = gsap.utils.toArray('[data-horizontal-scroll-panel]', wrap);
      if (panels.length < 2) return;

      const maxDisabled = DISABLE_BELOW[wrap.getAttribute('data-horizontal-scroll-disable')] ?? -1;
      const minHeight =
        parseInt(wrap.getAttribute('data-horizontal-scroll-min-height'), 10) || DEFAULT_MIN_HEIGHT;

      const horizontalQuery =
        `(min-width: ${maxDisabled + 1}px) and (min-height: ${minHeight}px)` +
        ' and (prefers-reduced-motion: no-preference)';

      // gsap.matchMedia only runs a callback when at least one condition
      // matches, so the stacked branch needs its own (negated) condition.
      mm.add({ horizontal: horizontalQuery, stacked: `not all and ${horizontalQuery}` }, (context) => {
        if (context.conditions.horizontal) return initHorizontal(wrap, panels);
        return initStacked(wrap, panels);
      });
    });

    function fire(panel, eventName) {
      emitWebflow(eventName);
      playPanelVideos(panel);
    }

    function initHorizontal(wrap, panels) {
      wrap.classList.remove('is--stacked');
      let plan = buildPlan(panels.length, 0);
      const fired = new Set();
      const xTo = gsap.quickTo(panels, 'x', { duration: SMOOTHING, ease: 'power3' });

      function measure() {
        gsap.set(panels, { x: 0 }); // transforms would inflate scrollWidth
        const distance = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
        plan = buildPlan(panels.length, distance);
      }

      function apply(offset, immediate) {
        const x = plan.xAt(offset);
        if (immediate) gsap.set(panels, { x });
        else xTo(x);

        for (const ev of plan.events) {
          const panel = panels[ev.panel];
          const name = panel.getAttribute('data-panel-event');
          if (!name) continue;
          if (offset >= ev.at && !fired.has(ev.panel)) {
            fired.add(ev.panel);
            fire(panel, name);
          } else if (offset < ev.at && fired.has(ev.panel)) {
            fired.delete(ev.panel); // re-arm when scrolling back
          }
        }
      }

      measure();
      ScrollTrigger.addEventListener('refreshInit', measure);

      const st = ScrollTrigger.create({
        trigger: wrap,
        start: 'top top',
        end: () => `+=${plan.total}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => apply(self.scroll() - self.start, false),
        onRefresh: (self) => apply(Math.max(0, self.scroll() - self.start), true)
      });

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', measure);
        st.kill(true);
        gsap.set(panels, { clearProps: 'transform' });
      };
    }

    function initStacked(wrap, panels) {
      wrap.classList.add('is--stacked');
      gsap.set(panels, { clearProps: 'transform' });
      const triggers = panels.map((panel) => {
        const name = panel.getAttribute('data-panel-event');
        if (!name) return null;
        return ScrollTrigger.create({
          trigger: panel,
          start: 'top 80%',
          onEnter: () => fire(panel, name),
          onEnterBack: () => fire(panel, name)
        });
      });
      return () => {
        wrap.classList.remove('is--stacked');
        triggers.forEach((t) => t?.kill());
      };
    }

    return () => mm.revert();
  }
};
