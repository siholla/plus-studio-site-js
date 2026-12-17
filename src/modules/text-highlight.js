// Character fade-in on highlighted headings. Replaces text-highlight.js.
// Unchanged behaviour; skipped entirely with reduced motion (text stays at full opacity).
export default {
  name: 'text-highlight',
  selector: '[data-highlight-text]',

  init({ gsap, SplitText, reducedMotion }) {
    if (reducedMotion || !SplitText) return;
    document.querySelectorAll('[data-highlight-text]').forEach((heading) => {
      const start = heading.getAttribute('data-highlight-scroll-start') || 'top 90%';
      const end = heading.getAttribute('data-highlight-scroll-end') || 'center 40%';
      const faded = parseFloat(heading.getAttribute('data-highlight-fade')) || 0.2;
      const stagger = parseFloat(heading.getAttribute('data-highlight-stagger')) || 0.1;

      SplitText.create(heading, {
        type: 'words, chars',
        autoSplit: true, // re-splits on resize / font load
        onSplit(self) {
          return gsap
            .timeline({ scrollTrigger: { trigger: heading, start, end, scrub: true } })
            .from(self.chars, { autoAlpha: faded, stagger, ease: 'none' });
        }
      });
    });
  }
};
