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
//   formerly    object?  — { name, line, line_id, opened, closed, history }
//   images      array?   — [{ file, caption }]
// -------------------------------------------------------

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
      initGallery();
      // Inject a back button into the hero
      initBackButton();
      // Wire up "All Stations" line tab switcher (multi-line stations)
      initOtlTabs();
    })
    .catch(err => {
      document.getElementById('station-content').innerHTML =
        '<p class="error">Could not load station information.</p>';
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
  const facilityMeta = {
    ticket_office:   { label: 'Ticket Office' },
    ticket_machine:  { label: 'Ticket Machine' },
    waiting_room:    { label: 'Waiting Room' },
    shelter:         { label: 'Shelter' },
    car_park:        { label: 'Car Park' },
    bicycle_storage: { label: 'Bicycle Storage' },
    park_ride:       { label: 'Park & Ride' },
    accessibility:   { label: 'Accessible' },
    toilets:         { label: 'Toilets' }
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
    return id.replace(/-/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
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
  d.lines.forEach(function(lineName) {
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

  // Render the trains row in the hero (empty string if no trains found)
  const trainsHtml = uniqueTrains.length > 0
    ? '<div class="stn-trains"><span class="stn-trains-label">Rolling Stock:</span>' +
        uniqueTrains.map(function(t) {
          return '<a class="stn-train-tag" href="train.html?id=' + t.id + '">' + t.name + '</a>';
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
  // For each line the station serves, render a prev/next row
  // showing the adjacent stations on that line. If the station
  // is at one end of the line, "Terminus" is shown instead.
  // Lines without a stations array in LINES_CONFIG are skipped.
  const prevNextRows = d.lines.map(function(lineName) {
    let stations = lineNameToStations[lineName];
    let colour   = lineNameToColour[lineName];
    let lineId   = lineNameToId[lineName];

    // Resolve via fuzzy match if exact lookup failed
    if (!stations && typeof LINES_CONFIG !== 'undefined') {
      const allLines = [...LINES_CONFIG.current, ...LINES_CONFIG.historical, ...LINES_CONFIG.tramway];
      const match = allLines.find(function(l) {
        return (l.name    && (lineName.startsWith(l.name)    || l.name.startsWith(lineName)))    ||
               (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
      });
      if (match) { stations = match.stations; colour = match.colour; lineId = match.id; }
    }

    if (!stations) return null; // no station list for this line — skip

    const idx = stations.indexOf(d.id);
    if (idx === -1) return null; // this station not found in the list — skip

    const prevId = idx > 0 ? stations[idx - 1] : null;
    const nextId = idx < stations.length - 1 ? stations[idx + 1] : null;
    if (!prevId && !nextId) return null; // only station on the line — skip

    // Build the prev and next columns
    const prevCol = prevId
      ? '<div class="stn-li-prev"><a href="station.html?id=' + prevId + '">← ' + idToLabel(prevId) + '</a></div>'
      : '<div class="stn-li-prev"><span class="stn-li-terminus">Terminus</span></div>';

    const nextCol = nextId
      ? '<div class="stn-li-next"><a href="station.html?id=' + nextId + '">' + idToLabel(nextId) + ' →</a></div>'
      : '<div class="stn-li-next"><span class="stn-li-terminus">Terminus</span></div>';

    // Coloured rail bar and line badge in the centre column
    const railStyle  = colour ? ' style="background:' + colour + '"' : '';
    const badgeStyle = colour ? ' style="background:' + colour + '"' : '';
    const badge = lineId
      ? '<a class="stn-li-badge" href="line.html?id=' + lineId + '"' + badgeStyle + '>' + lineName + '</a>'
      : '<span class="stn-li-badge"' + badgeStyle + '>' + lineName + '</span>';

    return '<div class="stn-line-row">' +
      prevCol +
      '<div class="stn-li-centre">' +
        '<div class="stn-li-rail"' + railStyle + '></div>' +
        badge +
        '<div class="stn-li-rail"' + railStyle + '></div>' +
      '</div>' +
      nextCol +
    '</div>';
  }).filter(Boolean); // remove null entries (lines with no station data)

  const lineInfoCardHtml = prevNextRows.length > 0
    ? '<div class="stn-card stn-card-lineinfo"><h2>Line Information</h2><div class="stn-line-info">' + prevNextRows.join('') + '</div></div>'
    : '';

  // ── Services card ──────────────────────────────────────
  // One entry per line, showing the service frequency text.
  // Station JSON can override the LINES_CONFIG service text
  // via a "services" object keyed by line name.
  const stationServiceOverrides = d.services || {};
  const serviceItems = d.lines.map(function(lineName) {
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
  const facilitiesCardHtml = hasFacilities ? (function() {
    const items = Object.keys(d.facilities).map(function(key) {
      const meta      = facilityMeta[key] || { label: key };
      const available = d.facilities[key];
      const iconClass = available ? 'stn-fac-yes' : 'stn-fac-no';
      const icon      = available ? '✓' : '✗';
      return '<div class="stn-facility">' +
        '<span class="stn-fac-icon ' + iconClass + '">' + icon + '</span>' +
        meta.label +
        '</div>';
    }).join('');
    return '<div class="stn-card stn-card-facilities"><h2>Station Facilities</h2><div class="stn-facilities">' + items + '</div></div>';
  })() : '';

  // ── Connections card ───────────────────────────────────
  // Simple text card describing onward transport options.
  // Only rendered if d.connections is present in the JSON.
  const connectionsCardHtml = d.connections
    ? '<div class="stn-card stn-card-connections"><h2>Connections</h2><p>' + d.connections + '</p></div>'
    : '';

  // ── Gallery card ───────────────────────────────────────
  // Renders a grid of thumbnail images with a lightbox overlay.
  // initGallery() wires up the click handlers after the HTML is injected.
  let galleryCardHtml = '';
  if (d.images && d.images.length > 0) {
    const galleryItems = d.images.map(function(img) {
      return '<figure>' +
        '<img src="images/stations/' + img.file + '" alt="' + img.caption + '" class="stn-gallery-img" />' +
        '<figcaption>' + img.caption + '</figcaption>' +
        '</figure>';
    }).join('');

    const lightboxHtml =
      '<div class="lightbox" id="lightbox">' +
        '<div class="lightbox-backdrop"></div>' +
        '<div class="lightbox-content">' +
          '<img class="lightbox-img" id="lightbox-img" src="" alt="" />' +
          '<p class="lightbox-caption" id="lightbox-caption"></p>' +
          '<button class="lightbox-prev" id="lightbox-prev">&#8592;</button>' +
          '<button class="lightbox-next" id="lightbox-next">&#8594;</button>' +
          '<button class="lightbox-close" id="lightbox-close">&#10005;</button>' +
        '</div>' +
      '</div>';

    galleryCardHtml =
      '<div class="stn-card stn-card-gallery"><h2>Gallery</h2>' +
        '<div class="stn-gallery">' + galleryItems + '</div>' +
        lightboxHtml +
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
          '<span>' + label + '</span>';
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
        '<div class="stn-card stn-card-online"><h2>All Stations — ' + r.displayName + '</h2>' +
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
        '<h2>All Stations</h2>' +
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
        <h2>Formerly: ${d.formerly.name}</h2>
        <div style="font-size:13px;color:#666;display:flex;gap:20px;margin-bottom:12px;flex-wrap:wrap">
          <span>Line: <a href="line.html?id=${d.formerly.line_id}">${d.formerly.line}</a></span>
          <span>Opened: <strong>${d.formerly.opened}</strong></span>
          <span>Closed: <strong>${d.formerly.closed}</strong></span>
        </div>
        <p>${d.formerly.history}</p>
      </div>`
    : '';

  // ── Address ─────────────────────────────────────────────
  // Rendered outside the main grid so it always appears last,
  // regardless of how many cards are in the grid above it.
  const addressFooterHtml = d.address
    ? '<div class="stn-address-footer"><div class="stn-card"><h2>Address</h2><p>' + d.address + '</p></div></div>'
    : '';

  // ── Final assembly ─────────────────────────────────────
  return `
    <div class="stn-hero">
      <div class="stn-hero-inner">
        <div>
          <p class="stn-operator">${d.operator}</p>
          <h1 class="stn-name">${d.name}</h1>
          <div class="stn-meta">
            <span>Opened: <strong>${d.opened}</strong></span>
            ${statusHtml}
          </div>
          ${trainsHtml}
          <div class="stn-lines">${linesPillsHtml}</div>
        </div>
        <div class="stn-hero-bottom">
          <a class="stn-map-btn" href="index.html?lat=${d.lat}&lng=${d.lng}&zoom=15">View on map</a>
        </div>
      </div>
      <div id="line-mini-map"></div>
    </div>

    <div class="stn-body">
      <div class="stn-card stn-card-overview">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </div>

      ${lineInfoCardHtml}

      <div class="stn-card stn-card-history">
        <h2>History</h2>
        <p>${d.history}</p>
      </div>

      ${connectionsCardHtml}

      ${servicesCardHtml}

      ${facilitiesCardHtml}

      ${onThisLineCardHtml}

      ${galleryCardHtml}

      ${formerlyHtml}

    </div>

    ${addressFooterHtml}
  `;
}

// -------------------------------------------------------
// initMiniMap(d)
// -------------------------------------------------------
// Renders a small, non-interactive Leaflet map in the
// station hero area. Centred on the station's lat/lng,
// zoomed to street level, with a circle marker pinned
// at the station location.
// -------------------------------------------------------
function initMiniMap(d) {
  const miniMap = L.map('line-mini-map', {
    zoomControl: false,
    attributionControl: false,
    dragging: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    touchZoom: false
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(miniMap);
  miniMap.setView([d.lat, d.lng], 15); // zoom 15 = good street-level detail

  // White circle marker with dark border — matches the main map station style
  L.circleMarker([d.lat, d.lng], {
    radius: 8,
    fillColor: 'white',
    color: '#1a1a2e',
    weight: 3,
    opacity: 1,
    fillOpacity: 1
  }).addTo(miniMap).bindPopup('<strong>' + d.name + '</strong>');
}

// -------------------------------------------------------
// initGallery()
// -------------------------------------------------------
// Wires up click-to-open lightbox behaviour for all
// .stn-gallery-img elements rendered by buildPage().
// Note: this uses .stn-gallery-img (not .gallery-img as
// used in line.js / company.js) to target the station-
// specific gallery class.
// Handles prev/next navigation and keyboard shortcuts.
// -------------------------------------------------------
function initGallery() {
  const imgs = document.querySelectorAll('.stn-gallery-img');
  if (imgs.length === 0) return;

  const lightbox        = document.getElementById('lightbox');
  const lightboxImg     = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn        = document.getElementById('lightbox-close');
  const prevBtn         = document.getElementById('lightbox-prev');
  const nextBtn         = document.getElementById('lightbox-next');
  const backdrop        = document.querySelector('.lightbox-backdrop');

  let currentIndex = 0;

  function openLightbox(index) {
    currentIndex = index;
    const img = imgs[currentIndex];
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCaption.textContent = img.alt;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
    updateArrows();
  }

  function closeLightbox() {
    lightbox.classList.remove('active');
    document.body.style.overflow = '';
  }

  function updateArrows() {
    prevBtn.style.display = currentIndex === 0 ? 'none' : '';
    nextBtn.style.display = currentIndex === imgs.length - 1 ? 'none' : '';
  }

  imgs.forEach(function(img, index) {
    img.addEventListener('click', function() { openLightbox(index); });
  });

  closeBtn.addEventListener('click', closeLightbox);
  backdrop.addEventListener('click', closeLightbox);

  prevBtn.addEventListener('click', function() {
    if (currentIndex > 0) openLightbox(currentIndex - 1);
  });

  nextBtn.addEventListener('click', function() {
    if (currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });

  document.addEventListener('keydown', function(e) {
    if (!lightbox.classList.contains('active')) return;
    if (e.key === 'Escape')     closeLightbox();
    if (e.key === 'ArrowLeft'  && currentIndex > 0)               openLightbox(currentIndex - 1);
    if (e.key === 'ArrowRight' && currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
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
