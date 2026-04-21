const params = new URLSearchParams(window.location.search);
const lineId = params.get('id');

if (!lineId) {
  document.getElementById('line-content').innerHTML = '<p class="error">No line specified.</p>';
} else {
  // Fetch both the line info and stations data in parallel
  Promise.all([
    fetch('lines/json/' + lineId + '-info.json').then(r => {
      if (!r.ok) throw new Error('Line not found');
      return r.json();
    }),
    fetch('data/stations.geojson').then(r => r.json())
  ])
  .then(function([data, stationsGeoJSON]) {
    document.title = data.name + ' — NI Railway Heritage';

    // Build a lookup of station name -> coordinates
    const stationCoords = {};
    stationsGeoJSON.features.forEach(function(feature) {
      if (feature.geometry.type === 'Point' && feature.properties.name) {
        stationCoords[feature.properties.name] = {
          lat: feature.geometry.coordinates[1],
          lng: feature.geometry.coordinates[0]
        };
      }
    });

    document.getElementById('line-content').innerHTML = buildPage(data, stationCoords);
    initMiniMap(data);
  })
  .catch(err => {
    document.getElementById('line-content').innerHTML =
      '<p class="error">Could not load line information.</p>';
  });
}

const stationIdOverrides = {
  "L/Derry": "derry-londonderry",
  "Derry~Londonderry": "derry-londonderry",
  "Troopers Lane": "trooperslane"
};

function stationId(name) {
  if (stationIdOverrides[name]) return stationIdOverrides[name];
  return name
    .toLowerCase()
    .replace(/[~]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-');
}

function buildPage(d, stationCoords = {}) {
  const stationRows = d.stations.map(function(s) {
    const statusClass = s.status === 'open' ? 'station-open' : 'station-closed';
    const statusLabel = s.status === 'open' ? 'Open' : 'Closed';
    const notes = s.notes ? '<span class="station-notes">' + s.notes + '</span>' : '';

    // Check if we have coordinates for this station
    const coords = stationCoords[s.name];
    const mapLink = coords
    ? '<a class="station-map-link" href="station.html?id=' + stationId(s.name) +
    '" title="View station info">↗</a>'
    : '';

    return '<li class="' + statusClass + '">' +
      '<span class="station-name">' + s.name + '</span>' +
      mapLink +
      '<span class="station-status">' + statusLabel + '</span>' +
      notes +
      '</li>';
  }).join('');

  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
  }).join('');

  const sourceItems = d.sources.map(function(s) {
    return '<li>' + s + '</li>';
  }).join('');

  const closedOrStatus = d.status === 'operational'
    ? '<span>Status: <strong style="color:#1D9E75">Operational</strong></span>'
    : '<span>Closed: <strong>' + d.closed + '</strong></span>';

  const historyOrService = d.status === 'operational'
    ? `<section class="line-section">
        <h2>Service</h2>
        <p>${d.service}</p>
      </section>`
    : `<section class="line-section">
        <h2>Closure</h2>
        <p>${d.closure}</p>
      </section>`;

  return `
    <div class="line-hero">
      <div class="line-hero-inner">
        <p class="line-operator">${d.subtitle}</p>
        <h1>${d.name}</h1>
        <div class="line-meta-row">
          <span>Opened: <strong>${d.opened}</strong></span>
          ${closedOrStatus}
          <span>Length: <strong>${d.length_miles} miles</strong></span>
          <span>Gauge: <strong>${d.gauge}</strong></span>
        </div>
        <a href="index.html?highlight=${d.id}" class="btn-view-map">View on map</a>
      </div>
      <div id="line-mini-map"></div>
    </div>

    <div class="line-body">

      <section class="line-section">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </section>

      <section class="line-section">
        <h2>History</h2>
        <p>${d.history}</p>
      </section>

      ${historyOrService}

      <div class="line-columns">

        <section class="line-section">
          <h2>Stations &amp; Stops</h2>
          <ul class="station-list">${stationRows}</ul>
        </section>

        <section class="line-section">
          <h2>Timeline</h2>
          <div class="timeline">${timelineItems}</div>
        </section>

      </div>

      <section class="line-section">
        <h2>Sources</h2>
        <ul class="sources-list">${sourceItems}</ul>
      </section>

    </div>
  `;
}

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

  const isHistorical = d.status !== 'operational';

  if (isHistorical) {
    fetch('lines/geo-json/' + d.id + '.geojson')
      .then(r => r.json())
      .then(data => {
        const layer = L.geoJSON(data, {
          style: {
            color: data.features[0].properties.color,
            weight: 3,
            opacity: 0.9,
            dashArray: '8 5'
          }
        }).addTo(miniMap);

        miniMap.fitBounds(layer.getBounds(), { padding: [20, 20] });
      });
  } else {
    fetch('data/current-network.geojson')
      .then(r => r.json())
      .then(data => {
        const filtered = {
          type: 'FeatureCollection',
          features: data.features.filter(f =>
            f.geometry.type === 'MultiLineString' &&
            f.properties.name === d.name.replace('–', '-')
          )
        };

        if (filtered.features.length === 0) {
          filtered.features = data.features.filter(f =>
            f.geometry.type === 'MultiLineString' &&
            f.properties.name &&
            f.properties.name.includes(d.id.split('-')[1])
          );
        }

        const colour = filtered.features.length > 0
          ? filtered.features[0].properties.colour || '#1D9E75'
          : '#1D9E75';

        const layer = L.geoJSON(filtered, {
          style: {
            color: colour,
            weight: 3,
            opacity: 0.9
          }
        }).addTo(miniMap);

        if (filtered.features.length > 0) {
          miniMap.fitBounds(layer.getBounds(), { padding: [20, 20] });
        } else {
          miniMap.setView([54.7, -6.7], 8);
        }

        fetch('data/stations.geojson')
          .then(r => r.json())
          .then(stationsData => {
            const bounds = layer.getBounds().pad(0.1);
            L.geoJSON(stationsData, {
              filter: function(feature) {
                if (feature.geometry.type !== 'Point') return false;
                const latlng = L.latLng(
                  feature.geometry.coordinates[1],
                  feature.geometry.coordinates[0]
                );
                return bounds.contains(latlng);
              },
              pointToLayer: function(feature, latlng) {
                return L.circleMarker(latlng, {
                  radius: 4,
                  fillColor: 'white',
                  color: colour,
                  weight: 2,
                  opacity: 1,
                  fillOpacity: 1
                });
              },
              onEachFeature: function(feature, layer) {
                if (feature.properties.name) {
                  layer.bindTooltip(feature.properties.name, {
                    permanent: false,
                    direction: 'top'
                  });
                }
              }
            }).addTo(miniMap);
          });
      });
  }
}