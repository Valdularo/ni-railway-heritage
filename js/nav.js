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

    nav.appendChild(a);
  });

})();
