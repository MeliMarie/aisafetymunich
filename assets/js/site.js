/* MAIS site behaviour. No dependencies. Everything here is an enhancement: the pages work without it.
   - header: border once the page scrolls, menu button below 960px
   - [data-tabs]: tabbed panels (events calendars)
   - [data-reveal]: fade in on scroll
   - #reg-form: validation and submit to Google Forms (see GOOGLE FORM SETUP below) */
(function () {
  'use strict';
  var doc = document;

  // ---------- Header ----------
  var header = doc.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    var toggle = header.querySelector('.nav-toggle');
    var nav = header.querySelector('.site-nav');
    if (toggle && nav) {
      var setOpen = function (open) {
        header.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      toggle.addEventListener('click', function () { setOpen(!header.classList.contains('is-open')); });
      nav.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
      doc.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && header.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
      });
      doc.addEventListener('click', function (e) {
        if (header.classList.contains('is-open') && !header.contains(e.target)) setOpen(false);
      });
    }
  }

  // ---------- Deep links ----------
  // Fonts, canvases and embeds can move the page after the browser jumped to the #section in the address.
  // Line it up once more when everything has loaded, then switch smooth scrolling on.
  var userMoved = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (type) {
    window.addEventListener(type, function () { userMoved = true; }, { once: true, passive: true });
  });
  window.addEventListener('load', function () {
    var target = null;
    try { target = doc.getElementById(decodeURIComponent(window.location.hash.slice(1))); } catch (err) { /* malformed hash */ }
    if (target && !userMoved) target.scrollIntoView();
    doc.documentElement.classList.add('is-ready');
  });

  // ---------- Tabs ----------
  // Markup: [data-tabs] > [role=tablist] > button[role=tab][aria-controls], and one [role=tabpanel] per tab.
  // Without JS every panel stays visible; with JS only the selected one shows.
  Array.prototype.forEach.call(doc.querySelectorAll('[data-tabs]'), function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;
    var list = root.querySelector('[role="tablist"]');
    if (list) list.hidden = false;
    function select(tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        var panel = doc.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    }
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
        if (next === null) return;
        e.preventDefault();
        select(tabs[(next + tabs.length) % tabs.length], true);
      });
    });
    select(tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0] || tabs[0], false);
  });

  // ---------- Reveal on scroll ----------
  var reveals = doc.querySelectorAll('[data-reveal]');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -40px 0px', threshold: 0 });
      Array.prototype.forEach.call(reveals, function (el) { io.observe(el); });
    } else {
      Array.prototype.forEach.call(reveals, function (el) { el.classList.add('is-visible'); });
    }
  }

  // ---------- Sub-menu (Learning page): mark the chapter in view ----------
  // Each link points at the start of a chapter. The current chapter is the last one whose start
  // has scrolled up past the bottom of the sub-menu; above the first chapter, none is marked.
  var subnav = doc.querySelector('.subnav');
  if (subnav) {
    var spyLinks = Array.prototype.slice.call(subnav.querySelectorAll('a[href^="#"]'));
    var spyTargets = spyLinks.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); });
    var spyQueued = false;
    var spy = function () {
      spyQueued = false;
      var line = subnav.getBoundingClientRect().bottom + 40;
      var current = -1;
      spyTargets.forEach(function (el, i) { if (el && el.getBoundingClientRect().top <= line) current = i; });
      spyLinks.forEach(function (a, i) {
        if (i === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    };
    window.addEventListener('scroll', function () {
      if (!spyQueued) { spyQueued = true; window.requestAnimationFrame(spy); }
    }, { passive: true });
    window.addEventListener('resize', spy);
    spy();
  }

  /* ------------------------------------------------------------------
     GOOGLE FORM SETUP
     The registration form on the home page submits straight into the Google
     Form "MAISSI Interest Form". Responses appear in Google Forms under
     Responses (and in the linked Sheet, if one is set up).

     If you edit the Google Form, keep the page in sync:
       - Renaming a question is fine.
       - Changing an answer option's text: update the matching value=""
         on the radio input in student-initiative/index.html, or the answer will
         be dropped. (The visible label can differ from the value.)
       - Adding or deleting a question gives it a new entry.NNN ID.
         Re-read the IDs from the form and update the name="entry.NNN"
         attributes.
     The Google Form must stay open to anyone (no sign-in required).
     ------------------------------------------------------------------ */
  var GOOGLE_FORM_ID = '1FAIpQLSfXAWkIQOBEfpHNDiyJ6zxERXJVehaeLAy81GYL1wIkpZ0W_Q';
  var GOOGLE_FORM_ENDPOINT = 'https://docs.google.com/forms/d/e/' + GOOGLE_FORM_ID + '/formResponse';
  var INTEREST_FIELD = 'entry.1621966894';

  var form = doc.getElementById('reg-form');
  if (!form) return;

  var status = doc.getElementById('reg-status');
  var submitBtn = form.querySelector('button[type="submit"]');
  var interestBoxes = form.querySelectorAll('input[name="' + INTEREST_FIELD + '"]');
  var fields = {
    name: doc.getElementById('reg-name'),
    degree: doc.getElementById('reg-degree'),
    email: doc.getElementById('reg-email'),
    why: doc.getElementById('reg-why'),
    consent: doc.getElementById('reg-consent'),
    bot: doc.getElementById('reg-botcheck')
  };

  function setError(input, errId, msg) {
    var el = doc.getElementById(errId);
    if (el) el.textContent = msg;
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  }
  function clearError(errId) {
    var el = doc.getElementById(errId);
    if (el) el.textContent = '';
  }
  function setStatus(kind, msg) {
    status.className = 'reg-status' + (kind ? ' reg-status--' + kind : '');
    status.textContent = msg;
  }
  function preselect(value) {
    Array.prototype.forEach.call(interestBoxes, function (box) { if (box.value === value) box.checked = true; });
    clearError('reg-branches-err');
  }

  // Links with data-interest="<option value>" pre-select that option. From other pages,
  // /?interest=compute-verification#register (or =incident-database) does the same.
  Array.prototype.forEach.call(doc.querySelectorAll('a[data-interest]'), function (link) {
    link.addEventListener('click', function () { preselect(link.getAttribute('data-interest')); });
  });
  var wanted = { 'compute-verification': 'Compute Verification Branch', 'incident-database': 'The Incident Database Project' }[
    new URLSearchParams(window.location.search).get('interest')
  ];
  if (wanted) preselect(wanted);

  function validate() {
    var firstBad = null;
    function check(input, errId, ok, msg) {
      setError(input, errId, ok ? '' : msg);
      if (!ok && !firstBad) firstBad = input;
    }
    var anyInterest = Array.prototype.some.call(interestBoxes, function (b) { return b.checked; });

    check(fields.name, 'reg-name-err', fields.name.value.trim() !== '', 'Please enter your name and last name.');
    check(fields.degree, 'reg-degree-err', fields.degree.value.trim() !== '', 'Please enter your degree.');
    check(fields.email, 'reg-email-err', fields.email.value.trim() !== '' && fields.email.validity.valid, 'Please enter a valid university email address.');
    check(interestBoxes[0], 'reg-branches-err', anyInterest, 'Please pick what you are interested in.');
    check(fields.why, 'reg-why-err', fields.why.value.trim() !== '', 'Please tell us briefly why you are interested.');
    check(fields.consent, 'reg-consent-err', fields.consent.checked, 'Please agree so we can store your registration.');

    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    setStatus('', '');
    if (!validate()) return;

    // Bots that tick the hidden box get a fake success and nothing is sent
    if (fields.bot && fields.bot.checked) {
      form.reset();
      setStatus('ok', 'Thanks, you are registered. We will be in touch by email soon.');
      return;
    }

    // Only the entry.NNN fields go to Google (consent and honeypot have no name)
    var data = new URLSearchParams();
    new FormData(form).forEach(function (value, key) {
      if (key.indexOf('entry.') === 0) data.append(key, String(value).trim());
    });

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';

    // Google Forms doesn't send CORS headers, so the response is opaque:
    // we can detect network failures but not read Google's reply.
    fetch(GOOGLE_FORM_ENDPOINT, { method: 'POST', mode: 'no-cors', body: data })
      .then(function () {
        form.reset();
        setStatus('ok', 'Thanks, you are registered. We will be in touch by email soon.');
      })
      .catch(function (err) {
        console.error('Registration failed:', err);
        setStatus('err', 'Something went wrong sending your registration. Please try again, or email hello@safeaimunich.org.');
      })
      .then(function () {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Register';
      });
  });

  // Clear a field's error as soon as the user fixes it
  form.addEventListener('input', function (e) {
    var t = e.target;
    var errId = t.name === INTEREST_FIELD ? 'reg-branches-err' : t.getAttribute('aria-describedby');
    if (!errId) return;
    errId.split(' ').forEach(function (id) { if (/-err$/.test(id)) clearError(id); });
    t.removeAttribute('aria-invalid');
  });
})();
