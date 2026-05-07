// -------------------------------------------------------
// COMPANY.JS — company detail page controller
// -------------------------------------------------------
// Drives company.html. Reads the ?id= query parameter,
// fetches the matching JSON file from companies/json/,
// builds the page HTML, then initialises the gallery
// lightbox and the back button.
//
// Expected JSON shape (companies/json/<id>.json):
//   name         string   — display name
//   type         string   — "current" | "historical"
//   colour       string   — hex accent colour
//   founded      number   — founding year
//   dissolved    boolean  — true if the company no longer exists
//   year_closure number?  — year the last line closed (historical only)
//   headquarters string   — HQ location
//   area         string   — geographic area served
//   overview     string   — short introductory paragraph
//   history      string   — full history paragraph
//   logo         string?  — filename under images/companies/
//   large_logo   boolean? — if true, applies a wider CSS class to the logo
//   lines        array?   — [{ id, name }] linked lines
//   images       array?   — [{ file, caption }] gallery images
//   timeline     array    — [{ year, event }] chronological events
// -------------------------------------------------------

// Read the company ID from the URL query string
const params = new URLSearchParams(window.location.search);
const companyId = params.get('id');

if (!companyId) {
  // No ID provided — show a user-friendly error message
  document.getElementById('company-content').innerHTML = '<p class="error">No company specified.</p>';
} else {
  // Fetch the JSON data file for this company
  fetch('companies/json/' + companyId + '.json')
    .then(function(r) {
      if (!r.ok) throw new Error('Company not found');
      return r.json();
    })
    .then(function(data) {
      // Update the browser tab title
      document.title = data.name + ' — Northern Ireland Railway Heritage';
      // Inject the rendered HTML into the page container
      document.getElementById('company-content').innerHTML = buildPage(data);
      // Wire up gallery click-to-lightbox behaviour
      initGallery();
      // Inject a back button into the hero if there is history to go back to
      initBackButton();
    })
    .catch(function() {
      document.getElementById('company-content').innerHTML =
        '<p class="error">Could not load company information.</p>';
    });
}

// -------------------------------------------------------
// buildGallery(images, type)
// -------------------------------------------------------
// Builds the gallery section HTML and the lightbox overlay
// markup. Returns an empty string if no images are provided.
//
// images  — array of { file, caption } objects from the JSON
// type    — subfolder name under images/ (e.g. "companies")
// -------------------------------------------------------
function buildGallery(images, type) {
  if (!images || images.length === 0) return '';

  // Build one <figure> per image
  const items = images.map(function(img) {
    return '<figure class="gallery-item">' +
      '<img src="images/' + type + '/' + img.file + '" alt="' + img.caption +
      '" class="gallery-img" />' +
      '<figcaption>' + img.caption + '</figcaption>' +
      '</figure>';
  }).join('');

  // Wrap in a section + append the lightbox overlay
  // (The lightbox is hidden by default and activated by initGallery())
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
// Generates the full inner HTML for a company page.
// Called once with the parsed JSON data object.
// Returns a template-literal string of HTML.
// -------------------------------------------------------
function buildPage(d) {
  const isCurrent = d.type === 'current';
  const accentColour = d.colour || '#1D9E75';

  // Badge shown in the hero (Current Operator vs Historical Operator)
  const statusBadge = isCurrent
    ? '<span class="company-status-badge company-status-current">Current Operator</span>'
    : '<span class="company-status-badge company-status-historical">Historical Operator</span>';

  // Operational / Dissolved status line in the meta row
  const dissolvedLabel = d.dissolved
    ? '<span>Status: <strong style="color:#e05252">Dissolved</strong></span>'
    : '<span>Status: <strong style="color:#1D9E75">Operational</strong></span>';

  // Build the timeline items from the timeline array
  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
  }).join('');

  // Year of final closure — only shown for historical companies
  const yearClosureHtml = d.year_closure
    ? '<span>Year of Closure: <strong>' + d.year_closure + '</strong></span>'
    : '';

  // Linked lines section (optional — only if the JSON includes a lines array)
  const linesHtml = d.lines && d.lines.length > 0
    ? '<section class="line-section lines-operated">' +
      '<h2>Lines Operated</h2>' +
      '<div class="line-trains-list">' +
      d.lines.map(function(line) {
        return '<a class="line-train-item" href="line.html?id=' + line.id + '">' +
          '<span class="line-train-name">' + line.name + '</span>' +
          '<span class="line-train-arrow">→</span>' +
          '</a>';
      }).join('') +
      '</div>' +
      '</section>'
    : '';

  // Company logo — large_logo flag widens the image via a CSS modifier class
  const logoClass = d.large_logo ? 'company-hero-logo company-hero-logo--large' : 'company-hero-logo';
  const logoHtml = d.logo
    ? `<img class="${logoClass}" src="images/companies/${d.logo}" alt="${d.name} logo">`
    : '';

  return `
    <div class="company-hero" style="border-bottom: 3px solid ${accentColour}">
      <div class="company-hero-inner">
        <h1>${d.name}</h1>
        ${logoHtml}
        <div class="line-meta-row">
          <span>Founded: <strong>${d.founded}</strong></span>
          ${dissolvedLabel}
          ${yearClosureHtml}
          <span>HQ: <strong>${d.headquarters}</strong></span>
          <span>Area: <strong>${d.area}</strong></span>
        </div>
        ${statusBadge}
        <a href="companies.html" class="btn-view-map">← All Companies</a>
      </div>
    </div>

    <div class="line-body">

      <section class="line-section">
        <h2>Overview</h2>
        <p>${d.overview}</p>
      </section>

      ${buildGallery(d.images, 'companies')}

      <section class="line-section">
        <h2>History</h2>
        <p>${d.history}</p>
      </section>

      ${linesHtml}

      <div class="line-columns">

        <section class="line-section">
          <h2>Key Facts</h2>
          <table class="spec-table">
            <tr>
              <td class="spec-label">Founded</td>
              <td class="spec-value">${d.founded}</td>
            </tr>
            <tr>
              <td class="spec-label">Status</td>
              <td class="spec-value">${d.dissolved ? '<strong style="color:#e05252">Dissolved</strong>' : '<strong style="color:#1D9E75">Operational</strong>'}</td>
            </tr>
            <tr>
              <td class="spec-label">Year of Closure</td>
              <td class="spec-value">${d.year_closure || 'N/A'}</td>
            </tr>
            <tr>
              <td class="spec-label">Headquarters</td>
              <td class="spec-value">${d.headquarters}</td>
            </tr>
            <tr>
              <td class="spec-label">Area served</td>
              <td class="spec-value">${d.area}</td>
            </tr>
          </table>
        </section>

        <section class="line-section">
          <h2>Timeline</h2>
          <div class="timeline">${timelineItems}</div>
        </section>

      </div>

    </div>
  `;
}

// -------------------------------------------------------
// initGallery()
// -------------------------------------------------------
// Wires up click-to-open lightbox behaviour for all
// .gallery-img elements rendered by buildGallery().
// Also handles previous/next navigation within the
// lightbox and keyboard shortcuts (Escape, arrow keys).
// Safe to call even if no gallery images exist.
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

  let currentIndex = 0; // index into the imgs NodeList

  // Open the lightbox at a specific image index
  function openLightbox(index) {
    currentIndex = index;
    const img = imgs[currentIndex];
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    lightboxCaption.textContent = img.alt;
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden'; // prevent page scroll behind lightbox
    updateArrows();
  }

  // Close the lightbox and restore page scrolling
  function closeLightbox() {
    lightbox.classList.remove('active');
    document.body.style.overflow = '';
  }

  // Show/hide prev and next buttons at the ends of the gallery
  function updateArrows() {
    prevBtn.style.display = currentIndex === 0 ? 'none' : '';
    nextBtn.style.display = currentIndex === imgs.length - 1 ? 'none' : '';
  }

  // Bind click handlers to each gallery thumbnail
  imgs.forEach(function(img, index) {
    img.addEventListener('click', function() {
      openLightbox(index);
    });
  });

  closeBtn.addEventListener('click', closeLightbox);
  backdrop.addEventListener('click', closeLightbox); // click outside image to close

  prevBtn.addEventListener('click', function() {
    if (currentIndex > 0) openLightbox(currentIndex - 1);
  });

  nextBtn.addEventListener('click', function() {
    if (currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });

  // Keyboard navigation: Escape closes, arrow keys step through images
  document.addEventListener('keydown', function(e) {
    if (!lightbox.classList.contains('active')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft'  && currentIndex > 0)               openLightbox(currentIndex - 1);
    if (e.key === 'ArrowRight' && currentIndex < imgs.length - 1) openLightbox(currentIndex + 1);
  });
}

// -------------------------------------------------------
// initBackButton()
// -------------------------------------------------------
// Injects a "← Back" button into the company hero area
// if the browser has navigable history. The button calls
// window.history.back() so it returns to wherever the
// user navigated from (e.g. companies.html or the map).
// -------------------------------------------------------
function initBackButton() {
  if (window.history.length > 1) {
    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.innerHTML = '← Back';
    backBtn.addEventListener('click', function() {
      window.history.back();
    });
    // Prepend inside the hero inner div so it appears at the top
    const hero = document.querySelector('.company-hero-inner');
    if (hero) hero.prepend(backBtn);
  }
}
