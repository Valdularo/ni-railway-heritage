// -------------------------------------------------------
// LINE.JS — line detail page controller
// -------------------------------------------------------
// Drives line.html. Reads the ?id= query parameter,
// fetches the line info JSON and the stations GeoJSON
// (plus a historical-station GeoJSON if one exists),
// builds the page HTML, initialises the mini-map, the
// gallery lightbox and the back button.
//
// Data sources:
//   lines/json/<id>-info.json    — line detail data
//   data/stations.geojson        — current NI Railways stations
//   <stationFile>                — historical station points
//                                  (path from LINES_CONFIG.stationFile)
//
// Expected JSON shape (lines/json/<id>-info.json):
//   id           string   — line identifier (matches URL slug)
//   name         string   — display name
//   subtitle     string   — operator name (also used for company tag)
//   company_id   string?  — if set, subtitle links to this company page
//   status       string   — "operational" | "closed"
//   opened       number   — year opened
//   closed       number?  — year closed (omit for operational lines)
//   length_miles number   — route length
//   gauge        string   — track gauge
//   overview     string   — introductory paragraph
//   history      string   — full history paragraph
//   service      string?  — current service frequency (operational only)
//   closure      string?  — closure circumstances (historical only)
//   stations     array    — [{ name, status, notes? }]
//   timeline     array    — [{ year, event }]
//   trains       array?   — [{ id, years?, past? }] past: true lists it under
//                           "Earlier rolling stock" on a line still open
//   images       array?   — [{ file, caption }]
//   sources      array?   — [{ name, url?, by? }] credited under the history
// -------------------------------------------------------

// Read the line ID from the URL query string
const params = new URLSearchParams(window.location.search);
const lineId = params.get('id');

// Build a registry of line ID → historical station GeoJSON path
// from LINES_CONFIG so we know which lines have station data to fetch.
const historicalStationFiles = {};
const closedLineIds = new Set([...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].map(l => l.id));
function isClosedLine(id) { return closedLineIds.has(id); }
[...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(line) {
  if (line.stationFile) historicalStationFiles[line.id] = line.stationFile;
});

if (!lineId) {
  // No ID provided — show a user-friendly error
  document.getElementById('line-content').innerHTML = '<p class="error">No line specified.</p>';
} else {
  const histFile = historicalStationFiles[lineId]; // may be undefined

  // Always fetch line info JSON + current stations GeoJSON.
  // If this line has a historical station file, fetch that too.
  const fetches = [
    fetch('lines/json/' + lineId + '-info.json').then(r => {
      if (!r.ok) throw new Error('Line not found');
      return r.json();
    }),
    fetch('data/stations.geojson').then(r => r.json())
  ];

  if (histFile) {
    // Fail gracefully — return an empty FeatureCollection if the file is missing
    fetches.push(
      fetch(histFile)
        .then(r => r.ok ? r.json() : { features: [] })
        .catch(() => ({ features: [] }))
    );
  }

  Promise.all(fetches)
  .then(function(results) {
    const data              = results[0]; // line info JSON
    const stationsGeoJSON   = results[1]; // current stations
    const histStationsGeoJSON = results[2]; // historical stations (may be undefined)

    document.title = data.name + ' — Ireland Railway Heritage';

    // Build a map of station name → {lat, lng} coordinates
    // to enable "↗" map links on each station row.
    const stationCoords = {};

    function collectCoords(gj) {
      if (!gj || !gj.features) return;
      gj.features.forEach(function(feature) {
        if (feature.geometry.type === 'Point' && feature.properties.name) {
          stationCoords[feature.properties.name] = {
            lat: feature.geometry.coordinates[1],
            lng: feature.geometry.coordinates[0]
          };
        }
      });
    }

    collectCoords(stationsGeoJSON);      // current station coords
    collectCoords(histStationsGeoJSON);  // historical station coords

    document.getElementById('line-content').innerHTML = buildPage(data, stationCoords);
    initMiniMap(data);  // render the inline Leaflet mini-map in the hero
    initGallery();      // wire up gallery lightbox
    fillTrainLinks();   // train names and years from trains/json
    initBackButton();   // inject back button into hero
  })
  .catch(err => {
    document.getElementById('line-content').innerHTML =
      '<p class="error">Could not load line information.</p>';
  });
}

// -------------------------------------------------------
// stationIdOverrides
// -------------------------------------------------------
// Explicit name → ID mappings for stations whose JSON file
// IDs cannot be derived by the generic slug algorithm.
// Add entries here whenever a GeoJSON name differs from
// the station JSON filename.
// -------------------------------------------------------
const stationIdOverrides = {
  'Kilwaughter Halt':     'killwaughter',
  'L/Derry':          'derry-londonderry',
  'Derry~Londonderry':'derry-londonderry',
  'Troopers Lane':    'trooperslane'
};

// -------------------------------------------------------
// stationId(name)
// -------------------------------------------------------
// Converts a station display name to a URL-safe ID slug
// for use in station.html?id= links.
// Checks stationIdOverrides first, then falls back to a
// generic lowercase-hyphenated slug.
// -------------------------------------------------------
function stationId(name) {
  if (stationIdOverrides[name]) return stationIdOverrides[name];
  return name
    .toLowerCase()
    .replace(/[~]/g, '')         // strip tildes (Derry~Londonderry)
    .replace(/\s+/g, '-')        // spaces to hyphens
    .replace(/[^a-z0-9-]/g, '') // strip remaining special characters
    .replace(/-+/g, '-');        // collapse multiple hyphens
}

// -------------------------------------------------------
// buildPage(d, stationCoords)
// -------------------------------------------------------
// Generates the full inner HTML for a line page.
// Called once with the parsed JSON data and a coordinate
// lookup built from the combined stations GeoJSON.
// Returns a template-literal string of HTML.
// -------------------------------------------------------
function buildPage(d, stationCoords = {}) {

  // Build one <li> per station in the line's stations array.
  // If the station appears in stationCoords (has GeoJSON data),
  // a "↗" link to its station page is added.
  const stationRows = d.stations.map(function(s) {
    const statusClass = s.status === 'open' ? 'station-open' : 'station-closed';
    const statusLabel = s.status === 'open' ? 'Open' : 'Closed';
    const notes = s.notes ? '<span class="station-notes">' + s.notes + '</span>' : '';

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

  // Build timeline rows from the timeline array
  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
  }).join('');

  // Status line in the hero meta row — shows "Operational" for current lines
  // or the year of closure for historical lines
  const closedOrStatus = d.status === 'operational'
    ? '<span>Status: <strong style="color:#1D9E75">Operational</strong></span>'
    : '<span>Closed: <strong>' + d.closed + '</strong></span>';

  // Sources credit line — same format as on station pages
  const sourcesHtml = d.sources && d.sources.length > 0
    ? '<p class="stn-sources"><span>Sources</span>' + d.sources.map(function(src) {
        const label = escapeHtml(src.name) + (src.by ? ' (' + escapeHtml(src.by) + ')' : '');
        return src.url ? '<a href="' + escapeHtml(src.url) + '" target="_blank" rel="noopener">' + label + '</a>' : label;
      }).join(' · ') + '</p>'
    : '';

  // The second narrative section varies by status:
  // current lines show a "Service" section; historical lines show "Closure"
  const historyOrService = d.status === 'operational'
    ? `<section class="line-section">
        <h2>Service</h2>
        <p>${d.service}</p>
        ${sourcesHtml}
      </section>`
    : `<section class="line-section">
        <h2>Closure</h2>
        <p>${d.closure}</p>
        ${sourcesHtml}
      </section>`;

  // Rolling stock section — only rendered if the JSON includes a trains array.
  // On a line that is still open, stock marked "past" is listed separately
  // under "Earlier rolling stock", so today's trains come first.
  const trainItem = function(t) {
    // Name and years are filled in from the train's own JSON by
    // fillTrainLinks() once the page is on screen; the id and the
    // optional "years" in the line JSON are only a fallback.
    return '<a class="line-train-item" data-train-id="' + escapeHtml(t.id) + '" href="train.html?id=' + encodeURIComponent(t.id) + '">' +
      '<span class="line-train-name">' + escapeHtml(t.id) + '</span>' +
      '<span class="line-train-years">' + escapeHtml(t.years || '') + '</span>' +
      '<span class="line-train-arrow">→</span>' +
      '</a>';
  };
  const nowTrains  = (d.trains || []).filter(function(t) { return !t.past; });
  const pastTrains = (d.trains || []).filter(function(t) { return t.past; });
  const trainsHtml = d.trains && d.trains.length > 0
    ? '<section class="line-section">' +
      '<h2>Rolling Stock</h2>' +
      (nowTrains.length && pastTrains.length ? '<h3 class="line-trains-sub">In service today</h3>' : '') +
      (nowTrains.length ? '<div class="line-trains-list">' + nowTrains.map(trainItem).join('') + '</div>' : '') +
      (pastTrains.length
        ? '<h3 class="line-trains-sub">Earlier rolling stock</h3>' +
          '<div class="line-trains-list">' + pastTrains.map(trainItem).join('') + '</div>'
        : '') +
      '</section>'
    : '';

  // Operator tag — if company_id is set, the subtitle becomes a link
  // to the operator's company page
  const operatorRow = d.company_id
    ? `<div class="line-company-row">
        <div class="line-company-label">Line Operator:</div>
        <a href="company.html?id=${d.company_id}" class="line-company-tag">${d.subtitle}</a>
      </div>`
    : '';

  return `
    <div class="line-hero">
      <div class="line-hero-inner">
        <h1>${d.name}</h1>
        <div class="line-meta-row">
          <span>Opened: <strong>${d.opened}</strong></span>
          ${closedOrStatus}
          <span>Length: <strong>${d.length_miles} miles</strong></span>
          <span>Gauge: <strong>${d.gauge}</strong></span>
        </div>
        ${operatorRow}
        <a href="index.html?highlight=${d.id}" class="btn-view-map">View on map</a>
        ${isClosedLine(d.id)
          ? `<a href="index.html?highlight=${d.id}&amp;oldmap=1" class="btn-view-map btn-old-map" title="Show the line over the Ordnance Survey map of 1898–1902">See it on the 1900 map</a>`
          : ''}
        ${!isClosedLine(d.id)
          ? `<a href="https://www.translink.co.uk/timetables" class="btn-view-map btn-timetable" target="_blank" rel="noopener" title="Search NI Railways timetables on the Translink website">Timetables on Translink ↗</a>`
          : ''}
      </div>
      <div id="line-mini-map"></div>
    </div>

    <div class="line-body">

      <section class="line-section">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </section>

      ${buildGallery(d.images, 'lines')}

      <section class="line-section">
        <h2>History</h2>
        <p>${d.history}</p>
      </section>

      ${historyOrService}

      <div class="line-columns">

        ${stationRows ? `<section class="line-section">
          <h2>Stations &amp; Stops</h2>
          <ul class="station-list">${stationRows}</ul>
        </section>` : ''}

        <section class="line-section">
          <h2>Timeline</h2>
          <div class="timeline">${timelineItems}</div>
        </section>

      </div>

      ${trainsHtml}

    </div>
  `;
}

// -------------------------------------------------------
// initMiniMap(d)
// -------------------------------------------------------
// Renders a small, non-interactive Leaflet map in the
// hero area showing the line route.
//
// For historical lines: fetches the dedicated GeoJSON file
// from lines/geo-json/ and fits the map to its bounds.
//
// For current (operational) lines: fetches the shared
// current-network.geojson, filters to the matching
// MultiLineString feature, then overlays nearby stations
// as circle markers.
// -------------------------------------------------------
function initMiniMap(d) {
  // Create a locked-down mini map with all interaction disabled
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

  const isHistorical = d.status !== 'operational';

  if (isHistorical) {
    // Fetch the dedicated historical GeoJSON and render it as a dashed line
    fetch('lines/geo-json/' + d.id + '.geojson')
      .then(r => r.json())
      .then(data => {
        const layer = L.geoJSON(data, {
          // Credit for the route trace, where its source requires one
          attribution: data.features[0].properties.attribution || null,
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
    // Fetch the shared current-network GeoJSON and filter to this line
    fetch('data/current-network.geojson')
      .then(r => r.json())
      .then(data => {
        // Primary filter: match by the line's display name
        // (replacing en-dash with plain hyphen for GeoJSON property matching)
        const filtered = {
          type: 'FeatureCollection',
          features: data.features.filter(f =>
            f.geometry.type === 'MultiLineString' &&
            f.properties.name === d.name.replace('–', '-')
          )
        };

        // Fallback filter: if nothing matched by name, try a partial
        // match on the second segment of the line ID (e.g. "bangor")
        if (filtered.features.length === 0) {
          filtered.features = data.features.filter(f =>
            f.geometry.type === 'MultiLineString' &&
            f.properties.name &&
            f.properties.name.includes(d.id.split('-')[1])
          );
        }

        // Use the feature's colour property or fall back to the default teal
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
          // No matching features — default to a sensible NI view
          miniMap.setView([54.7, -6.7], 8);
        }

        // Overlay current station markers within the line's bounding box
        fetch('data/stations.geojson')
          .then(r => r.json())
          .then(stationsData => {
            const bounds = layer.getBounds().pad(0.1); // slightly padded bounds
            L.geoJSON(stationsData, {
              filter: function(feature) {
                if (feature.geometry.type !== 'Point') return false;
                const latlng = L.latLng(
                  feature.geometry.coordinates[1],
                  feature.geometry.coordinates[0]
                );
                // Only show stations that fall within the line's bounds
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

// -------------------------------------------------------
// initBackButton()
// -------------------------------------------------------
// Prepends a "← Back" button to the line hero area if
// the browser has navigable history. Returns the user
// to wherever they came from (lines list, map, etc.).
// -------------------------------------------------------
function initBackButton() {
  if (window.history.length > 1) {
    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.innerHTML = '← Back';
    backBtn.addEventListener('click', function() {
      window.history.back();
    });
    const hero = document.querySelector('.line-hero-inner');
    if (hero) hero.prepend(backBtn);
  }
}

// -------------------------------------------------------
// fillTrainLinks()
// -------------------------------------------------------
// Replaces the placeholder name/years in the Rolling Stock
// list with values from each train's JSON (trains-data.js),
// so they always match the train pages.
// -------------------------------------------------------
function fillTrainLinks() {
  document.querySelectorAll('.line-train-item[data-train-id]').forEach(function(a) {
    loadTrain(a.dataset.trainId).then(function(d) {
      a.querySelector('.line-train-name').textContent = d.name;
      a.querySelector('.line-train-years').textContent = trainYears(d);
    }).catch(function() { /* keep the fallback text */ });
  });
}
