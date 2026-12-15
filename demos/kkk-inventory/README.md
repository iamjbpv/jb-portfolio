# KKK Inventory: static demo build

Source for `public/projects/kkk-inventory`, an interactive copy of the KKK Turbo inventory app
(Laravel 6, Blade, AdminLTE) that runs entirely in the browser.

- **Views**: the app's own Blade templates, compiled to JS functions by `build/blade.mjs`.
- **Server**: `src/server.js` ports the routes, middleware, validation and controllers. The
  axios shim (`src/axios.js`) sends the page's AJAX calls there instead of to the network.
- **Data**: fictional seed (`seed/build-seed.mjs` -> `src/seed.json`), kept in localStorage per visitor.
  Five months of orders, deliveries, issuances and transfers, so every report has figures.
  Dates are relative, so the data always looks current.
- **Demo extras**: `src/demo-bar.js` (switch account, reset, report form, Print button) and
  `src/tour.js` (the six-step walkthrough of one order).

## Build

```sh
cd demos/kkk-inventory
node seed/build-seed.mjs ../../public/projects/kkk-inventory
node build/build.mjs <path to the Laravel app> ../../public/projects/kkk-inventory
```

`next.config.ts` rewrites `/projects/kkk-inventory/*` to the demo's `index.html`, which renders the
page for the URL. Add `?capture` to hide the demo bar for screenshots.

## Differences from the app

- Stock is stored as lots with a quantity instead of one row per unit. Totals are the same.
- A report's "to" date includes that whole day.
- Cancelling an issuance returns every item on it.
- Reports and forms have a Print button instead of opening the print dialog on load.
- The dashboard's low stock link applies its filter.
