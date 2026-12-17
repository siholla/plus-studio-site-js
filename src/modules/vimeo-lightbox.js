// Vimeo lightbox. Replaces video-player.js.
// Same states/attributes (data-vimeo-*) so the existing CSS works unchanged.
// Changes:
//  - The Vimeo Player API is loaded on first open, not render-blocking in <head>
//  - focus moves into the lightbox on open and back to the button on close
//  - Escape only acts while the lightbox is open
//  - resize sizing is throttled to one call per frame

const VIMEO_API = 'https://player.vimeo.com/api/player.js';
let apiPromise = null;

function loadVimeo() {
  if (window.Vimeo?.Player) return Promise.resolve(window.Vimeo);
  if (!apiPromise) {
    apiPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = VIMEO_API;
      s.async = true;
      s.onload = () => resolve(window.Vimeo);
      s.onerror = () => {
        apiPromise = null;
        reject(new Error('Vimeo API failed to load'));
      };
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default {
  name: 'vimeo-lightbox',
  selector: '[data-vimeo-lightbox-init]',

  init() {
    const box = document.querySelector('[data-vimeo-lightbox-init]');
    const openButtons = [...document.querySelectorAll('[data-vimeo-lightbox-control="open"]')];
    const closeButtons = [...document.querySelectorAll('[data-vimeo-lightbox-control="close"]')];
    let iframe = box.querySelector('iframe');
    const placeholder = box.querySelector('.vimeo-lightbox__placeholder');
    const calcEl = box.querySelector('.vimeo-lightbox__calc');
    const wrapEl = box.querySelector('.vimeo-lightbox__calc-wrap');
    const container = box.querySelector('[data-vimeo-lightbox-player]');
    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const playedOnce = new Set();
    let player = null;
    let currentId = null;
    let ratio = null;
    let muted = box.getAttribute('data-vimeo-muted') === 'true';
    let opener = null;

    box.setAttribute('role', box.getAttribute('role') || 'dialog');
    box.setAttribute('aria-modal', 'true');
    if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '-1');

    const isOpen = () => box.getAttribute('data-vimeo-activated') !== 'false' && box.hasAttribute('data-vimeo-activated');

    function clampWrap(ar) {
      if (!calcEl || !wrapEl) return;
      wrapEl.style.maxWidth = `${Math.min(calcEl.offsetWidth, calcEl.offsetHeight / ar)}px`;
    }
    function cover() {
      if (!ratio || !container) return;
      const r = container.offsetHeight / container.offsetWidth;
      const el = box.querySelector('.vimeo-lightbox__iframe');
      if (!el) return;
      if (r > ratio) {
        el.style.width = `${(r / ratio) * 100}%`;
        el.style.height = '100%';
      } else {
        el.style.height = `${(ratio / r) * 100}%`;
        el.style.width = '100%';
      }
    }
    async function size() {
      if (!player) return;
      const mode = box.getAttribute('data-vimeo-update-size');
      const ar = (await player.getVideoHeight()) / (await player.getVideoWidth());
      const before = box.querySelector('.vimeo-lightbox__before');
      if (mode === 'true') {
        if (before) before.style.paddingTop = `${ar * 100}%`;
        clampWrap(ar);
      } else if (mode === 'cover') {
        ratio = ar;
        if (before) before.style.paddingTop = '0%';
        cover();
      } else clampWrap(ar);
    }

    function close() {
      if (!isOpen()) return;
      box.setAttribute('data-vimeo-activated', 'false');
      if (player) {
        player.pause();
        box.setAttribute('data-vimeo-playing', 'false');
      }
      opener?.focus({ preventScroll: true });
    }

    function wire() {
      player.on('play', () => {
        box.setAttribute('data-vimeo-loaded', 'true');
        box.setAttribute('data-vimeo-playing', 'true');
      });
      player.on('ended', close);
      player.on('pause', () => box.setAttribute('data-vimeo-playing', 'false'));

      const dur = box.querySelector('[data-vimeo-duration]');
      const timeline = box.querySelector('[data-vimeo-control="timeline"]');
      const progress = box.querySelector('progress');
      player.getDuration().then((d) => {
        if (dur) dur.textContent = fmt(d);
        [timeline, progress].forEach((el) => el && (el.max = d));
      });
      player.on('timeupdate', ({ seconds }) => {
        if (timeline) timeline.value = seconds;
        if (progress) progress.value = seconds;
        if (dur) dur.textContent = fmt(Math.trunc(seconds));
      });
      if (timeline) {
        timeline.setAttribute('aria-label', timeline.getAttribute('aria-label') || 'Video position');
        ['input', 'change'].forEach((ev) =>
          timeline.addEventListener(ev, (e) => {
            player.setCurrentTime(e.target.value);
            if (progress) progress.value = e.target.value;
          })
        );
      }

      let hoverTimer;
      container?.addEventListener('mousemove', () => {
        box.setAttribute('data-vimeo-hover', 'true');
        clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => box.setAttribute('data-vimeo-hover', 'false'), 3000);
      });

      const fsBtn = box.querySelector('[data-vimeo-control="fullscreen"]');
      if (fsBtn) {
        const inFs = () => document.fullscreenElement || document.webkitFullscreenElement;
        if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtn.style.display = 'none';
        fsBtn.addEventListener('click', () => {
          if (inFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          else (container.requestFullscreen || container.webkitRequestFullscreen).call(container);
        });
        ['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) =>
          document.addEventListener(ev, () => box.setAttribute('data-vimeo-fullscreen', inFs() ? 'true' : 'false'))
        );
      }
    }

    async function open(id, placeholderSource, button) {
      opener = button || null;
      box.setAttribute('data-vimeo-activated', 'loading');
      box.setAttribute('data-vimeo-loaded', 'false');
      let Vimeo;
      try {
        Vimeo = await loadVimeo();
      } catch (err) {
        console.error('[plus]', err);
        box.setAttribute('data-vimeo-activated', 'false');
        return;
      }

      if (player && id !== currentId) {
        await player.pause();
        await player.unload();
        const fresh = document.createElement('iframe');
        fresh.className = iframe.className;
        fresh.setAttribute('frameborder', '0');
        fresh.setAttribute('allowfullscreen', 'true');
        fresh.setAttribute('allow', 'autoplay; fullscreen; encrypted-media');
        iframe.replaceWith(fresh);
        iframe = fresh;
        player = null;
        currentId = null;
        box.setAttribute('data-vimeo-playing', 'false');
      }

      if (placeholderSource && placeholder) {
        ['src', 'srcset', 'sizes', 'alt', 'width'].forEach((a) => {
          const v = placeholderSource.getAttribute(a);
          if (v != null) placeholder.setAttribute(a, v);
        });
      }

      if (!player) {
        iframe.src = `https://player.vimeo.com/video/${id}?api=1&background=1&autoplay=0&loop=0&muted=0`;
        iframe.setAttribute('title', iframe.getAttribute('title') || 'Video player');
        player = new Vimeo.Player(iframe);
        wire();
        currentId = id;
        await size();
      }

      box.setAttribute('data-vimeo-activated', 'true');
      box.querySelector('[data-vimeo-lightbox-control="close"], [data-vimeo-control="play"]')?.focus({ preventScroll: true });

      const start = (delay) =>
        player.setVolume(muted ? 0 : 1).then(() => {
          box.setAttribute('data-vimeo-playing', 'true');
          delay ? setTimeout(() => player.play(), delay) : player.play();
        });
      if (!isTouch) start(50);
      else if (playedOnce.has(currentId)) start(0);
    }

    box.querySelector('[data-vimeo-control="play"]')?.addEventListener('click', () => {
      if (!player) return;
      if (isTouch && !playedOnce.has(currentId)) {
        player.setVolume(0).then(() => {
          box.setAttribute('data-vimeo-playing', 'true');
          player.play();
          if (!muted) {
            setTimeout(() => {
              player.setVolume(1);
              box.setAttribute('data-vimeo-muted', 'false');
            }, 100);
          }
          playedOnce.add(currentId);
        });
      } else {
        player.setVolume(muted ? 0 : 1).then(() => {
          box.setAttribute('data-vimeo-playing', 'true');
          setTimeout(() => player.play(), isTouch ? 0 : 50);
        });
      }
    });
    box.querySelector('[data-vimeo-control="pause"]')?.addEventListener('click', () => player?.pause());
    box.querySelector('[data-vimeo-control="mute"]')?.addEventListener('click', () => {
      muted = !muted;
      player?.setVolume(muted ? 0 : 1).then(() => box.setAttribute('data-vimeo-muted', muted ? 'true' : 'false'));
    });

    openButtons.forEach((btn) =>
      btn.addEventListener('click', () =>
        open(btn.getAttribute('data-vimeo-lightbox-id'), btn.querySelector('[data-vimeo-lightbox-placeholder]'), btn)
      )
    );
    closeButtons.forEach((btn) => btn.addEventListener('click', close));

    const onKey = (e) => {
      if (e.key === 'Escape' && isOpen()) close();
    };
    let raf = 0;
    const onResize = () => {
      if (!player) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(size);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }
};
