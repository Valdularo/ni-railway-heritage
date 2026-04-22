// -------------------------------------------------------
// MAP SETUP
// -------------------------------------------------------

const map = L.map('map', {
  maxBounds: [
    [51.5, -11.0],
    [59.0, -4.0]
  ],
  maxBoundsViscosity: 0.8,
  minZoom: 6
}).setView([54.7, -6.7], 8);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  attribution: '© OpenStreetMap contributors'
}).addTo(map);

// -------------------------------------------------------
// STORAGE
// -------------------------------------------------------

const historicalLayers = {};
const currentLayers = {};
const historicalStationLayers = {};

// -------------------------------------------------------
// LEGEND
// -------------------------------------------------------

const legend = L.control({ position: 'bottomright' });

legend.onAdd = function() {
  const div = L.DomUtil.create('div', 'map-legend');
  div.id = 'map-legend';
  div.innerHTML = `
    <div class="legend-title">Current Network</div>
    <div id="legend-current-entries"></div>
    <div id="legend-historical-section" style="display:none">
      <div class="legend-divider"></div>
      <div class="legend-title">Historical Lines</div>
      <div id="legend-historical-entries"></div>
    </div>
  `;
  return div;
};

legend.addTo(map);

function addLegendEntry(name, colour) {
  const container = document.getElementById('legend-current-entries');
  if (document.getElementById('legend-' + name)) return;

  const row = document.createElement('div');
  row.className = 'legend-row';
  row.id = 'legend-' + name;
  row.innerHTML = `
    <span class="legend-line" style="background:${colour}"></span>
    ${name}
  `;
  container.appendChild(row);
}

function ensureHistoricalSection() {
  document.getElementById('legend-historical-section').style.display = 'block';
}

function addHistoricalLegendEntry(name, colour) {
  ensureHistoricalSection();
  const container = document.getElementById('legend-historical-entries');
  if (document.getElementById('legend-hist-' + name)) return;

  const row = document.createElement('div');
  row.className = 'legend-row';
  row.id = 'legend-hist-' + name;
  row.innerHTML = `
    <span class="legend-line legend-historical" style="background: repeating-linear-gradient(90deg, ${colour} 0px, ${colour} 6px, transparent 6px, transparent 10px)"></span>
    ${name}
  `;
  container.appendChild(row);
}

// -------------------------------------------------------
// HELPER FUNCTIONS
// -------------------------------------------------------

function addSidebarButton(name, type, color, onClick, infoId) {
  const sidebar = document.querySelector('.sidebar-' + type);

  const btn = document.createElement('div');
  btn.className = 'line-btn';
  btn.style.setProperty('--line-color', color);

  const mainArea = document.createElement('div');
  mainArea.className = 'line-btn-main';
  mainArea.innerHTML =
    '<span class="line-dot" style="background:' + color + '"></span>' +
    '<span>' + name + '</span>';

  mainArea.addEventListener('click', function() {
    onClick();
    btn.classList.toggle('active');
    updateResetButton();
  });

  btn.appendChild(mainArea);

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

const currentLineInfoIds = {
  'Belfast-Newry': 'belfast-newry',
  'Belfast-Bangor': 'belfast-bangor',
  'Belfast-Larne': 'belfast-larne',
  'Belfast-L/Derry': 'belfast-derry',
  'Coleraine-Portrush': 'coleraine-portrush',
  'Enterprise Belfast - Dublin': 'enterprise'
};

const currentPromise = fetch('data/current-network.geojson')
  .then(response => response.json())
  .then(data => {
    L.geoJSON(data, {

      filter: function(feature) {
        return feature.geometry.type === 'MultiLineString';
      },

      style: function(feature) {
        return {
          color: feature.properties.colour || '#1D9E75',
          weight: 4,
          opacity: 0.9
        };
      },

      onEachFeature: function(feature, layer) {
        const name = feature.properties.name || 'NI Railways';

        if (name === 'Enterprise Dublin - Belfast') return;

        const colour = feature.properties.colour || '#1D9E75';

        layer.bindPopup('<strong>' + name + '</strong>');

        currentLayers[name] = layer;

        addLegendEntry(name, colour);

        const infoId = currentLineInfoIds[name] || null;

        addSidebarButton(name, 'current', colour, function() {
          if (map.hasLayer(layer)) {
            map.removeLayer(layer);
          } else {
            layer.addTo(map);
            map.fitBounds(layer.getBounds(), { padding: [40, 40] });
          }
        }, infoId);
      }

    });
  });

// -------------------------------------------------------
// HISTORICAL LINES
// -------------------------------------------------------

const historicalLines = [
  {
    id: 'gnri-portadown-derry',
    file: 'lines/geo-json/gnri-portadown-derry.geojson',
    name: 'GNR(I) Portadown–Dungannon–L/Derry',
    colour: '#c0392b'
  },
  {
    id: 'bcdr-belfast-newcastle',
    file: 'lines/geo-json/bcdr-belfast-newcastle.geojson',
    name: 'Belfast & County Down Railway',
    colour: '#8e44ad'
  },
  {
    id: 'ballycastle-railway',
    file: 'lines/geo-json/ballycastle-railway.geojson',
    name: 'Ballycastle Railway',
    colour: '#d35400'
  },
  {
    id: 'clogher-valley-railway',
    file: 'lines/geo-json/clogher-valley-railway.geojson',
    name: 'Clogher Valley Railway',
    colour: '#2980b9'
  },
  {
    id: 'cookstown-branch',
    file: 'lines/geo-json/cookstown-branch.geojson',
    name: 'Cookstown Branch',
    colour: '#27ae60'
  }
];

const historicalPromises = historicalLines.map(function(line) {
  return fetch(line.file)
    .then(response => response.json())
    .then(data => {
      const layer = L.geoJSON(data, {

        style: function(feature) {
          return {
            color: line.colour,
            weight: 3,
            opacity: 0.9,
            dashArray: '8 5'
          };
        },

        onEachFeature: function(feature, layer) {
          layer.bindPopup(
            '<strong>' + line.name + '</strong><br>' +
            feature.properties.operator + '<br>' +
            'Opened: ' + feature.properties.year_opened +
            ' &nbsp;|&nbsp; Closed: ' + feature.properties.year_closed + '<br><br>' +
            '<em>' + feature.properties.description + '</em>'
          );
        }

      });

      historicalLayers[line.id] = layer;

      addHistoricalLegendEntry(line.name, line.colour);

      addSidebarButton(line.name, 'historical', line.colour, function() {
        if (map.hasLayer(layer)) {
          map.removeLayer(layer);
          if (historicalStationLayers[line.id]) {
            map.removeLayer(historicalStationLayers[line.id]);
          }
        } else {
          layer.addTo(map);
          map.fitBounds(layer.getBounds(), { padding: [40, 40] });
          if (historicalStationLayers[line.id]) {
            historicalStationLayers[line.id].addTo(map);
          }
        }
      }, line.id);
    });
});

// -------------------------------------------------------
// HISTORICAL STATION LAYERS
// -------------------------------------------------------

function loadHistoricalStations(lineId, file) {
  fetch(file)
    .then(r => r.json())
    .then(data => {
      const layer = L.geoJSON(data, {

        filter: function(feature) {
          return feature.properties.line === lineId;
        },

        pointToLayer: function(feature, latlng) {
          return L.circleMarker(latlng, {
            radius: 5,
            fillColor: '#c0392b',
            color: 'white',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.9
          });
        },

        onEachFeature: function(feature, layer) {
          const p = feature.properties;
          layer.bindTooltip(p.name, {
            permanent: false,
            direction: 'top',
            offset: [0, -8]
          });
          layer.bindPopup(
            '<strong>' + p.name + '</strong><br>' +
            '<span style="font-size:11px;color:#c0392b;">Closed</span><br>' +
            '<span style="font-size:11px;color:#666;">' + p.notes + '</span>'
          );
        }

      });

      historicalStationLayers[lineId] = layer;
    });
}

loadHistoricalStations('bcdr-belfast-newcastle', 'data/bcdr-stations.geojson');

// -------------------------------------------------------
// STATIONS LAYER
// -------------------------------------------------------

const stationsVisible = { value: false };

const stationNameOverrides = {
  'Derry~Londonderry': 'derry-londonderry',
  'Belfast Lanyon Place': 'lanyon-place',
  'Trooperslane': 'trooperslane',
  'Dhu Varren': 'duvarren'
};

const stationDisplayNames = {
  'Derry~Londonderry': 'Derry~Londonderry',
  'Belfast Lanyon Place': 'Lanyon Place',
  'Dhu Varren': 'Dhu Varren'
};

function stationToId(name) {
  if (stationNameOverrides[name]) return stationNameOverrides[name];
  return name
    .toLowerCase()
    .replace(/[~]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-');
}

const stationLayer = L.geoJSON(null, {

  filter: function(feature) {
    return feature.geometry.type === 'Point' &&
      feature.properties.operator === 'Translink NI Railways';
  },

  pointToLayer: function(feature, latlng) {
    return L.circleMarker(latlng, {
      radius: 5,
      fillColor: 'white',
      color: '#1a1a2e',
      weight: 2,
      opacity: 1,
      fillOpacity: 1
    });
  },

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
      (feature.properties.formerly ? '<em style="font-size:11px;color:#8e44ad;">Formerly: ' + feature.properties.formerly + '</em><br>' : '') +
      '<a href="station.html?id=' + id + '" style="font-size:12px;color:#1D9E75;">View station info →</a>'
    );
  }

});

fetch('data/stations.geojson')
  .then(response => response.json())
  .then(data => {
    stationLayer.addData(data);
  });

const stationsControl = L.control({ position: 'topleft' });

stationsControl.onAdd = function() {
  const div = L.DomUtil.create('div', 'stations-toggle');
  div.innerHTML = 'Stations';
  div.title = 'Toggle station markers';

  div.addEventListener('click', function() {
    if (stationsVisible.value) {
      map.removeLayer(stationLayer);
      div.classList.remove('active');
      stationsVisible.value = false;
    } else {
      stationLayer.addTo(map);
      div.classList.add('active');
      stationsVisible.value = true;
    }
    updateResetButton();
  });

  return div;
};

stationsControl.addTo(map);

// -------------------------------------------------------
// RESET BUTTON
// -------------------------------------------------------

function isDefaultState() {
  const allCurrentOn = Object.keys(currentLayers).every(function(name) {
    return map.hasLayer(currentLayers[name]);
  });

  const noHistoricalOn = Object.keys(historicalLayers).every(function(id) {
    return !map.hasLayer(historicalLayers[id]);
  });

  return allCurrentOn && noHistoricalOn && stationsVisible.value;
}

function updateResetButton() {
  const btn = document.getElementById('reset-btn');
  if (!btn) return;
  btn.style.display = isDefaultState() ? 'none' : 'block';
}

function initResetButton() {
  const btn = document.getElementById('reset-btn');
  btn.style.display = 'none';

  btn.addEventListener('click', function() {
    // Remove all historical layers
    Object.keys(historicalLayers).forEach(function(id) {
      if (map.hasLayer(historicalLayers[id])) {
        map.removeLayer(historicalLayers[id]);
      }
    });

    // Remove all historical station layers
    Object.keys(historicalStationLayers).forEach(function(id) {
      if (map.hasLayer(historicalStationLayers[id])) {
        map.removeLayer(historicalStationLayers[id]);
      }
    });

    // Remove and re-add all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (map.hasLayer(currentLayers[name])) {
        map.removeLayer(currentLayers[name]);
      }
      currentLayers[name].addTo(map);
    });

    // Reset all button active states
    document.querySelectorAll('.line-btn').forEach(function(b) {
      b.classList.remove('active');
    });

    // Re-activate current network buttons
    document.querySelectorAll('.sidebar-current .line-btn').forEach(function(b) {
      b.classList.add('active');
    });

    // Show stations if hidden
    if (!stationsVisible.value) {
      stationLayer.addTo(map);
      stationsVisible.value = true;
      document.querySelector('.stations-toggle').classList.add('active');
    }

    // Reset map view
    map.setView([54.7, -6.7], 8);
    updateResetButton();
  });
}

// -------------------------------------------------------
// TOGGLE ALL
// -------------------------------------------------------

function initToggleAll() {
  document.getElementById('toggle-all-on').addEventListener('click', function() {
    // Turn on all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (!map.hasLayer(currentLayers[name])) {
        currentLayers[name].addTo(map);
      }
    });

    // Turn on all historical layers and their stations
    Object.keys(historicalLayers).forEach(function(id) {
      if (!map.hasLayer(historicalLayers[id])) {
        historicalLayers[id].addTo(map);
      }
      if (historicalStationLayers[id] && !map.hasLayer(historicalStationLayers[id])) {
        historicalStationLayers[id].addTo(map);
      }
    });

    // Activate all buttons
    document.querySelectorAll('.line-btn').forEach(function(btn) {
      btn.classList.add('active');
    });

    // Show stations if hidden
    if (!stationsVisible.value) {
      stationLayer.addTo(map);
      stationsVisible.value = true;
      document.querySelector('.stations-toggle').classList.add('active');
    }

    updateResetButton();
  });

  document.getElementById('toggle-all-off').addEventListener('click', function() {
    // Turn off all current layers
    Object.keys(currentLayers).forEach(function(name) {
      if (map.hasLayer(currentLayers[name])) {
        map.removeLayer(currentLayers[name]);
      }
    });

    // Turn off all historical layers and their stations
    Object.keys(historicalLayers).forEach(function(id) {
      if (map.hasLayer(historicalLayers[id])) {
        map.removeLayer(historicalLayers[id]);
      }
      if (historicalStationLayers[id] && map.hasLayer(historicalStationLayers[id])) {
        map.removeLayer(historicalStationLayers[id]);
      }
    });

    // Deactivate all buttons
    document.querySelectorAll('.line-btn').forEach(function(btn) {
      btn.classList.remove('active');
    });

    // Hide stations
    if (stationsVisible.value) {
      map.removeLayer(stationLayer);
      stationsVisible.value = false;
      document.querySelector('.stations-toggle').classList.remove('active');
    }

    updateResetButton();
  });
}

// -------------------------------------------------------
// HIGHLIGHT ON LOAD
// -------------------------------------------------------

Promise.all([currentPromise, ...historicalPromises]).then(function() {
  // Show all current network lines on load
  Object.keys(currentLayers).forEach(function(name) {
    currentLayers[name].addTo(map);

    const buttons = document.querySelectorAll('.sidebar-current .line-btn');
    buttons.forEach(function(btn) {
      const btnName = btn.querySelector('.line-btn-main span:last-child').textContent;
      if (btnName === name) {
        btn.classList.add('active');
      }
    });
  });

  // Show stations on load
  stationLayer.addTo(map);
  stationsVisible.value = true;
  document.querySelector('.stations-toggle').classList.add('active');

  highlightLineOnLoad();
  initResetButton();
  initToggleAll();
});

function highlightLineOnLoad() {
  const params = new URLSearchParams(window.location.search);
  const highlightId = params.get('highlight');
  const lat = params.get('lat');
  const lng = params.get('lng');
  const zoom = params.get('zoom');

  // If just lat/lng/zoom with no line to highlight
  if (!highlightId && lat && lng) {
    map.setView([parseFloat(lat), parseFloat(lng)], parseInt(zoom) || 15);
    return;
  }

  if (!highlightId) return;

  // Check historical layers first
  if (historicalLayers[highlightId]) {
    const layer = historicalLayers[highlightId];
    layer.addTo(map);
    // Show historical stations for this line too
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

function activateSidebarButton(id) {
  const infoLinks = document.querySelectorAll('.line-btn-info');
  infoLinks.forEach(function(link) {
    if (link.href.includes('id=' + id)) {
      const btn = link.closest('.line-btn');
      if (btn) btn.classList.add('active');
    }
  });
}