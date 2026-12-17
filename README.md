# plus-studio-site-js

JavaScript and CSS for the Plus Studio marketing site (plusstudio.io, Webflow).

**Status: in development.** Builds here are loaded only by the Webflow project **Update**
(webflow.io staging). Production still uses the original files on `assets.curbcph.tv/js/`.

## Structure

```
src/
  index.js              entry; module start order
  core/boot.js          waits for Webflow's GSAP, starts modules, one lifecycle
  core/scroll.js        the single Lenis instance (off with reduced motion)
  modules/*.js          one file per feature, same data attributes as before
  css/plus-site.css     site CSS (moved from Webflow head) + fixes
tests/                  unit tests (node --test)
dist/v<version>/        built files: plus-site.min.js / .css (+ source maps)
```

## Commands

```
npm install
npm test
npm run build      # → dist/v<package.json version>/
```

## Dependencies

- GSAP 3.15.0 core, ScrollTrigger, SplitText, CustomEase: **from Webflow** (Site settings → GSAP). Not bundled.
- Observer (gsap 3.15.0) and Lenis 1.2.3: bundled.
