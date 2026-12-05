/*
 * laravel-mix config for the static demo. It is run with ss_v2's own toolchain
 * (cwd = ss_v2) by build/build.cjs, compiling ss_v2/resources/js + sass with:
 *   - our entry (mock API + page shell) in front of the original desktop.js,
 *   - stubs for realtime / payment / social-login packages,
 *   - the base-path babel plugin so the app can live under /projects/selectstart.
 */
const path = require('path');

const SS = process.cwd(); // ss_v2 project root
const DEMO = path.resolve(__dirname, '..');
const OUT = path.resolve(DEMO, '../../public/projects/selectstart');
const BASE = '/projects/selectstart'; // keep in sync with src/shell/base.js
const nm = (p) => path.join(SS, 'node_modules', p);
const rel = (p) => path.relative(SS, p).replace(/\\/g, '/');

const mix = require(nm('laravel-mix'));

mix.setPublicPath(rel(OUT));
mix.setResourceRoot(BASE + '/');

mix.react(rel(path.join(DEMO, 'src/entry.js')), 'js/app.js').sass('resources/sass/app.scss', 'css/app.css');

mix.babelConfig({
  plugins: [[path.join(DEMO, 'build/babel-plugin-base-path.cjs'), { base: BASE, include: '/resources/js/' }]],
});

mix.webpackConfig({
  output: { publicPath: BASE + '/' },
  resolve: {
    modules: [path.join(SS, 'node_modules'), 'node_modules'],
    alias: {
      '@ss': path.join(SS, 'resources/js'),
      axios: nm('axios'),
      react: nm('react'),
      'react-dom': nm('react-dom'),
      'laravel-echo$': path.join(DEMO, 'src/stubs/echo.js'),
      'pusher-js$': path.join(DEMO, 'src/stubs/pusher.js'),
      '@paypal/react-paypal-js$': path.join(DEMO, 'src/stubs/paypal.js'),
      'react-google-login$': path.join(DEMO, 'src/stubs/social-login.js'),
      'react-facebook-login$': path.join(DEMO, 'src/stubs/social-login.js'),
    },
  },
  module: {
    // build-time fixes for a few bugs in the original frontend (see build/patch-loader.cjs)
    rules: [{ test: /[\\/]transaction[\\/]tabs[\\/]\w+\.js$/, enforce: 'pre', use: [{ loader: path.join(DEMO, 'build/patch-loader.cjs') }] }],
  },
  performance: { hints: false },
});

mix.options({ processCssUrls: true, terser: { extractComments: false } });
