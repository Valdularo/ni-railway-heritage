// Read the line ID from the URL
// e.g. line.html?id=gnri-portadown-derry
// URLSearchParams is a built-in browser tool for reading URL parameters
const params = new URLSearchParams(window.location.search);
const lineId = params.get('id');

// If no ID in the URL, show an error
if (!lineId) {
  document.getElementById('line-content').innerHTML = '<p class="error">No line specified.</p>';
} else {
  // Fetch the info JSON for this line
  fetch('lines/json/' + lineId + '-info.json')
    .then(response => {
      // If the file doesn't exist, response.ok will be false
      if (!response.ok) {
        throw new Error('Line not found');
      }
      return response.json();
    })
    .then(data => {
      // Update the page title
      document.title = data.name + ' — NI Railway Heritage';

      // Build the HTML content
      document.getElementById('line-content').innerHTML = buildPage(data);
    })
    .catch(err => {
      document.getElementById('line-content').innerHTML =
        '<p class="error">Could not load line information.</p>';
    });
}

function buildPage(d) {
  // Build the stations list
  const stationRows = d.stations.map(function(s) {
    const statusClass = s.status === 'open' ? 'station-open' : 'station-closed';
    const statusLabel = s.status === 'open' ? 'Open' : 'Closed';
    const notes = s.notes ? '<span class="station-notes">' + s.notes + '</span>' : '';
    return '<li class="' + statusClass + '">' +
      '<span class="station-name">' + s.name + '</span>' +
      '<span class="station-status">' + statusLabel + '</span>' +
      notes +
      '</li>';
  }).join('');

  // Build the timeline
  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
  }).join('');

  // Build the sources list
  const sourceItems = d.sources.map(function(s) {
    return '<li>' + s + '</li>';
  }).join('');

  // Show closure year for historical lines, operational status for current lines
  const closedOrStatus = d.status === 'operational'
    ? '<span>Status: <strong style="color:#1D9E75">Operational</strong></span>'
    : '<span>Closed: <strong>' + d.closed + '</strong></span>';

  // Show service info for current lines, closure info for historical lines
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