// -------------------------------------------------------
// MAP.JS — interactive map page controller
// -------------------------------------------------------
// Drives index.html. Sets up a Leaflet map of Northern
// Ireland showing the current NI Railways network and
// historical closed lines. All line and station data is
// sourced from:
//
//   data/current-network.geojson   — current NI Railways routes + stations
//   data/stations.geojson          — current station points
//   lines/geo-json/<id>.geojson    — individual historical/tramway line files
//   data/<id>-stations.geojson     — historical station point files
//   data/former-stations.geojson   — closed stations on lines still in use
//
// Line metadata (colours, IDs, station file paths) comes
// from LINES_CONFIG (lines-config.js), which must be
// loaded before this script.
//
// On page load:
//   • Every line (current, historical, tramway) is shown
//     by default; each can be toggled via the sidebar
//   • Stations show only while a line they are on is shown
//   • URL params ?highlight=<id>, ?lat=, ?lng=, ?zoom=
//     allow external links to open the map pre-focused
//     on a specific line or location
// -------------------------------------------------------

// -------------------------------------------------------
// MAP SETUP
// -------------------------------------------------------

// Constrain panning to a bounding box around Ireland /
// Northern Ireland so users can't scroll off into the ocean
const map = L.map('map', {
  maxBounds: [
    [51.5, -11.0],  // south-west corner
    [59.0,  -4.0]   // north-east corner
  ],
  maxBoundsViscosity: 0.8, // how firmly the map snaps back (0–1)
  minZoom: 6               // don't allow zooming out too far
}).setView([54.7, -6.7], 8); // default centre: approximately mid-Ulster

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors'
}).addTo(map);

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
  updateResetButton();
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
// LAYER STORAGE
// -------------------------------------------------------
// These objects act as registries so we can add/remove
// layers by key (name or id) without keeping global refs.
const historicalLayers        = {}; // id → L.featureGroup (historical lines)
const currentLayers           = {}; // name → L.featureGroup (current network lines)
const historicalStationLayers = {}; // id → L.geoJSON (historical station markers)
const tramwayLayers           = {}; // id → L.featureGroup (tramway lines)

// -------------------------------------------------------
// LEGEND
// -------------------------------------------------------
// Leaflet custom control rendered bottom-right.
// Three sections: Current Network, Historical Lines, Tramways.
// Sections are hidden until at least one entry is added to them.

const legend = L.control({ position: 'bottomright' });

legend.onAdd = function() {
  const wrapper = L.DomUtil.create('div', 'map-legend-wrapper');
  const div = L.DomUtil.create('div', 'map-legend');
  div.id = 'map-legend';
  L.DomEvent.disableScrollPropagation(div); // prevent map scroll when scrolling legend

  // Scroll-fade arrow — hides when the user has scrolled to the bottom
  const arrow = L.DomUtil.create('div', 'legend-scroll-arrow');
  arrow.innerHTML = '▾';
  wrapper.appendChild(div);

  div.addEventListener('scroll', function() {
    const atBottom = div.scrollTop + div.clientHeight >= div.scrollHeight - 4;
    arrow.style.opacity = atBottom ? '0' : '1';
  });

  div.innerHTML = `
    <div class="legend-title">Current Network</div>
    <div id="legend-current-entries"></div>
    <div id="legend-historical-section" style="display:none">
      <div class="legend-divider"></div>
      <div class="legend-title">Historical Lines</div>
      <div id="legend-historical-entries"></div>
    </div>
    <div id="legend-tramway-section" style="display:none">
      <div class="legend-divider"></div>
      <div class="legend-title">Tramways</div>
      <div id="legend-tramway-entries"></div>
    </div>
  `;

  wrapper.appendChild(arrow);
  return wrapper;
};

legend.addTo(map);

// -------------------------------------------------------
// addLegendEntry(name, colour)
// -------------------------------------------------------
// Adds a solid-line entry to the Current Network section
// of the legend. No-op if an entry for this name already exists.
function addLegendEntry(name, colour) {
  const container = document.getElementById('legend-current-entries');
  if (document.getElementById('legend-' + name)) return; // already added

  const row = document.createElement('div');
  row.className = 'legend-row';
  row.id = 'legend-' + name;
  row.innerHTML = `
    <span class="legend-line" style="background:${colour}"></span>
    ${name}
  `;
  container.appendChild(row);
}

// -------------------------------------------------------
// ensureHistoricalSection()
// -------------------------------------------------------
// Makes the Historical Lines section of the legend visible.
// Called lazily the first time a historical entry is added.
function ensureHistoricalSection() {
  document.getElementById('legend-historical-section').style.display = 'block';
}

// -------------------------------------------------------
// addHistoricalLegendEntry(name, colour)
// -------------------------------------------------------
// Adds a dashed-line entry to the Historical Lines section.
// No-op if an entry for this name already exists.
function addHistoricalLegendEntry(name, colour) {
  ensureHistoricalSection();
  const container = document.getElementById('legend-historical-entries');
  if (document.getElementById('legend-hist-' + name)) return;

  const row = document.createElement('div');
  row.className = 'legend-row';
  row.id = 'legend-hist-' + name;
  // Repeating-linear-gradient produces a dashed appearance in the legend swatch
  row.innerHTML = `
    <span class="legend-line legend-historical" style="background: repeating-linear-gradient(90deg, ${colour} 0px, ${colour} 6px, transparent 6px, transparent 10px)"></span>
    ${name}
  `;
  container.appendChild(row);
}

// -------------------------------------------------------
// addTramwayLegendEntry(name, colour)
// -------------------------------------------------------
// Adds a dashed-line entry to the Tramways section.
// Also makes the Tramways section visible if it was hidden.
// No-op if an entry for this name already exists.
function addTramwayLegendEntry(name, colour) {
  document.getElementById('legend-tramway-section').style.display = 'block';
  const container = document.getElementById('legend-tramway-entries');
  if (document.getElementById('legend-tram-' + name)) return;

  const row = document.createElement('div');
  row.className = 'legend-row';
  row.id = 'legend-tram-' + name;
  row.innerHTML = `
    <span class="legend-line legend-historical" style="background: repeating-linear-gradient(90deg, ${colour} 0px, ${colour} 6px, transparent 6px, transparent 10px)"></span>
    ${name}
  `;
  container.appendChild(row);
}

// -------------------------------------------------------
// HELPER FUNCTIONS
// -------------------------------------------------------

// -------------------------------------------------------
// addSidebarButton(name, type, color, onClick, infoId)
// -------------------------------------------------------
// Creates and appends a toggle button to the appropriate
// sidebar section (.sidebar-current, .sidebar-historical,
// or .sidebar-tramway). The button has two parts:
//   mainArea — clicking this toggles the layer on/off
//   infoLink — clicking "Info" navigates to the line page
//
// name    — label text
// type    — "current" | "historical" | "tramway"
// color   — hex colour for the dot and left border
// onClick — callback to toggle the map layer
// infoId  — line ID for the Info link (null = no link)
function addSidebarButton(name, type, color, onClick, infoId) {
  const sidebar = document.querySelector('.sidebar-' + type);

  const btn = document.createElement('div');
  btn.className = 'line-btn';
  btn.style.setProperty('--line-color', color); // CSS variable used for the active border

  const mainArea = document.createElement('div');
  mainArea.className = 'line-btn-main';
  mainArea.innerHTML =
    '<span class="line-dot" style="background:' + color + '"></span>' +
    '<span>' + name + '</span>';

  mainArea.addEventListener('click', function() {
    onClick();                    // toggle the layer
    btn.classList.toggle('active'); // toggle the button's active appearance
    updateResetButton();           // check if the reset button should be visible
  });

  btn.appendChild(mainArea);

  // "Info" link — only added if an infoId was supplied
  if (infoId) {
    const infoLink = document.createElement('a');
    infoLink.className = 'line-btn-info';
    infoLink.href = 'line.html?id=' + infoId;
    infoLink.title = 'View line information';
    infoLink.innerHTML = 'Info';
    btn.appendChild(infoLink);
  }

  sidebar.appendChild(btn);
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
function borderArrows(conf) {
  if (!conf || !conf.border) return [];
  return conf.border.map(function(b) {
    const labelLeft = Math.sin(b.bearing * Math.PI / 180) < 0;
    const html =
      '<div class="border-arrow" style="--line-color:' + conf.colour + '">' +
        '<span class="border-arrow-icon" style="transform:rotate(' + b.bearing + 'deg)">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 L20 13 H15 V21 H9 V13 H4 Z"/></svg>' +
        '</span>' +
      '</div>';
    const label =
      '<strong>To Rep. of Ireland</strong>' +
      (b.to ? '<span>' + b.to + '</span>' : '');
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
        const credit = (data.features[0] && data.features[0].properties.attribution) || null;
        group.addLayer(L.geoJSON(data, {
          style: { color: '#1a1a2e', weight: 7, opacity: 0.35, dashArray: '2 7', lineCap: 'round', lineJoin: 'round' }
        }));
        group.addLayer(L.geoJSON(data, {
          attribution: credit,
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
// CURRENT NETWORK
// -------------------------------------------------------

// Build mapName → id and mapName → colour lookup tables
// so we can match GeoJSON feature names to LINES_CONFIG data
const currentLineInfoIds = {};
const currentLineColours = {};
LINES_CONFIG.current.forEach(function(line) {
  currentLineInfoIds[line.mapName] = line.id;
  currentLineColours[line.mapName] = line.colour;
});

// Fetch the current network GeoJSON and create one layerGroup
// per line feature (each line = one MultiLineString feature)
const currentPromise = fetch('data/current-network.geojson')
  .then(response => response.json())
  .then(data => {
    // Filter to MultiLineString features only; exclude the Enterprise
    // Dublin–Belfast feature (it shares track with Belfast–Newry)
    const lineFeatures = data.features.filter(function(f) {
      return f.geometry.type === 'MultiLineString' &&
             f.properties.name !== 'Enterprise Dublin - Belfast';
    });

    lineFeatures.forEach(function(feature) {
      const name   = feature.properties.name || 'NI Railways';
      const colour = currentLineColours[name] || '#1D9E75';
      const featureGeoJSON = { type: 'FeatureCollection', features: [feature] };

      // Two-layer rendering gives a "track-bed and rail" visual effect:
      // Outer layer — wide dark casing (simulates the track bed / sleepers)
      const outerLayer = L.geoJSON(featureGeoJSON, {
        style: { color: '#1a1a2e', weight: 9, opacity: 0.5, lineJoin: 'round', lineCap: 'round' }
      });

      // Inner layer — narrow coloured rail on top, with popup on click
      const innerLayer = L.geoJSON(featureGeoJSON, {
        style: { color: colour, weight: 4, opacity: 1, lineJoin: 'round', lineCap: 'round' },
        onEachFeature: function(feat, lyr) {
          lyr.bindPopup('<strong>' + name + '</strong>');
        }
      });

      // Group both layers (and any border arrows) so they toggle together
      const conf = LINES_CONFIG.current.find(function(l) { return l.mapName === name; });
      const trackGroup = L.featureGroup([outerLayer, innerLayer].concat(borderArrows(conf))); // featureGroup so getBounds() works
      currentLayers[name] = trackGroup;
      addFormerRoutes(conf, trackGroup);

      addLegendEntry(name, colour);
      const infoId = currentLineInfoIds[name] || null;

      // Sidebar button: click to toggle layer, fit map to line bounds when turned on
      addSidebarButton(name, 'current', colour, function() {
        if (map.hasLayer(trackGroup)) {
          map.removeLayer(trackGroup);
        } else {
          trackGroup.addTo(map);
          map.fitBounds(innerLayer.getBounds(), { padding: [40, 40] });
        }
      }, infoId);
    });
  });

// -------------------------------------------------------
// HISTORICAL LINES
// -------------------------------------------------------

// Merge historical and tramway lines into a single list,
// adding a tramway flag so they can be routed to the
// correct layer store and sidebar section
const historicalLines = [
  ...LINES_CONFIG.historical.map(function(l) { return Object.assign({}, l, { tramway: false }); }),
  ...LINES_CONFIG.tramway.map(function(l)    { return Object.assign({}, l, { tramway: true  }); })
];

const historicalPromises = historicalLines.map(function(line) {
  return fetch(line.file)
    .then(response => response.json())
    .then(data => {
      const dash = '10 6'; // dashArray shared by both inner and outer layers

      // Two-layer rendering for historical lines too, but with lower opacity
      // Outer casing layer
      const outerLayer = L.geoJSON(data, {
        style: { color: '#1a1a2e', weight: 7, opacity: 0.45, dashArray: dash, lineJoin: 'round', lineCap: 'round' }
      });

      // Inner coloured dashed layer with popup showing operator and open/close years.
      // A route traced from a source that needs credit carries an "attribution"
      // property; Leaflet shows it in the map corner while the line is visible.
      const routeCredit = (data.features[0] && data.features[0].properties.attribution) || null;
      const innerLayer = L.geoJSON(data, {
        attribution: routeCredit,
        style: { color: line.colour, weight: 2.5, opacity: 1, dashArray: dash, lineJoin: 'round', lineCap: 'round' },
        onEachFeature: function(feature, lyr) {
          lyr.bindPopup(
            '<strong>' + line.name + '</strong><br>' +
            feature.properties.operator + '<br>' +
            'Opened: ' + feature.properties.year_opened +
            ' &nbsp;|&nbsp; Closed: ' + feature.properties.year_closed + '<br><br>' +
            '<em>' + feature.properties.description + '</em>'
          );
        }
      });

      const trackGroup = L.featureGroup([outerLayer, innerLayer].concat(borderArrows(line))); // featureGroup so getBounds() works

      // Store in the appropriate registry and add a legend entry
      if (line.tramway) {
        tramwayLayers[line.id] = trackGroup;
        addTramwayLegendEntry(line.name, line.colour);
      } else {
        historicalLayers[line.id] = trackGroup;
        addHistoricalLegendEntry(line.name, line.colour);
      }

      const sidebarType = line.tramway ? 'tramway' : 'historical';

      // Sidebar button: click to toggle layer and fit bounds
      addSidebarButton(line.name, sidebarType, line.colour, function() {
        if (map.hasLayer(trackGroup)) {
          map.removeLayer(trackGroup);
        } else {
          trackGroup.addTo(map);
          map.fitBounds(innerLayer.getBounds(), { padding: [40, 40] });
        }
      }, line.id);
    });
});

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
      syncStationsToLines(); // shown only while its line is shown
    });
}

// Load historical station markers for every line that has a stationFile
[...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(line) {
  if (line.stationFile) {
    loadHistoricalStations(line.id, line.stationFile, line.colour);
  }
});

// -------------------------------------------------------
// STATIONS LAYER (current network)
// -------------------------------------------------------

// Tracks whether the current station layer is visible.
// Currently always true on load; could be wired to a UI toggle.
const stationsVisible = { value: true };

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
    syncStationsToLines();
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
    syncStationsToLines();
  });

// -------------------------------------------------------
// syncStationsToLines()
// -------------------------------------------------------
// Shows each station only while at least one line it is on
// is shown. Historical and tramway station layers follow
// their own line; a current station follows the current
// lines that call there (from LINES_CONFIG station lists).
// A current station on no listed line follows the network
// as a whole. Called after any line is shown or hidden.
//
// A station shared by several shown lines (a junction such
// as Goraghwood or Enniskillen) is drawn once: a current
// station marker wins, then the first shown historical or
// tramway line in LINES_CONFIG order, then the grey marker
// for a closed station on a line still in use.
function syncStationsToLines() {
  const drawn = {}; // station id -> already has a marker

  const anyCurrentOn = Object.keys(currentLayers).some(function(name) {
    return map.hasLayer(currentLayers[name]);
  });
  currentStationMarkers.forEach(function(marker) {
    const on = marker.stationLines.length
      ? marker.stationLines.some(function(name) {
          return currentLayers[name] && map.hasLayer(currentLayers[name]);
        })
      : anyCurrentOn;
    if (on) drawn[marker.stationId] = true;
    if (on && !stationLayer.hasLayer(marker)) stationLayer.addLayer(marker);
    if (!on && stationLayer.hasLayer(marker)) stationLayer.removeLayer(marker);
  });

  [...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(conf) {
    const stations = historicalStationLayers[conf.id];
    if (!stations) return;
    const line = historicalLayers[conf.id] || tramwayLayers[conf.id];
    const on = !!line && map.hasLayer(line);
    if (!on) {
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
    const on = !drawn[marker.stationId] && marker.stationLines.some(function(name) {
      return currentLayers[name] && map.hasLayer(currentLayers[name]);
    });
    if (on && !formerStationLayer.hasLayer(marker)) formerStationLayer.addLayer(marker);
    if (!on && formerStationLayer.hasLayer(marker)) formerStationLayer.removeLayer(marker);
  });
}

// -------------------------------------------------------
// RESET BUTTON
// -------------------------------------------------------

// -------------------------------------------------------
// isDefaultState()
// -------------------------------------------------------
// Returns true if the map is in the default state:
// every current, historical and tramway line visible.
// Used to decide whether the Reset button should show.
function isDefaultState() {
  const allCurrentOn = Object.keys(currentLayers).every(function(name) {
    return map.hasLayer(currentLayers[name]);
  });

  const allHistoricalOn = Object.keys(historicalLayers).every(function(id) {
    return map.hasLayer(historicalLayers[id]);
  }) && Object.keys(tramwayLayers).every(function(id) {
    return map.hasLayer(tramwayLayers[id]);
  });

  return allCurrentOn && allHistoricalOn && !map.hasLayer(oldMapLayer);
}

// -------------------------------------------------------
// updateResetButton()
// -------------------------------------------------------
// Shows or hides the Reset button depending on whether the
// map has been modified from the default state. Every line
// toggle ends here, so it also syncs station visibility.
function updateResetButton() {
  syncStationsToLines(); // keep stations in step with their lines
  const btn = document.getElementById('reset-btn');
  if (!btn) return;
  btn.style.display = isDefaultState() ? 'none' : 'block';
}

// -------------------------------------------------------
// initResetButton()
// -------------------------------------------------------
// Wires up the Reset button click handler. On click:
//   • shows every line (current, historical, tramway)
//   • marks every sidebar button active
//   • resets the map view to the default NI overview
function initResetButton() {
  const btn = document.getElementById('reset-btn');
  btn.style.display = 'none'; // hidden initially (we're in default state)

  btn.addEventListener('click', function() {
    showAllLines();
    setOldMap(false); // turn the old map off too
    map.setView([54.7, -6.7], 8); // return to default NI overview
    updateResetButton();
  });
}

// -------------------------------------------------------
// showAllLines()
// -------------------------------------------------------
// Turns on every current, historical and tramway line and
// marks every sidebar button active (stations follow when
// updateResetButton runs). This is the map's default state.
function showAllLines() {
  [currentLayers, historicalLayers, tramwayLayers].forEach(function(store) {
    Object.keys(store).forEach(function(key) {
      if (!map.hasLayer(store[key])) store[key].addTo(map);
    });
  });
  document.querySelectorAll('.line-btn:not(.oldmap-btn)').forEach(function(btn) {
    btn.classList.add('active');
  });
}

// -------------------------------------------------------
// TOGGLE ALL
// -------------------------------------------------------

// -------------------------------------------------------
// initToggleAll()
// -------------------------------------------------------
// Wires up the "Show All" and "Hide All" sidebar buttons.
//
// Show All: turns on every line; their stations follow.
// Hide All: turns off all layers and deactivates all buttons.
function initToggleAll() {
  document.getElementById('toggle-all-on').addEventListener('click', function() {
    showAllLines();
    updateResetButton();
  });

  document.getElementById('toggle-all-off').addEventListener('click', function() {
    // Turn off all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (map.hasLayer(currentLayers[name])) {
        map.removeLayer(currentLayers[name]);
      }
    });

    // Turn off all historical and tramway layers (stations follow via updateResetButton)
    Object.keys(historicalLayers).concat(Object.keys(tramwayLayers)).forEach(function(id) {
      const layer = historicalLayers[id] || tramwayLayers[id];
      if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });

    // Deactivate all sidebar buttons
    document.querySelectorAll('.line-btn:not(.oldmap-btn)').forEach(function(btn) {
      btn.classList.remove('active');
    });

    updateResetButton();
  });
}

// -------------------------------------------------------
// HIGHLIGHT ON LOAD
// -------------------------------------------------------
// After all layers have been created, show current lines
// and handle URL parameters that request a specific view.

Promise.all([currentPromise, ...historicalPromises]).then(function() {
  // Default state: every line visible. A ?highlight= link instead
  // opens with the current network plus the requested line only.
  if (new URLSearchParams(window.location.search).get('highlight')) {
    Object.keys(currentLayers).forEach(function(name) {
      currentLayers[name].addTo(map);
    });
    document.querySelectorAll('.sidebar-current .line-btn').forEach(function(btn) {
      btn.classList.add('active');
    });
  } else {
    showAllLines();
  }

  initResetButton();
  initToggleAll();
  initOldMap();
  highlightLineOnLoad(); // handle any ?highlight= / ?lat= params
  updateResetButton();   // also brings stations in line with the lines shown
});

// -------------------------------------------------------
// highlightLineOnLoad()
// -------------------------------------------------------
// Reads URL query parameters and adjusts the map view:
//
//   ?highlight=<id>        — show and fit to this line
//   ?lat=<n>&lng=<n>       — centre the map here (no fitting)
//   ?zoom=<n>              — set zoom level (default 15)
//
// Used by station pages ("View on map" button) and line
// pages ("View on map" button) to open the map pre-focused.
function highlightLineOnLoad() {
  const params      = new URLSearchParams(window.location.search);
  const highlightId = params.get('highlight');
  const lat         = params.get('lat');
  const lng         = params.get('lng');
  const zoom        = params.get('zoom');

  // If only coordinates are provided (no line to highlight),
  // just pan to that location
  if (!highlightId && lat && lng) {
    map.setView([parseFloat(lat), parseFloat(lng)], parseInt(zoom) || 15);
    return;
  }

  if (!highlightId) return; // nothing to do

  // Check historical and tramway layers first
  if (historicalLayers[highlightId] || tramwayLayers[highlightId]) {
    const layer = historicalLayers[highlightId] || tramwayLayers[highlightId];
    layer.addTo(map);
    activateSidebarButton(highlightId);
    if (lat && lng) {
      map.setView([parseFloat(lat), parseFloat(lng)], parseInt(zoom) || 14);
    } else {
      map.fitBounds(layer.getBounds(), { padding: [40, 40] });
    }
    updateResetButton();
    return;
  }

  // Check current network layers by info ID
  const currentName = Object.keys(currentLineInfoIds).find(
    key => currentLineInfoIds[key] === highlightId
  );

  if (currentName && currentLayers[currentName]) {
    const layer = currentLayers[currentName];
    layer.addTo(map);
    activateSidebarButton(highlightId);
    if (lat && lng) {
      map.setView([parseFloat(lat), parseFloat(lng)], parseInt(zoom) || 14);
    } else {
      map.fitBounds(layer.getBounds(), { padding: [40, 40] });
    }
    updateResetButton();
    return;
  }
}

// -------------------------------------------------------
// activateSidebarButton(id)
// -------------------------------------------------------
// Marks the sidebar button for a given line ID as active.
// Used when a line is shown programmatically (e.g. via
// a URL parameter) rather than by the user clicking the button.
function activateSidebarButton(id) {
  const infoLinks = document.querySelectorAll('.line-btn-info');
  infoLinks.forEach(function(link) {
    // Compare the exact id: one line id can be the start of another
    if (new URL(link.href).searchParams.get('id') === id) {
      const btn = link.closest('.line-btn');
      if (btn) btn.classList.add('active');
    }
  });
}
