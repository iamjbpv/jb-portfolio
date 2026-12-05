/* Member tools demo for the static MindNation homepage.
   Recreates two logged-in member features on sample data, entirely in the browser:
   - Microbreaks: the setup wizard, the reminder bubble/chat box and the START -> DONE/SKIP flow.
   - Web conference booking: pick an expert, concerns, preference, schedule, confirmation,
     then join the session in a video-room mock (camera stays local, nothing is sent anywhere). */
(function () {
  'use strict';

  var S3 = 'https://themindnation.s3.ap-southeast-1.amazonaws.com/assets/';
  var MB = S3 + 'member-profile/microbreaks/';
  var BRAIN = 'images/chat-bubble/chat-brain-icon.png';
  var AVATAR = 'https://themindnation.s3.ap-southeast-1.amazonaws.com/assets/member-booking/profile+picture.png';
  var embedded = window.self !== window.top || new URLSearchParams(location.search).has('embed');

  var MICROBREAKS = [
    { id: 1, name: 'Water Break', setup: MB + 'Water%20Break.png', icon: MB + 'actions/water-break-icon.png', visual: MB + 'actions/water-break-visual.png', desc: 'Hey team, remember to stay hydrated!' },
    { id: 2, name: 'Stretch', setup: MB + 'Stretch.png', icon: MB + 'actions/stretch-icon.png', visual: MB + 'actions/stretch-visual.png', desc: 'Hey team, time for a quick stretch!' },
    { id: 3, name: 'Eye Break', setup: MB + 'Eye%20Break.png', icon: MB + 'actions/eye-break-icon.png', visual: MB + 'actions/eye-break-visual.png', desc: 'Hey team, relax your eyes a bit!' },
    { id: 4, name: 'Breath Break', setup: MB + 'Breath%20Break.png', icon: MB + 'actions/breath-work-icon.png', visual: MB + 'actions/breath-work-visual.png', desc: "Hey team, let's do a breathing exercise!" },
    { id: 5, name: 'Lunch', setup: MB + 'Lunch.png', icon: MB + 'actions/lunch-icon.png', visual: MB + 'actions/lunch-visual.png', desc: 'Hey team, time to eat your lunch!' },
    { id: 6, name: 'Energy Levels', setup: MB + 'Energy%20Level.png', icon: MB + 'actions/energy-levels-icon.png', visual: MB + 'actions/energy-levels-visual.png', desc: 'Hey team, what is your current energy level?' }
  ];
  var FREQUENCIES = [
    { hours: 4, label: 'Every 4 hours' },
    { hours: 8, label: 'Every 8 hours' },
    { hours: 12, label: 'Twice a day' },
    { hours: 24, label: 'Once a day' }
  ];
  var MAX_MICROBREAKS = 3;

  var EXPERTS = [
    { key: 'PSYCHOLOGIST', label: 'Psychologist', img: S3 + 'member-dashboard/experts/psychologist-new.png', provider: 'Dr. Sam Reyes, RPsy', title: 'Clinical Psychologist' },
    { key: 'WELLBEING_COACH', label: 'WellBeing Coach©', img: S3 + 'member-dashboard/experts/wellbeing-coach-new.png', provider: 'Jamie Cruz', title: 'Certified WellBeing Coach' },
    { key: 'NUTRITIONIST', label: 'Nutritionist', img: S3 + 'member-dashboard/experts/nutritionist-new.png', provider: 'Ana Lim, RND', title: 'Registered Nutritionist-Dietitian' },
    { key: 'FINANCIAL_PLANNER', label: 'Financial Planner', img: S3 + 'member-dashboard/experts/financial-planner-new.png', provider: 'Paolo Santos, RFP', title: 'Registered Financial Planner' },
    { key: 'STRESS_SPECIALIST', label: 'Stress Specialist', img: S3 + 'member-dashboard/experts/stress-specialist.png', provider: 'Mika Torres', title: 'Stress Management Specialist' },
    { key: 'MOTIVATION_COACH', label: 'Motivation Coach', img: S3 + 'member-dashboard/experts/motivation-coach.png', provider: 'Lee Navarro', title: 'Motivation Coach' }
  ];
  var CONCERNS = ['Stress and burnout', 'Anxiety', 'Work-life balance', 'Relationships', 'Sleep problems', 'Self-esteem', 'Career growth', 'Grief and loss'];
  var PREFERENCES = ['No preference', 'Female', 'Male'];
  var SLOT_HOURS = [9, 10, 13, 14, 16, 18];
  var STEPS = ['Booking Information', 'Scheduling', 'Payment', 'Confirmation'];

  var state = {
    microbreaks: [],            // { mb, start: 'HH:MM', freq: hours, done: n, skipped: n }
    reminders: [],              // { id, mb, at: Date, status: 'pending'|'done'|'skipped' }
    unread: 0,
    nextReminder: 0,
    booking: null,
    sessions: []
  };

  // ---------- helpers ----------
  function h(tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    [].concat(children || []).forEach(function (c) {
      if (c == null || c === false) return;
      el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  }
  function icon(name) { return h('i', { class: 'fa ' + name, 'aria-hidden': 'true' }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(hhmm) {
    var p = hhmm.split(':'), hr = +p[0], ap = hr >= 12 ? 'PM' : 'AM';
    return pad(hr % 12 || 12) + ':' + p[1] + ' ' + ap;
  }
  function fmtHour(hr) { return (hr % 12 || 12) + ':00 ' + (hr >= 12 ? 'PM' : 'AM'); }
  function fmtStamp(d) {
    return d.toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  function fmtDate(d) {
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
  function freqLabel(hours) {
    for (var i = 0; i < FREQUENCIES.length; i++) if (FREQUENCIES[i].hours === +hours) return FREQUENCIES[i].label;
    return '';
  }
  function sameDay(a, b) { return a.toDateString() === b.toDateString(); }
  var timezone = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return 'Local time'; } })();

  var toastTimer;
  function toast(msg) {
    var t = document.querySelector('.mnd-toast');
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2800);
  }

  // ---------- modal shell ----------
  function modal(id, size) {
    var body = h('div', { class: 'mnd-modal-body' });
    var dialog = h('div', { class: 'mnd-modal-dialog' + (size ? ' is-' + size : ''), role: 'dialog', 'aria-modal': 'true' }, [
      h('button', { class: 'mnd-modal-close', type: 'button', 'aria-label': 'Close', html: '&times;', onclick: function () { close(); } }),
      body
    ]);
    var root = h('div', { class: 'mnd-modal mnd-root', id: id, onclick: function (e) { if (e.target === root) close(); } }, dialog);
    document.body.appendChild(root);
    function open() { root.classList.add('is-open'); document.documentElement.style.overflow = 'hidden'; }
    function close() {
      root.classList.remove('is-open');
      if (!document.querySelector('.mnd-modal.is-open')) document.documentElement.style.overflow = '';
    }
    return { root: root, body: body, open: open, close: close, set: function (nodes) { body.innerHTML = ''; [].concat(nodes).forEach(function (n) { if (n) body.appendChild(n); }); dialog.scrollTop = 0; } };
  }

  // =====================================================================
  // Microbreaks
  // =====================================================================
  var mbBox, mbContent, mbBadge, mbNowBtn;
  var wizard = modal('mndMicrobreakSetup');
  var actionModal = modal('mndMicrobreakAction', 'sm');
  var statsModal = modal('mndMicrobreakStats');

  function buildBubble() {
    mbBadge = h('span', { class: 'mnd-mb-badge' });
    mbContent = h('div', { class: 'mnd-mb-content' });
    mbNowBtn = h('button', { type: 'button', text: 'Send a reminder now (demo)', onclick: pushReminder });
    mbBox = h('div', { class: 'mnd-mb-box', role: 'dialog', 'aria-label': 'Microbreaks' }, [
      h('div', { class: 'mnd-mb-head' }, [
        h('button', { class: 'mnd-icon-btn mnd-mb-stats', type: 'button', title: 'My microbreaks', onclick: openStats }, icon('fa-chart-bar')),
        h('h5', { text: 'MICROBREAKS' }),
        h('button', { class: 'mnd-icon-btn mnd-mb-hide', type: 'button', title: 'Minimize', onclick: function () { toggleBox(false); } }, icon('fa-minus'))
      ]),
      mbContent,
      h('div', { class: 'mnd-mb-foot' }, mbNowBtn)
    ]);
    var wrap = h('div', { class: 'mnd-mb mnd-root' }, [
      mbBox,
      h('button', { class: 'mnd-mb-open', type: 'button', title: 'Microbreaks', 'aria-label': 'Open Microbreaks', onclick: function () { toggleBox(); } }, [
        h('img', { src: MB + 'micro-break-icon.png', alt: '' }), mbBadge
      ])
    ]);
    document.body.appendChild(wrap);
    renderBox();
  }

  function toggleBox(force) {
    var open = force == null ? !mbBox.classList.contains('is-open') : force;
    mbBox.classList.toggle('is-open', open);
    if (open) { state.unread = 0; renderBadge(); }
  }
  function renderBadge() {
    mbBadge.textContent = state.unread;
    mbBadge.classList.toggle('is-on', state.unread > 0);
  }

  function bubbleItem(content, stamp) {
    return h('div', { class: 'mnd-mb-item' }, [
      stamp ? h('span', { class: 'mnd-mb-time', text: fmtStamp(stamp) }) : null,
      h('div', { class: 'mnd-mb-row' }, [
        h('div', { class: 'mnd-mb-avatar' }, h('img', { src: BRAIN, alt: '' })),
        h('div', { class: 'mnd-mb-set' }, content)
      ])
    ]);
  }

  function renderBox() {
    mbContent.innerHTML = '';
    mbNowBtn.disabled = state.microbreaks.length === 0;
    if (state.microbreaks.length === 0) {
      mbContent.appendChild(bubbleItem([
        h('div', { style: 'padding:0 8px' }, [
          h('h6', { text: 'Set up your Microbreaks' }),
          h('p', { text: 'Take care of yourself by setting up daily reminders.' })
        ]),
        h('div', { class: 'mnd-mb-grid' }, MICROBREAKS.map(function (m) { return h('img', { src: m.setup, alt: m.name }); })),
        h('div', { style: 'padding:0 8px' }, h('button', { class: 'mnd-mb-btn is-start', type: 'button', text: 'START', onclick: openWizard }))
      ]));
      return;
    }
    if (state.reminders.length === 0) {
      mbContent.appendChild(bubbleItem([
        h('div', { style: 'padding:0 8px 8px' }, [
          h('h6', { text: 'Microbreaks coming up!' }),
          h('p', { text: 'Your Microbreaks are all set and will appear here. Stay tuned!' }),
          h('img', { class: 'mnd-mb-visual', src: MB + 'microbreaks+coming+up.png', alt: '' })
        ])
      ]));
      return;
    }
    state.reminders.forEach(function (r) {
      var label = r.status === 'pending' ? 'START' : r.status === 'done' ? 'DONE' : 'SKIPPED';
      mbContent.appendChild(bubbleItem([
        h('div', { class: 'mnd-mb-head-row' }, [
          h('img', { src: r.mb.icon, alt: '' }),
          h('div', null, [h('h6', { text: r.mb.name }), h('p', { text: r.mb.desc })])
        ]),
        h('div', { style: 'padding:0 8px' }, [
          h('img', { class: 'mnd-mb-visual', src: r.mb.visual, alt: '' }),
          h('button', {
            class: 'mnd-mb-btn' + (r.status === 'pending' ? ' is-start' : r.status === 'done' ? ' is-done' : ' is-skipped'),
            type: 'button', text: label,
            onclick: r.status === 'pending' ? function () { openAction(r); } : null
          })
        ])
      ], r.at));
    });
    mbContent.scrollTop = mbContent.scrollHeight;
  }

  function pushReminder() {
    if (!state.microbreaks.length) return;
    var item = state.microbreaks[state.nextReminder % state.microbreaks.length];
    state.nextReminder++;
    state.reminders.push({ id: Date.now(), mb: item.mb, at: new Date(), status: 'pending' });
    if (!mbBox.classList.contains('is-open')) { state.unread++; renderBadge(); }
    renderBox();
    toggleBox(true);
  }

  function openAction(reminder) {
    function act(status) {
      reminder.status = status;
      var entry = state.microbreaks.find(function (m) { return m.mb.id === reminder.mb.id; });
      if (entry) entry[status]++;
      actionModal.close();
      renderBox();
      toast(status === 'done' ? reminder.mb.name + ' logged. Nice work!' : reminder.mb.name + ' skipped.');
    }
    actionModal.set([
      h('div', { class: 'mnd-action-head' }, [h('img', { src: reminder.mb.icon, alt: '' }), h('h4', { text: reminder.mb.name })]),
      h('img', { class: 'mnd-action-media', src: reminder.mb.visual, alt: '' }),
      h('div', { class: 'mnd-modal-foot' }, [
        h('button', { class: 'mnd-btn', type: 'button', text: 'SKIP', onclick: function () { act('skipped'); } }),
        h('button', { class: 'mnd-btn mnd-btn-green', type: 'button', text: 'DONE', onclick: function () { act('done'); } })
      ])
    ]);
    actionModal.open();
  }

  // ---- setup wizard (select -> timing -> confirm) ----
  function openWizard() {
    var draft = state.microbreaks.map(function (m) { return { mb: m.mb, start: m.start, freq: m.freq }; });
    var step = 1;

    function defaultStart(i) {
      var d = new Date();
      return pad((d.getHours() + 1 + i) % 24) + ':00';
    }

    function render() {
      var nodes = [h('h4', { class: 'mnd-modal-title', text: 'Microbreaks' })];
      if (step === 1) {
        nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'Select Your Microbreak/s' }));
        nodes.push(h('div', { class: 'mnd-mb-pick' }, MICROBREAKS.map(function (m) {
          var on = draft.some(function (d) { return d.mb.id === m.id; });
          return h('button', {
            type: 'button', class: on ? 'is-selected' : '', 'aria-pressed': on ? 'true' : 'false',
            onclick: function () {
              var idx = draft.findIndex(function (d) { return d.mb.id === m.id; });
              if (idx >= 0) draft.splice(idx, 1);
              else if (draft.length >= MAX_MICROBREAKS) { toast('You can pick up to ' + MAX_MICROBREAKS + ' microbreaks.'); return; }
              else draft.push({ mb: m, start: defaultStart(draft.length), freq: 4 });
              render();
            }
          }, [h('img', { src: m.setup, alt: '' }), h('span', { text: m.name })]);
        })));
        nodes.push(h('p', { class: 'mnd-mb-hint', text: draft.length + ' of ' + MAX_MICROBREAKS + ' selected' }));
      } else if (step === 2) {
        nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'Select Microbreak/s Timing' }));
        nodes.push(h('table', { class: 'mnd-table' }, [
          h('thead', null, h('tr', null, [h('th'), h('th', { text: 'Microbreak' }), h('th', { text: 'Starting time' }), h('th', { text: 'Daily frequency' })])),
          h('tbody', null, draft.map(function (d) {
            return h('tr', null, [
              h('td', null, h('img', { src: d.mb.setup, alt: '' })),
              h('td', { class: 'mnd-name', text: d.mb.name }),
              h('td', null, h('input', { class: 'mnd-input', type: 'time', value: d.start, 'aria-label': d.mb.name + ' starting time', oninput: function (e) { d.start = e.target.value || d.start; } })),
              h('td', null, (function () {
                var sel = h('select', { class: 'mnd-select', 'aria-label': d.mb.name + ' daily frequency', onchange: function (e) { d.freq = +e.target.value; } },
                  FREQUENCIES.map(function (f) { return h('option', { value: f.hours, text: f.label }); }));
                sel.value = d.freq;
                return sel;
              })())
            ]);
          }))
        ]));
      } else {
        nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'Microbreak/s Confirmation' }));
        nodes.push(h('div', { class: 'mnd-confirm-grid' }, draft.map(function (d) {
          return h('div', null, [
            h('img', { src: d.mb.setup, alt: '' }),
            h('h6', { text: d.mb.name }),
            h('p', { text: 'Starts at ' + fmtTime(d.start) + ' | ' + freqLabel(d.freq) })
          ]);
        })));
        nodes.push(h('h3', { text: 'READY TO GO?', style: 'font-weight:600;font-size:1.5rem;margin:0' }));
      }

      var foot = h('div', { class: 'mnd-modal-foot' });
      if (step > 1) foot.appendChild(h('button', { class: 'mnd-btn', type: 'button', text: 'Back', onclick: function () { step--; render(); } }));
      if (step < 3) foot.appendChild(h('button', { class: 'mnd-btn mnd-btn-purple', type: 'button', text: 'Next', disabled: draft.length === 0, onclick: function () { step++; render(); } }));
      else foot.appendChild(h('button', { class: 'mnd-btn mnd-btn-green', type: 'button', text: 'Start microbreaks', onclick: save }));
      nodes.push(foot);
      wizard.set(nodes);
    }

    function save() {
      var previous = {};
      state.microbreaks.forEach(function (m) { previous[m.mb.id] = m; });
      state.microbreaks = draft.map(function (d) {
        var old = previous[d.mb.id];
        return { mb: d.mb, start: d.start, freq: d.freq, done: old ? old.done : 0, skipped: old ? old.skipped : 0 };
      });
      state.nextReminder = 0;
      wizard.close();
      statsModal.close();
      renderBox();
      toggleBox(true);
      toast('Microbreaks set. Your first reminder arrives in a few seconds.');
      setTimeout(pushReminder, 4000);
    }

    render();
    wizard.open();
  }

  // ---- "My microbreaks" stats (profile > Microbreaks tab) ----
  function openStats() {
    if (!state.microbreaks.length) {
      statsModal.set([
        h('h4', { class: 'mnd-modal-title', text: 'MICROBREAKS', style: 'color:#000' }),
        h('h5', { text: 'CURRENTLY NO ONGOING MICROBREAKS', style: 'margin:22px 0 10px;font-weight:400;font-size:1.05rem' }),
        h('div', { class: 'mnd-mb-grid', style: 'grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:14px' },
          MICROBREAKS.map(function (m) { return h('img', { src: m.setup, alt: m.name }); })),
        h('div', { class: 'mnd-modal-foot' }, h('button', { class: 'mnd-btn mnd-btn-purple', type: 'button', text: 'Start', onclick: function () { statsModal.close(); openWizard(); } }))
      ]);
    } else {
      statsModal.set([
        h('h4', { class: 'mnd-modal-title', text: 'MICROBREAKS', style: 'color:#000' }),
        h('p', { class: 'mnd-small', text: 'Past week' }),
        h('div', { class: 'mnd-confirm-grid', style: 'margin-top:16px' }, state.microbreaks.map(function (m) {
          return h('div', null, [
            h('img', { src: m.mb.setup, alt: '' }),
            h('h6', { text: m.mb.name }),
            h('p', { text: 'Starts at ' + fmtTime(m.start) + ' | ' + freqLabel(m.freq) }),
            h('span', { class: 'mnd-count', text: m.done + (m.done === 1 ? ' time' : ' times') })
          ]);
        })),
        h('div', { class: 'mnd-modal-foot' }, h('button', { class: 'mnd-btn mnd-btn-purple', type: 'button', text: 'Edit microbreaks', onclick: function () { statsModal.close(); openWizard(); } }))
      ]);
    }
    statsModal.open();
  }

  // =====================================================================
  // Web conference booking
  // =====================================================================
  var booking = modal('mndBooking', 'xl');

  function stepper(active) {
    return h('div', { class: 'mnd-steps', 'aria-label': 'Booking progress' }, STEPS.map(function (s, i) {
      return h('div', { class: 'mnd-step' + (i < active ? ' is-done' : i === active ? ' is-active' : '') , text: s });
    }));
  }

  function slotsFor(date) {
    var day = date.getDay();
    if (day === 0 || day === 6) return [];
    var seed = date.getDate() + date.getMonth() * 31;
    return SLOT_HOURS.filter(function (hr, i) { return (seed + i * 3) % 4 !== 0; });
  }

  function openBooking(start) {
    if (!state.booking || start) state.booking = { step: start || (state.sessions.length ? 'sessions' : 'experts'), concerns: [], pref: PREFERENCES[0], date: null, hour: null, consent: false, viewMonth: null };
    renderBooking();
    booking.open();
  }

  function renderBooking() {
    var b = state.booking;
    var nodes = [];
    var go = function (step) { b.step = step; renderBooking(); };

    if (b.step === 'experts') {
      nodes.push(h('div', { class: 'mnd-booking-title' }, [h('img', { src: S3 + 'member-dashboard/book-2-icon.png', alt: '' }), h('h3', { text: 'Booking' })]));
      nodes.push(h('div', { class: 'mnd-h-blue', text: 'Talk to an Expert' }));
      nodes.push(h('div', { class: 'mnd-experts' }, EXPERTS.map(function (e) {
        return h('button', { class: 'mnd-expert', type: 'button', onclick: function () { b.expert = e; b.concerns = []; go('concerns'); } }, [
          h('img', { src: e.img, alt: '' }), h('span', { text: e.label })
        ]);
      })));
      nodes.push(h('div', { class: 'mnd-about' }, [
        icon('fa-info-circle'),
        h('span', { text: 'MindNation connects users with trusted experts to provide its services. Experts and schedules in this demo are sample data.' })
      ]));
      if (state.sessions.length) nodes.push(h('div', { class: 'mnd-modal-foot' }, h('button', { class: 'mnd-link', type: 'button', text: 'View upcoming sessions', onclick: function () { go('sessions'); } })));
    }

    else if (b.step === 'concerns') {
      nodes.push(stepper(0));
      nodes.push(h('img', { class: 'mnd-illus', src: S3 + 'member-booking/concemrs.png', alt: '' }));
      nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'What specific concerns would you like to address?' }));
      nodes.push(h('div', { class: 'mnd-chips' }, CONCERNS.map(function (c) {
        var on = b.concerns.indexOf(c) >= 0;
        return h('label', { class: 'mnd-chip' + (on ? ' is-on' : '') }, [
          h('input', { type: 'checkbox', checked: on, onchange: function () {
            var i = b.concerns.indexOf(c);
            if (i >= 0) b.concerns.splice(i, 1); else b.concerns.push(c);
            renderBooking();
          } }),
          c
        ]);
      })));
      nodes.push(h('div', { class: 'mnd-note' }, [icon('fa-lightbulb'), h('span', { text: 'Choose the topics that relate to your current challenges.' })]));
      nodes.push(h('div', { class: 'mnd-modal-foot' }, [
        h('button', { class: 'mnd-btn', type: 'button', text: 'Back', onclick: function () { go('experts'); } }),
        h('button', { class: 'mnd-btn mnd-btn-teal', type: 'button', text: 'Next', disabled: !b.concerns.length, onclick: function () { go('preference'); } })
      ]));
    }

    else if (b.step === 'preference') {
      nodes.push(stepper(0));
      nodes.push(h('img', { class: 'mnd-illus', style: 'height:180px', src: S3 + 'member-booking/booking+preference.png', alt: '' }));
      nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'Is there any specific preference for your expert?' }));
      var sel = h('select', { class: 'mnd-select', style: 'max-width:300px;margin:0 auto;display:block', 'aria-label': 'Expert preference', onchange: function (e) { b.pref = e.target.value; } },
        PREFERENCES.map(function (p) { return h('option', { value: p, text: p }); }));
      sel.value = b.pref;
      nodes.push(sel);
      nodes.push(h('div', { class: 'mnd-modal-foot' }, [
        h('button', { class: 'mnd-btn', type: 'button', text: 'Back', onclick: function () { go('concerns'); } }),
        h('button', { class: 'mnd-btn mnd-btn-teal', type: 'button', text: 'Next', onclick: function () { go('schedule'); } })
      ]));
    }

    else if (b.step === 'schedule') {
      nodes.push(stepper(1));
      nodes.push(h('h4', { class: 'mnd-modal-sub', text: 'Choose your ideal schedule' }));
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var last = new Date(today); last.setDate(last.getDate() + 30);
      if (!b.viewMonth) b.viewMonth = new Date(today.getFullYear(), today.getMonth(), 1);
      var vm = b.viewMonth;
      var monthLabel = vm.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      var canPrev = vm > new Date(today.getFullYear(), today.getMonth(), 1);
      var canNext = new Date(vm.getFullYear(), vm.getMonth() + 1, 1) <= last;

      var cal = h('div', { class: 'mnd-cal' }, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return h('div', { class: 'dow', text: d }); }));
      for (var i = 0; i < vm.getDay(); i++) cal.appendChild(h('span'));
      var days = new Date(vm.getFullYear(), vm.getMonth() + 1, 0).getDate();
      for (var dnum = 1; dnum <= days; dnum++) {
        (function (date) {
          var inRange = date > today && date <= last;
          var has = inRange && slotsFor(date).length > 0;
          var selected = b.date && sameDay(b.date, date);
          cal.appendChild(h('button', {
            type: 'button', text: String(date.getDate()), disabled: !has,
            class: (has ? 'has-slots' : '') + (selected ? ' is-selected' : ''),
            'aria-label': fmtDate(date),
            onclick: function () { b.date = date; b.hour = null; renderBooking(); }
          }));
        })(new Date(vm.getFullYear(), vm.getMonth(), dnum));
      }

      var slots = b.date ? slotsFor(b.date) : [];
      var right = h('div', null, [
        h('span', { class: 'mnd-label', text: 'Timezone' }),
        h('div', { text: timezone, style: 'margin-bottom:14px;font-weight:600' }),
        h('span', { class: 'mnd-label', text: 'Time Slot' }),
        b.date
          ? h('div', { class: 'mnd-slots' }, slots.map(function (hr) {
              return h('button', { type: 'button', class: b.hour === hr ? 'is-selected' : '', text: fmtHour(hr) + ' - ' + fmtHour(hr + 1), onclick: function () { b.hour = hr; renderBooking(); } });
            }))
          : h('p', { class: 'mnd-small', text: 'Pick a highlighted date to see open slots.' })
      ]);

      nodes.push(h('div', { class: 'mnd-sched' }, [
        h('div', null, [
          h('div', { class: 'mnd-cal-head' }, [
            h('button', { class: 'mnd-icon-btn', type: 'button', disabled: !canPrev, 'aria-label': 'Previous month', onclick: function () { b.viewMonth = new Date(vm.getFullYear(), vm.getMonth() - 1, 1); renderBooking(); } }, icon('fa-chevron-left')),
            h('span', { text: monthLabel }),
            h('button', { class: 'mnd-icon-btn', type: 'button', disabled: !canNext, 'aria-label': 'Next month', onclick: function () { b.viewMonth = new Date(vm.getFullYear(), vm.getMonth() + 1, 1); renderBooking(); } }, icon('fa-chevron-right'))
          ]),
          cal
        ]),
        right
      ]));

      if (b.date && b.hour != null) {
        nodes.push(h('div', { class: 'mnd-summary', style: 'text-align:left' }, [
          h('div', { text: 'Confirm your appointment', style: 'font-weight:600;margin-bottom:8px' }),
          h('dl', { style: 'margin:0' }, [
            h('dt', { text: 'Expert' }), h('dd', { text: b.expert.provider + ' · ' + b.expert.title }),
            h('dt', { text: 'Schedule' }), h('dd', { text: fmtDate(b.date) + ', ' + fmtHour(b.hour) + ' - ' + fmtHour(b.hour + 1) }),
            h('dt', { text: 'Payment' }), h('dd', { text: 'Covered by your company plan' })
          ]),
          h('p', { class: 'mnd-small', style: 'margin:0', text: 'Cancellation is allowed only up to 12 hours before your scheduled appointment.' }),
          h('label', { class: 'mnd-consent' }, [
            h('input', { type: 'checkbox', checked: b.consent, onchange: function (e) { b.consent = e.target.checked; renderBooking(); } }),
            h('span', { text: 'I read and accept the Informed Consent and Privacy Policy.*' })
          ])
        ]));
      }

      nodes.push(h('div', { class: 'mnd-modal-foot' }, [
        h('button', { class: 'mnd-btn', type: 'button', text: 'Back', onclick: function () { go('preference'); } }),
        h('button', { class: 'mnd-btn mnd-btn-teal', type: 'button', text: 'Confirm', disabled: !(b.date && b.hour != null && b.consent), onclick: confirmBooking })
      ]));
    }

    else if (b.step === 'complete') {
      var s = b.session;
      nodes.push(stepper(4));
      nodes.push(h('h4', { class: 'mnd-modal-title', text: "You're booked!", style: 'color:var(--mnd-teal)' }));
      nodes.push(h('p', { class: 'mnd-modal-sub', text: 'Confirmed Schedule' }));
      nodes.push(h('div', { class: 'mnd-confirmed' }, [fmtDate(s.when) + ', ' + fmtHour(s.when.getHours()) + ' - ' + fmtHour(s.when.getHours() + 1), h('small', { text: timezone + ' · Video session' })]));
      nodes.push(h('p', { class: 'mnd-modal-sub', text: 'Your Care Provider', style: 'margin-bottom:10px' }));
      nodes.push(h('div', { class: 'mnd-provider' }, [
        h('img', { src: AVATAR, alt: '' }),
        h('div', null, [h('h5', { text: s.provider }), h('p', { text: s.title }), h('p', { text: 'Concerns: ' + s.concerns.join(', ') })])
      ]));
      nodes.push(h('p', { class: 'mnd-small', text: 'Cancellation is allowed only up to 12 hours before your scheduled appointment.' }));
      nodes.push(h('div', { class: 'mnd-modal-foot' }, [
        h('button', { class: 'mnd-btn mnd-btn-teal', type: 'button', text: 'View upcoming sessions', onclick: function () { go('sessions'); } })
      ]));
    }

    else if (b.step === 'sessions') {
      nodes.push(h('div', { class: 'mnd-booking-title' }, [h('img', { src: S3 + 'member-dashboard/book-2-icon.png', alt: '' }), h('h3', { text: 'Booking' })]));
      nodes.push(h('div', { class: 'mnd-h-blue', text: 'Upcoming Sessions', style: 'max-width:620px;margin:14px auto 6px' }));
      if (!state.sessions.length) nodes.push(h('p', { class: 'mnd-small', text: 'No sessions yet.' }));
      state.sessions.slice().reverse().forEach(function (s) {
        nodes.push(h('div', { class: 'mnd-session' }, [
          h('img', { src: AVATAR, alt: '' }),
          h('div', null, [
            h('h5', null, [s.provider, h('span', { class: 'mnd-badge', style: s.status === 'Completed' ? '' : 'background:#808080', text: s.status })]),
            h('p', { text: s.title }),
            h('p', { text: fmtDate(s.when) + ', ' + fmtHour(s.when.getHours()) })
          ]),
          s.status === 'Booked'
            ? h('button', { class: 'mnd-btn mnd-btn-teal', type: 'button', onclick: function () { joinCall(s); } }, [icon('fa-video'), 'Join session'])
            : null
        ]));
      });
      nodes.push(h('p', { class: 'mnd-small', text: 'Demo: Join is enabled right away so you can try the video room. Live sessions open at the scheduled time.' }));
      nodes.push(h('div', { class: 'mnd-modal-foot' }, h('button', { class: 'mnd-btn', type: 'button', text: 'Book another session', onclick: function () { openBooking('experts'); } })));
    }

    booking.set(nodes);
  }

  function confirmBooking() {
    var b = state.booking;
    var when = new Date(b.date); when.setHours(b.hour, 0, 0, 0);
    var s = { id: Date.now(), provider: b.expert.provider, title: b.expert.title, concerns: b.concerns.slice(), when: when, status: 'Booked' };
    state.sessions.push(s);
    b.session = s;
    b.step = 'complete';
    renderBooking();
  }

  // ---------- video room (Agora-style session mock) ----------
  var call = { root: null, stream: null, timer: null, speakTimer: null, seconds: 0 };

  function joinCall(session) {
    booking.close();
    var statusDot = h('span', { class: 'mnd-dot' });
    var statusText = h('span', { text: 'Waiting for ' + session.provider + ' to join…' });
    var clock = h('span', { text: '00:00' });
    var remoteImg = h('img', { src: AVATAR, alt: '' });
    var remoteSub = h('p', { text: 'Connecting…' });
    var video = h('video', { autoplay: true, playsinline: true, muted: true });
    var self = h('div', { class: 'mnd-self' }, [video, h('div', { class: 'mnd-initials', text: 'You' }), h('span', { class: 'mnd-self-label', text: 'You' })]);
    var micBtn = h('button', { type: 'button', title: 'Mute', 'aria-label': 'Mute microphone' }, icon('fa-microphone'));
    var camBtn = h('button', { type: 'button', class: 'is-off', title: 'Turn on camera', 'aria-label': 'Turn on camera' }, icon('fa-video-slash'));
    var endBtn = h('button', { type: 'button', class: 'mnd-end', title: 'Leave session', 'aria-label': 'Leave session' }, icon('fa-phone-slash'));

    micBtn.addEventListener('click', function () {
      var off = micBtn.classList.toggle('is-off');
      micBtn.innerHTML = '';
      micBtn.appendChild(icon(off ? 'fa-microphone-slash' : 'fa-microphone'));
    });
    camBtn.addEventListener('click', function () {
      if (call.stream) { stopCamera(); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Camera preview is not available in this browser.'); return; }
      navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then(function (stream) {
        call.stream = stream;
        video.srcObject = stream;
        self.classList.add('has-video');
        camBtn.classList.remove('is-off');
        camBtn.innerHTML = ''; camBtn.appendChild(icon('fa-video'));
      }).catch(function () { toast('Camera permission was not granted. The demo works without it.'); });
    });
    function stopCamera() {
      if (call.stream) call.stream.getTracks().forEach(function (t) { t.stop(); });
      call.stream = null;
      video.srcObject = null;
      self.classList.remove('has-video');
      camBtn.classList.add('is-off');
      camBtn.innerHTML = ''; camBtn.appendChild(icon('fa-video-slash'));
    }
    endBtn.addEventListener('click', function () {
      stopCamera();
      clearInterval(call.timer); clearInterval(call.speakTimer); clearTimeout(call.connectTimer);
      var mins = call.seconds;
      call.root.remove(); call.root = null;
      document.documentElement.style.overflow = '';
      if (mins > 0) session.status = 'Completed';
      state.booking.step = 'sessions';
      renderBooking();
      booking.open();
      toast(mins > 0 ? 'Session ended after ' + clock.textContent + '.' : 'You left the waiting room.');
    });

    call.seconds = 0;
    call.root = h('div', { class: 'mnd-call mnd-root is-open', role: 'dialog', 'aria-label': 'Video session' }, [
      h('div', { class: 'mnd-call-top' }, [
        h('div', null, [h('strong', { text: 'MindNation Session' }), ' · ' + session.title]),
        h('div', { class: 'mnd-call-status' }, [statusDot, statusText, ' · ', clock])
      ]),
      h('div', { class: 'mnd-call-stage' }, [
        h('div', { class: 'mnd-remote' }, [remoteImg, h('h4', { text: session.provider }), remoteSub]),
        self
      ]),
      h('div', { class: 'mnd-call-bar' }, [micBtn, camBtn, endBtn]),
      h('div', { class: 'mnd-call-note', text: 'UI demo of the web conference room. The camera preview stays in your browser and nothing is sent anywhere.' })
    ]);
    document.body.appendChild(call.root);
    document.documentElement.style.overflow = 'hidden';

    call.connectTimer = setTimeout(function () {
      statusDot.classList.add('is-live');
      statusText.textContent = 'Connected';
      remoteSub.textContent = session.title;
      call.timer = setInterval(function () {
        call.seconds++;
        clock.textContent = pad(Math.floor(call.seconds / 60)) + ':' + pad(call.seconds % 60);
      }, 1000);
      call.speakTimer = setInterval(function () { remoteImg.classList.toggle('mnd-speaking'); }, 1400);
    }, 2500);
  }

  // =====================================================================
  // Dock + page wiring
  // =====================================================================
  function buildDock() {
    var dock = h('div', { class: 'mnd-dock mnd-root', role: 'region', 'aria-label': 'Member tools demo' });
    var toggle = h('button', { class: 'mnd-dock-toggle', type: 'button', 'aria-label': 'Collapse', onclick: function () {
      var c = dock.classList.toggle('is-collapsed');
      toggle.innerHTML = ''; toggle.appendChild(icon(c ? 'fa-chevron-up' : 'fa-chevron-down'));
    } }, icon('fa-chevron-down'));
    dock.appendChild(h('div', { class: 'mnd-dock-head' }, [h('span', null, ['Member tools ', h('small', { text: '· UI demo' })]), toggle]));
    dock.appendChild(h('div', { class: 'mnd-dock-body' }, [
      h('p', { text: 'Features from the logged-in member app, running on sample data.' }),
      h('button', { class: 'mnd-dock-btn', type: 'button', onclick: function () { toggleBox(true); if (!state.microbreaks.length) openWizard(); } }, [icon('fa-mug-hot'), 'Microbreaks']),
      h('button', { class: 'mnd-dock-btn', type: 'button', onclick: function () { openBooking(); } }, [icon('fa-video'), 'Book & join a video session']),
      embedded ? null : h('a', { class: 'mnd-dock-back', href: '/#work', text: '← Back to portfolio' })
    ]));
    document.body.appendChild(dock);

    // Start open so visitors notice the tools, then tuck away on first scroll so it doesn't cover the page.
    function collapseOnScroll() {
      if (window.scrollY < 300) return;
      window.removeEventListener('scroll', collapseOnScroll);
      if (!dock.classList.contains('is-collapsed')) toggle.click();
    }
    window.addEventListener('scroll', collapseOnScroll, { passive: true });
    return dock;
  }

  function wirePage(dock) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      if (a.hasAttribute('data-demo-login')) {
        e.preventDefault();
        dock.classList.remove('is-collapsed');
        toast('This is the member area of the demo. Try Microbreaks or book a session.');
        openBooking();
      } else if (a.hasAttribute('data-demo-off')) {
        e.preventDefault();
        toast('This demo includes the homepage only.');
      } else if (a.getAttribute('name') === 'locale') {
        e.preventDefault();
        e.stopImmediatePropagation();
        toast('Language switching is disabled in this demo.');
      }
    }, true);

    document.addEventListener('submit', function (e) {
      if (e.target.closest('.mnd-root')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      toast('This is a static UI demo. Form submissions are disabled.');
    }, true);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = document.querySelectorAll('.mnd-modal.is-open');
      if (open.length) { open[open.length - 1].querySelector('.mnd-modal-close').click(); return; }
      if (mbBox.classList.contains('is-open')) toggleBox(false);
    });
  }

  document.body.appendChild(h('div', { class: 'mnd-toast', role: 'status', 'aria-live': 'polite' }));
  buildBubble();
  wirePage(buildDock());

  // Deep links: ?open=microbreaks or ?open=booking opens that tool on load (used for the portfolio screenshots).
  var openParam = new URLSearchParams(location.search).get('open');
  if (openParam === 'microbreaks') toggleBox(true);
  else if (openParam === 'booking') openBooking();
})();
