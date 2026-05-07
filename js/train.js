// -------------------------------------------------------
// TRAIN.JS — rolling stock detail page controller
// -------------------------------------------------------
// Drives train.html. Reads the ?id= query parameter,
// determines the correct JSON subfolder, fetches the
// data, builds the page HTML, then initialises the
// gallery lightbox and back button.
//
// JSON subfolders under trains/json/:
//   current-stock/  — active and retired modern traction
//   bcdr/           — Belfast & County Down Railway stock
//                     (identified by ids prefixed "bcdr")
//
// Expected JSON shape (trains/json/<subfolder>/<id>.json):
//   name                  string   — class/type name
//   operator              string   — operating company
//   type                  string   — e.g. "DMU", "Steam Locomotive"
//   era                   string   — "steam" | "diesel" | "electric"
//   introduced            number   — year entered service
//   retired               number?  — year withdrawn (omit if still active)
//   status                string   — "active" | "preserved" | "scrapped"
//   overview              string   — short introductory paragraph
//   history               string   — full history paragraph
//   lines                 array    — line IDs this stock served
//   specifications        object   — key/value pairs for the spec table
//   individual_locomotives array?  — [{ number, works_number, year, notes }]
//   images                array?   — [{ file, caption }] gallery images
// -------------------------------------------------------

// Read the rolling stock ID from the URL query string
const params = new URLSearchParams(window.location.search);
const trainId = params.get('id');

if (!trainId) {
  // No ID provided — show a user-friendly error
  document.getElementById('train-content').innerHTML = '<p class="error">No train specified.</p>';
} else {
  // BCDR stock lives in its own subfolder; everything else is current-stock
  const subfolder = trainId.startsWith('bcdr') ? 'bcdr' : 'current-stock';

  fetch('trains/json/' + subfolder + '/' + trainId + '.json')
    .then(response => {
      if (!response.ok) throw new Error('Train not found');
      return response.json();
    })
    .then(data => {
      // Update the browser tab title
      document.title = data.name + ' — Northern Ireland Railway Heritage';
      document.getElementById('train-content').innerHTML = buildPage(data);
      // Wire up gallery click-to-lightbox behaviour
      initGallery();
      // Inject a back button into the hero if there is history
      initBackButton();
    })
    .catch(err => {
      document.getElementById('train-content').innerHTML =
        '<p class="error">Could not load train information.</p>';
    });
}

// -------------------------------------------------------
// buildGallery(images, type)
// -------------------------------------------------------
// Builds the gallery section HTML and the lightbox overlay.
// Returns an empty string if no images are provided.
//
// images — array of { file, caption } objects from the JSON
// type   — subfolder under images/ (e.g. "trains")
// -------------------------------------------------------
function buildGallery(images, type) {
  if (!images || images.length === 0) return '';

  const items = images.map(function(img) {
    return '<figure class="gallery-item">' +
      '<img src="images/' + type + '/' + img.file + '" alt="' + img.caption +
      '" class="gallery-img" />' +
      '<figcaption>' + img.caption + '</figcaption>' +
      '</figure>';
  }).join('');

  // Lightbox overlay is hidden by default; initGallery() activates it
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

// -------------------------------------------------------
// buildPage(d)
// -------------------------------------------------------
// Generates the full inner HTML for a rolling stock page.
// Called once with the parsed JSON data object.
// Returns a template-literal string of HTML.
// -------------------------------------------------------
function buildPage(d) {

  // Colour-code the status badge based on service state
  const statusColour = d.status === 'active'
    ? '#1D9E75'
    : d.status === 'preserved'
    ? '#2980b9'
    : '#c0392b'; // scrapped

  const statusLabel = d.status === 'active'
    ? 'In Service'
    : d.status === 'preserved'
    ? 'Preserved'
    : 'Scrapped';

  // Show retirement year in meta row for withdrawn stock, or "In Service" for active
  const retiredOrCurrent = d.retired
    ? '<span>Retired: <strong>' + d.retired + '</strong></span>'
    : '<span>Status: <strong style="color:#1D9E75">In Service</strong></span>';

  // Build the specification table rows from the specifications object.
  // Boolean values are skipped (they are not suitable for table display).
  // Underscore-separated keys are converted to title case for labels.
  const specRows = Object.keys(d.specifications).map(function(key) {
    const label = key
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
    const value = d.specifications[key];
    if (typeof value === 'boolean') return ''; // skip boolean flags
    return '<tr>' +
      '<td class="spec-label">' + label + '</td>' +
      '<td class="spec-value">' + value + '</td>' +
      '</tr>';
  }).filter(Boolean).join('');

  // Human-readable names for line IDs used in this file.
  // These mirror the id values in LINES_CONFIG but are kept
  // local here to avoid a dependency on lines-config.js in
  // pages that load train.js without it.
  const lineNameMap = {
    'belfast-newry':          'Belfast–Newry',
    'belfast-bangor':         'Belfast–Bangor',
    'belfast-larne':          'Belfast–Larne',
    'belfast-derry':          'Belfast–L/Derry',
    'coleraine-portrush':     'Coleraine–Portrush',
    'enterprise':             'Enterprise Belfast–Dublin',
    'bcdr-belfast-newcastle': 'Belfast & County Down Railway'
  };

  // Build linked tags for each line this stock served
  const linesHtml = d.lines.map(function(lineId) {
    const name = lineNameMap[lineId] || lineId;
    return '<a class="train-line-tag" href="line.html?id=' + lineId + '">' +
      '<span class="train-line-tag-name">' + name + '</span>' +
      '<span class="train-line-tag-arrow">→</span>' +
      '</a>';
  }).join('');

  // Individual locomotives table — only rendered if the JSON
  // includes an individual_locomotives array with at least one entry
  const locoRows = d.individual_locomotives && d.individual_locomotives.length > 0
    ? '<section class="line-section">' +
      '<h2>Individual Locomotives</h2>' +
      '<table class="loco-table">' +
      '<thead><tr>' +
      '<th>Number</th>' +
      '<th>Works No.</th>' +
      '<th>Year Built</th>' +
      '<th>Notes</th>' +
      '</tr></thead>' +
      '<tbody>' +
      d.individual_locomotives.map(function(loco) {
        return '<tr>' +
          '<td><strong>' + loco.number + '</strong></td>' +
          '<td>' + loco.works_number + '</td>' +
          '<td>' + loco.year + '</td>' +
          '<td>' + loco.notes + '</td>' +
          '</tr>';
      }).join('') +
      '</tbody></table>' +
      '</section>'
    : '';

  return `
    <div class="line-hero train-hero">
      <div class="line-hero-inner">
        <p class="line-operator">${d.operator}</p>
        <h1>${d.name}</h1>
        <div class="line-meta-row">
          <span>Introduced: <strong>${d.introduced}</strong></span>
          ${retiredOrCurrent}
          <span>Type: <strong>${d.type}</strong></span>
          <span>Era: <strong>${d.era.charAt(0).toUpperCase() + d.era.slice(1)}</strong></span>
        </div>
        <div class="train-status-badge" style="background:${statusColour}">${statusLabel}</div>
      </div>
    </div>

    <div class="line-body">

      <section class="line-section">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </section>

      ${buildGallery(d.images, 'trains')}

      <section class="line-section">
        <h2>History</h2>
        <p>${d.history}</p>
      </section>

      <div class="line-columns">

        <section class="line-section">
          <h2>Specifications</h2>
          <table class="spec-table">
            <tbody>${specRows}</tbody>
          </table>
        </section>

        <section class="line-section">
          <h2>Lines Served</h2>
          <div class="train-lines-list">${linesHtml}</div>
        </section>

      </div>

      ${locoRows}

    </div>
  `;
}

// -------------------------------------------------------
// initGallery()
// -------------------------------------------------------
// Wires up click-to-open lightbox behaviour for all
// .gallery-img elements. Handles prev/next navigation
// and keyboard shortcuts (Escape, arrow keys).
// Safe to call when no gallery images exist.
// -------------------------------------------------------
function initGallery() {
  const imgs = document.querySelectorAll('.gallery-img');
  if (imgs.length === 0) return;

  const lightbox        = document.getElementById('lightbox');
  const lightboxImg     = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn        = document.getElementById('lightbox-close');
  const prevBtn         = document.getElementById('lightbox-prev');
  const nextBtn         = document.getElementById('lightbox-next');
  const backdrop        = document.querySelector('.lightbox-backdrop');

  let currentIndex = 0;

  function openLightbox(index) {
    currentIndex = index;
    const img = imgs[currentIndex];
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCaption.textContent = img.alt;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden'; // lock page scroll
    updateArrows();
  }

  function closeLightbox() {
    lightbox.classList.remove('active');
    document.body.style.overflow = '';
  }

  // Hide prev arrow on first image, next arrow on last image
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
  backdrop.addEventListener('click', closeLightbox); // click outside to close

  prevBtn.addEventListener('click', function() {
    if (currentIndex > 0) openLightbox(currentIndex - 1);
  });

  nextBtn.addEventListener('click', function() {
    if (currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });

  document.addEventListener('keydown', function(e) {
    if (!lightbox.classList.contains('active')) return;
    if (e.key === 'Escape')     closeLightbox();
    if (e.key === 'ArrowLeft'  && currentIndex > 0)               openLightbox(currentIndex - 1);
    if (e.key === 'ArrowRight' && currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });
}

// -------------------------------------------------------
// initBackButton()
// -------------------------------------------------------
// Prepends a "← Back" button to the hero area if the
// browser has navigable history. Returns the user to
// wherever they came from (trains list, line page, etc.).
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
