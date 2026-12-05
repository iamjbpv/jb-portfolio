/*
 * Small floating "demo mode" pill: explains that data is mocked, offers a
 * one-click sign-in as the demo account, a reset button and a short
 * "Highlights" tour that jumps straight to the project's best features.
 */
import { db, session, currentUser } from '../mock/db.js';
import { BASE } from './base.js';

// the features worth showing first – each link signs in as the demo user when needed
const HIGHLIGHTS = [
  ['Creator marketplace', 'Browse coaching, teammate and influencer services', '/marketplace'],
  ['Service & booking', 'Service page with reviews, then book a session', '/service/1/mlbb-jungle-coaching-epic-to-mythic'],
  ['Community boards', 'Game boards with topics, videos, events and reviews', '/board/1/mobile-legends'],
  ['Teams & agencies', 'Rosters, follow and join requests, team reviews', '/team/1/manila-wolves'],
  ['Real-time inbox', 'Send a message – a demo reply arrives live', '/inbox'],
  ['Wallet & bookings', 'Balance, PayPal top-up (demo) and booking status', '/bookings'],
  ['Events', 'Upcoming gaming events calendar', '/events'],
];

export function mountBanner() {
  const user = currentUser();
  const wrap = document.createElement('div');
  wrap.id = 'ss-demo-banner';
  wrap.innerHTML = `
    <style>
      #ss-demo-banner{position:fixed;right:16px;bottom:16px;z-index:2147483000;font:13px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
      #ss-demo-banner .pill{display:flex;align-items:center;gap:8px;background:#111827;color:#f9fafb;border-radius:999px;padding:6px 6px 6px 14px;box-shadow:0 8px 24px rgba(0,0,0,.25)}
      #ss-demo-banner .dot{width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 0 3px rgba(34,197,94,.25)}
      #ss-demo-banner button,#ss-demo-banner a{all:unset;cursor:pointer;background:#374151;color:#f9fafb;border-radius:999px;padding:5px 11px;font-weight:600}
      #ss-demo-banner button:hover,#ss-demo-banner a:hover{background:#4b5563}
      #ss-demo-banner .min{background:transparent;padding:5px 8px}
      #ss-demo-banner.collapsed .hide-c,#ss-demo-banner.collapsed .tour{display:none}
      #ss-demo-banner .hl{background:#7c3aed}
      #ss-demo-banner .hl:hover{background:#6d28d9}
      #ss-demo-banner .tour{position:absolute;right:0;bottom:calc(100% + 10px);width:320px;max-width:calc(100vw - 16px);background:#111827;color:#f9fafb;border-radius:14px;padding:10px;box-shadow:0 12px 32px rgba(0,0,0,.3)}
      #ss-demo-banner .tour[hidden]{display:none}
      #ss-demo-banner .tour h4{margin:2px 6px 8px;font-size:13px;font-weight:700}
      #ss-demo-banner .tour a{display:block;background:transparent;border-radius:10px;padding:7px 8px;font-weight:400}
      #ss-demo-banner .tour a:hover{background:#1f2937}
      #ss-demo-banner .tour b{display:block;font-size:13px}
      #ss-demo-banner .tour small{opacity:.7;font-size:12px}
      @media (max-width:767px){#ss-demo-banner{bottom:76px;right:8px;left:8px}#ss-demo-banner .tour{width:auto;left:0}#ss-demo-banner .pill{justify-content:center;flex-wrap:wrap;border-radius:16px}}
    </style>
    <div class="tour" hidden>
      <h4>Feature highlights</h4>
      ${HIGHLIGHTS.map(([t, d, p]) => `<a href="${BASE}${p}" data-act="go"><b>${t}</b><small>${d}</small></a>`).join('')}
    </div>
    <div class="pill" role="note" aria-label="Demo mode">
      <span class="dot"></span>
      <span class="hide-c"><b>UI demo</b> · sample data, stored only in your browser</span>
      <span class="hide-c" style="display:flex;gap:6px">
        <button type="button" class="hl" data-act="tour" aria-expanded="false">Highlights ▾</button>
        ${user ? `<span style="opacity:.8">Signed in as <b>${user.username}</b></span>` : '<button type="button" data-act="login">Sign in as demo user</button>'}
        <button type="button" data-act="reset" title="Restore the original demo data">Reset</button>
        <a href="/" data-act="portfolio" title="Back to the portfolio">Portfolio ↗</a>
      </span>
      <button type="button" class="min" data-act="toggle" aria-label="Collapse demo banner">–</button>
    </div>`;
  document.body.appendChild(wrap);
  if (sessionStorage.getItem('ss_demo_banner') === 'collapsed') wrap.classList.add('collapsed');
  const tour = wrap.querySelector('.tour');
  const tourBtn = wrap.querySelector('[data-act="tour"]');
  const setTour = (open) => {
    tour.hidden = !open;
    tourBtn.setAttribute('aria-expanded', String(open));
  };
  // open the tour once on a visitor's first visit
  if (!localStorage.getItem('ss_demo_tour_seen')) {
    localStorage.setItem('ss_demo_tour_seen', '1');
    wrap.classList.remove('collapsed');
    setTour(true);
  }
  document.addEventListener('click', (e) => {
    if (!tour.hidden && !wrap.contains(e.target)) setTour(false);
  });

  wrap.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'go') {
      if (!session.userId) session.login(1);
      return; // let the link navigate
    }
    if (act === 'tour') {
      setTour(tour.hidden);
    } else if (act === 'login') {
      session.login(1);
      const onAuthPage = /\/(login|register|forgot-password|reset)$/.test(location.pathname);
      if (onAuthPage) location.href = BASE + '/';
      else location.reload();
    } else if (act === 'reset') {
      if (confirm('Reset the demo? Everything you created or changed will be removed.')) {
        db.reset();
        location.href = BASE + '/';
      }
    } else if (act === 'toggle') {
      wrap.classList.toggle('collapsed');
      sessionStorage.setItem('ss_demo_banner', wrap.classList.contains('collapsed') ? 'collapsed' : 'open');
    }
  });
}
