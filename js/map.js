// -------------------------------------------------------
// MAP.JS — interactive map page controller
// -------------------------------------------------------
// Drives index.html. Sets up a Leaflet map showing today's
// network and historical closed lines. All line and station
// data is sourced from:
//
//   data/current-network.geojson   — current NI Railways routes + stations
//   data/stations.geojson          — current station points
//   lines/geo-json/<id>.geojson    — individual historical/tramway line files
//   data/<id>-stations.geojson     — historical station point files
//   data/former-stations.geojson   — closed stations on lines still in use
//
// Line metadata (colours, IDs, companies, regions, station
// file paths) comes from LINES_CONFIG, LINE_COMPANIES and
// LINE_REGIONS (lines-config.js), which must be loaded
// before this script.
//
// On page load:
//   • Lines in DEFAULT_REGIONS are shown; the rest are
//     listed in the sidebar and load only when switched on
//   • The sidebar groups lines by company, with a search
//     box and region / open-or-closed filters
//   • Stations show only while a line they are on is shown,
//     and only from STATION_MIN_ZOOM in
//   • URL params ?highlight=<id>, ?lat=, ?lng=, ?zoom=
//     allow external links to open the map pre-focused
//     on a specific line or location
// -------------------------------------------------------

// -------------------------------------------------------
// SETTINGS
// -------------------------------------------------------
// Lines with any of these regions are shown when the map opens
const DEFAULT_REGIONS = ['ni'];
// Where the map opens, and where Reset returns to
const DEFAULT_VIEW = { center: [54.7, -6.7], zoom: 8 };
// Station dots are hidden when zoomed out further than this
const STATION_MIN_ZOOM = 8;

// -------------------------------------------------------
// MAP SETUP
// -------------------------------------------------------

// Constrain panning to a bounding box around Ireland so
// users can't scroll off into the ocean
const map = L.map('map', {
  maxBounds: [
    [51.5, -11.0],  // south-west corner
    [59.0,  -4.0]   // north-east corner
  ],
  maxBoundsViscosity: 0.8, // how firmly the map snaps back (0–1)
  minZoom: 6               // don't allow zooming out too far
}).setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
}).addTo(map);

// Route tracings are credited on the About page rather than piling up in
// the map corner; this link takes people there.
map.attributionControl.addAttribution('<a href="about.html#credits">Map credits</a>');

// -------------------------------------------------------
// OLD MAP OVERLAY — Ordnance Survey One-Inch, 1898–1902
// -------------------------------------------------------
// Georeferenced tiles from the National Library of Scotland
// (CC BY: credit NLS with a link). Off by default; toggled
// from the "Old Map" sidebar section or opened with ?oldmap=1.
// Sits in the tile pane, so railway lines draw on top of it.
const oldMapLayer = L.tileLayer(
  'https://mapseries-tilesets.s3.amazonaws.com/os/ireland_1inch_2nd_outline/{z}/{x}/{y}.png', {
    attribution: 'Old map: <a href="https://maps.nls.uk/geo/explore/" target="_blank" rel="noopener">' +
                 'Reproduced with the permission of the National Library of Scotland</a>',
    bounds: [[51.265, -10.762], [55.554, -4.903]],
    maxNativeZoom: 16, // NLS has no tiles past 16; Leaflet enlarges them beyond that
    maxZoom: 19,
    opacity: 0.85
  }
);

function setOldMap(on) {
  const btn      = document.getElementById('oldmap-btn');
  const controls = document.getElementById('oldmap-controls');
  if (on) oldMapLayer.addTo(map); else map.removeLayer(oldMapLayer);
  if (btn) {
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  if (controls) controls.hidden = !on;
  refresh();
}

function initOldMap() {
  const btn    = document.getElementById('oldmap-btn');
  const slider = document.getElementById('oldmap-opacity');
  if (!btn) return;
  btn.addEventListener('click', function() {
    setOldMap(!map.hasLayer(oldMapLayer));
  });
  if (slider) {
    slider.addEventListener('input', function() {
      oldMapLayer.setOpacity(slider.value / 100);
    });
  }
  if (new URLSearchParams(window.location.search).get('oldmap') === '1') setOldMap(true);
}

// -------------------------------------------------------
// PANES — stations always render above line layers
// -------------------------------------------------------
// Leaflet's default overlayPane is z-index 400. Creating
// a dedicated pane at 450 ensures station markers are
// always clickable on top of line polylines.
map.createPane('stationsPane');
map.getPane('stationsPane').style.zIndex = 450;

// -------------------------------------------------------
// TOUCH TARGETS FOR STATION DOTS
// -------------------------------------------------------
// The dots are only ~10px across, far smaller than a fingertip,
// and an SVG circle only reacts to taps on its painted area, so
// on phones most taps missed and hit the line underneath. On
// touch screens each dot gets an invisible 28px circle on top
// that opens the dot's popup. Desktop (mouse) is unchanged.
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

function addTouchTarget(marker) {
  if (!coarsePointer) return;
  const hit = L.circleMarker([0, 0], {
    radius: 14,
    stroke: false,
    fillColor: '#000',
    fillOpacity: 0,   // invisible, but still receives taps
    pane: 'stationsPane'
  });
  hit.on('click', function(e) {
    L.DomEvent.stop(e);
    marker.openPopup();
  });
  // Follow the dot on and off the map (lines toggled, de-duplication)
  marker.on('add', function() { hit.setLatLng(marker.getLatLng()).addTo(map); });
  marker.on('remove', function() { hit.remove(); });
}

// -------------------------------------------------------
// LINE REGISTRY
// -------------------------------------------------------
// One entry per LINES_CONFIG line, in config order. An entry
// knows whether it should be shown (on), and holds its map
// layer once its data has loaded. Line data is fetched the
// first time a line is switched on (see loadLine).
//
//   entry.kind    — 'current' | 'historical' | 'tramway'
//   entry.status  — 'open' | 'closed'
//   entry.layer   — L.featureGroup, or null until loaded
//   entry.bounds  — the route's bounds, for fitting the map
//   entry.btn     — its sidebar row
//   entry.group   — its sidebar company group
const lineEntries = [];
const lineById    = {};

// Current lines' map layers by mapName: station markers name
// the current lines that call there by mapName
const currentLayers           = {};
const historicalStationLayers = {}; // id → L.geoJSON (historical station markers)

function companyName(id) {
  return (typeof LINE_COMPANIES !== 'undefined' && LINE_COMPANIES[id]) || id;
}

function regionName(id) {
  return (typeof LINE_REGIONS !== 'undefined' && LINE_REGIONS[id]) || id;
}

[['current', LINES_CONFIG.current], ['historical', LINES_CONFIG.historical], ['tramway', LINES_CONFIG.tramway]]
  .forEach(function(pair) {
    const kind = pair[0];
    pair[1].forEach(function(conf) {
      const regions = conf.regions || ['ni'];
      const entry = {
        id: conf.id,
        conf: conf,
        kind: kind,
        name: conf.name,
        colour: conf.colour,
        status: kind === 'current' ? 'open' : 'closed',
        company: conf.company || 'other',
        regions: regions,
        defaultOn: regions.some(function(r) { return DEFAULT_REGIONS.indexOf(r) !== -1; }),
        on: false,
        layer: null,
        bounds: null,
        loading: null,
        btn: null,
        group: null
      };
      // Everything the sidebar search can match against
      entry.searchText = [
        conf.name,
        companyName(entry.company),
        conf.sub || '',
        regions.map(regionName).join(' '),
        kind === 'tramway' ? 'tramway tram' : '',
        conf.gauge === 'narrow' ? 'narrow gauge' : '',
        entry.status === 'open' ? 'open operational current today' : 'closed historical'
      ].join(' ').toLowerCase();
      lineEntries.push(entry);
      lineById[conf.id] = entry;
    });
  });

// -------------------------------------------------------
// LEGEND
// -------------------------------------------------------
// Leaflet custom control rendered bottom-right. Lists only
// the lines currently shown, in three sections: Current
// Network, Historical Lines, Tramways (see updateLegend).

const legend = L.control({ position: 'bottomright' });
let legendWrapper, legendDiv, legendArrow;

legend.onAdd = function() {
  legendWrapper = L.DomUtil.create('div', 'map-legend-wrapper');
  legendDiv = L.DomUtil.create('div', 'map-legend');
  legendDiv.id = 'map-legend';
  L.DomEvent.disableScrollPropagation(legendDiv); // prevent map scroll when scrolling legend

  // Scroll-fade arrow — hides when the user has scrolled to the bottom
  legendArrow = L.DomUtil.create('div', 'legend-scroll-arrow');
  legendArrow.innerHTML = '▾';
  legendWrapper.appendChild(legendDiv);
  legendWrapper.appendChild(legendArrow);

  legendDiv.addEventListener('scroll', updateLegendArrow);
  return legendWrapper;
};

legend.addTo(map);

function updateLegendArrow() {
  const atBottom = legendDiv.scrollTop + legendDiv.clientHeight >= legendDiv.scrollHeight - 4;
  legendArrow.style.opacity = atBottom ? '0' : '1';
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// -------------------------------------------------------
// updateLegend()
// -------------------------------------------------------
// Rebuilds the legend from the lines that are switched on.
// Current lines get a solid swatch, closed lines a dashed one.
// The legend is hidden when no line is shown.
function updateLegend() {
  if (!legendDiv) return;
  const titles = { current: 'Current Network', historical: 'Historical Lines', tramway: 'Tramways' };
  const sections = { current: [], historical: [], tramway: [] };
  lineEntries.forEach(function(e) { if (e.on) sections[e.kind].push(e); });

  let html = '';
  ['current', 'historical', 'tramway'].forEach(function(kind) {
    if (!sections[kind].length) return;
    if (html) html += '<div class="legend-divider"></div>';
    html += '<div class="legend-title">' + titles[kind] + '</div>';
    sections[kind].forEach(function(e) {
      const swatch = kind === 'current'
        ? '<span class="legend-line" style="background:' + e.colour + '"></span>'
        : '<span class="legend-line legend-historical" style="background: repeating-linear-gradient(90deg, ' +
          e.colour + ' 0px, ' + e.colour + ' 6px, transparent 6px, transparent 10px)"></span>';
      html += '<div class="legend-row">' + swatch + escapeHtml(e.name) + '</div>';
    });
  });

  legendDiv.innerHTML = html;
  legendWrapper.style.display = html ? '' : 'none';
  updateLegendArrow();
}

// -------------------------------------------------------
// borderArrows(conf)
// -------------------------------------------------------
// Builds the "To Rep. of Ireland" markers for a line whose
// LINES_CONFIG entry has a border list. Each is a circle in
// the line's colour holding an arrow turned to point along
// the track into the Republic. Hovering (or tapping) it
// shows a label saying where the line went next, on the side
// the arrow points to. The circle shrinks as the map zooms
// out (see sizeBorderArrows). Returned markers are added to
// the line's layer group so they show and hide with the line.
//
// A border entry may name the line that continues on the
// other side (next: '<line id>'); clicking the arrow then
// shows that line and fits the map to it.
function borderArrows(conf) {
  if (!conf || !conf.border) return [];
  return conf.border.map(function(b) {
    const next = b.next ? lineById[b.next] : null;
    const labelLeft = Math.sin(b.bearing * Math.PI / 180) < 0;
    const html =
      '<div class="border-arrow' + (next ? ' has-next' : '') + '" style="--line-color:' + conf.colour + '">' +
        '<span class="border-arrow-icon" style="transform:rotate(' + b.bearing + 'deg)">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L20 13 H15 V21 H9 V13 H4 Z"/></svg>' +
        '</span>' +
      '</div>';
    const label =
      '<strong>To Rep. of Ireland</strong>' +
      (b.to ? '<span>' + b.to + '</span>' : '') +
      (next ? '<em>Click to show ' + escapeHtml(next.name) + '</em>' : '');
    const marker = L.marker([b.lat, b.lng], {
      icon: L.divIcon({ className: 'border-arrow-marker', html: html, iconSize: [26, 26], iconAnchor: [13, 13] }),
      keyboard: false
    });
    marker.bindTooltip(label, {
      direction: labelLeft ? 'left' : 'right',
      offset: [labelLeft ? -10 : 10, 0],
      className: 'border-arrow-label' + (labelLeft ? ' label-left' : ''),
      opacity: 1
    });
    // The tooltip takes its accent colour from the line
    marker.on('tooltipopen', function(e) {
      e.tooltip.getElement().style.setProperty('--line-color', conf.colour);
    });
    if (next) {
      marker.on('click', function() {
        if (next.group) { next.group.expanded = true; applyFilters(); }
        setLine(next, true, { fit: true });
      });
    }
    return marker;
  });
}

// -------------------------------------------------------
// sizeBorderArrows()
// -------------------------------------------------------
// Sets the border arrows' size for the current zoom level
// (a CSS variable on the map container): small when zoomed
// out over the whole island, full size from zoom 10 in.
function sizeBorderArrows() {
  const z = map.getZoom();
  const size = z <= 7 ? 14 : z === 8 ? 18 : z === 9 ? 22 : 26;
  map.getContainer().style.setProperty('--border-arrow-size', size + 'px');
}
map.on('zoomend', sizeBorderArrows);
sizeBorderArrows();

// -------------------------------------------------------
// addFormerRoutes(conf, group)
// -------------------------------------------------------
// Draws the old routes listed in a current line's
// formerRoutes (LINES_CONFIG) as dotted lines in the line's
// colour, e.g. the approach to Great Victoria Street that
// closed when Grand Central opened. They go in the line's own
// layer group, so they show and hide with the line.
function addFormerRoutes(conf, group) {
  if (!conf || !conf.formerRoutes) return;
  conf.formerRoutes.forEach(function(file) {
    fetch(file)
      .then(r => r.json())
      .then(data => {
        group.addLayer(L.geoJSON(data, {
          style: { color: '#1a1a2e', weight: 7, opacity: 0.35, dashArray: '2 7', lineCap: 'round', lineJoin: 'round' }
        }));
        group.addLayer(L.geoJSON(data, {
          style: { color: conf.colour, weight: 3.5, opacity: 1, dashArray: '2 7', lineCap: 'round', lineJoin: 'round' },
          onEachFeature: function(feature, lyr) {
            const p = feature.properties;
            lyr.bindPopup(
              '<strong>' + p.name + '</strong><br>' +
              conf.name + ' · ' + p.year_opened + '–' + p.year_closed + '<br><br>' +
              '<em>' + p.description + '</em>'
            );
          }
        }));
      });
  });
}

// -------------------------------------------------------
// BUILDING LINE LAYERS
// -------------------------------------------------------

// All current lines share one file, fetched once on first use
let networkPromise = null;
function loadNetwork() {
  if (!networkPromise) {
    networkPromise = fetch('data/current-network.geojson').then(function(r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  return networkPromise;
}

// A current line: its MultiLineString from the network file
// (matched by mapName), drawn solid. Two layers give a
// "track-bed and rail" look: a wide dark casing under a
// narrow coloured line that opens a popup on click.
function buildCurrentLine(entry, data) {
  const feature = data.features.find(function(f) {
    return f.geometry.type === 'MultiLineString' && f.properties.name === entry.conf.mapName;
  });
  const featureGeoJSON = { type: 'FeatureCollection', features: feature ? [feature] : [] };

  const outerLayer = L.geoJSON(featureGeoJSON, {
    style: { color: '#1a1a2e', weight: 9, opacity: 0.5, lineJoin: 'round', lineCap: 'round' }
  });
  const innerLayer = L.geoJSON(featureGeoJSON, {
    style: { color: entry.colour, weight: 4, opacity: 1, lineJoin: 'round', lineCap: 'round' },
    onEachFeature: function(feat, lyr) {
      lyr.bindPopup('<strong>' + escapeHtml(entry.name) + '</strong>');
    }
  });

  // Group both layers (and any border arrows) so they toggle together
  const trackGroup = L.featureGroup([outerLayer, innerLayer].concat(borderArrows(entry.conf)));
  addFormerRoutes(entry.conf, trackGroup);
  currentLayers[entry.conf.mapName] = trackGroup;
  entry.layer = trackGroup;
  entry.bounds = feature ? innerLayer.getBounds() : null;
}

// A historical or tramway line: its own GeoJSON file, drawn
// dashed, with a popup showing operator and open/close years.
// (Route source credits, the "attribution" property, are listed
// on about.html#credits, reached from the "Map credits" link.)
function buildClosedLine(entry, data) {
  const dash = '10 6'; // dashArray shared by both inner and outer layers

  const outerLayer = L.geoJSON(data, {
    style: { color: '#1a1a2e', weight: 7, opacity: 0.45, dashArray: dash, lineJoin: 'round', lineCap: 'round' }
  });
  const innerLayer = L.geoJSON(data, {
    style: { color: entry.colour, weight: 2.5, opacity: 1, dashArray: dash, lineJoin: 'round', lineCap: 'round' },
    onEachFeature: function(feature, lyr) {
      lyr.bindPopup(
        '<strong>' + entry.name + '</strong><br>' +
        feature.properties.operator + '<br>' +
        'Opened: ' + feature.properties.year_opened +
        ' &nbsp;|&nbsp; Closed: ' + feature.properties.year_closed + '<br><br>' +
        '<em>' + feature.properties.description + '</em>'
      );
    }
  });

  entry.layer = L.featureGroup([outerLayer, innerLayer].concat(borderArrows(entry.conf)));
  entry.bounds = innerLayer.getBounds();
}

// -------------------------------------------------------
// loadLine(entry)
// -------------------------------------------------------
// Fetches a line's data and builds its layer, once. Returns a
// promise for the entry. A closed line's stations are fetched
// at the same time. If the fetch fails the line is switched
// back off, so its sidebar row doesn't claim it is showing.
function loadLine(entry) {
  if (entry.layer) return Promise.resolve(entry);
  if (entry.loading) return entry.loading;

  const built = entry.kind === 'current'
    ? loadNetwork().then(function(data) { buildCurrentLine(entry, data); })
    : fetch(entry.conf.file)
        .then(function(r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function(data) { buildClosedLine(entry, data); });

  if (entry.kind !== 'current' && entry.conf.stationFile && !entry.stationsRequested) {
    entry.stationsRequested = true;
    loadHistoricalStations(entry.id, entry.conf.stationFile, entry.colour);
  }

  entry.loading = built.then(function() {
    entry.loading = null;
    if (entry.on && !map.hasLayer(entry.layer)) entry.layer.addTo(map);
    refresh();
    return entry;
  }, function(err) {
    console.error('Could not load the ' + entry.name + ' line', err);
    entry.loading = null;
    entry.on = false;
    refresh();
    throw err;
  });
  return entry.loading;
}

// -------------------------------------------------------
// setLine(entry, on, opts)
// -------------------------------------------------------
// Shows or hides a line, loading it first if need be.
//   opts.fit   — fit the map to the line once it is shown
//   opts.view  — { center, zoom } to set once it is shown
//   opts.quiet — skip the refresh (for switching many lines
//                at once; call refresh() afterwards)
function setLine(entry, on, opts) {
  opts = opts || {};
  entry.on = on;
  if (on) {
    loadLine(entry).then(function() {
      if (!entry.on) return; // switched off again while loading
      if (!map.hasLayer(entry.layer)) entry.layer.addTo(map);
      if (opts.view) {
        map.setView(opts.view.center, opts.view.zoom);
      } else if (opts.fit && entry.bounds && entry.bounds.isValid()) {
        map.fitBounds(entry.bounds, { padding: [40, 40] });
      }
      refresh();
    }).catch(function() { /* already reported by loadLine */ });
  } else if (entry.layer && map.hasLayer(entry.layer)) {
    map.removeLayer(entry.layer);
  }
  if (!opts.quiet) refresh();
}

function lineShown(entry) {
  return !!entry.layer && map.hasLayer(entry.layer);
}

// -------------------------------------------------------
// SIDEBAR — company groups, search and filters
// -------------------------------------------------------
// Lines are grouped by company (LINES_CONFIG company field).
// Companies with a single line share an "Other companies"
// group. NI Railways (today's network) comes first, then the
// rest alphabetically. Groups start folded; a search opens
// every group with a match.

const filters = { query: '', region: 'all', status: 'all' };
const groups  = [];

function filtersActive() {
  return !!filters.query || filters.region !== 'all' || filters.status !== 'all';
}

function matchesFilters(entry) {
  if (filters.region !== 'all' && entry.regions.indexOf(filters.region) === -1) return false;
  if (filters.status !== 'all' && entry.status !== filters.status) return false;
  if (filters.query) {
    return filters.query.split(/\s+/).every(function(word) {
      return entry.searchText.indexOf(word) !== -1;
    });
  }
  return true;
}

// One line's row: the coloured dot and name toggle the line,
// "Info" opens its page
function makeLineRow(entry) {
  const btn = document.createElement('div');
  btn.className = 'line-btn';
  btn.style.setProperty('--line-color', entry.colour);

  const mainArea = document.createElement('div');
  mainArea.className = 'line-btn-main';
  mainArea.setAttribute('role', 'button');
  mainArea.tabIndex = 0;
  mainArea.innerHTML =
    '<span class="line-dot" style="background:' + entry.colour + '"></span>' +
    '<span class="line-btn-name">' + escapeHtml(entry.name) + '</span>';

  function toggle() {
    setLine(entry, !entry.on, { fit: !entry.on });
  }
  mainArea.addEventListener('click', toggle);
  mainArea.addEventListener('keydown', function(e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
  });
  btn.appendChild(mainArea);

  const infoLink = document.createElement('a');
  infoLink.className = 'line-btn-info';
  infoLink.href = 'line.html?id=' + entry.id;
  infoLink.title = 'View line information';
  infoLink.textContent = 'Info';
  btn.appendChild(infoLink);

  return btn;
}

function buildGroup(def, container) {
  const g = { key: def.key, name: def.name, entries: def.entries, expanded: false };
  const bodyId = 'line-group-' + def.key;

  g.el = document.createElement('div');
  g.el.className = 'line-group';

  const head = document.createElement('div');
  head.className = 'line-group-head';

  g.toggle = document.createElement('button');
  g.toggle.type = 'button';
  g.toggle.className = 'line-group-toggle';
  g.toggle.setAttribute('aria-controls', bodyId);
  g.toggle.innerHTML =
    '<span class="line-group-chevron" aria-hidden="true"></span>' +
    '<span class="line-group-name"></span>' +
    '<span class="line-group-count"></span>';
  g.toggle.querySelector('.line-group-name').textContent = def.name;
  g.count = g.toggle.querySelector('.line-group-count');
  g.toggle.addEventListener('click', function() {
    g.expanded = !g.el.classList.contains('open');
    // A search keeps every matching group open; folding one
    // during a search folds just that one until the next search
    g.forced = false;
    applyFilters();
  });

  // Switch: shows every listed line in the group, or hides
  // them all if they are already all showing
  g.switchBtn = document.createElement('button');
  g.switchBtn.type = 'button';
  g.switchBtn.className = 'line-group-switch';
  g.switchBtn.setAttribute('role', 'switch');
  g.switchBtn.setAttribute('aria-label', 'Show all ' + def.name + ' lines');
  g.switchBtn.innerHTML = '<span class="line-group-switch-knob" aria-hidden="true"></span>';
  g.switchBtn.addEventListener('click', function() {
    const listed = g.entries.filter(matchesFilters);
    const allOn = listed.length > 0 && listed.every(function(e) { return e.on; });
    listed.forEach(function(e) { setLine(e, !allOn, { quiet: true }); });
    refresh();
  });

  head.appendChild(g.toggle);
  head.appendChild(g.switchBtn);

  g.body = document.createElement('div');
  g.body.className = 'line-group-body';
  g.body.id = bodyId;
  def.entries.forEach(function(entry) {
    entry.group = g;
    entry.btn = makeLineRow(entry);
    g.body.appendChild(entry.btn);
  });

  g.el.appendChild(head);
  g.el.appendChild(g.body);
  container.appendChild(g.el);
  return g;
}

function buildSidebar() {
  const container = document.getElementById('line-groups');
  if (!container) return;

  const byCompany = {};
  lineEntries.forEach(function(e) {
    (byCompany[e.company] = byCompany[e.company] || []).push(e);
  });
  const keys    = Object.keys(byCompany);
  const multi   = keys.filter(function(k) { return byCompany[k].length > 1; });
  const singles = keys.filter(function(k) { return byCompany[k].length === 1; });

  multi.sort(function(a, b) {
    if (a === 'nir') return -1;
    if (b === 'nir') return 1;
    return companyName(a).localeCompare(companyName(b));
  });

  const defs = multi.map(function(k) {
    return { key: k, name: companyName(k), entries: byCompany[k] };
  });
  if (singles.length) {
    defs.push({
      key: 'other',
      name: 'Other companies',
      entries: singles.map(function(k) { return byCompany[k][0]; })
                      .sort(function(a, b) { return a.name.localeCompare(b.name); })
    });
  }
  defs.forEach(function(def) { groups.push(buildGroup(def, container)); });
}

// -------------------------------------------------------
// applyFilters()
// -------------------------------------------------------
// Shows only the rows that match the search and filters,
// hides groups with no match, and opens groups: every group
// with a match while searching, otherwise the ones the user
// opened. Also relabels the Show / Hide buttons.
function applyFilters() {
  let listed = 0;
  groups.forEach(function(g) {
    let shown = 0;
    g.entries.forEach(function(e) {
      const m = matchesFilters(e);
      e.btn.hidden = !m;
      if (m) shown++;
    });
    listed += shown;
    g.el.hidden = shown === 0;
    const open = shown > 0 && (g.expanded || (!!filters.query && g.forced !== false));
    g.el.classList.toggle('open', open);
    g.body.hidden = !open;
    g.toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  const empty = document.getElementById('line-groups-empty');
  if (empty) empty.hidden = listed > 0;

  const on  = document.getElementById('toggle-all-on');
  const off = document.getElementById('toggle-all-off');
  if (on && off) {
    on.textContent  = filtersActive() ? 'Show listed' : 'Show all';
    off.textContent = filtersActive() ? 'Hide listed' : 'Hide all';
    on.disabled = off.disabled = listed === 0;
  }
  updateGroupStates();
}

// Each group's "3/14" count (lines showing out of those
// listed) and its switch: on, off or mixed
function updateGroupStates() {
  groups.forEach(function(g) {
    const listed = g.entries.filter(matchesFilters);
    const onCount = listed.filter(function(e) { return e.on; }).length;
    g.count.textContent = onCount + '/' + listed.length;
    g.count.title = onCount + ' of ' + listed.length + ' lines showing';
    const state = onCount === 0 ? 'false' : onCount === listed.length ? 'true' : 'mixed';
    g.switchBtn.setAttribute('aria-checked', state);
    g.switchBtn.setAttribute('aria-label',
      (state === 'true' ? 'Hide all ' : 'Show all ') + g.name + ' lines');
  });
}

function initFilters() {
  const search = document.getElementById('line-search');
  if (search) {
    search.addEventListener('input', function() {
      filters.query = search.value.trim().toLowerCase();
      groups.forEach(function(g) { g.forced = undefined; });
      applyFilters();
    });
    search.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && search.value) {
        e.stopPropagation(); // don't also close the phone drawer
        search.value = '';
        filters.query = '';
        applyFilters();
      }
    });
  }

  // Chip rows: data-filter names the filter, data-value its value
  document.querySelectorAll('.filter-chips').forEach(function(row) {
    row.addEventListener('click', function(e) {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      filters[row.dataset.filter] = chip.dataset.value;
      row.querySelectorAll('.filter-chip').forEach(function(c) {
        c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
      });
      applyFilters();
    });
  });
}

function resetFilters() {
  filters.query = '';
  filters.region = 'all';
  filters.status = 'all';
  const search = document.getElementById('line-search');
  if (search) search.value = '';
  document.querySelectorAll('.filter-chips').forEach(function(row) {
    row.querySelectorAll('.filter-chip').forEach(function(c) {
      c.setAttribute('aria-pressed', c.dataset.value === 'all' ? 'true' : 'false');
    });
  });
  groups.forEach(function(g) { g.expanded = false; g.forced = undefined; });
}

// -------------------------------------------------------
// refresh()
// -------------------------------------------------------
// Brings everything that depends on which lines are shown
// into step: row highlights, group counts, the legend,
// station markers and the Reset button. Batched to once
// per frame, so switching many lines at once stays cheap.
let refreshQueued = false;
function refresh() {
  if (refreshQueued) return;
  refreshQueued = true;
  requestAnimationFrame(function() {
    refreshQueued = false;
    lineEntries.forEach(function(e) {
      if (!e.btn) return;
      e.btn.classList.toggle('active', e.on);
      e.btn.classList.toggle('loading', e.on && !lineShown(e));
    });
    updateGroupStates();
    updateLegend();
    syncStationsToLines();
    updateStationZoom();
    const btn = document.getElementById('reset-btn');
    if (btn) btn.style.display = isDefaultState() ? 'none' : 'block';
  });
}

// -------------------------------------------------------
// HISTORICAL STATION LAYERS
// -------------------------------------------------------

// -------------------------------------------------------
// loadHistoricalStations(lineId, file, colour)
// -------------------------------------------------------
// Fetches a historical station GeoJSON file and renders
// each point as a coloured circle marker. Markers are
// filtered by the line ID in the GeoJSON properties so
// that a single file can contain stations for multiple
// lines without them appearing on the wrong line's layer.
// Called by loadLine the first time the line is loaded.
//
// lineId  — the line ID to filter features by
// file    — path to the GeoJSON file
// colour  — fill colour for the markers (defaults to red)
function loadHistoricalStations(lineId, file, colour) {
  const markerColour = colour || '#c0392b';

  fetch(file)
    .then(r => r.json())
    .then(data => {
      const layer = L.geoJSON(data, {

        // Only include features whose "line" property matches this lineId
        filter: function(feature) {
          return feature.properties.line === lineId;
        },

        // Render each point as a small filled circle marker in the stations pane
        pointToLayer: function(feature, latlng) {
          return L.circleMarker(latlng, {
            radius: 5,
            fillColor: markerColour,
            color: 'white',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.9,
            pane: 'stationsPane' // ensures markers sit above line layers
          });
        },

        // Add tooltip and popup to each station marker
        onEachFeature: function(feature, layer) {
          const p  = feature.properties;
          const id = stationToId(p.name); // convert display name to URL slug
          layer.stationId = id;

          layer.bindTooltip(p.name, {
            permanent: false,
            direction: 'top',
            offset: [0, -8]
          });

          layer.bindPopup(
            '<strong>' + p.name + '</strong><br>' +
            '<span style="font-size:11px;color:' + markerColour + ';">Closed</span><br>' +
            '<span style="font-size:11px;color:#666;">' + (p.notes || '') + '</span><br>' +
            '<a href="station.html?id=' + id + '" style="font-size:12px;color:#1D9E75;">View station info →</a>'
          );
          addTouchTarget(layer);
        }

      });

      layer.allMarkers = layer.getLayers(); // kept so de-duplicated ones can return
      historicalStationLayers[lineId] = layer;
      refresh(); // shown only while its line is shown
    })
    .catch(function(err) { console.error('Could not load stations from ' + file, err); });
}

// -------------------------------------------------------
// STATIONS LAYER (current network)
// -------------------------------------------------------

// Explicit name → ID slug overrides for stations whose
// GeoJSON name can't be derived by the generic algorithm
const stationNameOverrides = {
  'Kilwaughter Halt':     'killwaughter',
  'Derry~Londonderry':  'derry-londonderry',
  'Belfast Lanyon Place': 'lanyon-place',
  'Trooperslane':         'trooperslane',
  'Dhu Varren':           'duvarren'
};

// Display name overrides — used in tooltips and popups
// when the GeoJSON name is not the preferred display form
const stationDisplayNames = {
  'Derry~Londonderry':    'Derry~Londonderry',
  'Belfast Lanyon Place': 'Lanyon Place',
  'Dhu Varren':           'Dhu Varren'
};

// -------------------------------------------------------
// stationToId(name)
// -------------------------------------------------------
// Converts a GeoJSON station name to a URL-safe station
// page ID slug. Checks stationNameOverrides first, then
// applies a generic slug algorithm.
function stationToId(name) {
  if (stationNameOverrides[name]) return stationNameOverrides[name];
  return name
    .toLowerCase()
    .replace(/[~]/g, '')         // strip tildes
    .replace(/\s+/g, '-')        // spaces to hyphens
    .replace(/[^a-z0-9-]/g, '') // strip other special characters
    .replace(/-+/g, '-');        // collapse consecutive hyphens
}

// Station id → map names of the current lines that call there,
// so a station can be hidden once all of its lines are hidden
const currentStationLines = {};
LINES_CONFIG.current.forEach(function(line) {
  (line.stations || []).forEach(function(stnId) {
    (currentStationLines[stnId] = currentStationLines[stnId] || []).push(line.mapName);
  });
});

// Every current station marker, kept so hidden ones can be re-added
const currentStationMarkers = [];

// Create the current stations GeoJSON layer (initially empty)
// and populate it after the stations.geojson fetch below
const stationLayer = L.geoJSON(null, {

  // Only render points that are operated by Translink NI Railways
  filter: function(feature) {
    return feature.geometry.type === 'Point' &&
      feature.properties.operator === 'Translink NI Railways';
  },

  // Render each station as a white circle marker with a dark border,
  // placed in the stationsPane so it renders above line layers
  pointToLayer: function(feature, latlng) {
    return L.circleMarker(latlng, {
      radius: 5,
      fillColor: 'white',
      color: '#1a1a2e',
      weight: 2,
      opacity: 1,
      fillOpacity: 1,
      pane: 'stationsPane'
    });
  },

  // Add tooltip and popup to each station marker.
  // Popup includes a "formerly known as" note where applicable,
  // plus a link to the station detail page.
  onEachFeature: function(feature, layer) {
    const rawName = feature.properties.name;
    if (!rawName) return;

    const displayName = stationDisplayNames[rawName] || rawName;
    const id = stationToId(rawName);
    layer.stationLines = currentStationLines[id] || [];
    layer.stationId = id;
    currentStationMarkers.push(layer);

    layer.bindTooltip(displayName, {
      permanent: false,
      direction: 'top',
      offset: [0, -8]
    });

    layer.bindPopup(
      '<strong>' + displayName + '</strong><br>' +
      (feature.properties.formerly
        ? '<em style="font-size:11px;color:#8e44ad;">Formerly: ' + feature.properties.formerly + '</em><br>'
        : '') +
      '<a href="station.html?id=' + id + '" style="font-size:12px;color:#1D9E75;">View station info →</a>'
    );
    addTouchTarget(layer);
  }

});

// Fetch the station GeoJSON and populate the layer
fetch('data/stations.geojson')
  .then(response => response.json())
  .then(data => {
    stationLayer.addData(data);
    stationLayer.addTo(map);
    refresh();
  });

// -------------------------------------------------------
// FORMER STATIONS ON TODAY'S LINES
// -------------------------------------------------------
// Closed stations on lines that are still open (York Road,
// Templepatrick, Goraghwood …), drawn as small grey markers.
// Each follows the current lines it was on (properties.lines,
// LINES_CONFIG ids) and is shown while any of them is shown.
const formerStationMarkers = [];
const formerStationLayer = L.layerGroup().addTo(map);

fetch('data/former-stations.geojson')
  .then(r => r.json())
  .then(data => {
    L.geoJSON(data, {
      pointToLayer: function(feature, latlng) {
        return L.circleMarker(latlng, {
          radius: 4,
          fillColor: '#9aa3ad',
          color: 'white',
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.95,
          pane: 'stationsPane'
        });
      },
      onEachFeature: function(feature, layer) {
        const p = feature.properties;
        const id = p.id || stationToId(p.name);
        layer.stationId = id;
        layer.stationLines = (p.lines || [p.line]).map(function(lineId) {
          const conf = LINES_CONFIG.current.find(function(l) { return l.id === lineId; });
          return conf ? conf.mapName : null;
        }).filter(Boolean);
        formerStationMarkers.push(layer);
        layer.bindTooltip(p.name + ' (closed)', { permanent: false, direction: 'top', offset: [0, -6] });
        layer.bindPopup(
          '<strong>' + p.name + '</strong><br>' +
          '<span style="font-size:11px;color:#888;">Closed station on a line still in use</span><br>' +
          '<span style="font-size:11px;color:#666;">' + (p.notes || '') + '</span><br>' +
          '<a href="station.html?id=' + id + '" style="font-size:12px;color:#1D9E75;">View station info →</a>'
        );
        addTouchTarget(layer);
      }
    });
    refresh();
  });

// -------------------------------------------------------
// syncStationsToLines()
// -------------------------------------------------------
// Shows each station only while at least one line it is on
// is shown. Historical and tramway station layers follow
// their own line; a current station follows the current
// lines that call there (from LINES_CONFIG station lists).
// A current station on no listed line follows the network
// as a whole. Called from refresh().
//
// A station shared by several shown lines (a junction such
// as Goraghwood or Enniskillen) is drawn once: a current
// station marker wins, then the first shown historical or
// tramway line in LINES_CONFIG order, then the grey marker
// for a closed station on a line still in use.
function syncStationsToLines() {
  const drawn = {}; // station id -> already has a marker

  function currentShown(mapName) {
    return !!currentLayers[mapName] && map.hasLayer(currentLayers[mapName]);
  }
  const anyCurrentOn = Object.keys(currentLayers).some(currentShown);

  currentStationMarkers.forEach(function(marker) {
    const on = marker.stationLines.length
      ? marker.stationLines.some(currentShown)
      : anyCurrentOn;
    if (on) drawn[marker.stationId] = true;
    if (on && !stationLayer.hasLayer(marker)) stationLayer.addLayer(marker);
    if (!on && stationLayer.hasLayer(marker)) stationLayer.removeLayer(marker);
  });

  lineEntries.forEach(function(entry) {
    if (entry.kind === 'current') return;
    const stations = historicalStationLayers[entry.id];
    if (!stations) return;
    if (!lineShown(entry)) {
      if (map.hasLayer(stations)) map.removeLayer(stations);
      return;
    }
    stations.allMarkers.forEach(function(marker) {
      const dup = drawn[marker.stationId];
      drawn[marker.stationId] = true;
      if (dup && stations.hasLayer(marker)) stations.removeLayer(marker);
      if (!dup && !stations.hasLayer(marker)) stations.addLayer(marker);
    });
    if (!map.hasLayer(stations)) stations.addTo(map);
  });

  formerStationMarkers.forEach(function(marker) {
    const on = !drawn[marker.stationId] && marker.stationLines.some(currentShown);
    if (on && !formerStationLayer.hasLayer(marker)) formerStationLayer.addLayer(marker);
    if (!on && formerStationLayer.hasLayer(marker)) formerStationLayer.removeLayer(marker);
  });
}

// -------------------------------------------------------
// STATIONS AND ZOOM
// -------------------------------------------------------
// Below STATION_MIN_ZOOM the station dots (and their touch
// targets, which share the pane) are hidden, so the island-
// wide view isn't buried in dots. A small note says why.
const stationZoomNote = L.control({ position: 'bottomleft' });
stationZoomNote.onAdd = function() {
  const div = L.DomUtil.create('div', 'station-zoom-note');
  div.textContent = 'Zoom in to see stations';
  return div;
};
stationZoomNote.addTo(map);

function updateStationZoom() {
  const hide = map.getZoom() < STATION_MIN_ZOOM;
  map.getPane('stationsPane').style.display = hide ? 'none' : '';
  const note = stationZoomNote.getContainer();
  if (note) note.hidden = !(hide && lineEntries.some(function(e) { return e.on; }));
}
map.on('zoomend', updateStationZoom);

// -------------------------------------------------------
// RESET, SHOW ALL AND HIDE ALL
// -------------------------------------------------------

// -------------------------------------------------------
// isDefaultState()
// -------------------------------------------------------
// True when exactly the default lines are switched on and
// the old map is off. Decides whether Reset is shown.
function isDefaultState() {
  return lineEntries.every(function(e) { return e.on === e.defaultOn; }) &&
         !map.hasLayer(oldMapLayer);
}

function showDefaultLines() {
  lineEntries.forEach(function(e) { setLine(e, e.defaultOn, { quiet: true }); });
}

// -------------------------------------------------------
// initResetButton()
// -------------------------------------------------------
// Reset brings back the default lines, clears the search and
// filters, folds the groups, turns the old map off and
// returns the map to its opening view.
function initResetButton() {
  const btn = document.getElementById('reset-btn');
  if (!btn) return;
  btn.style.display = 'none'; // hidden initially (we're in default state)

  btn.addEventListener('click', function() {
    showDefaultLines();
    resetFilters();
    applyFilters();
    setOldMap(false);
    map.setView(DEFAULT_VIEW.center, DEFAULT_VIEW.zoom);
    refresh();
  });
}

// -------------------------------------------------------
// initToggleAll()
// -------------------------------------------------------
// "Show all" / "Hide all" act on the lines listed in the
// sidebar: every line, or just the ones matching the search
// and filters (the buttons then read "Show listed" /
// "Hide listed").
function initToggleAll() {
  function setListed(on) {
    lineEntries.forEach(function(e) {
      if (matchesFilters(e)) setLine(e, on, { quiet: true });
    });
    refresh();
  }
  const on  = document.getElementById('toggle-all-on');
  const off = document.getElementById('toggle-all-off');
  if (on)  on.addEventListener('click', function() { setListed(true); });
  if (off) off.addEventListener('click', function() { setListed(false); });
}

// -------------------------------------------------------
// START-UP
// -------------------------------------------------------
// Builds the sidebar, then shows the opening lines:
//
//   ?highlight=<id>        — today's network plus this line,
//                            fitted (its group opened)
//   ?lat=<n>&lng=<n>       — centre the map here
//   ?zoom=<n>              — zoom level for lat/lng
//                            (15 alone, 14 with highlight)
//
// Used by station pages and line pages ("View on map").
buildSidebar();
initFilters();
applyFilters();
initToggleAll();
initResetButton();
initOldMap();

(function openingLines() {
  const params      = new URLSearchParams(window.location.search);
  const highlight   = lineById[params.get('highlight')];
  const lat         = parseFloat(params.get('lat'));
  const lng         = parseFloat(params.get('lng'));
  const zoom        = parseInt(params.get('zoom'), 10);
  const hasPoint    = !isNaN(lat) && !isNaN(lng);

  if (highlight) {
    lineEntries.forEach(function(e) {
      if (e.kind === 'current') setLine(e, true, { quiet: true });
    });
    highlight.group.expanded = true;
    applyFilters();
    setLine(highlight, true, {
      quiet: true,
      fit: !hasPoint,
      view: hasPoint ? { center: [lat, lng], zoom: zoom || 14 } : null
    });
  } else {
    showDefaultLines();
    if (hasPoint) map.setView([lat, lng], zoom || 15);
  }
  refresh();
})();
