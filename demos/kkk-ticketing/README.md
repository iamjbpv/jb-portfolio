# KKK Ticketing: static demo build

Source for `public/projects/kkk-ticketing`, an auth-free, fully interactive copy of the KKK Turbo
ticketing app (Laravel 5.7, Blade, AdminLTE) that runs entirely in the browser.

- **Views**: the app's own Blade templates, compiled to JS functions by `build/blade.mjs`.
- **Server**: `src/server.js` ports the routes, middleware, validation and controllers. The
  axios shim (`src/axios.js`) sends the page's AJAX calls there instead of to the network.
- **Data**: fictional seed (`seed/build-seed.mjs` → `src/seed.json`), kept in localStorage per visitor.
  Dates are relative, so the data always looks current.
- **Real-time**: `src/echo.js` replaces Laravel Echo/socket.io; events also reach other open tabs.
- **Demo extras**: `src/demo-bar.js` (switch account, reset, PDF/Excel export, simulated replies and
  tickets) and `src/tour.js` (the five-step walkthrough of a ticket's lifecycle).

## Build

```sh
cd demos/kkk-ticketing
node seed/build-seed.mjs ../../public/projects/kkk-ticketing
node build/build.mjs <path to the Laravel app> ../../public/projects/kkk-ticketing
```

`next.config.ts` rewrites `/projects/kkk-ticketing/*` to the demo's `index.html`, which renders the
page for the URL. Add `?capture` to hide the demo bar for screenshots (`?capture&tour` keeps the walkthrough card).
