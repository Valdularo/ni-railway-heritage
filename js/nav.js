// -------------------------------------------------------
// NAV.JS — shared navigation injector
// -------------------------------------------------------
// Injects the site-wide nav links into the <nav> element
// and marks the active page based on the current URL.
//
// Usage: include this script in every HTML page, after
// the <nav></nav> element in the <header>. The script
// resolves relative hrefs against window.location so it
// works correctly whether pages are opened from the root
// or from a subdirectory (e.g. file:// during development).
//
// To add a new top-level page, append an entry to the
// links array below. Set highlight: true to render the
// link with a teal outline (used for action items such
// as Contribute). Active and highlight states are handled
// via CSS classes: .active and .nav-highlight respectively.
// -------------------------------------------------------

(function() {

  // Master list of navigation links in display order.
  // href     — page filename relative to the site root
  // label    — text shown in the nav
  // highlight — optional; adds .nav-highlight class for
  //             visual distinction (teal outline / fill)
  const links = [
    { href: 'index.html',       label: 'Map' },
    { href: 'lines.html',       label: 'Lines' },
    { href: 'stations.html',    label: 'Stations' },
    { href: 'trains.html',      label: 'Trains' },
    { href: 'companies.html',   label: 'Companies' },
    { href: 'history.html',     label: 'History' },
    { href: 'about.html',       label: 'About' },
    { href: 'contribute.html',  label: 'Contribute', highlight: true }
  ];

  const nav = document.querySelector('nav');
  if (!nav) return; // no <nav> found — bail silently

  // Strip any query string from the current URL before
  // comparison so that pages like station.html?id=antrim
  // still match their own nav link correctly.
  const currentPage = window.location.href.split('?')[0];

  // The page links sit in their own box: a row on wide screens,
  // a drop-down opened by the menu button on phones (see CSS
  // "MOBILE NAVIGATION").
  const linksBox = document.createElement('div');
  linksBox.className = 'nav-links';
  linksBox.id = 'nav-links';

  links.forEach(function(link) {
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = link.label;

    // Resolve the link href to an absolute URL so the
    // comparison works regardless of base path.
    const resolvedHref = new URL(link.href, window.location.href).href;
    if (resolvedHref === currentPage) {
      a.classList.add('active');
    }

    // Optional teal highlight (e.g. Contribute button)
    if (link.highlight) {
      a.classList.add('nav-highlight');
    }

    linksBox.appendChild(a);
  });
  nav.appendChild(linksBox);

  // Search button, then load the search box itself (js/search.js,
  // next to this file). "/" or Ctrl/Cmd+K also opens it.
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'nav-search';
  btn.setAttribute('aria-label', 'Search the site');
  btn.title = 'Search (press /)';
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Search</span>';
  btn.addEventListener('click', function() { if (window.openSiteSearch) window.openSiteSearch(); });
  nav.insertBefore(btn, nav.firstChild);

  // Menu button (shown on narrow screens only, via CSS)
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'nav-toggle';
  toggle.setAttribute('aria-controls', 'nav-links');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Menu');
  toggle.innerHTML = '<span class="nav-toggle-bars" aria-hidden="true"></span><span class="nav-toggle-text">Menu</span>';
  nav.insertBefore(toggle, linksBox);

  function setOpen(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  toggle.addEventListener('click', function(e) {
    e.stopPropagation();
    setOpen(!nav.classList.contains('open'));
  });
  // Close on a link tap, a tap elsewhere, or Esc
  linksBox.addEventListener('click', function(e) { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('click', function(e) {
    if (nav.classList.contains('open') && !nav.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setOpen(false); toggle.focus(); }
  });

  const thisScript = document.currentScript;
  const s = document.createElement('script');
  s.src = thisScript ? thisScript.src.replace(/nav\.js(\?.*)?$/, 'search.js') : 'js/search.js';
  document.head.appendChild(s);

})();
