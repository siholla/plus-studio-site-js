// Entry: the order here is the start order.
// Load in Webflow's footer with `defer`, after Webflow's own GSAP scripts.
import { boot } from './core/boot.js';
import theme from './modules/theme.js';
import horizontalScroll from './modules/horizontal-scroll.js';

const modules = [
  // Layout-affecting modules first: their pins change where everything below sits.
  horizontalScroll,
  theme
];

function start() {
  boot(modules, { version: __VERSION__ });
}

// A deferred script runs before DOMContentLoaded, after Webflow's scripts.
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
