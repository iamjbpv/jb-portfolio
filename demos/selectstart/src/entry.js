/*
 * Entry point of the static Selectstart demo.
 *
 * 1. installs the in-browser mock API (axios adapter),
 * 2. works out which page the URL points to (what routes/web.php + Blade did),
 * 3. injects the same DOM the Blade view would have produced (mount div, meta
 *    tags, localStorage menus), then
 * 4. loads the original, unmodified React bundle (ss_v2/resources/js/desktop.js).
 */
import './shell/runtime.js';
import { appPath } from './shell/runtime.js';
import { BASE } from './shell/base.js';
import { installMockAdapter, rebase } from './mock/adapter.js';
import './mock/handlers/index.js';
import { resolvePage, menus, customCodes } from './shell/pages.js';
import { mountBanner } from './shell/banner.js';
import { onChatEvent } from './mock/handlers/chat.js';

// collect uncaught errors (window.__ssErrors) for debugging / automated checks
window.__ssErrors = [];
window.addEventListener('error', (ev) => window.__ssErrors.push(String(ev.message || ev.error)));
window.addEventListener('unhandledrejection', (ev) => window.__ssErrors.push('unhandled: ' + String(ev.reason && (ev.reason.message || ev.reason))));

async function boot() {
  installMockAdapter();

  // forward mock chat events (new messages, read receipts) to the Echo stub's channels
  onChatEvent((name, payload, channels) => {
    const data = rebase(payload); // same /images path fix-up the API responses get
    (channels || []).forEach((c) => window.__ssEchoBus && window.__ssEchoBus.emit(c, name, data));
  });

  const m = menus();
  localStorage.setItem('menus', JSON.stringify(m));
  localStorage.setItem('codes', JSON.stringify(customCodes()));

  const query = new URLSearchParams(window.location.search);
  const page = await resolvePage(appPath(), query);
  if (page.redirect) {
    window.location.replace(BASE + page.redirect);
    return;
  }

  const site = m.home?.title || 'Selectstart';
  document.title = page.title ? `${page.title} - ${site}` : page.menu && m[page.menu] ? `${m[page.menu].title} - ${site}` : site;
  const current = (page.menu && m[page.menu]) || m.home;
  const desc = document.querySelector('meta[name=description]');
  if (desc && current) desc.setAttribute('content', current.description || '');

  for (const [name, value] of Object.entries(page.meta || {})) {
    if (value == null) continue;
    const el = document.createElement('meta');
    el.setAttribute('name', name);
    el.setAttribute('content', JSON.stringify(rebase(value)));
    document.head.appendChild(el);
  }

  const root = document.createElement('div');
  root.id = page.mount;
  document.body.prepend(root);

  // the original application bundle – every page module checks for its mount div
  require('@ss/desktop.js');

  mountBanner();
}

boot().catch((e) => {
  console.error('[selectstart demo] failed to start', e);
  document.body.innerHTML = '<p style="font-family:sans-serif;padding:2rem">The demo failed to load. Please refresh the page.</p>';
});
