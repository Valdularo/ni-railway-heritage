const params = new URLSearchParams(window.location.search);
const lineId = params.get('id');

// Build historical station file registry from LINES_CONFIG
const historicalStationFiles = {};
[...LINES_CONFIG.historical, ...LINES_CONFIG.tramway].forEach(function(line) {
  if (line.stationFile) historicalStationFiles[line.id] = line.stationFile;
});

if (!lineId) {
  document.getElementById('line-content').innerHTML = '<p class="error">No line specified.</p>';
} else {
  const histFile = historicalStationFiles[lineId];
  const fetches = [
    fetch('lines/json/' + lineId + '-info.json').then(r => {
      if (!r.ok) throw new Error('Line not found');
      return r.json();
    }),
    fetch('data/stations.geojson').then(r => r.json())
  ];

  if (histFile) {
    fetches.push(
      fetch(histFile)
        .then(r => r.ok ? r.json() : { features: [] })
        .catch(() => ({ features: [] }))
    );
  }

  Promise.all(fetches)
  .then(function(results) {
    const data = results[0];
    const stationsGeoJSON = results[1];
    const histStationsGeoJSON = results[2];

    document.title = data.name + ' — Northern Ireland Railway Heritage';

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

    collectCoords(stationsGeoJSON);
    collectCoords(histStationsGeoJSON);

    document.getElementById('line-content').innerHTML = buildPage(data, stationCoords);
    initMiniMap(data);
    initGallery();
    initBackButton();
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

function buildPage(d, stationCoords = {}) {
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

  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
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

const trainNameMap = {
  'caf-3000': 'CAF Class 3000',
  'caf-4000': 'CAF Class 4000',
  'de-dietrich': 'De Dietrich Mark 4 Coaches',
  'bcdr-4-4-2t': 'BCDR Beyer Peacock 4-4-2T',
  'bcdr-4-6-4t': 'BCDR 4-6-4T Baltic Tanks',
  'bcdr-heavy-4-4-2t': 'BCDR Heavy 4-4-2T',
  'bcdr-0-6-0': 'BCDR Beyer Peacock 0-6-0',
  'bcdr-2-4-2t': 'BCDR Beyer Peacock 2-4-2T',
  'bcdr-early': 'BCDR Early Locomotives'
};

const trainsHtml = d.trains && d.trains.length > 0
  ? '<section class="line-section">' +
    '<h2>Rolling Stock</h2>' +
    '<div class="line-trains-list">' +
    d.trains.map(function(t) {
      const name = trainNameMap[t.id] || t.id;
      return '<a class="line-train-item" href="train.html?id=' + t.id + '">' +
        '<span class="line-train-name">' + name + '</span>' +
        '<span class="line-train-years">' + t.years + '</span>' +
        '<span class="line-train-arrow">→</span>' +
        '</a>';
    }).join('') +
    '</div>' +
    '</section>'
  : '';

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

        <section class="line-section">
          <h2>Stations &amp; Stops</h2>
          <ul class="station-list">${stationRows}</ul>
        </section>

        <section class="line-section">
          <h2>Timeline</h2>
          <div class="timeline">${timelineItems}</div>
        </section>

      </div>

      ${trainsHtml}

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