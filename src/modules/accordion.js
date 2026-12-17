// Accordion (was inline in Webflow's footer). CSS does the animation;
// this toggles data-accordion-status and keeps aria-expanded in sync.
export default {
  name: 'accordion',
  selector: '[data-accordion-css-init]',

  init() {
    const roots = [...document.querySelectorAll('[data-accordion-css-init]')];
    const handlers = roots.map((root) => {
      const closeSiblings = root.getAttribute('data-accordion-close-siblings') === 'true';

      root.querySelectorAll('[data-accordion-toggle]').forEach((toggle) => {
        const item = toggle.closest('[data-accordion-status]');
        if (!item) return;
        if (!toggle.matches('button, a, [tabindex]')) {
          toggle.setAttribute('role', 'button');
          toggle.setAttribute('tabindex', '0');
        }
        toggle.setAttribute('aria-expanded', String(item.getAttribute('data-accordion-status') === 'active'));
      });

      const setState = (item, open) => {
        item.setAttribute('data-accordion-status', open ? 'active' : 'not-active');
        item.querySelector('[data-accordion-toggle]')?.setAttribute('aria-expanded', String(open));
      };

      const toggle = (event) => {
        const t = event.target.closest('[data-accordion-toggle]');
        if (!t || !root.contains(t)) return;
        if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
        if (event.type === 'keydown') event.preventDefault();
        const item = t.closest('[data-accordion-status]');
        if (!item) return;
        const open = item.getAttribute('data-accordion-status') !== 'active';
        setState(item, open);
        if (closeSiblings && open) {
          root.querySelectorAll('[data-accordion-status="active"]').forEach((other) => {
            if (other !== item) setState(other, false);
          });
        }
      };

      root.addEventListener('click', toggle);
      root.addEventListener('keydown', toggle);
      return () => {
        root.removeEventListener('click', toggle);
        root.removeEventListener('keydown', toggle);
      };
    });
    return () => handlers.forEach((off) => off());
  }
};
