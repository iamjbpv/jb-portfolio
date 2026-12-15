/* Static demo: small stand-ins for the Elementor scripts. Nothing typed is sent anywhere. */
(function () {
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var settings = function (el) { try { return JSON.parse(el.getAttribute('data-settings')) || {}; } catch (e) { return {}; } };

  // Phone menu: full width under the header, like the original "stretch" option.
  all('.elementor-menu-toggle').forEach(function (btn) {
    var nav = btn.parentElement.querySelector('nav.elementor-nav-menu--dropdown');
    var toggle = function () {
      var open = btn.classList.toggle('elementor-active');
      btn.setAttribute('aria-expanded', open);
      if (!nav) return;
      nav.setAttribute('aria-hidden', !open);
      nav.style.left = '0px';
      nav.style.width = document.documentElement.clientWidth + 'px';
      nav.style.left = -nav.getBoundingClientRect().left + 'px';
    };
    btn.addEventListener('click', toggle);
    btn.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  all('nav.elementor-nav-menu--dropdown .menu-item-has-children > a').forEach(function (a) {
    a.addEventListener('click', function () { a.parentElement.querySelector('.sub-menu').classList.toggle('open'); });
  });
  all('nav.elementor-nav-menu--dropdown a').forEach(function (a) { a.removeAttribute('tabindex'); });

  // Columns left empty by a logo that was never archived.
  all('.elementor-inner-column').forEach(function (c) {
    if (c.querySelector('.elementor-widget-image') && !c.querySelector('img') && !c.innerText.trim()) c.style.display = 'none';
  });

  // Testimonial slider and photo carousel.
  all('[data-widget_type^="slides."], [data-widget_type^="image-carousel."]').forEach(function (w) {
    var track = w.querySelector('.swiper, .swiper-container'), row = w.querySelector('.swiper-wrapper');
    if (!track || !row) return;
    var s = settings(w), n = row.children.length, i = 0, paused = false;
    var per = function () {
      if (w.getAttribute('data-widget_type').indexOf('slides.') === 0) return 1;
      var d = +s.slides_to_show || 3;
      return innerWidth < 768 ? +s.slides_to_show_mobile || 1 : innerWidth < 1025 ? +s.slides_to_show_tablet || Math.min(2, d) : d;
    };
    track.classList.add('demo-track');
    var dots = w.querySelector('.swiper-pagination'), max = function () { return Math.max(0, n - per()); };
    var show = function (k) {
      i = k < 0 ? max() : k > max() ? 0 : k;
      track.style.setProperty('--per', per());
      row.style.transform = 'translateX(' + -i * 100 / per() + '%)';
      if (dots) all('span', dots).forEach(function (d, j) { d.classList.toggle('swiper-pagination-bullet-active', j === i); });
    };
    if (dots) for (var k = 0; k <= max(); k++) (function (k) {
      var d = document.createElement('span'); d.className = 'swiper-pagination-bullet';
      d.addEventListener('click', function () { show(k); }); dots.appendChild(d);
    })(k);
    var on = function (sel, step) { var b = w.querySelector(sel); if (b) b.addEventListener('click', function () { paused = true; show(i + step); }); };
    on('.elementor-swiper-button-prev', -1); on('.elementor-swiper-button-next', 1);
    w.addEventListener('mouseenter', function () { paused = true; }); w.addEventListener('mouseleave', function () { paused = false; });
    addEventListener('resize', function () { show(Math.min(i, max())); });
    if (s.autoplay === 'yes' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      setInterval(function () { if (!paused) show(i + 1); }, +s.autoplay_speed || 5000);
    show(0);
  });

  // YouTube videos.
  all('[data-widget_type^="video."]').forEach(function (w) {
    var id = (/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/.exec(settings(w).youtube_url || '') || [])[1];
    var box = w.querySelector('.elementor-video') || w.querySelector('.elementor-wrapper');
    if (!id || !box) return;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + id; f.loading = 'lazy'; f.allowFullscreen = true;
    f.title = 'Video'; f.className = 'elementor-video-iframe'; f.style.cssText = 'width:100%;aspect-ratio:16/9;border:0';
    box.innerHTML = ''; box.appendChild(f);
  });

  // "Free guide" pop-up.
  var src = document.querySelector('[data-elementor-type="popup"]'), pop;
  if (src) {
    pop = document.createElement('div'); pop.id = 'demo-popup'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-modal', 'true'); pop.setAttribute('aria-label', 'Free guide');
    pop.innerHTML = '<div class="demo-box elementor-popup-modal"><button type="button" aria-label="Close">&times;</button></div>';
    pop.firstChild.appendChild(src); document.body.appendChild(pop); src.style.display = 'block';
    var close = function () { pop.classList.remove('open'); };
    pop.addEventListener('click', function (e) { if (e.target === pop || e.target.closest('.demo-box > button')) close(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a'); if (!a) return;
    if (a.hasAttribute('data-demo-popup') && pop) pop.classList.add('open');
    if (/^#/.test(a.getAttribute('href') || '') || !a.getAttribute('href')) e.preventDefault();
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var note = e.target.querySelector('.demo-note') || document.createElement('p');
    note.className = 'demo-note'; note.setAttribute('role', 'status'); note.textContent = 'This is a demo, so nothing was sent.';
    e.target.appendChild(note);
  }, true);

  if (self === top && !new URLSearchParams(location.search).has('embed')) {
    var b = document.createElement('a'); b.id = 'demo-badge'; b.href = '/#work'; b.innerHTML = 'Site demo &middot; Back to portfolio'; document.body.appendChild(b);
  }
})();
