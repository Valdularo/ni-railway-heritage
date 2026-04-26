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
      document.title = data.name + ' — Northern Ireland Railway Heritage';
      document.getElementById('station-content').innerHTML = buildPage(data);
      initMiniMap(data);
      initGallery();
      initBackButton();
    })
    .catch(err => {
      document.getElementById('station-content').innerHTML =
        '<p class="error">Could not load station information.</p>';
    });
}

function buildGallery(images, type) {
  if (!images || images.length === 0) return '';

  const items = images.map(function(img) {
    return '<figure class="gallery-item">' +
      '<img src="images/' + type + '/' + img.file + '" alt="' + img.caption +
      '" class="gallery-img" />' +
      '<figcaption>' + img.caption + '</figcaption>' +
      '</figure>';
  }).join('');

  return '<section class="line-section">' +
    '<h2>Gallery</h2>' +
    '<div class="gallery">' + items + '</div>' +
    '</section>' +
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
}

function buildPage(d) {
  const facilityLabels = {
    ticket_office: 'Ticket Office',
    ticket_machine: 'Ticket Machine',
    waiting_room: 'Waiting Room',
    shelter: 'Shelter',
    car_park: 'Car Park',
    bicycle_storage: 'Bicycle Storage',
    park_ride: 'Park & Ride',
    accessibility: 'Accessible',
    toilets: 'Toilets'
  };

  const hasFacilities = d.facilities && Object.keys(d.facilities).length > 0;
  const facilitiesHtml = hasFacilities ? Object.keys(d.facilities).map(function(key) {
    const available = d.facilities[key];
    const iconClass = available ? 'facility-yes' : 'facility-no';
    const icon = available ? '✓' : '✗';
    return '<div class="facility-item ' + iconClass + '">' +
      '<span class="facility-icon">' + icon + '</span>' +
      '<span class="facility-label">' + facilityLabels[key] + '</span>' +
      '</div>';
  }).join('') : '';

  // Build lookups from line display name / mapName → id and colour using LINES_CONFIG
  const lineNameToId = {};
  const lineNameToColour = {};
  if (typeof LINES_CONFIG !== 'undefined') {
    LINES_CONFIG.current.forEach(function(l) {
      lineNameToId[l.mapName] = l.id;
      lineNameToId[l.name] = l.id;
      lineNameToColour[l.mapName] = l.colour;
      lineNameToColour[l.name] = l.colour;
    });
    [...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(l) {
      lineNameToId[l.name] = l.id;
      lineNameToColour[l.name] = l.colour;
    });
  }

  const linesHtml = d.lines.map(function(lineName) {
    const lineId = lineNameToId[lineName];
    const colour = lineNameToColour[lineName];
    const colourStyle = colour
      ? ' style="background:' + colour + ';border-color:' + colour + ';"'
      : '';
    if (lineId) {
      return '<a class="station-line-tag station-line-tag--link"' + colourStyle + ' href="line.html?id=' + lineId + '">' + lineName + '</a>';
    }
    return '<span class="station-line-tag"' + colourStyle + '>' + lineName + '</span>';
  }).join('');

  const formerlyHtml = d.formerly ? `
    <section class="line-section line-section--formerly">
      <h2>Formerly: ${d.formerly.name}</h2>
      <div class="formerly-meta">
        <span>Line: <a href="line.html?id=${d.formerly.line_id}">${d.formerly.line}</a></span>
        <span>Opened: <strong>${d.formerly.opened}</strong></span>
        <span>Closed: <strong>${d.formerly.closed}</strong></span>
      </div>
      <p>${d.formerly.history}</p>
    </section>` : '';

  const isClosed = d.status === 'closed';
  const statusHtml = isClosed
    ? '<span>Closed: <strong>' + (d.closed || '—') + '</strong></span>'
    : '<span>Status: <strong style="color:#1D9E75">Open</strong></span>';

  const facilitiesSection = hasFacilities
    ? `<section class="line-section">
        <h2>Facilities</h2>
        <div class="facilities-grid">${facilitiesHtml}</div>
      </section>`
    : '';

  const connectionsSection = d.connections
    ? `<section class="line-section">
        <h2>Connections</h2>
        <p>${d.connections}</p>
      </section>`
    : '';

  const addressSection = d.address
    ? `<section class="line-section">
        <h2>Address</h2>
        <p>${d.address}</p>
      </section>`
    : '';

  const infoColumns = (facilitiesSection || connectionsSection)
    ? `<div class="line-columns">
        ${facilitiesSection}
        ${connectionsSection}
      </div>`
    : '';

  return `
    <div class="line-hero">
      <div class="line-hero-inner">
        <p class="line-operator">${d.operator}</p>
        <h1>${d.name}</h1>
        <div class="line-meta-row">
          <span>Opened: <strong>${d.opened}</strong></span>
          ${statusHtml}
        </div>
        <div class="station-lines-row">
          <div class="station-lines-label">Lines this station serves:</div>
          <div class="station-lines-tags">${linesHtml}</div>
        </div>
        <a href="index.html?lat=${d.lat}&lng=${d.lng}&zoom=15" class="btn-view-map" style="margin-top:16px">View on map</a>
      </div>
      <div id="line-mini-map"></div>
    </div>

    <div class="line-body">

      <section class="line-section">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </section>

      ${buildGallery(d.images, 'stations')}

      <section class="line-section">
        <h2>History</h2>
        <p>${d.history}</p>
      </section>

      ${infoColumns}

      ${addressSection}

      ${formerlyHtml}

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

function initGallery() {
  const imgs = document.querySelectorAll('.gallery-img');
  if (imgs.length === 0) return;

  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn = document.getElementById('lightbox-close');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');
  const backdrop = document.querySelector('.lightbox-backdrop');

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
    img.addEventListener('click', function() {
      openLightbox(index);
    });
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
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft' && currentIndex > 0) openLightbox(currentIndex - 1);
    if (e.key === 'ArrowRight' && currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });
}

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