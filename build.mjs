// Build: src/ → dist/v<version>/plus-site.min.{js,css}
// Usage: npm run build        (one-off)
//        npm run watch        (rebuild on change)
import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const outdir = `dist/v${pkg.version}`;
const watch = process.argv.includes('--watch');

const banner = `/*! Plus Studio site v${pkg.version} | built ${new Date().toISOString().slice(0, 10)} | source: github.com/siholla/plus-studio-site-js */`;

const shared = {
  bundle: true,
  minify: true,
  sourcemap: 'linked',
  // Safari 15+ / iOS 15+, Chrome/Edge/Firefox last 2 years
  target: ['safari15', 'ios15', 'chrome100', 'edge100', 'firefox100'],
  banner: { js: banner, css: banner },
  logLevel: 'info',
  legalComments: 'none'
};

const builds = [
  {
    ...shared,
    entryPoints: { 'plus-site.min': 'src/index.js' },
    outdir,
    format: 'iife',
    define: { __VERSION__: JSON.stringify(pkg.version) }
  },
  {
    ...shared,
    entryPoints: { 'plus-site.min': 'src/css/plus-site.css' },
    outdir
  }
];

if (watch) {
  for (const b of builds) (await esbuild.context(b)).watch();
} else {
  await Promise.all(builds.map((b) => esbuild.build(b)));
}
