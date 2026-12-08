// -------------------------------------------------------
// STATION.JS — station detail page controller
// -------------------------------------------------------
// Drives station.html. Reads the ?id= query parameter,
// fetches the matching JSON from stations/json/, builds
// the full page HTML, then initialises the mini-map,
// gallery lightbox and back button.
//
// Depends on LINES_CONFIG (lines-config.js) being loaded
// first. LINES_CONFIG is used to:
//   • look up line colours and IDs for hero pills
//   • look up service descriptions for the Services card
//   • resolve prev/next station IDs for the Line Information card
//   • resolve the full station list for the "On this line" route card
//   • resolve rolling stock for the trains row in the hero
//
// Expected JSON shape (stations/json/<id>.json):
//   id          string   — URL slug, matches the filename
//   name        string   — display name
//   operator    string   — operating company
//   opened      number   — year opened
//   closed      number?  — year closed (omit for open stations)
//   status      string   — "open" | "closed"
//   lines       array    — display names matching LINES_CONFIG entries
//   overview    string   — short introductory paragraph
//   history     string   — full history paragraph
//   connections string?  — onward transport connections
//   address     string?  — postal address
//   lat         number   — WGS84 latitude for mini-map
//   lng         number   — WGS84 longitude for mini-map
//   facilities  object?  — { ticket_office: bool, car_park: bool, ... }
//   services    object?  — per-line service overrides { lineName: string }
//   formerly    object?  — { name, line, line_id, opened, closed | renamed, history }
//                            (renamed: the same station under an earlier name;
//                            closed: an older station on the same site, e.g. Antrim (GNR))
//   former_names array?  — [{ name, until? }] earlier names, oldest first;
//                            shown under the name as "Formerly known as …"
//   sources     array?   — [{ name, url, by? }] where the history comes from;
//                            listed at the foot of the History card
//   images      array?   — [{ file or url, caption, credit? }] (see gallery.js)
// -------------------------------------------------------

// Lines this station sits on, resolved by buildPage() and used by
// initStationLineNav() (station-nav.js) to draw the route strip
let lineNavContexts = [];

// Closed lines this station was on (historical and tramway lines in
// LINES_CONFIG); shown in the "Historical railways" card, not in
// Line Information, which is only for lines that run today
let pastLineContexts = [];

// Neighbours on today's lines as they were before closures (from each
// current line's "historic" list in LINES_CONFIG), resolved by
// buildPage() and filled in with names and status by initHistoricNav()
let historicContexts = [];

// Read the station ID from the URL query string
const params = new URLSearchParams(window.location.search);
const stationId = params.get('id');

if (!stationId) {
  // No ID provided — show a user-friendly error
  document.getElementById('station-content').innerHTML = '<p class="error">No station specified.</p>';
} else {
  fetch('stations/json/' + stationId + '.json')
    .then(response => {
      if (!response.ok) throw new Error('Station not found');
      return response.json();
    })
    .then(data => {
      // Update browser tab title
      document.title = data.name + ' — Northern Ireland Railway Heritage';
      // Apply the station page background class (see style.css: body.station-page)
      document.body.classList.add('station-page');
      // Render the full page content
      document.getElementById('station-content').innerHTML = buildPage(data);
      // Render the Leaflet mini-map pinned to the station's coordinates
      initMiniMap(data);
      // Wire up gallery click-to-lightbox behaviour
      initGallery('.stn-gallery-img');
      initHeroPhoto();
      // Inject a back button into the hero
      initBackButton();
      // Wire up "All Stations" line tab switcher (multi-line stations)
      initOtlTabs();
      // Interactive previous/next route strip (station-nav.js)
      initStationLineNav(data, lineNavContexts);
      // Names and status for the "Historical railways" neighbours
      initHistoricNav(data);
      // Swap the id-derived labels in the "All Stations" list for real names
      fillStationNames();
    })
    .catch(err => {
      document.getElementById('station-content').innerHTML =
        '<p class="error">Could not load station information.</p>';
    });
}

// -------------------------------------------------------
// fillStationNames()
// -------------------------------------------------------
// The "All Stations" list is first drawn with names guessed
// from station ids ("neills-hill" → "Neills Hill"). This
// fetches each listed station's JSON and puts in its real
// name ("Neill's Hill", "Ballyclare (B&LR)"). A station whose
// file can't be read keeps the guessed label.
function fillStationNames() {
  const spans = document.querySelectorAll('[data-stn-label]');
  const byId = {};
  spans.forEach(function(el) {
    (byId[el.dataset.stnLabel] = byId[el.dataset.stnLabel] || []).push(el);
  });
  Object.keys(byId).forEach(function(id) {
    fetch('stations/json/' + encodeURIComponent(id) + '.json')
      .then(r => r.ok ? r.json() : null)
      .then(s => {
        if (s && s.name) byId[id].forEach(function(el) { el.textContent = s.name; });
      })
      .catch(function() {});
  });
}

// -------------------------------------------------------
// buildPage(d)
// -------------------------------------------------------
// Generates the full inner HTML for a station page.
// This is the main function — it builds every card and
// assembles them into the two-column grid layout.
// Returns a template-literal string of HTML.
// -------------------------------------------------------
function buildPage(d) {

  // Human-readable labels for each facility key in the JSON
  // Facilities come from Translink's station finder (see the
  // "facilities_source" in the station JSON); each matches one of
  // its questions, e.g. waiting_room = "Indoor seating available?"
  const facilityMeta = {
    ticket_office:      { label: 'Ticket office' },
    ticket_machine:     { label: 'Ticket machine' },
    waiting_room:       { label: 'Indoor seating' },
    shelter:            { label: 'Sheltered seating' },
    toilets:            { label: 'Toilets' },
    accessible_toilets: { label: 'Accessible toilets' },
    step_free:          { label: 'Step Free' },
    car_park:           { label: 'Car park' },
    bicycle_storage:    { label: 'Bike parking' },
    park_ride:          { label: 'Park & Ride' }
  };

  const hasFacilities = d.facilities && Object.keys(d.facilities).length > 0;

  // ── Build lookup tables from LINES_CONFIG ──────────────
  // These maps let us resolve a line display name (as stored
  // in the station JSON's "lines" array) to its ID, colour,
  // service description and ordered station list.
  const lineNameToId       = {};
  const lineNameToColour   = {};
  const lineNameToService  = {};
  const lineNameToStations = {};

  if (typeof LINES_CONFIG !== 'undefined') {
    // Current lines have both a mapName (matches GeoJSON) and a name
    LINES_CONFIG.current.forEach(function(l) {
      lineNameToId[l.mapName]     = l.id;
      lineNameToId[l.name]        = l.id;
      lineNameToColour[l.mapName] = l.colour;
      lineNameToColour[l.name]    = l.colour;
      if (l.service) {
        lineNameToService[l.mapName] = l.service;
        lineNameToService[l.name]    = l.service;
      }
      if (l.stations) {
        lineNameToStations[l.mapName] = l.stations;
        lineNameToStations[l.name]    = l.stations;
      }
    });
    // Historical and tramway lines only have a name (no mapName)
    [...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(l) {
      lineNameToId[l.name]   = l.id;
      lineNameToColour[l.name] = l.colour;
      if (l.stations) {
        lineNameToStations[l.name] = l.stations;
      }
    });
  }

  // ── fuzzyMatch(lineName) ───────────────────────────────
  // Attempts a prefix-based match between a station's line
  // name string and a LINES_CONFIG entry. This handles
  // cases where the station JSON uses a shortened or slightly
  // different name from the canonical LINES_CONFIG value,
  // e.g. "Belfast-Bangor" vs "Belfast–Bangor".
  function fuzzyMatch(lineName) {
    if (typeof LINES_CONFIG === 'undefined') return null;
    const allLines = [
      ...LINES_CONFIG.current,
      ...LINES_CONFIG.historical,
      ...LINES_CONFIG.tramway
    ];
    return allLines.find(function(l) {
      return (l.name    && (lineName.startsWith(l.name)    || l.name.startsWith(lineName)))    ||
             (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
    });
  }

  // ── idToLabel(id) ──────────────────────────────────────
  // Converts a hyphen-separated station ID slug into a
  // capitalised display label, e.g. "larne-harbour" → "Larne Harbour".
  function idToLabel(id) {
    return id.split('-').map(function(w, i) {
      if (i > 0 && (w === 'and' || w === 'of')) return w;  // "Trew and Moy"
      if (w === 'gnr') return '(GNR)';                      // "Cookstown (GNR)"
      return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
  }

  // ── Rolling stock ──────────────────────────────────────
  // Collect unique train entries across all lines this station
  // serves, using the lineNameToTrains lookup. Deduplication
  // is by train ID so the same class doesn't appear twice when
  // a station is served by multiple lines with the same stock.
  const lineNameToTrains = {};
  if (typeof LINES_CONFIG !== 'undefined') {
    LINES_CONFIG.current.forEach(function(l) {
      if (l.trains) {
        lineNameToTrains[l.mapName] = l.trains;
        lineNameToTrains[l.name]    = l.trains;
      }
    });
  }

  const seenTrainIds = {};
  const uniqueTrains = [];
  // A closed station has no trains today, so no rolling stock either
  (d.status === 'closed' ? [] : d.lines).forEach(function(lineName) {
    let trains = lineNameToTrains[lineName];
    // Fall back to fuzzy match if exact lookup fails
    if (!trains) {
      const match = fuzzyMatch(lineName);
      if (match && match.trains) trains = match.trains;
    }
    if (trains) {
      trains.forEach(function(t) {
        if (!seenTrainIds[t.id]) {
          seenTrainIds[t.id] = true;
          uniqueTrains.push(t);
        }
      });
    }
  });

  // Rolling stock tags, shown in the Station details card
  const trainsHtml = uniqueTrains.length > 0
    ? '<div class="stn-train-tags">' +
        uniqueTrains.map(function(t) {
          return '<a class="stn-train-tag" href="train.html?id=' + t.id + '">' + escapeHtml(t.name) + '</a>';
        }).join('') +
      '</div>'
    : '';

  // ── Hero line pills ────────────────────────────────────
  // One coloured pill per line in d.lines, linking to the
  // line detail page. Colour is taken from LINES_CONFIG.
  const linesPillsHtml = d.lines.map(function(lineName) {
    let lineId = lineNameToId[lineName];
    let colour = lineNameToColour[lineName];
    // Fall back to fuzzy match if exact lookup fails
    if (!lineId || !colour) {
      const match = fuzzyMatch(lineName);
      if (match) {
        if (!lineId) lineId = match.id;
        if (!colour) colour = match.colour;
      }
    }
    const colourStyle = colour ? ' style="background:' + colour + '"' : '';
    if (lineId) {
      return '<a class="stn-line-pill"' + colourStyle + ' href="line.html?id=' + lineId + '">' + lineName + '</a>';
    }
    return '<span class="stn-line-pill"' + colourStyle + '>' + lineName + '</span>';
  }).join('');

  // ── Status ─────────────────────────────────────────────
  const isClosed = d.status === 'closed';
  const statusHtml = isClosed
    ? '<span>Closed: <strong>' + (d.closed || '—') + '</strong></span>'
    : '<span>Status: <strong class="stn-status-open">Open</strong></span>';

  // ── Line Information card (prev / next navigation) ─────
  // Resolve each line this station serves to its LINES_CONFIG entry
  // and this station's position in its ordered station list. The
  // interactive route strip is drawn by station-nav.js once the
  // page is on screen (it needs the neighbours' JSON for names and
  // photos); until then the card shows plain previous/next links.
  // Lines without a stations array in LINES_CONFIG are skipped.
  lineNavContexts = d.lines.map(function(lineName) {
    let stations = lineNameToStations[lineName];
    let colour   = lineNameToColour[lineName];
    let lineId   = lineNameToId[lineName];
    let lineConf = null;

    // Resolve via fuzzy match if exact lookup failed
    if (!stations && typeof LINES_CONFIG !== 'undefined') {
      const allLines = [...LINES_CONFIG.current, ...LINES_CONFIG.historical, ...LINES_CONFIG.tramway];
      const match = allLines.find(function(l) {
        return (l.name    && (lineName.startsWith(l.name)    || l.name.startsWith(lineName)))    ||
               (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
      });
      if (match) { stations = match.stations; colour = match.colour; lineId = match.id; lineConf = match; }
    }

    if (!stations) return null;               // no station list for this line — skip
    const idx = stations.indexOf(d.id);
    if (idx === -1) return null;              // this station not in the list — skip
    if (stations.length < 2) return null;     // only station on the line — skip

    return {
      label:    lineName,
      name:     lineConf ? lineConf.name : lineName,
      id:       lineId,
      colour:   colour || '#1a1a2e',
      stations: stations,
      idx:      idx
    };
  }).filter(Boolean);

  // Line Information is for lines that run today; closed lines go to
  // the Historical railways card
  const isCurrentLine = function(x) {
    return typeof LINES_CONFIG !== 'undefined' && LINES_CONFIG.current.some(function(l) { return l.id === x.id; });
  };
  pastLineContexts = lineNavContexts.filter(function(x) { return !isCurrentLine(x); });
  lineNavContexts  = lineNavContexts.filter(isCurrentLine);

  // Fallback content (replaced by initStationLineNav)
  const lineInfoFallback = lineNavContexts.map(function(x) {
    const p = x.stations[x.idx - 1], n = x.stations[x.idx + 1];
    return '<p class="stn-nav-fallback">' +
      (p ? '<a href="station.html?id=' + encodeURIComponent(p) + '">← ' + escapeHtml(idToLabel(p)) + '</a>' : '') +
      (p && n ? ' · ' : '') +
      (n ? '<a href="station.html?id=' + encodeURIComponent(n) + '">' + escapeHtml(idToLabel(n)) + ' →</a>' : '') +
      '</p>';
  }).join('');

  const lineInfoCardHtml = lineNavContexts.length > 0
    ? '<div class="stn-card stn-card-lineinfo"><h2>Line Information</h2><div id="stn-line-nav">' + lineInfoFallback + '</div></div>'
    : '';

  // ── Historical railways card ───────────────────────────
  // Today's lines as they were when every station on them was open,
  // from each current line's "historic" list in LINES_CONFIG, drawn
  // with the same route strip as Line Information by
  // initHistoricNav(). Lines with the same old company where one old
  // route contains the other (Belfast–Newry inside the Enterprise's
  // Belfast–Dublin) are shown once, on the longer route.
  historicContexts = [];
  if (typeof LINES_CONFIG !== 'undefined') {
    LINES_CONFIG.current.forEach(function(l) {
      const h = l.historic;
      if (!h || !h.stations || h.stations.indexOf(d.id) === -1) return;
      const within = function(a, b) { return a.every(function(id, k) { return b[k] === id; }); };
      const same = historicContexts.find(function(x) {
        return x.name === h.name && (within(x.stations, h.stations) || within(h.stations, x.stations));
      });
      if (same) {
        same.lines.push(l);
        if (h.stations.length > same.stations.length) {
          same.stations = h.stations; same.after = h.after || null; same.before = h.before || null;
        }
        return;
      }
      historicContexts.push({
        name: h.name, colour: l.colour, id: l.id, stations: h.stations,
        before: h.before || null, after: h.after || null, lines: [l]
      });
    });
  }

  const historicCardHtml = (historicContexts.length > 0 || pastLineContexts.length > 0)
    ? '<div class="stn-card stn-card-historic"><h2>Historical railways</h2>' +
        '<p class="stn-hist-intro">' + (lineNavContexts.length > 0
          ? 'Closed lines that served ' + escapeHtml(d.name) + ', and today\'s lines as they were before their smaller stations closed.'
          : (isClosed && historicContexts.length > 0 && pastLineContexts.length === 0
              ? 'The line as it was while ' + escapeHtml(d.name) + ' was open. Trains still run here but no longer stop.'
              : 'The lines ' + escapeHtml(d.name) + ' was on, with the stations around it while it was open.')) + '</p>' +
        '<div id="stn-hist-nav"><p class="stn-nav-fallback">Loading…</p></div></div>'
    : '';

  // ── Services card ──────────────────────────────────────
  // One entry per line, showing the service frequency text.
  // Station JSON can override the LINES_CONFIG service text
  // via a "services" object keyed by line name.
  // Skipped for closed stations: trains on the line no longer call.
  const stationServiceOverrides = d.services || {};
  const serviceItems = (isClosed ? [] : d.lines).map(function(lineName) {
    let resolvedKey = lineName;
    // If no exact match, try fuzzy to find the canonical key
    if (!lineNameToService[lineName] && !stationServiceOverrides[lineName]) {
      const match = fuzzyMatch(lineName);
      if (match) resolvedKey = match.mapName || match.name;
    }
    const text = stationServiceOverrides[lineName] || lineNameToService[resolvedKey] || lineNameToService[lineName];
    if (!text) return null; // no service info available — skip

    const colour = lineNameToColour[resolvedKey] || lineNameToColour[lineName];
    const borderStyle = colour ? ' style="border-left-color:' + colour + '"' : '';
    return '<div class="stn-service"' + borderStyle + '>' +
      '<div class="stn-service-name">' + lineName + '</div>' +
      '<p class="stn-service-desc">' + text + '</p>' +
    '</div>';
  }).filter(Boolean);

  const servicesCardHtml = serviceItems.length > 0
    ? '<div class="stn-card stn-card-services"><h2>Services</h2><div class="stn-services">' + serviceItems.join('') + '</div></div>'
    : '';

  // ── Facilities card ────────────────────────────────────
  // Shows a tick/cross grid for each facility key in d.facilities.
  // Only rendered if the station JSON includes a facilities object.
  const facilitiesHtml = hasFacilities ? (function() {
    const items = Object.keys(d.facilities).map(function(key) {
      const meta      = facilityMeta[key] || { label: key };
      const available = d.facilities[key];
      return '<span class="stn-facility' + (available ? '' : ' is-no') + '">' +
        '<span class="stn-fac-icon">' + (available ? '✓' : '✗') + '</span>' +
        escapeHtml(meta.label) +
        '</span>';
    }).join('');
    const src = d.facilities_source;
    const srcHtml = src && safeUrl(src.url)
      ? '<p class="stn-fac-source">Source: <a href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener">' +
          escapeHtml(src.name) + '</a>' + (src.checked ? ', checked ' + escapeHtml(fmtChecked(src.checked)) : '') + '</p>'
      : '';
    return '<div class="stn-facilities">' + items + '</div>' + srcHtml;
  })() : '';

  // ── Connections card ───────────────────────────────────
  // Simple text card describing onward transport options.
  // Only rendered if d.connections is present in the JSON.
  const connectionsHtml = d.connections ? '<p>' + d.connections + '</p>' : '';

  // ── Gallery card ───────────────────────────────────────
  // Renders a grid of thumbnail images with a lightbox overlay.
  // Item/lightbox markup and escaping live in gallery.js; initGallery()
  // wires up the click handlers after the HTML is injected.
  let galleryCardHtml = '';
  if (d.images && d.images.length > 0) {
    galleryCardHtml =
      '<div class="stn-card stn-card-gallery"><h2>Photos <span class="stn-count">' + d.images.length + '</span></h2>' +
        '<div class="stn-gallery">' + buildGalleryItems(d.images, 'stations', 'stn-gallery-img') + '</div>' +
        buildLightboxHtml() +
      '</div>';
  }

  // ── "On this line" route diagram card ─────────────────
  // Collects all lines serving this station that have a stations
  // array. If only one line, renders a plain list. If multiple,
  // renders a tab switcher — one tab per line, panels toggled by JS.
  let onThisLineCardHtml = '';
  (function() {

    // Short label for tab buttons: strip "Belfast–" prefix etc.
    function shortOtlName(name) {
      var s = name
        .replace(/^Belfast[–\-]\s*/i, '')
        .replace(/^[^–—]+[–—]\s*/, '')
        .replace(/\s*[—–].*$/, '')
        .trim();
      if (!s || s.length < 2) s = name.split(/[\s–—\-]/)[0];
      return s.length > 13 ? s.substring(0, 12) + '…' : s;
    }

    // Build the station list HTML for one resolved line entry
    function buildList(stations, colour) {
      const trackStyle = colour ? ';background:' + colour : '';
      return stations.map(function(stnId, idx) {
        const isCurrent   = stnId === d.id;
        const isFirst     = idx === 0;
        const isLast      = idx === stations.length - 1;
        const label       = idToLabel(stnId);
        const trackTop    = !isFirst
          ? '<div class="stn-route-track" style="height:6px' + trackStyle + '"></div>'
          : '<div style="height:6px"></div>';
        const trackBottom = !isLast
          ? '<div class="stn-route-track" style="height:6px' + trackStyle + '"></div>'
          : '<div style="height:6px"></div>';
        const dotStyle = colour
          ? ' style="' + (isCurrent
              ? 'border-color:' + colour + ';background:' + colour
              : 'border-color:' + colour) + '"'
          : '';
        const inner =
          '<div class="stn-route-line-wrap">' +
            trackTop +
            '<div class="stn-route-dot"' + dotStyle + '></div>' +
            trackBottom +
          '</div>' +
          '<span data-stn-label="' + stnId + '">' + escapeHtml(label) + '</span>';
        return isCurrent
          ? '<div class="stn-route-item current">' + inner + '</div>'
          : '<a class="stn-route-item" href="station.html?id=' + stnId + '">' + inner + '</a>';
      }).join('');
    }

    // Collect every line that has a usable stations array for this station
    const resolved = [];
    for (let i = 0; i < d.lines.length; i++) {
      const lineName = d.lines[i];
      let stations   = lineNameToStations[lineName];
      let colour     = lineNameToColour[lineName];
      let lineId     = lineNameToId[lineName];
      let displayName = lineName;

      if (!stations && typeof LINES_CONFIG !== 'undefined') {
        const allLines = [...LINES_CONFIG.current, ...LINES_CONFIG.historical, ...LINES_CONFIG.tramway];
        const match = allLines.find(function(l) {
          return (l.name    && (lineName.startsWith(l.name)    || l.name.startsWith(lineName)))    ||
                 (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
        });
        if (match) { stations = match.stations; colour = match.colour; lineId = match.id; displayName = match.name; }
      }

      if (!stations || stations.length === 0) continue;
      if (stations.indexOf(d.id) === -1) continue; // station not in this list

      resolved.push({ displayName, stations, colour, lineId });
    }

    if (resolved.length === 0) return;

    // Single line — plain card, no tabs
    if (resolved.length === 1) {
      const r = resolved[0];
      onThisLineCardHtml =
        '<div class="stn-card stn-card-online"><h2>All stations — ' + escapeHtml(r.displayName) + ' <span class="stn-count">' + r.stations.length + '</span></h2>' +
          '<div class="stn-route-list">' + buildList(r.stations, r.colour) + '</div>' +
        '</div>';
      return;
    }

    // Multiple lines — tab switcher
    const tabsHtml = resolved.map(function(r, i) {
      return '<button class="stn-otl-tab' + (i === 0 ? ' active' : '') + '"' +
        ' style="--otl-c:' + (r.colour || '#444') + '"' +
        ' data-panel="otl-panel-' + i + '">' +
        shortOtlName(r.displayName) + '</button>';
    }).join('');

    const panelsHtml = resolved.map(function(r, i) {
      return '<div class="stn-route-list" id="otl-panel-' + i + '"' +
        (i > 0 ? ' style="display:none"' : '') + '>' +
        buildList(r.stations, r.colour) +
        '</div>';
    }).join('');

    onThisLineCardHtml =
      '<div class="stn-card stn-card-online">' +
        '<h2>All stations</h2>' +
        '<div class="stn-otl-tabs" id="stn-otl-tabs">' + tabsHtml + '</div>' +
        panelsHtml +
      '</div>';
  })();

  // ── Formerly card ──────────────────────────────────────
  // Shows the previous identity of the station site if the
  // JSON includes a "formerly" object (e.g. a current station
  // built on a site that previously had a historical station).
  const formerlyHtml = d.formerly
    ? `<div class="stn-card stn-card-formerly">
        <h2>${d.formerly.renamed ? 'Formerly' : 'Former station'}: ${d.formerly.name}</h2>
        <div style="font-size:13px;color:#666;display:flex;gap:20px;margin-bottom:12px;flex-wrap:wrap">
          ${d.formerly.line_id ? `<span>Line: <a href="line.html?id=${d.formerly.line_id}">${d.formerly.line}</a></span>` : ''}
          <span>Opened: <strong>${d.formerly.opened}</strong></span>
          ${d.formerly.renamed
            ? `<span>Renamed: <strong>${d.formerly.renamed}</strong></span>`
            : `<span>Closed: <strong>${d.formerly.closed}</strong></span>`}
        </div>
        <p>${d.formerly.history}</p>
      </div>`
    : '';

  // ── Former names ───────────────────────────────────────
  // "Formerly known as A, B or C" under the station name, from
  // former_names, plus the name in a "formerly" card if it was a
  // rename of the same station.
  const formerNames = (d.former_names || []).slice();
  if (d.formerly && d.formerly.renamed && !formerNames.some(function(f) { return f.name === d.formerly.name; })) {
    const yr = String(d.formerly.renamed).match(/\d{4}/);
    formerNames.push({ name: d.formerly.name, until: yr ? yr[0] : null });
  }
  const formerNamesHtml = formerNames.length > 0
    ? '<p class="stn-former-names">Formerly known as ' + formerNames.map(function(f, i) {
        const sep = i === 0 ? '' : (i === formerNames.length - 1 ? ' or ' : ', ');
        return sep + '<strong>' + escapeHtml(f.name) + '</strong>' + (f.until ? ' <span>(until ' + escapeHtml(String(f.until)) + ')</span>' : '');
      }).join('') + '</p>'
    : '';

  // ── Sources ────────────────────────────────────────────
  const sourcesHtml = (d.sources || []).length > 0
    ? '<p class="stn-sources"><span>Sources</span>' + d.sources.map(function(src) {
        const label = escapeHtml(src.name) + (src.by ? ' (' + escapeHtml(src.by) + ')' : '');
        return src.url ? '<a href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener">' + label + '</a>' : label;
      }).join(' · ') + '</p>'
    : '';

  // ── Station details card ───────────────────────────────
  // The practical facts in one place at the top of the side
  // column: where it is, what runs there, what it has and how
  // to get on from it. Rows without data are left out.
  const detailRows = [
    d.address ? ['Address', '<p>' + d.address + '</p>'] : null,
    trainsHtml ? ['Rolling stock', trainsHtml] : null,
    facilitiesHtml ? ['Facilities', facilitiesHtml] : null,
    connectionsHtml ? ['Connections', connectionsHtml] : null
  ].filter(Boolean);
  const detailsCardHtml = detailRows.length > 0
    ? '<div class="stn-card stn-card-details"><h2>Station details</h2>' +
        detailRows.map(function(r) {
          return '<div class="stn-detail"><h3>' + r[0] + '</h3>' + r[1] + '</div>';
        }).join('') +
      '</div>'
    : '';

  // ── Hero photo ─────────────────────────────────────────
  // The first gallery photo beside the map; clicking it opens
  // the gallery's lightbox (wired up in initHeroPhoto).
  const heroImg = d.images && d.images[0];
  const heroPhotoHtml = heroImg
    ? '<button type="button" class="stn-hero-photo" aria-label="View photo' +
        (heroImg.caption ? ': ' + escapeHtml(heroImg.caption) : '') + '">' +
        '<img src="' + escapeHtml(galleryImageSrc(heroImg, 'stations')) + '" alt="" decoding="async" />' +
        (heroImg.credit && heroImg.credit.author
          ? '<span class="stn-hero-credit">Photo: ' + escapeHtml(heroImg.credit.author) + '</span>'
          : '') +
        (d.images.length > 1 ? '<span class="stn-hero-count">' + d.images.length + ' photos</span>' : '') +
      '</button>'
    : '';

  // ── Final assembly ─────────────────────────────────────
  // Hero: name, dates and lines, then the lead photo and a map.
  // Body: two columns that stack their cards independently.
  //   Main — the story (About), photos, services and the full
  //          station list, all of which use the wider column.
  //   Side — quick facts, then getting around: today's lines
  //          and the historical routes.
  const sideHtml = [detailsCardHtml, lineInfoCardHtml, historicCardHtml].join('\n');
  return `
    <div class="stn-hero${heroPhotoHtml ? ' has-photo' : ''}">
      <div class="stn-hero-inner">
        <div>
          <p class="stn-operator">${d.operator}</p>
          <h1 class="stn-name">${d.name}</h1>
          ${formerNamesHtml}
          <div class="stn-meta">
            <span>Opened: <strong>${d.opened}</strong></span>
            ${statusHtml}
          </div>
          <div class="stn-lines">${linesPillsHtml}</div>
        </div>
        <div class="stn-hero-bottom">
          <a class="stn-map-btn" href="index.html?lat=${d.lat}&lng=${d.lng}&zoom=15">View on map</a>
          ${!isClosed && safeUrl(d.timetable_url)
            ? '<a class="stn-timetable-btn" href="' + escapeHtml(d.timetable_url) + '" target="_blank" rel="noopener" title="Timetables for ' + escapeHtml(d.name) + ' on the Translink website">Timetables ↗</a>'
            : ''}
        </div>
      </div>
      ${heroPhotoHtml}
      <div id="line-mini-map"></div>
    </div>

    <div class="stn-body${sideHtml.trim() ? '' : ' stn-body-single'}">
      <div class="stn-col stn-col-main">
        <div class="stn-card stn-card-about">
          <h2>About ${escapeHtml(d.name)}</h2>
          <p class="stn-lead">${d.overview}</p>
          ${d.history ? '<h3>History</h3><p>' + d.history + '</p>' : ''}
          ${sourcesHtml}
        </div>

        ${galleryCardHtml}

        ${servicesCardHtml}

        ${onThisLineCardHtml}

        ${formerlyHtml}
      </div>

      ${sideHtml.trim() ? '<div class="stn-col stn-col-side">' + sideHtml + '</div>' : ''}
    </div>

  `;
}

// -------------------------------------------------------
// initMiniMap(d)
// -------------------------------------------------------
// Renders a small, non-interactive Leaflet map in the
// station hero area. Centred on the station's lat/lng,
// zoomed to street level, with a circle marker pinned
// at the station location and the railway lines drawn
// underneath so the route through the station is visible.
// -------------------------------------------------------
function initMiniMap(d) {
  const miniMap = L.map('line-mini-map', {
    zoomControl: false,
    attributionControl: true,
    dragging: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    touchZoom: false
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
  }).addTo(miniMap);
  miniMap.setView([d.lat, d.lng], 15); // zoom 15 = good street-level detail

  addMiniMapLines(miniMap);

  // The station marker gets its own pane so railway lines,
  // which load afterwards, never draw over it
  miniMap.createPane('stationPane');
  miniMap.getPane('stationPane').style.zIndex = 650;

  // White circle marker with dark border — matches the main map station style
  L.circleMarker([d.lat, d.lng], {
    pane: 'stationPane',
    radius: 8,
    fillColor: 'white',
    color: '#1a1a2e',
    weight: 3,
    opacity: 1,
    fillOpacity: 1
  }).addTo(miniMap).bindPopup('<strong>' + d.name + '</strong>');

  // The map is hidden on narrower screens when the hero has a photo;
  // redraw it to its new size if the window is resized to show it
  window.addEventListener('resize', function() {
    miniMap.invalidateSize();
    miniMap.setView([d.lat, d.lng], miniMap.getZoom());
  });
}

// -------------------------------------------------------
// addMiniMapLines(miniMap)
// -------------------------------------------------------
// Draws every railway line on the station mini-map, styled
// as on the main map: current lines solid, closed lines and
// tramways dashed. All lines are drawn, not just this
// station's, so junctions and nearby routes show too.
// Lines outside the small map view are simply clipped.
// -------------------------------------------------------
function addMiniMapLines(miniMap) {
  if (typeof LINES_CONFIG === 'undefined') return;

  // Current network: one file, one feature per line
  const currentColours = {};
  LINES_CONFIG.current.forEach(function(l) { currentColours[l.mapName] = l.colour; });

  fetch('data/current-network.geojson')
    .then(function(r) { return r.json(); })
    .then(function(data) {
      data.features.forEach(function(f) {
        if (f.geometry.type !== 'MultiLineString' && f.geometry.type !== 'LineString') return;
        // The Enterprise shares track with Belfast–Newry; skip it as the main map does
        if (f.properties.name === 'Enterprise Dublin - Belfast') return;
        const colour = currentColours[f.properties.name] || '#1D9E75';
        L.geoJSON(f, { interactive: false, style: { color: '#1a1a2e', weight: 9, opacity: 0.5, lineJoin: 'round', lineCap: 'round' } }).addTo(miniMap);
        L.geoJSON(f, { interactive: false, style: { color: colour, weight: 4, opacity: 1, lineJoin: 'round', lineCap: 'round' } }).addTo(miniMap);
      });
    })
    .catch(function() {}); // the map still works without the lines

  // Historical lines and tramways: one file per line
  [...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(line) {
    fetch(line.file)
      .then(function(r) { return r.json(); })
      .then(function(data) {
        const dash = '10 6';
        const credit = (data.features[0] && data.features[0].properties.attribution) || null;
        L.geoJSON(data, { interactive: false, style: { color: '#1a1a2e', weight: 7, opacity: 0.45, dashArray: dash, lineJoin: 'round', lineCap: 'round' } }).addTo(miniMap);
        const inner = L.geoJSON(data, { interactive: false, style: { color: line.colour, weight: 3, opacity: 1, dashArray: dash, lineJoin: 'round', lineCap: 'round' } }).addTo(miniMap);
        // Credit the route's source only when the line is in view
        if (credit && miniMap.getBounds().intersects(inner.getBounds())) {
          miniMap.attributionControl.addAttribution(credit);
        }
      })
      .catch(function() {});
  });
}

// -------------------------------------------------------
// initBackButton()
// -------------------------------------------------------
// Prepends a "← Back" button to .stn-hero-bottom if the
// browser has navigable history. The button is styled to
// match the "View on map" button next to it.
// -------------------------------------------------------
function initBackButton() {
  if (window.history.length > 1) {
    const backBtn = document.createElement('button');
    backBtn.className = 'stn-back-btn';
    backBtn.innerHTML = '← Back';
    backBtn.addEventListener('click', function() { window.history.back(); });
    const heroBottom = document.querySelector('.stn-hero-bottom');
    if (heroBottom) heroBottom.prepend(backBtn);
  }
}

// "2026-12-08" → "December 2026"
function fmtChecked(iso) {
  const m = /^(\d{4})-(\d{2})/.exec(iso || '');
  if (!m) return iso;
  return ['January','February','March','April','May','June','July','August','September','October','November','December'][+m[2] - 1] + ' ' + m[1];
}

// -------------------------------------------------------
// initHeroPhoto()
// -------------------------------------------------------
// The hero photo is the gallery's first image: clicking it
// opens the same lightbox, so the arrows step through the rest.
function initHeroPhoto() {
  const btn = document.querySelector('.stn-hero-photo');
  const first = document.querySelector('.stn-gallery-img');
  if (btn && first) btn.addEventListener('click', function() { first.click(); });
}

// -------------------------------------------------------
// initOtlTabs()
// -------------------------------------------------------
// Wires up click behaviour for the "All Stations" tab
// switcher rendered when a station serves multiple lines.
// Tabs toggle the visibility of per-line station panels.
// -------------------------------------------------------
function initOtlTabs() {
  const tabsContainer = document.getElementById('stn-otl-tabs');
  if (!tabsContainer) return; // single-line station — nothing to do

  tabsContainer.addEventListener('click', function(e) {
    const tab = e.target.closest('.stn-otl-tab');
    if (!tab) return;

    // Deactivate all tabs
    tabsContainer.querySelectorAll('.stn-otl-tab').forEach(function(t) {
      t.classList.remove('active');
    });
    tab.classList.add('active');

    // Hide all panels, show the target one
    const panelId = tab.dataset.panel;
    document.querySelectorAll('.stn-card-online .stn-route-list').forEach(function(panel) {
      panel.style.display = panel.id === panelId ? '' : 'none';
    });
  });
}

// -------------------------------------------------------
// initHistoricNav(station)
// -------------------------------------------------------
// Draws the "Historical railways" card with the route strip from
// station-nav.js. Each old route is cut down to the stations that
// were open at some point while this one was (so Portadown's
// neighbour is Lurgan, not Seagoe, which closed the day Portadown
// opened). A route whose neighbours are the same as today's is
// dropped, and the card goes if none is left.
function _histYears(s) {
  const o = String(s.opened || '').match(/\d{4}/);
  const c = String(s.closed || '').match(/\d{4}/);
  return { from: o ? +o[0] : -Infinity, to: s.status === 'closed' && c ? +c[0] : Infinity };
}

function initHistoricNav(station) {
  const card = document.querySelector('.stn-card-historic');
  if (!card) return;
  const ids = [];
  historicContexts.concat(pastLineContexts).forEach(function(h) {
    h.stations.forEach(function(id) { if (id !== station.id && ids.indexOf(id) === -1) ids.push(id); });
  });
  Promise.all(ids.map(_loadNavStation)).then(function(list) {
    const byId = {};
    ids.forEach(function(id, i) { byId[id] = list[i]; });
    const span = _histYears(station);
    const contexts = historicContexts.map(function(h) {
      const stations = h.stations.filter(function(id) {
        if (id === station.id) return true;
        const s = byId[id];
        if (!s) return false;
        const y = _histYears(s);
        return y.to > span.from && y.from < span.to;
      });
      const idx = stations.indexOf(station.id);
      const same = h.lines.some(function(l) {
        const now = lineNavContexts.find(function(x) { return x.id === l.id; });
        return now && now.stations[now.idx - 1] === stations[idx - 1] && now.stations[now.idx + 1] === stations[idx + 1];
      });
      if (same || stations.length < 2) return null;
      return {
        kind: 'then', label: h.name, name: h.name, short: h.short, id: h.id, colour: h.colour,
        stations: stations, idx: idx, before: h.before, after: h.after, lines: h.lines
      };
    }).filter(Boolean).concat(pastLineContexts.map(function(x) {
      return Object.assign({ kind: 'past' }, x);
    }));
    if (contexts.length === 0) { card.remove(); return; }
    initStationLineNav(station, contexts, {
      host: 'stn-hist-nav',
      keys: false,
      chooseLabel: 'Choose a line',
      // A closed line by its own name; today's line "as it was" by
      // today's name and the company of the time, e.g. "Belfast–L/Derry · NCC era"
      tabLabel: function(x) {
        if (x.kind === 'past') return _navLineName(x);
        return x.lines[0].name + ' · ' + (x.short || x.name) + ' era';
      },
      panelTop: function(x) {
        if (x.kind === 'past') {
          const conf = [].concat(LINES_CONFIG.historical, LINES_CONFIG.tramway).find(function(l) { return l.id === x.id; });
          return '<p class="stn-hist-today">' + escapeHtml(conf && conf.sub ? conf.sub : 'Closed line') +
            ' · <a href="line.html?id=' + encodeURIComponent(x.id) + '">About this line</a></p>';
        }
        return '<p class="stn-hist-today">' + escapeHtml(x.name) + ', with the stations that have since closed. Still open today as ' +
          x.lines.map(function(l) {
            return '<a href="line.html?id=' + l.id + '">' + escapeHtml(l.name) + '</a>';
          }).join(' and ') + '.</p>';
      }
    });
  });
}
