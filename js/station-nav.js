// -------------------------------------------------------
// STATION-NAV.JS — interactive previous/next route strip
// -------------------------------------------------------
// Fills the "Line Information" card on station pages with a
// mini line diagram: two stops either side of this station,
// the ends of the line with how many stops away they are, and
// a preview panel (photo, status, distance, "Go to …" button)
// for whichever neighbour the visitor points at. Defaults to
// the next station. One tab per line at junctions.
//
// Called by station.js: initStationLineNav(station, contexts, opts)
// where each context is { label, name, id, colour, stations, idx,
// before?, after? } (before / after: text for what lay beyond the
// first / last station). Also draws the "Historical railways" card
// with opts = { host, keys: false, tabLabel(x), panelTop(x), chooseLabel }.
// Depends on gallery.js (escapeHtml, galleryImageSrc) and
// LINES_CONFIG (lines-config.js) for line names.
//
// Keyboard: ← / → go to the previous / next station on the
// first line (ignored while typing, with modifier keys held,
// or while the photo lightbox is open).
// -------------------------------------------------------

const _stationNavCache = {};

function _loadNavStation(id) {
  if (!_stationNavCache[id]) {
    _stationNavCache[id] = fetch('stations/json/' + id + '.json')
      .then(function(r) { return r.ok ? r.json() : null; })
      .catch(function() { return null; });
  }
  return _stationNavCache[id];
}

// Straight-line distance in km between two {lat,lng}
function _navKm(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371, rad = Math.PI / 180;
  const x = (b.lng - a.lng) * rad * Math.cos((a.lat + b.lat) / 2 * rad);
  const y = (b.lat - a.lat) * rad;
  return R * Math.hypot(x, y);
}

function _navDistText(a, b) {
  const d = _navKm(a, b);
  if (d == null) return '';
  return (d < 10 ? d.toFixed(1) : Math.round(d)) + ' km away';
}

function _navIdLabel(id) {
  return id.replace(/-/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
}

function _navName(byId, id) {
  return byId[id] ? byId[id].name : _navIdLabel(id);
}

function _navThumb(s, cls) {
  const img = s && s.images && s.images[0];
  return img
    ? '<img class="' + cls + '" src="' + escapeHtml(galleryImageSrc(img, 'stations')) + '" alt="" loading="lazy" />'
    : '<span class="' + cls + ' stn-nav-nothumb" aria-hidden="true"></span>';
}

function _navStatus(s) {
  if (!s) return '';
  return s.status === 'closed'
    ? '<span class="stn-nav-status closed">Closed' + (s.closed && /\d/.test(s.closed) ? ' ' + escapeHtml(s.closed) : '') + '</span>'
    : '<span class="stn-nav-status open">Open</span>';
}

function _navLineName(x) {
  if (typeof LINES_CONFIG !== 'undefined' && x.id) {
    const all = [].concat(LINES_CONFIG.current, LINES_CONFIG.historical, LINES_CONFIG.tramway);
    const l = all.find(function(l) { return l.id === x.id; });
    if (l) return l.name;
  }
  return x.name || x.label;
}

// -------------------------------------------------------
// initStationLineNav(station, contexts)
// -------------------------------------------------------
function initStationLineNav(station, contexts, opts) {
  opts = opts || {};
  const host = document.getElementById(opts.host || 'stn-line-nav');
  if (!host || !contexts || contexts.length === 0) return;

  // Stations needed: two either side on each line, plus both ends
  const ids = [];
  contexts.forEach(function(x) {
    const st = x.stations;
    [x.idx - 2, x.idx - 1, x.idx + 1, x.idx + 2, 0, st.length - 1].forEach(function(i) {
      const id = st[i];
      if (id && id !== station.id && ids.indexOf(id) === -1) ids.push(id);
    });
  });

  Promise.all(ids.map(_loadNavStation)).then(function(list) {
    const byId = {};
    ids.forEach(function(id, i) { byId[id] = list[i]; });
    byId[station.id] = station;

    host.innerHTML = (opts.chooseLabel && contexts.length > 1 ? '<p class="stn-nav-choose">' + escapeHtml(opts.chooseLabel) + '</p>' : '') +
      _navTabs(contexts, opts.tabLabel || _navLineName) + contexts.map(function(x, i) {
      return '<div class="stn-nav-panel" data-i="' + i + '"' + (i === 0 ? '' : ' hidden') + '>' +
        (opts.panelTop ? opts.panelTop(x) : '') + _navStrip(station, x, byId) + '</div>';
    }).join('');

    _wireNavTabs(host);
    host.querySelectorAll('.stn-nav-panel').forEach(function(panel) { _wireNavPreview(panel, station, byId); });
    if (opts.keys !== false) _wireNavKeys(contexts[0]);
  });
}

function _navTabs(contexts, labelFn) {
  if (contexts.length === 1) {
    const x = contexts[0];
    return '<div class="stn-nav-tabs single">' +
      (x.id ? '<a class="stn-nav-tab active" style="--c:' + x.colour + '" href="line.html?id=' + encodeURIComponent(x.id) + '">' + escapeHtml(labelFn(x)) + '</a>'
            : '<span class="stn-nav-tab active" style="--c:' + x.colour + '">' + escapeHtml(labelFn(x)) + '</span>') +
      '</div>';
  }
  return '<div class="stn-nav-tabs" role="tablist">' + contexts.map(function(x, i) {
    return '<button type="button" role="tab" class="stn-nav-tab' + (i === 0 ? ' active' : '') + '" aria-selected="' + (i === 0) + '"' +
      ' style="--c:' + x.colour + '" data-i="' + i + '">' + escapeHtml(labelFn(x)) + '</button>';
  }).join('') + '</div>';
}

// The route strip for one line
function _navStrip(station, x, byId) {
  const st = x.stations, i = x.idx, total = st.length;
  const first = st[0], last = st[total - 1];
  const before = i, after = total - 1 - i;
  const slots = [-2, -1, 0, 1, 2].map(function(o) { return st[i + o] || null; });

  // Coloured rail: from the first to the last stop shown, fading
  // out at an edge when the line carries on beyond the strip.
  const firstSlot = slots.findIndex(Boolean);
  const lastSlot  = 4 - slots.slice().reverse().findIndex(Boolean);
  const moreLeft  = i - 2 > 0, moreRight = i + 2 < total - 1;
  const railL = firstSlot > 0 ? (firstSlot * 20 + 10) : (moreLeft ? 0 : 10);
  const railR = lastSlot < 4 ? ((4 - lastSlot) * 20 + 10) : (moreRight ? 0 : 10);
  const trackCls = 'stn-nav-track' + (moreLeft ? ' fade-l' : '') + (moreRight ? ' fade-r' : '');

  const stops = slots.map(function(id, k) {
    if (!id) return '<span class="stn-nav-stop empty" aria-hidden="true"></span>';
    const s = byId[id];
    const closed = s && s.status === 'closed' ? ' closed' : '';
    if (k === 2) {
      return '<span class="stn-nav-stop current' + closed + '" aria-current="page">' +
        '<span class="stn-nav-dot"></span><span class="stn-nav-label">' + escapeHtml(station.name) + '</span></span>';
    }
    const nav = k === 1 ? ' data-nav="prev"' : (k === 3 ? ' data-nav="next"' : '');
    return '<a class="stn-nav-stop' + closed + '" href="station.html?id=' + encodeURIComponent(id) + '" data-id="' + escapeHtml(id) + '"' + nav + '>' +
      '<span class="stn-nav-dot"></span><span class="stn-nav-label">' + escapeHtml(_navName(byId, id)) + '</span></a>';
  }).join('');

  const ends = '<div class="stn-nav-ends">' +
    '<span>' + (before > 0
      ? '‹ <b>' + escapeHtml(_navName(byId, first)) + '</b><br>' + before + ' stop' + (before === 1 ? '' : 's') + ' this way'
      : (x.before ? '‹ <b>' + escapeHtml(x.before) + '</b><br>beyond this site' : 'End of the line')) + '</span>' +
    '<span>' + (after > 0
      ? '<b>' + escapeHtml(_navName(byId, last)) + '</b> ›<br>' + after + ' stop' + (after === 1 ? '' : 's') + ' this way'
      : (x.after ? '<b>' + escapeHtml(x.after) + '</b> ›<br>beyond this site' : 'End of the line')) + '</span>' +
  '</div>';

  const defaultId = st[i + 1] || st[i - 1];
  return '<div class="stn-nav" style="--c:' + x.colour + '">' + ends +
    '<div class="' + trackCls + '" style="--rail-l:' + railL + '%;--rail-r:' + railR + '%">' + stops + '</div>' +
    '<div class="stn-nav-preview" data-default="' + escapeHtml(defaultId) + '" aria-live="polite"></div>' +
  '</div>';
}

// Preview panel: shows the neighbour under the pointer / keyboard focus
function _wireNavPreview(panel, station, byId) {
  const preview = panel.querySelector('.stn-nav-preview');
  const stops = panel.querySelectorAll('a.stn-nav-stop');
  const defaultId = preview.dataset.default;

  function show(id) {
    const s = byId[id];
    const name = _navName(byId, id);
    let stop = null;
    stops.forEach(function(a) {
      a.classList.toggle('selected', a.dataset.id === id);
      if (a.dataset.id === id) stop = a;
    });
    const label = id === defaultId
      ? (stop && stop.dataset.nav === 'prev' ? 'Previous stop' : 'Next stop')
      : (stop && stop.dataset.nav ? (stop.dataset.nav === 'prev' ? 'Previous stop' : 'Next stop') : 'Two stops away');
    const dist = _navDistText(station, s);
    preview.innerHTML = _navThumb(s, 'stn-nav-thumb') +
      '<div class="stn-nav-info">' +
        '<div class="stn-nav-kicker">' + label + '</div>' +
        '<div class="stn-nav-name">' + escapeHtml(name) + '</div>' +
        '<div class="stn-nav-meta">' + _navStatus(s) +
          (dist ? '<span class="stn-nav-dist" title="Straight-line distance from ' + escapeHtml(station.name) + '">' + dist + '</span>' : '') +
        '</div>' +
        '<a class="stn-nav-go" href="station.html?id=' + encodeURIComponent(id) + '">Go to ' + escapeHtml(name) + ' →</a>' +
      '</div>';
  }

  stops.forEach(function(a) {
    a.addEventListener('mouseenter', function() { show(a.dataset.id); });
    a.addEventListener('focus', function() { show(a.dataset.id); });
  });
  // Return to the default when the pointer leaves the strip
  panel.querySelector('.stn-nav-track').addEventListener('mouseleave', function() { show(defaultId); });
  show(defaultId);
}

function _wireNavTabs(host) {
  host.querySelectorAll('button.stn-nav-tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      host.querySelectorAll('button.stn-nav-tab').forEach(function(t) {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab);
      });
      host.querySelectorAll('.stn-nav-panel').forEach(function(p) { p.hidden = p.dataset.i !== tab.dataset.i; });
    });
  });
}

function _wireNavKeys(x) {
  document.addEventListener('keydown', function(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    if (document.querySelector('.lightbox.active')) return; // gallery uses the arrows
    const id = e.key === 'ArrowLeft' ? x.stations[x.idx - 1] : x.stations[x.idx + 1];
    if (id) window.location.href = 'station.html?id=' + encodeURIComponent(id);
  });
}
