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
  const facilityMeta = {
    ticket_office:    { label: 'Ticket Office',    icon: '🎫' },
    ticket_machine:   { label: 'Ticket Machine',   icon: '🖥️' },
    waiting_room:     { label: 'Waiting Room',     icon: '🪑' },
    shelter:          { label: 'Shelter',           icon: '⛺' },
    car_park:         { label: 'Car Park',          icon: '🅿️' },
    bicycle_storage:  { label: 'Bicycle Storage',  icon: '🚲' },
    park_ride:        { label: 'Park & Ride',       icon: '🚌' },
    accessibility:    { label: 'Accessible',        icon: '♿' },
    toilets:          { label: 'Toilets',           icon: '🚻' }
  };

  const hasFacilities = d.facilities && Object.keys(d.facilities).length > 0;

  // Hero column — all facilities with ✓/✗
  const heroFacilitiesHtml = hasFacilities
    ? Object.keys(d.facilities)
        .map(function(key) {
          const meta = facilityMeta[key] || { label: key };
          const available = d.facilities[key];
          const iconClass = available ? 'hero-facility-icon--yes' : 'hero-facility-icon--no';
          const icon = available ? '✓' : '✗';
          return '<span class="hero-facility"><span class="hero-facility-icon ' + iconClass + '">' +
            icon + '</span>' + meta.label + '</span>';
        }).join('')
    : '';

  // Full grid still used as fallback if needed elsewhere (currently unused)
  const facilitiesHtml = '';

  // Build lookups from line display name / mapName → id, colour, service, and stations using LINES_CONFIG
  const lineNameToId = {};
  const lineNameToColour = {};
  const lineNameToService = {};
  const lineNameToStations = {};
  if (typeof LINES_CONFIG !== 'undefined') {
    LINES_CONFIG.current.forEach(function(l) {
      lineNameToId[l.mapName] = l.id;
      lineNameToId[l.name] = l.id;
      lineNameToColour[l.mapName] = l.colour;
      lineNameToColour[l.name] = l.colour;
      if (l.service) {
        lineNameToService[l.mapName] = l.service;
        lineNameToService[l.name] = l.service;
      }
      if (l.stations) {
        lineNameToStations[l.mapName] = l.stations;
        lineNameToStations[l.name] = l.stations;
      }
    });
    [...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(l) {
      lineNameToId[l.name] = l.id;
      lineNameToColour[l.name] = l.colour;
    });
  }

  const linesHtml = d.lines.map(function(lineName) {
    let lineId = lineNameToId[lineName];
    let colour = lineNameToColour[lineName];

    // Fallback: fuzzy prefix match for variants like "Enterprise" (vs "Enterprise — Belfast–Dublin")
    // or "Ballycastle Railway (closed 1950)" (vs "Ballycastle Railway")
    if ((!lineId || !colour) && typeof LINES_CONFIG !== 'undefined') {
      const allLines = [
        ...LINES_CONFIG.current,
        ...LINES_CONFIG.historical,
        ...LINES_CONFIG.tramway
      ];
      const match = allLines.find(function(l) {
        return (l.name  && (lineName.startsWith(l.name)  || l.name.startsWith(lineName)))  ||
               (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
      });
      if (match) {
        if (!lineId) lineId = match.id;
        if (!colour) colour = match.colour;
      }
    }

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

  // Services: build from LINES_CONFIG for each line this station serves,
  // with per-station JSON entries as overrides.
  const stationServiceOverrides = d.services || {};
  const serviceItems = d.lines
    .map(function(lineName) {
      // Resolve the canonical mapName key for this line name
      let resolvedKey = lineName;
      if (!lineNameToService[lineName] && !stationServiceOverrides[lineName]) {
        if (typeof LINES_CONFIG !== 'undefined') {
          const all = [...LINES_CONFIG.current];
          const match = all.find(function(l) {
            return (l.name && (lineName.startsWith(l.name) || l.name.startsWith(lineName))) ||
                   (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
          });
          if (match) resolvedKey = match.mapName;
        }
      }
      const text = stationServiceOverrides[lineName] || lineNameToService[resolvedKey] || lineNameToService[lineName];
      if (!text) return null;
      const colour = lineNameToColour[resolvedKey] || lineNameToColour[lineName];
      const borderStyle = colour ? ' style="border-left-color:' + colour + '"' : '';
      return '<div class="service-item"' + borderStyle + '>' +
        '<div class="service-line-name">' + lineName + '</div>' +
        '<p class="service-desc">' + text + '</p>' +
        '</div>';
    })
    .filter(Boolean);

  const servicesSection = serviceItems.length > 0
    ? `<section class="line-section">
        <h2>Services</h2>
        <div class="services-list">${serviceItems.join('')}</div>
      </section>`
    : '';

  // Prev / next stations: for each current line this station appears on,
  // find its neighbours in the ordered stations array.
  const prevNextRows = d.lines
    .map(function(lineName) {
      let stations = lineNameToStations[lineName];
      let colour = lineNameToColour[lineName];
      let lineId = lineNameToId[lineName];
      if (!stations && typeof LINES_CONFIG !== 'undefined') {
        const match = LINES_CONFIG.current.find(function(l) {
          return (l.name && (lineName.startsWith(l.name) || l.name.startsWith(lineName))) ||
                 (l.mapName && (lineName.startsWith(l.mapName) || l.mapName.startsWith(lineName)));
        });
        if (match) { stations = match.stations; colour = match.colour; lineId = match.id; }
      }
      if (!stations) return null;
      const idx = stations.indexOf(d.id);
      if (idx === -1) return null;
      const prevId = idx > 0 ? stations[idx - 1] : null;
      const nextId = idx < stations.length - 1 ? stations[idx + 1] : null;
      if (!prevId && !nextId) return null;

      function idToLabel(id) {
        return id.replace(/-/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
      }

      const prevCol = prevId
        ? '<a class="line-info-prev" href="station.html?id=' + prevId + '">← ' + idToLabel(prevId) + '</a>'
        : '<span class="line-info-terminus">Terminus</span>';

      const nextCol = nextId
        ? '<a class="line-info-next" href="station.html?id=' + nextId + '">' + idToLabel(nextId) + ' →</a>'
        : '<span class="line-info-terminus">Terminus</span>';

      const badgeStyle = colour ? ' style="background:' + colour + '"' : '';
      const badge = lineId
        ? '<a class="line-info-badge" href="line.html?id=' + lineId + '"' + badgeStyle + '>' + lineName + '</a>'
        : '<span class="line-info-badge"' + badgeStyle + '>' + lineName + '</span>';

      const trackStyle = colour ? ' style="background:' + colour + '"' : '';

      return '<div class="line-info-row">' +
        '<div class="line-info-prev-col">' + prevCol + '</div>' +
        '<div class="line-info-center-col">' +
          '<div class="line-info-rail"' + trackStyle + '></div>' +
          badge +
          '<div class="line-info-rail"' + trackStyle + '></div>' +
        '</div>' +
        '<div class="line-info-next-col">' + nextCol + '</div>' +
        '</div>';
    })
    .filter(Boolean);

  const heroLineInfoHtml = prevNextRows.length > 0
    ? '<div class="hero-line-info-col">' +
        '<p class="hero-facilities-title">Line Information</p>' +
        '<div class="line-info">' + prevNextRows.join('') + '</div>' +
      '</div>'
    : '';

  const infoColumns = connectionsSection
    ? `<div class="line-columns">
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
      ${heroLineInfoHtml}
      ${heroFacilitiesHtml ? '<div class="hero-facilities-col"><p class="hero-facilities-title">Station Facilities</p><div class="hero-facilities-grid">' + heroFacilitiesHtml + '</div></div>' : ''}
      <div class="line-hero-right">
        <div id="line-mini-map"></div>
      </div>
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

      ${servicesSection}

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