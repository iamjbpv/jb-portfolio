/*
 * Globals used by code rewritten by build/babel-plugin-base-path.cjs.
 */
import { BASE } from './base.js';

/** location.pathname without the demo base path ("/demos/selectstart/boards" -> "/boards"). */
export function appPath() {
  const p = window.location.pathname;
  if (BASE && (p === BASE || p.startsWith(BASE + '/'))) return p.slice(BASE.length) || '/';
  return p;
}

/** Add the base path to root-relative URLs and intercept external OAuth redirects. */
export function toDemoUrl(u) {
  if (typeof u !== 'string') return u;
  // "Sign in with Twitch": skip the provider and come straight back with a demo token
  if (/^https:\/\/id\.twitch\.tv\/oauth2\/authorize/.test(u)) {
    try {
      const back = new URL(u).searchParams.get('redirect_uri') || window.location.href.split('#')[0];
      return back + '#access_token=demo-twitch-token';
    } catch (e) {
      return window.location.href.split('#')[0] + '#access_token=demo-twitch-token';
    }
  }
  // links to the old local hosts (admin panel etc.) stay inside the demo
  const local = u.match(/^https?:\/\/(?:admin\.)?ss_?v2\.test(\/.*)?$/);
  if (local) return BASE + (local[1] || '/');
  if (u.startsWith('/') && !u.startsWith('//') && !(BASE && (u === BASE || u.startsWith(BASE + '/')))) return BASE + u;
  return u;
}

window.__ssPath = appPath;
window.__ssUrl = toDemoUrl;
