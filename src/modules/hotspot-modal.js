// Product hotspot modal with sliding cards. Replaces product-cards.js.
// Timings, easing, looping and markup are unchanged. Added:
//  - focus moves into the modal on open and back to the hotspot on close;
//    Tab stays inside while it is open
//  - Escape only closes when a modal is open, instead of always on every keypress
//  - reduced motion: cards swap without sliding
//
// Markup: [data-hotspot-modal-init] > [data-hotspot-name="…"] cards,
//         [data-hotspot-target="…"] buttons, [data-hotspot-control] next/prev/close/1..n,
//         [data-hotspot-generate-dots] (optional), [data-hotspot-reveal] (optional)

const S = {
  slideDuration: 1.15,
  textDuration: 0.65,
  textDelay: 0.28,
  lineStagger: 0.075,
  textStartY: 115,
  textStartOpacity: 0.25,
  hidden: 110 // xPercent for cards waiting off-stage
};

const FOCUSABLE = 'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

export default {
  name: 'hotspot-modal',
  selector: '[data-hotspot-modal-init]',

  init({ gsap, SplitText, ease, reducedMotion }) {
    const modals = [...document.querySelectorAll('[data-hotspot-modal-init]')];
    const triggers = [...document.querySelectorAll('[data-hotspot-target]')];
    const D = reducedMotion ? { ...S, slideDuration: 0, textDuration: 0, textDelay: 0, lineStagger: 0 } : S;
    const api = [];
    let lastTrigger = null;

    const closeAll = ({ restoreFocus = true } = {}) => {
      let wasOpen = false;
      modals.forEach((m) => {
        if (m.getAttribute('data-hotspot-modal-status') === 'active') wasOpen = true;
        m.setAttribute('data-hotspot-modal-status', 'not-active');
        m.setAttribute('aria-hidden', 'true');
      });
      triggers.forEach((t) => {
        t.setAttribute('data-hotspot-status', 'not-active');
        t.setAttribute('aria-expanded', 'false');
      });
      if (wasOpen && restoreFocus && lastTrigger) lastTrigger.focus({ preventScroll: true });
    };

    modals.forEach((modal) => {
      const cards = [...modal.querySelectorAll('[data-hotspot-name]')];
      if (!cards.length) return;
      if (!modal.hasAttribute('role')) modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');

      let active = Math.max(0, cards.findIndex((c) => c.getAttribute('data-hotspot-status') === 'active'));
      let slideTl = null;

      // Stack all cards in one stage (instead of a long horizontal track).
      let display = getComputedStyle(cards[active]).display;
      if (!display || display === 'none') display = 'block';
      const stage = document.createElement('div');
      stage.className = 'hotspot-slider-stage';
      cards[0].parentElement.insertBefore(stage, cards[0]);
      cards.forEach((card) => {
        card.style.setProperty('display', display, 'important');
        stage.appendChild(card);
      });

      // Split copy into masked lines.
      cards.forEach((card) => {
        const custom = [...card.querySelectorAll('[data-hotspot-reveal]')];
        const els = custom.length ? custom : [...card.querySelectorAll('h1, h2, h3, h4, h5, h6, p')];
        els.forEach((el) => {
          if (!SplitText) return;
          const split = SplitText.create(el, { type: 'lines', linesClass: 'hotspot-line', mask: 'lines' });
          split.lines.forEach((line) => line.parentElement?.classList.add('hotspot-line-mask'));
        });
      });

      const nameOf = (i) => cards[i].getAttribute('data-hotspot-name');
      const lines = (card) => [...card.querySelectorAll('.hotspot-line')];
      const isOpen = () => modal.getAttribute('data-hotspot-modal-status') === 'active';
      const dots = () =>
        [...modal.querySelectorAll('[data-hotspot-control]')].filter((c) =>
          /^\d+$/.test(c.getAttribute('data-hotspot-control'))
        );

      function updateCards() {
        cards.forEach((card, i) => {
          const on = i === active;
          card.setAttribute('data-hotspot-status', on ? 'active' : 'not-active');
          card.setAttribute('aria-hidden', on ? 'false' : 'true');
          if (on) card.removeAttribute('inert');
          else card.setAttribute('inert', '');
        });
      }

      function updateControls() {
        const name = nameOf(active);
        triggers.forEach((t) => {
          const on = isOpen() && t.getAttribute('data-hotspot-target') === name;
          t.setAttribute('data-hotspot-status', on ? 'active' : 'not-active');
          t.setAttribute('aria-expanded', on ? 'true' : 'false');
        });
        dots().forEach((d, i) => {
          d.setAttribute('data-hotspot-control-status', i === active ? 'active' : 'not-active');
          d.setAttribute('aria-current', i === active ? 'true' : 'false');
        });
      }

      // Initial positions
      cards.forEach((card, i) => {
        gsap.set(card, { xPercent: i === active ? 0 : D.hidden });
        gsap.set(lines(card), i === active ? { yPercent: 0, opacity: 1 } : { yPercent: D.textStartY, opacity: D.textStartOpacity });
      });

      const parkInactive = () =>
        cards.forEach((card, i) => i !== active && gsap.set(card, { xPercent: D.hidden }));

      function showCard(index, direction = 'next') {
        if (index === active) return;
        slideTl?.kill();
        const current = cards[active];
        const next = cards[index];
        const inX = direction === 'prev' ? -D.hidden : D.hidden;
        const outX = direction === 'prev' ? D.hidden : -D.hidden;

        gsap.set(next, { xPercent: inX });
        gsap.set(lines(next), { yPercent: D.textStartY, opacity: D.textStartOpacity });
        active = index;
        updateCards();
        updateControls();

        slideTl = gsap
          .timeline({
            defaults: { ease },
            onComplete: () => {
              gsap.set(current, { xPercent: D.hidden });
              gsap.set(lines(current), { yPercent: D.textStartY, opacity: D.textStartOpacity });
              parkInactive();
              gsap.set(next, { xPercent: 0 });
            }
          })
          .to(current, { xPercent: outX, duration: D.slideDuration }, 0)
          .to(next, { xPercent: 0, duration: D.slideDuration }, 0)
          .to(lines(next), { yPercent: 0, opacity: 1, duration: D.textDuration, stagger: D.lineStagger }, D.textDelay);
      }

      function open(name, trigger) {
        const index = cards.findIndex((c) => c.getAttribute('data-hotspot-name') === name);
        if (index < 0) return;
        closeAll({ restoreFocus: false });
        lastTrigger = trigger || null;
        active = index;
        cards.forEach((c) => gsap.set(c, { xPercent: D.hidden }));
        gsap.set(cards[active], { xPercent: 0 });
        cards.forEach((c) => gsap.set(lines(c), { yPercent: D.textStartY, opacity: D.textStartOpacity }));
        updateCards();
        modal.setAttribute('data-hotspot-modal-status', 'active');
        modal.setAttribute('aria-hidden', 'false');
        updateControls();
        gsap.to(lines(cards[active]), {
          yPercent: 0,
          opacity: 1,
          duration: D.textDuration,
          stagger: D.lineStagger,
          delay: reducedMotion ? 0 : 0.18,
          ease
        });
        // Move focus in once the panel has started to slide in.
        setTimeout(() => {
          const first = modal.querySelector('[data-hotspot-control="close"]') || modal.querySelector(FOCUSABLE);
          (first || modal).focus({ preventScroll: true });
        }, 50);
      }

      // Dots
      const dotsParent = modal.querySelector('[data-hotspot-generate-dots]');
      const template = dotsParent?.querySelector('[data-hotspot-control]');
      if (dotsParent && template) {
        dotsParent.innerHTML = '';
        cards.forEach((_, i) => {
          const dot = template.cloneNode(true);
          dot.setAttribute('data-hotspot-control', i + 1);
          dot.setAttribute('aria-label', `Go to product detail ${i + 1}`);
          dotsParent.appendChild(dot);
        });
      }

      updateCards();
      modal.setAttribute('aria-hidden', isOpen() ? 'false' : 'true');
      if (!modal.hasAttribute('tabindex')) modal.setAttribute('tabindex', '-1');

      modal.addEventListener('click', (e) => {
        const c = e.target.closest('[data-hotspot-control]');
        if (!c) return;
        const v = c.getAttribute('data-hotspot-control');
        if (v === 'next') showCard((active + 1) % cards.length, 'next');
        else if (v === 'prev') showCard((active - 1 + cards.length) % cards.length, 'prev');
        else if (/^\d+$/.test(v)) {
          const i = Number(v) - 1;
          if (i >= 0 && i < cards.length && i !== active) showCard(i, 'next');
        }
      });

      api.push({ modal, cards, open, showCard, isOpen });
    });

    // Hotspot buttons
    triggers.forEach((t) => {
      t.setAttribute('aria-expanded', t.getAttribute('data-hotspot-status') === 'active' ? 'true' : 'false');
      t.addEventListener('click', () => {
        const name = t.getAttribute('data-hotspot-target');
        const m = api.find((x) => x.cards.some((c) => c.getAttribute('data-hotspot-name') === name));
        if (!m) return;
        if (t.getAttribute('data-hotspot-status') === 'active') return closeAll();
        const i = m.cards.findIndex((c) => c.getAttribute('data-hotspot-name') === name);
        if (m.isOpen()) m.showCard(i, 'next');
        else m.open(name, t);
      });
    });

    const onDocClick = (e) => {
      if (e.target.closest('[data-hotspot-control="close"]')) closeAll();
    };
    const onKey = (e) => {
      const openModal = api.find((m) => m.isOpen());
      if (!openModal) return;
      if (e.key === 'Escape') return closeAll();
      if (e.key !== 'Tab') return;
      // Keep focus inside the open modal.
      const f = [...openModal.modal.querySelectorAll(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null && !el.closest('[inert]')
      );
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('click', onDocClick);
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }
};
