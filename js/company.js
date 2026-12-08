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
//   lines        array?   — [{ id, name, years? }] lines the company ran;
//                            years = when it ran them, if not the whole life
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
  fetch('companies/json/' + companyId + '.json', { cache: 'no-cache' })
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
// buildLinesOperated(lines)
// -------------------------------------------------------
function buildLinesOperated(lines) {
  if (!lines || lines.length === 0) return '';
  const all = [].concat(LINES_CONFIG.current, LINES_CONFIG.historical, LINES_CONFIG.tramway);
  const items = lines.map(function(l) {
    const cfg = all.find(function(c) { return c.id === l.id; }) || {};
    const open = LINES_CONFIG.current.some(function(c) { return c.id === l.id; });
    const closed = (cfg.sub || '').match(/Closed (?:to passengers )?(\d{4})/);
    return {
      id: l.id,
      name: cfg.name || l.name,
      colour: cfg.colour || '#888',
      open: open,
      years: l.years,
      // The year in LINES_CONFIG is often when passenger trains stopped,
      // and goods could run on for years, so it is left out when the
      // company's own years are shown, to avoid an apparent clash.
      status: open ? 'Open' : (closed && !l.years ? 'Closed ' + closed[1] : 'Closed')
    };
  });

  function itemHtml(it) {
    return '<a class="line-train-item company-line-item" href="line.html?id=' + encodeURIComponent(it.id) + '">' +
      '<span class="company-line-dot" style="background:' + escapeHtml(it.colour) + '"></span>' +
      '<span class="line-train-name">' + escapeHtml(it.name) + '</span>' +
      (it.years ? '<span class="company-line-years" title="Years this company ran the line">Ran it ' + escapeHtml(it.years) + '</span>' : '') +
      '<span class="line-train-years' + (it.open ? ' is-open' : '') + '">' + escapeHtml(it.status) + '</span>' +
      '<span class="line-train-arrow">→</span>' +
    '</a>';
  }

  const openItems = items.filter(function(it) { return it.open; });
  const closedItems = items.filter(function(it) { return !it.open; });
  function group(title, list) {
    if (list.length === 0) return '';
    return (openItems.length && closedItems.length ? '<h3 class="line-trains-sub">' + title + '</h3>' : '') +
      '<div class="line-trains-list">' + list.map(itemHtml).join('') + '</div>';
  }

  return '<section class="line-section lines-operated">' +
    '<h2>Lines Operated</h2>' +
    group('Still open', openItems) +
    group('Closed', closedItems) +
  '</section>';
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

  // Lines the company ran, split into those still open and those
  // closed. Name, colour and status come from LINES_CONFIG, so the
  // list stays in step with the line pages. A `years` value is
  // shown when the company only ran the line for part of its life.
  const linesHtml = buildLinesOperated(d.lines);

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
