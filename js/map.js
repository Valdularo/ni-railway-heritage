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
//
// Line metadata (colours, IDs, station file paths) comes
// from LINES_CONFIG (lines-config.js), which must be
// loaded before this script.
//
// On page load:
//   • All current network lines are shown by default
//   • Historical lines are hidden; toggled via sidebar
//   • Historical station markers are loaded immediately
//     and stay visible until a specific line is hidden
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

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

// -------------------------------------------------------
// PANES — stations always render above line layers
// -------------------------------------------------------
// Leaflet's default overlayPane is z-index 400. Creating
// a dedicated pane at 450 ensures station markers are
// always clickable on top of line polylines.
map.createPane('stationsPane');
map.getPane('stationsPane').style.zIndex = 450;

// -------------------------------------------------------
// LAYER STORAGE
// -------------------------------------------------------
// These objects act as registries so we can add/remove
// layers by key (name or id) without keeping global refs.
const historicalLayers        = {}; // id → L.layerGroup (historical lines)
const currentLayers           = {}; // name → L.layerGroup (current network lines)
const historicalStationLayers = {}; // id → L.geoJSON (historical station markers)
const tramwayLayers           = {}; // id → L.layerGroup (tramway lines)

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

      // Group both layers so they can be toggled together
      const trackGroup = L.layerGroup([outerLayer, innerLayer]);
      currentLayers[name] = trackGroup;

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

      // Inner coloured dashed layer with popup showing operator and open/close years
      const innerLayer = L.geoJSON(data, {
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

      const trackGroup = L.layerGroup([outerLayer, innerLayer]);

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
        }

      });

      historicalStationLayers[lineId] = layer;
      layer.addTo(map); // historical stations are shown on load (unlike their parent lines)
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
  }

});

// Fetch the station GeoJSON and populate the layer
fetch('data/stations.geojson')
  .then(response => response.json())
  .then(data => {
    stationLayer.addData(data);
    stationLayer.addTo(map);
  });

// -------------------------------------------------------
// RESET BUTTON
// -------------------------------------------------------

// -------------------------------------------------------
// isDefaultState()
// -------------------------------------------------------
// Returns true if the map is in the default state:
// all current lines visible, no historical lines visible.
// Used to decide whether the Reset button should show.
function isDefaultState() {
  const allCurrentOn = Object.keys(currentLayers).every(function(name) {
    return map.hasLayer(currentLayers[name]);
  });

  const noHistoricalOn = Object.keys(historicalLayers).every(function(id) {
    return !map.hasLayer(historicalLayers[id]);
  });

  return allCurrentOn && noHistoricalOn;
}

// -------------------------------------------------------
// updateResetButton()
// -------------------------------------------------------
// Shows or hides the Reset button depending on whether the
// map has been modified from the default state.
function updateResetButton() {
  const btn = document.getElementById('reset-btn');
  if (!btn) return;
  btn.style.display = isDefaultState() ? 'none' : 'block';
}

// -------------------------------------------------------
// initResetButton()
// -------------------------------------------------------
// Wires up the Reset button click handler. On click:
//   • removes all historical layers
//   • re-adds all current layers
//   • resets all sidebar button active states
//   • resets the map view to the default NI overview
function initResetButton() {
  const btn = document.getElementById('reset-btn');
  btn.style.display = 'none'; // hidden initially (we're in default state)

  btn.addEventListener('click', function() {
    // Remove all currently-visible historical layers
    Object.keys(historicalLayers).forEach(function(id) {
      if (map.hasLayer(historicalLayers[id])) {
        map.removeLayer(historicalLayers[id]);
      }
    });

    // Re-add all current network layers (remove first to avoid duplicates)
    Object.keys(currentLayers).forEach(function(name) {
      if (map.hasLayer(currentLayers[name])) {
        map.removeLayer(currentLayers[name]);
      }
      currentLayers[name].addTo(map);
    });

    // Reset all sidebar button active states
    document.querySelectorAll('.line-btn').forEach(function(b) {
      b.classList.remove('active');
    });

    // Re-activate current network sidebar buttons
    document.querySelectorAll('.sidebar-current .line-btn').forEach(function(b) {
      b.classList.add('active');
    });

    map.setView([54.7, -6.7], 8); // return to default NI overview
    updateResetButton();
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
// Show All: turns on all current and historical layers,
//           including historical station markers.
// Hide All: turns off all layers and deactivates all buttons.
function initToggleAll() {
  document.getElementById('toggle-all-on').addEventListener('click', function() {
    // Turn on all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (!map.hasLayer(currentLayers[name])) {
        currentLayers[name].addTo(map);
      }
    });

    // Turn on all historical line layers + their station markers
    Object.keys(historicalLayers).forEach(function(id) {
      if (!map.hasLayer(historicalLayers[id])) {
        historicalLayers[id].addTo(map);
      }
      if (historicalStationLayers[id] && !map.hasLayer(historicalStationLayers[id])) {
        historicalStationLayers[id].addTo(map);
      }
    });

    // Mark all sidebar buttons as active
    document.querySelectorAll('.line-btn').forEach(function(btn) {
      btn.classList.add('active');
    });

    updateResetButton();
  });

  document.getElementById('toggle-all-off').addEventListener('click', function() {
    // Turn off all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (map.hasLayer(currentLayers[name])) {
        map.removeLayer(currentLayers[name]);
      }
    });

    // Turn off all historical line layers + their station markers
    Object.keys(historicalLayers).forEach(function(id) {
      if (map.hasLayer(historicalLayers[id])) {
        map.removeLayer(historicalLayers[id]);
      }
      if (historicalStationLayers[id] && map.hasLayer(historicalStationLayers[id])) {
        map.removeLayer(historicalStationLayers[id]);
      }
    });

    // Deactivate all sidebar buttons
    document.querySelectorAll('.line-btn').forEach(function(btn) {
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
  // Default state: all current network lines visible
  Object.keys(currentLayers).forEach(function(name) {
    currentLayers[name].addTo(map);

    // Activate the corresponding sidebar button
    const buttons = document.querySelectorAll('.sidebar-current .line-btn');
    buttons.forEach(function(btn) {
      const btnName = btn.querySelector('.line-btn-main span:last-child').textContent;
      if (btnName === name) {
        btn.classList.add('active');
      }
    });
  });

  highlightLineOnLoad(); // handle any ?highlight= / ?lat= params
  initResetButton();
  initToggleAll();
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

  // Check historical layers first
  if (historicalLayers[highlightId]) {
    const layer = historicalLayers[highlightId];
    layer.addTo(map);
    // Also show historical stations for this line
    if (historicalStationLayers[highlightId]) {
      historicalStationLayers[highlightId].addTo(map);
    }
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
    if (link.href.includes('id=' + id)) {
      const btn = link.closest('.line-btn');
      if (btn) btn.classList.add('active');
    }
  });
}
