/* MAIS site behaviour. No dependencies. Everything here is an enhancement: the pages work without it.
   - header: border once the page scrolls, menu button below 960px
   - [data-tabs]: tabbed panels (events calendars)
   - [data-reveal]: fade in on scroll */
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
})();
