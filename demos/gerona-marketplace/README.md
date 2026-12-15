# Gerona Marketplace: static demo build

Source for `public/projects/gerona-marketplace`, an interactive copy of the Gerona Marketplace app
(CodeIgniter 3, MySQL, jQuery, 2017-2018) that runs entirely in the browser.

- **Views**: the app's own PHP templates, compiled to JS functions by `build/php.mjs`.
- **Server**: `src/server.js` ports the controllers, models and stock rules. `src/boot.js` sends the
  pages' AJAX calls and POST forms there instead of to the network.
- **Data**: made-up shops, customers and two months of orders from `src/seed.js`, kept in localStorage
  per visitor. Dates are counted back from today.
- **Demo extras**: `src/demo-bar.js` (view as customer, seller, admin or guest, and reset).

## Build

```sh
cd demos/gerona-marketplace
node build/build.mjs <path to the CodeIgniter app> ../../public/projects/gerona-marketplace
python build/images.py <path to the CodeIgniter app> ../../public/projects/gerona-marketplace
```

`build.mjs` copies only the assets the pages use. `images.py` (needs Pillow) resizes the photos and
drops their camera data. `next.config.ts` rewrites `/projects/gerona-marketplace/*` to the demo's
`index.html`, which renders the page for the URL. Add `?capture` to hide the demo bar for screenshots.

## Differences from the app

- No email is sent, any password works, and the phone number and mailbox are placeholders.
- Buying a reserved item keeps what is already in the cart and puts the reserved stock back first.
- Checkout leaves reservations alone.
- The weight discount is taken off in the cart as well as at checkout.
- My Orders charges shipping once per order, as the receipt does.
- Editing a category keeps its photo.
- Products of a shop that is not approved yet stay off the storefront.
