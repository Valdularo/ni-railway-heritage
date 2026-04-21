const params = new URLSearchParams(window.location.search);
const stationId = params.get('id');

if (!stationId) {
  document.getElementById('station-content').innerHTML = '<p class="error">No station specified.</p>';
} else {
  fetch('stations/json/' + stationId + '.json')
    .then(response => {
      if (!response.ok) throw new Error('Station not found');
      return response.json();
    })
    .then(data => {
      document.title = data.name + ' — NI Railway Heritage';
      document.getElementById('station-content').innerHTML = buildPage(data);
      initMiniMap(data);
    })
    .catch(err => {
      document.getElementById('station-content').innerHTML =
        '<p class="error">Could not load station information.</p>';
    });
}

function buildPage(d) {
  // Build facilities list
  const facilityLabels = {
    ticket_office: 'Ticket Office',
    waiting_room: 'Waiting Room',
    car_park: 'Car Park',
    bicycle_storage: 'Bicycle Storage',
    accessibility: 'Accessible',
    toilets: 'Toilets'
  };

  const facilitiesHtml = Object.keys(d.facilities).map(function(key) {
    const available = d.facilities[key];
    const iconClass = available ? 'facility-yes' : 'facility-no';
    const icon = available ? '✓' : '✗';
    return '<div class="facility-item ' + iconClass + '">' +
      '<span class="facility-icon">' + icon + '</span>' +
      '<span class="facility-label">' + facilityLabels[key] + '</span>' +
      '</div>';
  }).join('');

  // Build lines list
  const linesHtml = d.lines.map(function(line) {
    return '<span class="station-line-tag">' + line + '</span>';
  }).join('');

  return `
    <div class="line-hero">
      <div class="line-hero-inner">
        <p class="line-operator">${d.operator}</p>
        <h1>${d.name}</h1>
        <div class="line-meta-row">
          <span>Opened: <strong>${d.opened}</strong></span>
          <span>Status: <strong style="color:#1D9E75">Open</strong></span>
        </div>
        <div class="station-lines-row">${linesHtml}</div>
        <a href="index.html?lat=${d.lat}&lng=${d.lng}&zoom=15" class="btn-view-map" style="margin-top:16px">View on map</a>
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

      <div class="line-columns">

        <section class="line-section">
          <h2>Facilities</h2>
          <div class="facilities-grid">${facilitiesHtml}</div>
        </section>

        <section class="line-section">
          <h2>Connections</h2>
          <p>${d.connections}</p>
        </section>

      </div>

      <section class="line-section">
        <h2>Address</h2>
        <p>${d.address}</p>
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

  // Centre on the station and add a marker
  miniMap.setView([d.lat, d.lng], 15);

  L.circleMarker([d.lat, d.lng], {
    radius: 8,
    fillColor: 'white',
    color: '#1a1a2e',
    weight: 3,
    opacity: 1,
    fillOpacity: 1
  }).addTo(miniMap).bindPopup('<strong>' + d.name + '</strong>');
}