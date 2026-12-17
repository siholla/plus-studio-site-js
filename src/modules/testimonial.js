// Testimonial slider with line reveals. Replaces testimonial.js.
// Same timings and look. Changes:
//  - Arrow keys work when focus is inside the slider, not on the whole page
//    (the original captured ←/→ page-wide, even before the slider was seen)
//  - autoplay pauses while hovered or focused, and when off screen
//  - reduced motion: crossfade (as before)

const S = {
  speed: 1.1,
  textOutDuration: 0.6,
  textInDuration: 0.7,
  textOutStagger: 0.25,
  textInStagger: 0.4,
  overlap: 0.3,
  imageOutDuration: 0.6,
  imageInDuration: 0.75,
  imageRadiusVisible: '0.5rem',
  imageRadiusHidden: '50%',
  lineOutDuration: 0.55,
  lineInDuration: 0.7,
  lineInDelay: 0.08,
  fadeDuration: 0.4
};

export default {
  name: 'testimonial',
  selector: '[data-testimonial-wrap]',

  init({ gsap, ScrollTrigger, SplitText, ease, reducedMotion }) {
    const t = (v) => v * S.speed;
    const clipHidden = `inset(50% 50% 50% 50% round ${S.imageRadiusHidden})`;
    const clipVisible = `inset(0% 0% 0% 0% round ${S.imageRadiusVisible})`;

    document.querySelectorAll('[data-testimonial-wrap]').forEach((wrap) => {
      const list = wrap.querySelector('[data-testimonial-list]');
      const items = list ? [...list.querySelectorAll('[data-testimonial-item]')] : [];
      if (!items.length) return;

      const btnPrev = wrap.querySelector('[data-prev]');
      const btnNext = wrap.querySelector('[data-next]');
      const elCurrent = wrap.querySelector('[data-current]');
      const elTotal = wrap.querySelector('[data-total]');
      if (elTotal) elTotal.textContent = String(items.length);

      let active = Math.max(0, items.findIndex((el) => el.classList.contains('is--active')));
      let animating = false;
      let inView = false;
      let hovered = false;
      const autoplay = wrap.getAttribute('data-autoplay') === 'true' && !reducedMotion;
      const autoplayMs = parseInt(wrap.getAttribute('data-autoplay-duration'), 10) || 4000;
      let autoCall = null;

      if (!wrap.hasAttribute('role')) wrap.setAttribute('role', 'region');
      if (!wrap.hasAttribute('aria-roledescription')) wrap.setAttribute('aria-roledescription', 'carousel');

      const slides = items.map((item) => ({
        item,
        image: item.querySelector('[data-testimonial-img]'),
        border: item.querySelector('.t-border'),
        targets: [item.querySelector('[data-testimonial-text]'), ...item.querySelectorAll('[data-testimonial-split]')].filter(Boolean),
        splits: [],
        lines() {
          return this.splits.flatMap((s) => s.lines);
        }
      }));

      function setState(i, on) {
        const { item } = slides[i];
        item.classList.toggle('is--active', on);
        item.setAttribute('aria-hidden', String(!on));
        gsap.set(item, { autoAlpha: on ? 1 : 0, pointerEvents: on ? 'auto' : 'none' });
      }

      const counter = () => elCurrent && (elCurrent.textContent = String(active + 1));

      slides.forEach((s, i) => {
        const on = i === active;
        setState(i, on);
        if (s.image) gsap.set(s.image, { clipPath: on ? clipVisible : clipHidden, borderRadius: on ? S.imageRadiusVisible : S.imageRadiusHidden });
        if (s.border) gsap.set(s.border, { scaleX: on ? 1 : 0, transformOrigin: 'left center' });
      });
      counter();

      if (SplitText) {
        slides.forEach((s, i) => {
          s.splits = s.targets.map((el) =>
            SplitText.create(el, {
              type: 'lines',
              mask: 'lines',
              linesClass: 'text-line',
              autoSplit: true,
              onSplit(self) {
                if (reducedMotion) return;
                gsap.set(self.lines, { yPercent: i === active ? 0 : 110 });
              }
            })
          );
        });
      }

      function schedule() {
        if (!autoplay) return;
        autoCall?.kill();
        autoCall = gsap.delayedCall(autoplayMs / 1000, () => {
          if (inView && !hovered && !animating) goTo((active + 1) % slides.length);
          schedule();
        });
      }

      function goTo(next) {
        if (animating || next === active) return;
        animating = true;
        const out = slides[active];
        const inc = slides[next];
        const tl = gsap.timeline({
          defaults: { ease },
          onComplete: () => {
            setState(active, false);
            setState(next, true);
            active = next;
            counter();
            animating = false;
          }
        });

        if (reducedMotion || !SplitText) {
          tl.to(out.item, { autoAlpha: 0, duration: t(S.fadeDuration) }, 0);
          tl.fromTo(inc.item, { autoAlpha: 0 }, { autoAlpha: 1, duration: t(S.fadeDuration) }, 0);
          return;
        }

        const outLines = out.lines();
        const inLines = inc.lines();
        gsap.set(inc.item, { autoAlpha: 1, pointerEvents: 'auto' });
        gsap.set(inLines, { yPercent: 110 });
        if (out.image) gsap.set(out.image, { clipPath: clipVisible, borderRadius: S.imageRadiusVisible });
        if (inc.image) gsap.set(inc.image, { clipPath: clipHidden, borderRadius: S.imageRadiusHidden });
        if (out.border) gsap.set(out.border, { scaleX: 1, transformOrigin: 'right center' });
        if (inc.border) gsap.set(inc.border, { scaleX: 0, transformOrigin: 'left center' });

        if (out.border) tl.to(out.border, { scaleX: 0, duration: t(S.lineOutDuration) }, 0);
        if (inc.border) tl.to(inc.border, { scaleX: 1, duration: t(S.lineInDuration) }, t(S.lineInDelay));
        tl.to(outLines, { yPercent: -110, duration: t(S.textOutDuration), stagger: { amount: t(S.textOutStagger) } }, 0);
        if (out.image) tl.to(out.image, { clipPath: clipHidden, borderRadius: S.imageRadiusHidden, duration: t(S.imageOutDuration) }, 0);
        tl.to(inLines, { yPercent: 0, duration: t(S.textInDuration), stagger: { amount: t(S.textInStagger) } }, `>-=${t(S.overlap)}`);
        if (inc.image) {
          tl.fromTo(
            inc.image,
            { clipPath: clipHidden, borderRadius: S.imageRadiusHidden },
            { clipPath: clipVisible, borderRadius: S.imageRadiusVisible, duration: t(S.imageInDuration) },
            '<'
          );
        }
        tl.set(out.item, { autoAlpha: 0 }, '>');
      }

      const next = () => {
        schedule();
        goTo((active + 1) % slides.length);
      };
      const prev = () => {
        schedule();
        goTo((active - 1 + slides.length) % slides.length);
      };
      btnNext?.addEventListener('click', next);
      btnPrev?.addEventListener('click', prev);

      wrap.addEventListener('keydown', (e) => {
        if (e.target.closest('input, textarea, [contenteditable="true"]')) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          next();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          prev();
        }
      });
      const hold = () => (hovered = true);
      const release = () => (hovered = wrap.matches(':hover') || wrap.contains(document.activeElement));
      wrap.addEventListener('pointerenter', hold);
      wrap.addEventListener('pointerleave', release);
      wrap.addEventListener('focusin', hold);
      wrap.addEventListener('focusout', () => setTimeout(release, 0));

      ScrollTrigger.create({
        trigger: wrap,
        start: 'top bottom',
        end: 'bottom top',
        onToggle: (self) => (inView = self.isActive)
      });
      schedule();
    });
  }
};
