// Logo Lottie spins while scrolling and coasts to a stop. Replaces logo-scroll.js.
// Same feel. Changes: polling for Webflow's Lottie stops after 10s (the old
// version polled every 25ms forever if the animation never registered), the
// ticker callback is only attached while the logo is moving, and reduced
// motion leaves the logo still.

const DURATION = 2; // seconds per loop
const STOP_DELAY = 0.05;
const COAST = 0.25;
const POLL_MS = 50;
const POLL_LIMIT_MS = 10000;

export default {
  name: 'logo-lottie',
  selector: '.logo-symbol',

  init({ gsap, ScrollTrigger, reducedMotion }) {
    if (reducedMotion) return;
    const logo = document.querySelector('.logo-symbol');
    let poll = null;
    let teardown = null;
    const started = Date.now();

    function find() {
      const anim = window.Webflow?.require?.('lottie')?.lottie
        ?.getRegisteredAnimations?.()
        .find((a) => a.wrapper === logo);
      if (anim) {
        clearInterval(poll);
        teardown = run(anim);
      } else if (Date.now() - started > POLL_LIMIT_MS) {
        clearInterval(poll);
      }
    }

    function run(anim) {
      anim.stop();
      anim.goToAndStop(0, true);
      const total = anim.totalFrames;
      const fps = total / DURATION;
      const head = { frame: 0 };
      let spinning = false;
      let ticking = false;
      let lastTime = null;
      let stopTimer = null;
      let coastTween = null;
      let finishing = false;

      const render = () => {
        const f = ((head.frame % total) + total) % total;
        anim.goToAndStop(f, true);
      };

      function tick(time) {
        if (lastTime === null) {
          lastTime = time;
          return;
        }
        const dt = Math.min(time - lastTime, 0.05);
        lastTime = time;
        if (!spinning) return;
        head.frame += fps * dt;
        render();
      }
      const startTicking = () => {
        if (ticking) return;
        ticking = true;
        lastTime = null;
        gsap.ticker.add(tick);
      };
      const stopTicking = () => {
        if (!ticking) return;
        ticking = false;
        gsap.ticker.remove(tick);
      };

      function coast() {
        spinning = false;
        stopTicking();
        coastTween?.kill();
        coastTween = gsap.to(head, {
          frame: head.frame + (fps * COAST) / 3,
          duration: COAST,
          ease: 'power3.out',
          onUpdate: render
        });
      }

      function finishLoop() {
        if (finishing) return;
        finishing = true;
        clearTimeout(stopTimer);
        spinning = false;
        stopTicking();
        coastTween?.kill();
        const f = ((head.frame % total) + total) % total;
        if (f < 0.5 || total - f < 0.5) {
          head.frame = 0;
          anim.goToAndStop(0, true);
          return;
        }
        const remaining = total - f;
        coastTween = gsap.to(head, {
          frame: head.frame + remaining,
          duration: (remaining / total) * DURATION,
          ease: 'power2.out',
          onUpdate: render,
          onComplete: () => {
            head.frame = 0;
            anim.goToAndStop(0, true);
          }
        });
      }

      const st = ScrollTrigger.create({
        start: 0,
        end: 'max',
        onUpdate: (self) => {
          const y = self.scroll();
          if (y <= 0.5 || y >= ScrollTrigger.maxScroll(window) - 0.5) return finishLoop();
          finishing = false;
          coastTween?.kill();
          spinning = true;
          startTicking();
          clearTimeout(stopTimer);
          stopTimer = setTimeout(coast, STOP_DELAY * 1000);
        }
      });

      return () => {
        clearTimeout(stopTimer);
        stopTicking();
        st.kill();
      };
    }

    poll = setInterval(find, POLL_MS);
    find();

    return () => {
      clearInterval(poll);
      teardown?.();
    };
  }
};
