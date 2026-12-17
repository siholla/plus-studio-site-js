// Cursor-following video preview on the What's Inside list. Replaces video-follow.js.
// Same reveal (point → circle → rounded rectangle, house easing) and offsets.
// Changes:
//  - Cloned videos no longer use preload="auto". Each preview is fetched on
//    the first hover instead of every video downloading a second time at page load.
//  - The shape timeline rebuilds on ScrollTrigger refresh (debounced) instead of
//    on every resize event.
//  - Only runs on devices with a fine pointer and hover, ≥992px (the CSS
//    already hides the follower below that).
//  - Inline styles that duplicated the stylesheet were removed (z-index now
//    comes from CSS only).

const S = {
  gapX: 0.55, // rem
  gapY: 0.55,
  offsetY: 0,
  padding: 16, // px from viewport edge
  circle: 2.5, // rem
  radius: 0.75, // rem
  duration: 0.6,
  circlePoint: 0.2,
  restart: true
};

export default {
  name: 'preview-follower',
  selector: '[data-follower-wrap]',

  init({ gsap, ScrollTrigger, ease }) {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 992px) and (hover: hover) and (pointer: fine)', () => setup());
    return () => mm.revert();

    function setup() {
      const wrap = document.querySelector('[data-follower-wrap]');
      const collection = wrap?.querySelector('[data-follower-collection]');
      const items = wrap ? [...wrap.querySelectorAll('[data-follower-item]')] : [];
      const follower = document.querySelector('.preview-follower');
      const inner = document.querySelector('.preview-follower__inner');
      if (!collection || !items.length || !follower || !inner) return;

      const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
      const mix = (a, b, t) => a + (b - a) * t;

      inner.querySelector('.preview-follower__stage')?.remove();
      const stage = document.createElement('div');
      stage.className = 'preview-follower__stage';
      inner.appendChild(stage);

      const previews = items.map((item) => {
        const original = item.querySelector('[data-follower-visual]');
        if (!original) return null;
        const clone = original.cloneNode(true);
        clone.removeAttribute('id');
        clone.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        clone.setAttribute('aria-hidden', 'true');
        clone.style.display = 'none';
        clone.querySelectorAll('video').forEach((v) => {
          v.muted = true;
          v.playsInline = true;
          v.removeAttribute('autoplay');
          v.preload = 'none'; // fetched on first hover
          v.pause();
        });
        stage.appendChild(clone);
        return clone;
      });

      let mouseX = 0;
      let mouseY = 0;
      let visible = false;
      let activePreview = null;
      let tl = null;
      const shape = { top: 0, right: 0, bottom: 0, left: 0, radius: 0 };

      function position() {
        const w = follower.offsetWidth;
        const h = follower.offsetHeight;
        if (!w || !h) return;
        const r = rem();
        let x = mouseX + S.gapX * r;
        let y = mouseY + S.gapY * r + S.offsetY * r;
        if (x + w + S.padding > innerWidth) x = mouseX - S.gapX * r - w;
        if (y + h + S.padding > innerHeight) y = mouseY - S.gapY * r - h - S.offsetY * r;
        x = Math.max(S.padding, Math.min(x, Math.max(S.padding, innerWidth - w - S.padding)));
        y = Math.max(S.padding, Math.min(y, Math.max(S.padding, innerHeight - h - S.padding)));
        follower.style.left = `${Math.round(x)}px`;
        follower.style.top = `${Math.round(y)}px`;
      }

      function shapes() {
        const w = inner.offsetWidth;
        const h = inner.offsetHeight;
        const c = Math.min(S.circle * rem(), w, h);
        return {
          closed: { top: h / 2, right: w / 2, bottom: h / 2, left: w / 2, radius: 0 },
          circle: { top: (h - c) / 2, right: (w - c) / 2, bottom: (h - c) / 2, left: (w - c) / 2, radius: c / 2 },
          full: { top: 0, right: 0, bottom: 0, left: 0, radius: S.radius * rem() }
        };
      }

      function build(progress = 0, direction = 0) {
        tl?.kill();
        const { closed, circle, full } = shapes();
        const state = { p: progress };
        const draw = () => {
          const p = state.p;
          const [a, b, t] =
            p <= S.circlePoint ? [closed, circle, p / S.circlePoint] : [circle, full, (p - S.circlePoint) / (1 - S.circlePoint)];
          for (const k of ['top', 'right', 'bottom', 'left', 'radius']) shape[k] = mix(a[k], b[k], t);
          const clip = `inset(${shape.top}px ${shape.right}px ${shape.bottom}px ${shape.left}px round ${shape.radius}px)`;
          inner.style.clipPath = clip;
          inner.style.webkitClipPath = clip;
        };
        draw();
        tl = gsap.to(state, {
          p: 1,
          duration: S.duration,
          ease,
          paused: true,
          onUpdate: draw,
          onReverseComplete: () => {
            follower.style.visibility = 'hidden';
            visible = false;
            if (activePreview) {
              activePreview.querySelectorAll('video').forEach((v) => v.pause());
              activePreview.style.display = 'none';
              activePreview = null;
            }
          }
        });
        tl.progress(progress);
        if (direction === 1) tl.play();
        else if (direction === -1) tl.reverse();
      }

      function playIn(preview) {
        preview.querySelectorAll('video').forEach((v) => {
          if (v.preload === 'none') v.preload = 'auto';
          if (S.restart) {
            try {
              v.currentTime = 0;
            } catch (e) {}
          }
          v.play()?.catch(() => {});
        });
      }

      function activate(i) {
        const next = previews[i];
        if (!next) return;
        if (activePreview && activePreview !== next) {
          activePreview.querySelectorAll('video').forEach((v) => v.pause());
          activePreview.style.display = 'none';
        }
        next.style.display = 'block';
        activePreview = next;
        playIn(next);
        position();
        follower.style.visibility = 'visible';
        visible = true;
        tl.play();
      }

      const onMove = (e) => {
        mouseX = e.clientX;
        mouseY = e.clientY;
        if (visible) position();
      };
      const enters = items.map((item, i) => {
        const fn = (e) => {
          mouseX = e.clientX;
          mouseY = e.clientY;
          activate(i);
        };
        item.addEventListener('mouseenter', fn);
        return () => item.removeEventListener('mouseenter', fn);
      });
      const onLeave = () => tl.reverse();
      const onRefresh = () => {
        const p = tl ? tl.progress() : 0;
        const dir = tl?.isActive() ? (tl.reversed() ? -1 : 1) : 0;
        build(p, dir);
        if (visible) position();
      };

      build(0, 0);
      window.addEventListener('mousemove', onMove, { passive: true });
      collection.addEventListener('mouseleave', onLeave);
      ScrollTrigger.addEventListener('refresh', onRefresh);

      return () => {
        window.removeEventListener('mousemove', onMove);
        collection.removeEventListener('mouseleave', onLeave);
        ScrollTrigger.removeEventListener('refresh', onRefresh);
        enters.forEach((off) => off());
        tl?.kill();
        stage.remove();
        follower.style.visibility = 'hidden';
        inner.style.clipPath = '';
      };
    }
  }
};
