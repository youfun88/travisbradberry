// Footer year
(function () {
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();

// ---------- Mobile menu ----------
(function () {
  const nav = document.getElementById('top');
  const toggle = nav && nav.querySelector('.nav-toggle');
  if (!nav || !toggle) return;

  function close() { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); }

  toggle.addEventListener('click', function () {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  // close when a link is tapped
  nav.querySelectorAll('.nav-links a').forEach(function (a) {
    a.addEventListener('click', close);
  });
  // close when tapping outside the nav
  document.addEventListener('click', function (e) {
    if (nav.classList.contains('open') && !nav.contains(e.target)) close();
  });
  // close on Escape and return focus to the toggle
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { close(); toggle.focus(); }
  });
})();

// ---------- Motion (progressive enhancement) ----------
// Everything is visible by default in CSS. JS only hides content that is still
// below the fold, then reveals it on scroll, so no-JS readers and crawlers see
// the full page. Nothing moves when the reader asks for reduced motion.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nav = document.getElementById('top');

  // Nav: show its backdrop once the page has scrolled
  var progress = null, article = document.getElementById('article');
  if (article && document.querySelector('.article-body')) {
    progress = document.createElement('div');
    progress.className = 'read-progress';
    progress.setAttribute('aria-hidden', 'true');
    document.body.appendChild(progress);
  }
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    if (nav) nav.classList.toggle('scrolled', y > 8);
    if (progress) {
      var r = article.getBoundingClientRect();
      var total = r.height - window.innerHeight * 0.6;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      progress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  if (reduce) return;

  // FAQ: let an answer fade out before its <details> closes
  document.querySelectorAll('.faq-item > summary').forEach(function (sum) {
    sum.addEventListener('click', function (e) {
      var d = sum.parentElement;
      if (!d.open || d.classList.contains('closing')) return;
      e.preventDefault();
      d.classList.add('closing');
      setTimeout(function () { d.open = false; d.classList.remove('closing'); }, 180);
    });
  });

  if (!('IntersectionObserver' in window)) return;

  // Scroll reveal: only for elements that start below the viewport
  var vh = window.innerHeight;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.remove('is-pending'); io.unobserve(e.target); }
    });
  }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('.reveal').forEach(function (el) {
    if (el.getBoundingClientRect().top < vh * 0.92) return;
    // stagger siblings that share a row (skills, features, facts, creds)
    var sibs = el.parentElement ? el.parentElement.querySelectorAll(':scope > .reveal') : [];
    var i = Array.prototype.indexOf.call(sibs, el);
    if (sibs.length > 1 && i > 0) el.style.transitionDelay = Math.min(i, 3) * 0.08 + 's';
    el.classList.add('is-pending');
    io.observe(el);
  });

  // Count-up on the Home stats strip (final text stays in the DOM for readers)
  var stats = document.querySelectorAll('.trust-item strong');
  if (stats.length) {
    var sio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        sio.unobserve(e.target);
        countUp(e.target);
      });
    }, { threshold: 0.6 });
    stats.forEach(function (el) {
      var m = el.textContent.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
      if (!m || el.textContent.charAt(0) === '#') return;
      el.dataset.final = el.textContent;
      sio.observe(el);
    });
  }
  function countUp(el) {
    var final = el.dataset.final;
    var m = final.match(/^(\D*)(\d+(?:\.\d+)?)(.*)$/);
    var target = parseFloat(m[2]), dec = (m[2].split('.')[1] || '').length;
    el.style.minWidth = el.getBoundingClientRect().width + 'px';
    el.innerHTML = '<span class="sr-only"></span><span aria-hidden="true"></span>';
    el.firstChild.textContent = final;
    var vis = el.lastChild, t0 = null, dur = 1400;
    function frame(t) {
      if (!t0) t0 = t;
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      vis.textContent = m[1] + (target * e).toFixed(dec) + m[3];
      if (k < 1) requestAnimationFrame(frame);
      else el.textContent = final;
    }
    requestAnimationFrame(frame);
  }
})();

// ---------- Subscribe forms ----------
// No backend: each form writes the signup directly into a Supabase table via
// its PostgREST API. The anon key is public by design — a Row-Level Security
// policy on the `subscribers` table allows INSERT only (no reads from the
// browser), so the list stays private. Works for every .subscribe-form on the
// page (hero + footer CTA).
//
// SETUP: replace the two placeholders below with the values from your Supabase
// project (Settings → API). The anon key is safe to commit to a public repo.
(function () {
  const SUPABASE_URL = 'https://eptdqgutovwymnmstrwt.supabase.co';
  // Publishable (client-side) key — safe to expose; the table's RLS allows INSERT only.
  const SUPABASE_ANON_KEY = 'sb_publishable_qNaE7sOLfsH4k23oXcruCA_1GsGcztv';

  const ENDPOINT = SUPABASE_URL + '/rest/v1/subscribers';

  function initForm(form) {
    const btn = form.querySelector('button[type="submit"]');
    const input = form.querySelector('input[type="email"]');
    const statusEl = form.querySelector('.form-status');
    const honey = form.querySelector('[name="_honey"]');

    function setStatus(msg, kind) {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = 'form-status' + (kind ? ' ' + kind : '');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      // honeypot — silently succeed for bots
      if (honey && honey.value) {
        setStatus('Thanks — you’re subscribed!', 'ok');
        return;
      }

      const email = (input ? input.value : '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        setStatus('Please enter a valid email address.', 'err');
        return;
      }

      if (btn) btn.disabled = true;
      setStatus('Subscribing…', null);

      fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
          Authorization: 'Bearer ' + SUPABASE_ANON_KEY,
          // don't echo the inserted row back — keeps the table read-protected
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ email: email, source: location.pathname }),
      })
        .then(function (r) {
          // 201 = stored. 409 = duplicate (already on the list) — treat as success.
          if (r.status === 201 || r.status === 409) {
            form.reset();
            setStatus('Thanks — you’re subscribed!', 'ok');
            return;
          }
          throw new Error('bad status ' + r.status);
        })
        .catch(function () {
          setStatus('Something went wrong. Please try again later.', 'err');
        })
        .finally(function () { if (btn) btn.disabled = false; });
    });
  }

  document.querySelectorAll('.subscribe-form').forEach(initForm);
})();
