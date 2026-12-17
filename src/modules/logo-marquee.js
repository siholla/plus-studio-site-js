// Draggable logo marquee. Replaces logowall.js (logic unchanged).
// Pauses off screen (as before); with reduced motion it stays still.
export default {
  name: 'logo-marquee',
  selector: '[data-draggable-marquee-init]',

  init({ gsap, ScrollTrigger, Observer, reducedMotion }) {
    const num = (el, name, fallback) => {
      const v = parseFloat(el.getAttribute(name));
      return Number.isFinite(v) ? v : fallback;
    };

    document.querySelectorAll('[data-draggable-marquee-init]').forEach((wrapper) => {
      if (wrapper.getAttribute('data-draggable-marquee-init') === 'initialized') return;
      const collection = wrapper.querySelector('[data-draggable-marquee-collection]');
      const list = wrapper.querySelector('[data-draggable-marquee-list]');
      if (!collection || !list) return;

      const duration = num(wrapper, 'data-duration', 20);
      const multiplier = num(wrapper, 'data-multiplier', 40);
      const sensitivity = num(wrapper, 'data-sensitivity', 0.01);
      const wrapperWidth = wrapper.getBoundingClientRect().width;
      const listWidth = list.scrollWidth || list.getBoundingClientRect().width;
      if (!wrapperWidth || !listWidth) return;

      while (collection.scrollWidth < wrapperWidth + listWidth + 2) {
        const clone = list.cloneNode(true);
        clone.setAttribute('data-draggable-marquee-clone', '');
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('a, button').forEach((el) => el.setAttribute('tabindex', '-1'));
        collection.appendChild(clone);
      }

      const wrapX = gsap.utils.wrap(-listWidth, 0);
      gsap.set(collection, { x: 0 });
      const loop = gsap.to(collection, {
        x: -listWidth,
        duration,
        ease: 'none',
        repeat: -1,
        paused: true,
        onReverseComplete: () => loop.progress(1),
        modifiers: { x: (x) => `${wrapX(parseFloat(x))}px` }
      });

      const base = (wrapper.getAttribute('data-direction') || 'left').toLowerCase() === 'right' ? -1 : 1;
      const timeScale = { value: base };
      if (base < 0) loop.progress(1);
      const apply = () => {
        loop.timeScale(timeScale.value);
        wrapper.setAttribute('data-direction', timeScale.value < 0 ? 'right' : 'left');
      };
      apply();

      const observer = Observer.create({
        target: wrapper,
        type: 'pointer,touch',
        preventDefault: true,
        onChangeX: (ev) => {
          const v = gsap.utils.clamp(-multiplier, multiplier, ev.velocityX * -sensitivity);
          gsap.killTweensOf(timeScale);
          gsap
            .timeline({ onUpdate: apply })
            .to(timeScale, { value: v, duration: 0.1, overwrite: true })
            .to(timeScale, { value: v < 0 ? -1 : 1, duration: 1 });
        }
      });
      observer.disable();

      if (!reducedMotion) {
        ScrollTrigger.create({
          trigger: wrapper,
          start: 'top bottom',
          end: 'bottom top',
          onToggle: (self) => {
            if (self.isActive) {
              loop.resume();
              apply();
              observer.enable();
            } else {
              loop.pause();
              observer.disable();
            }
          }
        });
      }
      wrapper.setAttribute('data-draggable-marquee-init', 'initialized');
    });
  }
};
