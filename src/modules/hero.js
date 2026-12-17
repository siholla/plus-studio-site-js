// Hero image mosaic: intro rise, scroll exit, cursor parallax + tilt.
// Replaces hero-moz.js. Art direction, constants and timing are unchanged.
// Changes:
//  - no GSAP polling (boot runs after Webflow's GSAP)
//  - no ScrollTrigger.normalizeScroll() on touch devices (it fought Lenis)
//  - the ~6s intro lock pauses Lenis instead of swallowing wheel events,
//    and still blocks touch/keyboard scrolling until the intro lands
//  - resize: re-layout once per frame, positions via ScrollTrigger's own refresh
//    (no extra setTimeout refresh)
//  - reduced motion: no intro lock, no cursor tilt, cards placed at rest

const INTRO_DELAY = 3;
const INTRO_PROGRESS = 0.35;
const INTRO_DURATION = 3;
const INTRO_STAGGER = 0.035;
const INTRO_TRAVEL_VH = 120;
const EXIT_TRAVEL_VH = 140;
const EXIT_SCROLL_MULTIPLIER = 1.2;
const SCROLL_SMOOTHING = 1.65;
const RAND_X = 0.05;
const RAND_Y = 0.05;
const REFLOW_DURATION = 0.8;
const REFLOW_EASE = 'power3.out';
const DEPTH_SCALE = { 1: 1.12, 2: 1.0, 3: 0.87, 4: 0.74 };
const BG_DEPTH_SCALE = { 1: 0.7, 2: 0.6, 3: 0.5, 4: 0.4 };
const EXIT_SPEED = { 1: 1.08, 2: 1.03, 3: 0.98, 4: 0.93 };
const CURSOR_STRENGTH = { 1: 1.25, 2: 1.05, 3: 0.85, 4: 0.68 };
const CURSOR_X = 45;
const CURSOR_Y = 25;
const CURSOR_SPEED = 1.15;
const BG_CURSOR_X = 22;
const BG_CURSOR_Y = 14;
const BG_CURSOR_SPEED = 1.7;
const TILT_X = 5;
const TILT_Y = 6.5;
const TILT_SPEED = 0.75;
const TILT_PERSPECTIVE = 900;
const BG_TILT_X = 1.5;
const BG_TILT_Y = 2;
const BLOCKED_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];

const FG_ANCHORS = [
  { x: 0.07, y: 0.18 }, { x: 0.27, y: 0.1 }, { x: 0.48, y: 0.2 }, { x: 0.71, y: 0.13 }, { x: 0.91, y: 0.23 },
  { x: 0.14, y: 0.42 }, { x: 0.35, y: 0.32 }, { x: 0.59, y: 0.45 }, { x: 0.84, y: 0.39 },
  { x: 0.05, y: 0.68 }, { x: 0.25, y: 0.77 }, { x: 0.48, y: 0.65 }, { x: 0.72, y: 0.75 }, { x: 0.94, y: 0.64 },
  { x: 0.16, y: 0.91 }, { x: 0.39, y: 0.86 }, { x: 0.63, y: 0.93 }, { x: 0.87, y: 0.85 }
];
const BG_ANCHORS = [
  { x: 0.03, y: 0.1 }, { x: 0.19, y: 0.27 }, { x: 0.34, y: 0.07 }, { x: 0.51, y: 0.25 }, { x: 0.68, y: 0.14 }, { x: 0.84, y: 0.3 }, { x: 0.97, y: 0.11 },
  { x: 0.08, y: 0.53 }, { x: 0.24, y: 0.63 }, { x: 0.4, y: 0.47 }, { x: 0.57, y: 0.61 }, { x: 0.77, y: 0.52 }, { x: 0.95, y: 0.48 },
  { x: 0.04, y: 0.88 }, { x: 0.2, y: 0.78 }, { x: 0.37, y: 0.94 }, { x: 0.55, y: 0.82 }, { x: 0.71, y: 0.95 }, { x: 0.88, y: 0.79 }
];

function shuffle(a) {
  const c = [...a];
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

export default {
  name: 'hero',
  selector: '.hero-img-moz-wrapper',

  init({ gsap, ScrollTrigger, scroll, ease, reducedMotion }) {
    const root = document.querySelector('.hero-img-moz-wrapper');
    const pinHeight = root.querySelector('.hero-img-moz-height');
    const container = root.querySelector('.hero-img-moz-container');
    if (!pinHeight || !container) return;

    const fg = [...container.querySelectorAll('.hero-img-moz-media:not(.hero-moz-bg)')];
    const bg = [...container.querySelectorAll('.hero-img-moz-media.hero-moz-bg')];
    if (!fg.length && !bg.length) return;
    const all = [...fg, ...bg];
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    // Depth + layout (random per load, as before)
    const assignDepth = (m, isBg) => {
      m.classList.remove('media1', 'media2', 'media3', 'media4');
      const d = Math.floor(Math.random() * 4) + 1;
      m.classList.add(`media${d}`);
      m.dataset.depth = d;
      if (!isBg) m._heroCursorStrength = CURSOR_STRENGTH[d];
    };
    fg.forEach((m) => assignDepth(m, false));
    bg.forEach((m) => assignDepth(m, true));

    const prepare = (els, isBg) => {
      const anchors = shuffle(isBg ? BG_ANCHORS : FG_ANCHORS);
      shuffle(els).forEach((m, i) => {
        const a =
          i < anchors.length ? anchors[i] : { x: 0.04 + Math.random() * 0.92, y: 0.06 + Math.random() * 0.88 };
        m._heroLayout = {
          anchorX: a.x,
          anchorY: a.y,
          randomX: (Math.random() - 0.5) * RAND_X * (0.7 + Math.random() * 0.6),
          randomY: (Math.random() - 0.5) * RAND_Y * (0.7 + Math.random() * 0.6)
        };
      });
    };
    prepare(fg, false);
    prepare(bg, true);

    function layout(els, isBg, animate) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const entries = els
        .map((m) => {
          const card = m.querySelector('.hero-img-moz');
          if (!card || !m._heroLayout) return null;
          const d = Number(m.dataset.depth) || 1;
          return { m, card, scale: isBg ? BG_DEPTH_SCALE[d] : DEPTH_SCALE[d] };
        })
        .filter(Boolean);
      if (!entries.length) return;

      if (!animate) {
        entries.forEach(({ m, card, scale }) => {
          gsap.set(m, { x: 0, y: 0, perspective: TILT_PERSPECTIVE, transformStyle: 'preserve-3d' });
          gsap.set(card, { x: 0, y: 0, scale, rotationX: 0, rotationY: 0, rotationZ: 0, transformOrigin: '50% 50%', force3D: true });
        });
      }
      // Read all rects first, then write (no layout thrashing).
      entries.forEach((e) => (e.rect = e.card.getBoundingClientRect()));
      entries.forEach(({ m, card, scale, rect }) => {
        const L = m._heroLayout;
        const tx = gsap.utils.clamp(rect.width / 2, vw - rect.width / 2, (L.anchorX + L.randomX) * vw);
        const ty = gsap.utils.clamp(rect.height / 2, vh - rect.height / 2, (L.anchorY + L.randomY) * vh);
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const mx = Number(gsap.getProperty(m, 'x')) || 0;
        const my = Number(gsap.getProperty(m, 'y')) || 0;
        const cardY = Number(gsap.getProperty(card, 'y')) || 0;
        const offX = Number.isFinite(m._heroBaseX) ? mx - m._heroBaseX : 0;
        const offY = Number.isFinite(m._heroBaseY) ? my - m._heroBaseY : 0;
        m._heroBaseX = mx + (tx - cx);
        m._heroBaseY = my + cardY + (ty - cy);
        m._heroCenterX = tx;
        m._heroCenterY = ty;
        const x = m._heroBaseX + offX;
        const y = m._heroBaseY + offY;
        if (animate) {
          gsap.to(m, { x, y, duration: REFLOW_DURATION, ease: REFLOW_EASE, overwrite: 'auto' });
          gsap.to(card, { scale, duration: REFLOW_DURATION, ease: REFLOW_EASE, overwrite: 'auto' });
        } else gsap.set(m, { x, y });
      });
    }
    layout(fg, false, false);
    layout(bg, true, false);

    const fgCards = fg.map((m) => m.querySelector('.hero-img-moz')).filter(Boolean);
    const bgCards = bg.map((m) => m.querySelector('.hero-img-moz')).filter(Boolean);
    [...fgCards, ...bgCards].forEach((c) => {
      const d = Number(c.closest('.hero-img-moz-media')?.dataset.depth) || 1;
      c._heroExitSpeed = EXIT_SPEED[d] || 1;
    });

    const introTl = (cards) => {
      const tl = gsap.timeline({ paused: true });
      cards.forEach((c, i) =>
        tl.fromTo(c, { y: () => window.innerHeight * (INTRO_TRAVEL_VH / 100) }, { y: 0, duration: 1, ease, immediateRender: true }, i * INTRO_STAGGER)
      );
      return tl;
    };
    const fgIntro = introTl(fgCards);
    const bgIntro = introTl(bgCards);

    let motion = 0;
    const setExit = (cards, p) =>
      cards.forEach((c) => gsap.set(c, { y: -window.innerHeight * (EXIT_TRAVEL_VH / 100) * (c._heroExitSpeed || 1) * p }));
    function setMotion(p) {
      motion = p;
      if (p <= INTRO_PROGRESS) {
        const ip = gsap.utils.clamp(0, 1, gsap.utils.mapRange(0, INTRO_PROGRESS, 0, 1, p));
        fgIntro.progress(ip);
        bgIntro.progress(ip);
        return;
      }
      fgIntro.progress(1);
      bgIntro.progress(1);
      const ep = gsap.utils.clamp(0, 1, gsap.utils.mapRange(INTRO_PROGRESS, 1, 0, 1, p));
      setExit(fgCards, ep);
      setExit(bgCards, ep);
    }

    // ---- intro lock ----
    let introDone = false;
    let locked = !reducedMotion;
    const block = (e) => {
      if (!locked) return;
      e.preventDefault();
      e.stopImmediatePropagation?.();
    };
    const blockKeys = (e) => {
      if (locked && BLOCKED_KEYS.includes(e.key)) block(e);
    };
    const unlock = () => {
      locked = false;
      scroll.start();
      window.removeEventListener('wheel', block, { capture: true });
      window.removeEventListener('touchmove', block, { capture: true });
      window.removeEventListener('keydown', blockKeys, true);
    };
    if (locked) {
      scroll.stop();
      window.addEventListener('wheel', block, { passive: false, capture: true });
      window.addEventListener('touchmove', block, { passive: false, capture: true });
      window.addEventListener('keydown', blockKeys, true);
    }

    // ---- scroll exit ----
    const progress = { value: INTRO_PROGRESS };
    const driver = gsap.to(progress, {
      value: 1,
      ease: 'none',
      paused: true,
      onUpdate() {
        if (introDone) setMotion(progress.value);
      }
    });

    let hidden = false;
    let cursorOn = true;
    const hide = () => {
      if (hidden) return;
      hidden = true;
      cursorOn = false;
      resetCursor(false);
      gsap.set(all, { visibility: 'hidden' });
    };
    const show = () => {
      if (!hidden) return;
      hidden = false;
      gsap.set(all, { visibility: 'visible' });
      cursorOn = true;
    };

    ScrollTrigger.create({
      trigger: pinHeight,
      start: 'top top',
      end: () => `+=${Math.max(window.innerHeight, pinHeight.offsetHeight - window.innerHeight) * EXIT_SCROLL_MULTIPLIER}`,
      pin: container,
      scrub: reducedMotion ? true : SCROLL_SMOOTHING,
      animation: driver,
      invalidateOnRefresh: true,
      onLeave: hide,
      onEnterBack: show,
      onUpdate(self) {
        if (self.progress < 0.999) show();
      }
    });

    function finishIntro() {
      if (introDone) return;
      driver.progress(0);
      progress.value = INTRO_PROGRESS;
      setMotion(INTRO_PROGRESS);
      introDone = true;
      unlock();
    }

    if (reducedMotion) {
      finishIntro();
    } else {
      // Safety net: never leave scrolling locked, even if the ticker was paused
      // (e.g. the page loaded in a background tab).
      const safety = setTimeout(() => {
        if (!introDone) finishIntro();
      }, (INTRO_DELAY + INTRO_DURATION + 1.5) * 1000);
      window.addEventListener('pagehide', () => clearTimeout(safety), { once: true });
      setMotion(0);
      gsap.delayedCall(INTRO_DELAY, () => {
        if (introDone) return; // safety net already released the page
        const intro = { value: 0 };
        gsap.to(intro, {
          value: INTRO_PROGRESS,
          duration: INTRO_DURATION,
          ease: 'none',
          onUpdate: () => !introDone && setMotion(intro.value),
          onComplete: finishIntro
        });
      });
    }

    // ---- cursor parallax + tilt (fine pointers only) ----
    const controls = (els, speed, tx, ty) =>
      els.map((m) => {
        const card = m.querySelector('.hero-img-moz');
        return {
          m,
          card,
          tx,
          ty,
          xTo: gsap.quickTo(m, 'x', { duration: speed, ease: 'power3.out' }),
          yTo: gsap.quickTo(m, 'y', { duration: speed, ease: 'power3.out' }),
          rx: card ? gsap.quickTo(card, 'rotationX', { duration: TILT_SPEED, ease: 'power3.out' }) : null,
          ry: card ? gsap.quickTo(card, 'rotationY', { duration: TILT_SPEED, ease: 'power3.out' }) : null
        };
      });
    const fgCtl = controls(fg, CURSOR_SPEED, TILT_X, TILT_Y);
    const bgCtl = controls(bg, BG_CURSOR_SPEED, BG_TILT_X, BG_TILT_Y);

    function resetCursor(smooth) {
      for (const c of [...fgCtl, ...bgCtl]) {
        const bx = c.m._heroBaseX || 0;
        const by = c.m._heroBaseY || 0;
        if (smooth) {
          c.xTo(bx);
          c.yTo(by);
          c.rx?.(0);
          c.ry?.(0);
        } else {
          gsap.set(c.m, { x: bx, y: by });
          if (c.card) gsap.set(c.card, { rotationX: 0, rotationY: 0 });
        }
      }
    }

    let pending = null;
    let rafQueued = false;
    function onPointerFrame() {
      rafQueued = false;
      const e = pending;
      if (!e || !introDone || !cursorOn) return;
      const mx = (e.clientX / window.innerWidth) * 2 - 1;
      const my = (e.clientY / window.innerHeight) * 2 - 1;
      const apply = (ctl, moveX, moveY, isBg) =>
        ctl.forEach((c) => {
          const s = isBg ? 1 : c.m._heroCursorStrength || 1;
          c.xTo((c.m._heroBaseX || 0) - mx * moveX * s);
          c.yTo((c.m._heroBaseY || 0) - my * moveY * s);
          if (!c.rx) return;
          const rx = gsap.utils.clamp(-1, 1, (e.clientX - (c.m._heroCenterX || 0)) / (window.innerWidth * 0.28));
          const ry = gsap.utils.clamp(-1, 1, (e.clientY - (c.m._heroCenterY || 0)) / (window.innerHeight * 0.28));
          c.ry(rx * c.ty * s);
          c.rx(-ry * c.tx * s);
        });
      apply(fgCtl, CURSOR_X, CURSOR_Y, false);
      apply(bgCtl, BG_CURSOR_X, BG_CURSOR_Y, true);
    }
    const onPointer = (e) => {
      if (!introDone || !cursorOn) return;
      pending = e;
      if (!rafQueued) {
        rafQueued = true;
        requestAnimationFrame(onPointerFrame);
      }
    };
    const onLeaveDoc = () => introDone && cursorOn && resetCursor(true);
    if (canHover && !reducedMotion) {
      window.addEventListener('pointermove', onPointer, { passive: true });
      document.addEventListener('mouseleave', onLeaveDoc);
    }

    // ---- resize: re-layout once per frame; ScrollTrigger refreshes positions itself ----
    let raf = 0;
    const reflow = () => {
      layout(fg, false, true);
      layout(bg, true, true);
      if (motion > INTRO_PROGRESS) {
        const ep = gsap.utils.clamp(0, 1, gsap.utils.mapRange(INTRO_PROGRESS, 1, 0, 1, motion));
        setExit(fgCards, ep);
        setExit(bgCards, ep);
      }
    };
    const onResize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(reflow);
    };
    window.addEventListener('resize', onResize, { passive: true });
    ScrollTrigger.addEventListener('refresh', onResize);

    return () => {
      unlock();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('mouseleave', onLeaveDoc);
      window.removeEventListener('resize', onResize);
      ScrollTrigger.removeEventListener('refresh', onResize);
    };
  }
};
