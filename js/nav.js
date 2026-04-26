// -------------------------------------------------------
// NAV.JS — shared navigation injector
// -------------------------------------------------------
// Injects nav links into <nav> and marks the active page.
// Include this script in every HTML page after the <nav> element.

(function() {
  const links = [
    { href: 'index.html',    label: 'Map' },
    { href: 'lines.html',    label: 'Lines' },
    { href: 'stations.html', label: 'Stations' },
    { href: 'trains.html',   label: 'Trains' },
    { href: 'companies.html',label: 'Companies' },
    { href: 'history.html',  label: 'History' },
    { href: 'about.html',    label: 'About' }
  ];

  const nav = document.querySelector('nav');
  if (!nav) return;

  const currentPage = window.location.href.split('?')[0];

  links.forEach(function(link) {
    const a = document.createElement('a');
    a.href = link.href;
    a.textContent = link.label;

    // Mark active if this link's resolved href matches the current URL
    const resolvedHref = new URL(link.href, window.location.href).href;
    if (resolvedHref === currentPage) {
      a.classList.add('active');
    }

    nav.appendChild(a);
  });
})();
