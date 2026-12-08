// -------------------------------------------------------
// SEARCH.JS — site-wide search
// -------------------------------------------------------
// Loaded on every page by nav.js, which also adds the Search
// button to the header. Opens a search box over the page and
// looks through data/search-index.json (lines, stations, trains
// and companies, built by tools/build_search_index.py).
//
// Shortcuts: "/" or Ctrl/Cmd+K opens it, arrow keys move through
// the results, Enter opens the highlighted one, Escape closes.
// Matching ignores case, accents and punctuation; names score
// above former names, which score above other details such as
// county or operator.
// -------------------------------------------------------

(function() {
  const TYPES = {
    line:    { label: 'Line',    page: 'line.html' },
    station: { label: 'Station', page: 'station.html' },
    train:   { label: 'Train',   page: 'train.html' },
    company: { label: 'Company', page: 'company.html' }
  };
  const MAX_RESULTS = 30;

  let index = null, loading = null;
  let overlay, input, list, status;
  let results = [], active = -1, lastFocus = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Lower case, no accents, punctuation turned into spaces
  function norm(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/&/g, ' and ').replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function loadIndex() {
    if (index) return Promise.resolve(index);
    if (!loading) {
      loading = fetch('data/search-index.json', { cache: 'no-cache' })
        .then(function(r) { if (!r.ok) throw new Error('Search index not found'); return r.json(); })
        .then(function(data) {
          index = data.map(function(e) {
            return Object.assign({}, e, {
              nn: norm(e.n),
              na: (e.a || []).map(norm),
              nk: norm([e.s].concat(e.k || []).join(' '))
            });
          });
          return index;
        });
    }
    return loading;
  }

  // Score one entry against the query words; 0 means no match.
  // Every word must appear somewhere; the whole query matching the
  // start of the name scores highest.
  function score(e, q, words) {
    let total = 0;
    if (e.nn === q) total += 100;
    else if (e.nn.startsWith(q)) total += 60;
    else if ((' ' + e.nn).includes(' ' + q)) total += 40;
    else if (e.nn.includes(q)) total += 25;
    e.na.forEach(function(a) {
      if (a === q) total = Math.max(total, 70);
      else if (a.startsWith(q)) total = Math.max(total, 45);
      else if (a.includes(q)) total = Math.max(total, 20);
    });
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const inName = (' ' + e.nn).includes(' ' + w) ? 6 : e.nn.includes(w) ? 3 : 0;
      const inAlias = e.na.some(function(a) { return a.includes(w); }) ? 2 : 0;
      const inRest = (' ' + e.nk).includes(' ' + w) ? 1 : 0;
      const s = inName || inAlias || inRest;
      if (!s) return 0;
      total += s;
    }
    if (e.t === 'line' || e.t === 'company') total += 2;   // a line or company is usually what's wanted
    return total;
  }

  function search(text) {
    const q = norm(text);
    if (!q) return [];
    const words = q.split(' ');
    return index.map(function(e) { return { e: e, s: score(e, q, words) }; })
      .filter(function(r) { return r.s > 0; })
      .sort(function(a, b) { return b.s - a.s || a.e.n.localeCompare(b.e.n); })
      .slice(0, MAX_RESULTS)
      .map(function(r) { return r.e; });
  }

  // Bold the part of the name that matches the query
  function highlight(name, text) {
    const q = norm(text);
    const n = norm(name);
    const at = q ? n.indexOf(q) : -1;
    if (at < 0 || n.length !== name.length) return esc(name);
    return esc(name.slice(0, at)) + '<mark>' + esc(name.slice(at, at + q.length)) + '</mark>' + esc(name.slice(at + q.length));
  }

  function render() {
    const text = input.value;
    if (!norm(text)) {
      list.innerHTML = '';
      status.textContent = 'Search ' + (index ? index.length + ' ' : '') + 'lines, stations, trains and companies';
      results = []; active = -1;
      return;
    }
    results = search(text);
    active = results.length ? 0 : -1;
    status.textContent = results.length
      ? results.length + (results.length === MAX_RESULTS ? '+' : '') + ' result' + (results.length === 1 ? '' : 's')
      : 'Nothing found for “' + text.trim() + '”';
    list.innerHTML = results.map(function(e, i) {
      const t = TYPES[e.t];
      const dot = e.c ? '<span class="search-dot" style="background:' + esc(e.c) + '"></span>' : '<span class="search-dot"></span>';
      const also = e.a && e.a.length && !norm(e.n).includes(norm(text)) &&
        e.a.some(function(a) { return norm(a).includes(norm(text)); })
        ? ' <span class="search-also">formerly ' + esc(e.a.find(function(a) { return norm(a).includes(norm(text)); })) + '</span>'
        : '';
      return '<li role="option" id="search-opt-' + i + '"' + (i === active ? ' aria-selected="true" class="active"' : '') + '>' +
        '<a href="' + t.page + '?id=' + encodeURIComponent(e.id) + '">' + dot +
          '<span class="search-text"><span class="search-name">' + highlight(e.n, text) + also + '</span>' +
          '<span class="search-sub">' + esc(e.s || '') + '</span></span>' +
          '<span class="search-type search-type-' + e.t + '">' + t.label + '</span>' +
        '</a></li>';
    }).join('');
    input.setAttribute('aria-activedescendant', active >= 0 ? 'search-opt-' + active : '');
  }

  function move(step) {
    if (!results.length) return;
    active = (active + step + results.length) % results.length;
    list.querySelectorAll('li').forEach(function(li, i) {
      li.classList.toggle('active', i === active);
      li.setAttribute('aria-selected', i === active ? 'true' : 'false');
    });
    const li = list.children[active];
    if (li) li.scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', 'search-opt-' + active);
  }

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'search-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="search-panel" role="dialog" aria-modal="true" aria-label="Search the site">' +
        '<div class="search-bar">' +
          '<svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
          '<input type="search" class="search-input" placeholder="Search lines, stations, trains and companies…" autocomplete="off" spellcheck="false" ' +
            'role="combobox" aria-expanded="true" aria-controls="search-results" aria-autocomplete="list" />' +
          '<button type="button" class="search-close" aria-label="Close search">Esc</button>' +
        '</div>' +
        '<p class="search-status" aria-live="polite"></p>' +
        '<ul class="search-results" id="search-results" role="listbox"></ul>' +
      '</div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('.search-input');
    list = overlay.querySelector('.search-results');
    status = overlay.querySelector('.search-status');

    input.addEventListener('input', function() { if (index) render(); });
    input.addEventListener('keydown', function(e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (e.key === 'Enter' && active >= 0) {
        e.preventDefault();
        window.location.href = list.children[active].querySelector('a').href;
      }
    });
    overlay.addEventListener('mousedown', function(e) { if (e.target === overlay) close(); });
    overlay.querySelector('.search-close').addEventListener('click', close);
    overlay.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { e.preventDefault(); input.focus(); }   // keep focus inside the box
    });
  }

  function open() {
    if (!overlay) build();
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('search-open');
    input.focus();
    input.select();
    status.textContent = 'Loading…';
    loadIndex().then(render).catch(function() {
      status.textContent = 'Search is not available right now.';
    });
  }

  function close() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove('search-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('keydown', function(e) {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
    if ((e.key === '/' && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      if (overlay && !overlay.hidden) return;
      e.preventDefault();
      open();
    }
  });

  window.openSiteSearch = open;
})();
