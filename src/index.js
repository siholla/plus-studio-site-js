// Entry: the order here is the start order.
// Load in Webflow's footer with `defer`, after Webflow's own GSAP scripts.
import { boot } from './core/boot.js';
import hero from './modules/hero.js';
import horizontalScroll from './modules/horizontal-scroll.js';
import stickyCards from './modules/sticky-cards.js';
import theme from './modules/theme.js';
import navProgress from './modules/nav-progress.js';
import textHighlight from './modules/text-highlight.js';
import testimonial from './modules/testimonial.js';
import hotspotModal from './modules/hotspot-modal.js';
import previewFollower from './modules/preview-follower.js';
import media from './modules/media.js';
import vimeoLightbox from './modules/vimeo-lightbox.js';
import logoMarquee from './modules/logo-marquee.js';
import logoLottie from './modules/logo-lottie.js';
import accordion from './modules/accordion.js';

const modules = [
  // Pins first, top to bottom: they change where everything below sits.
  hero,
  horizontalScroll,
  stickyCards,
  // Things that read positions.
  theme,
  navProgress,
  textHighlight,
  testimonial,
  // Interaction-only.
  hotspotModal,
  previewFollower,
  media,
  vimeoLightbox,
  logoMarquee,
  logoLottie,
  accordion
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
