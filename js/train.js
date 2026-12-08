// -------------------------------------------------------
// TRAIN.JS — rolling stock detail page controller
// -------------------------------------------------------
// Drives train.html. Reads the ?id= query parameter, loads
// the train through trains-data.js (which finds its folder
// in trains/index.json), builds the page, then initialises
// the gallery lightbox and back button.
//
// Depends on (load first): gallery.js, trains-data.js,
// lines-config.js.
//
// Expected JSON shape (trains/json/<folder>/<id>.json):
//   id                    string   — URL slug, matches the filename
//   name                  string   — class/type name
//   type                  string   — a key of TRAIN_GLOSSARY, e.g. "Diesel Multiple Unit"
//   manufacturer          string   — builder
//   operator              string   — operating company
//   era                   string   — "steam" | "modern"
//   introduced            number   — year entered service
//   retired               number?  — year the last one was withdrawn (null if in service)
//   status                string   — "active" | "preserved" | "scrapped"
//   number_built          string?  — e.g. "12" or "23 three-car trains"
//   fleet_numbers         string?  — e.g. "3001–3023"
//   summary               string   — one or two sentences for listing cards
//   lines                 array    — line ids from LINES_CONFIG
//   overview              string   — introductory paragraph
//   history               string   — full history
//   specifications        object   — key/value pairs; keys become labels
//   preserved             array?   — [{ number, location, notes? }] survivors
//   individual_locomotives array?  — [{ number, works_number, year, notes, fate }]
//   images                array?   — gallery images (see gallery.js)
//   sources               array?   — [{ title, url }]
// -------------------------------------------------------

const params = new URLSearchParams(window.location.search);
const trainId = params.get('id');
const trainContent = document.getElementById('train-content');

if (!trainId) {
  trainContent.innerHTML = '<p class="error">No train specified. <a href="trains.html">Browse all trains</a>.</p>';
} else {
  loadAllTrains()
    .then(function(all) {
      const d = all.trains.find(function(t) { return t.id === trainId; });
      if (!d) throw new Error('Train not found');
      document.title = d.name + ' — Northern Ireland Railway Heritage';
      trainContent.innerHTML = buildPage(d, all);
      initGallery();
      initBackButton();
    })
    .catch(function() {
      trainContent.innerHTML =
        '<p class="error">Could not load train information. <a href="trains.html">Browse all trains</a>.</p>';
    });
}

// Labels for specification keys. Anything not listed is
// converted from snake_case to sentence case.
const SPEC_LABELS = {
  wheel_arrangement: 'Wheel arrangement',
  driving_wheels:    'Driving wheel diameter',
  boiler_pressure:   'Boiler pressure',
  tractive_effort:   'Tractive effort (pulling power)',
  heating_surface:   'Boiler heating surface',
  grate_area:        'Firegrate area',
  valve_gear:        'Valve gear',
  top_speed:         'Top speed',
  top_speed_mph:     'Top speed'
};

function specLabel(key) {
  if (SPEC_LABELS[key]) return SPEC_LABELS[key];
  const s = key.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function specValue(key, value) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (key === 'top_speed_mph') return value + ' mph';
  return escapeHtml(value);
}

// Line id → { name, colour } from LINES_CONFIG
function lineLookup() {
  const map = {};
  if (typeof LINES_CONFIG === 'undefined') return map;
  Object.keys(LINES_CONFIG).forEach(function(group) {
    LINES_CONFIG[group].forEach(function(l) { map[l.id] = l; });
  });
  return map;
}

// Split long text into paragraphs on blank lines, if any
function paragraphs(text) {
  return String(text || '').split(/\n\s*\n/).map(function(p) {
    return '<p>' + escapeHtml(p.trim()) + '</p>';
  }).join('');
}

// -------------------------------------------------------
// buildPage(d, all)
// -------------------------------------------------------
function buildPage(d, all) {
  const status = trainStatus(d);
  const typeExplained = TRAIN_GLOSSARY[d.type] || '';
  const specs = d.specifications || {};

  // ── Hero ──────────────────────────────────────────────
  // The first gallery photo sits on the right, as the map does on
  // line pages, with a short credit (the full one is in the gallery).
  const heroImg = d.images && d.images[0];
  const heroPhotoHtml = heroImg
    ? '<div class="train-hero-photo">' +
        '<img src="' + escapeHtml(galleryImageSrc(heroImg, 'trains')) + '" alt="' +
          escapeHtml(heroImg.caption || d.name) + '" />' +
        (heroImg.credit && heroImg.credit.author
          ? '<span class="train-hero-credit">Photo: ' + escapeHtml(heroImg.credit.author) + '</span>'
          : '') +
      '</div>'
    : '';
  const heroHtml =
    '<div class="line-hero train-hero' + (heroImg ? ' has-photo' : '') + '">' +
      '<div class="line-hero-inner">' +
        '<p class="line-operator">' + escapeHtml(d.operator) + '</p>' +
        '<h1>' + escapeHtml(d.name) + '</h1>' +
        '<p class="train-hero-type">' + escapeHtml(d.type) +
          (d.manufacturer ? ' · built by ' + escapeHtml(d.manufacturer) : '') + '</p>' +
        '<div class="train-hero-badges">' +
          '<span class="train-status-badge" style="background:' + status.colour + '">' + escapeHtml(status.label) + '</span>' +
          '<span class="train-years-badge">' + (d.retired ? 'In service ' : 'Since ') +
            escapeHtml(d.retired ? trainYears(d) : d.introduced) + '</span>' +
        '</div>' +
      '</div>' +
      heroPhotoHtml +
    '</div>';

  // ── At a glance ───────────────────────────────────────
  const facts = [
    ['Type', escapeHtml(d.type)],
    ['Built by', escapeHtml(d.manufacturer)],
    ['Operator', escapeHtml(d.operator)],
    ['In service', escapeHtml(trainYears(d))],
    ['Number built', escapeHtml(d.number_built)],
    ['Fleet numbers', escapeHtml(d.fleet_numbers)],
    ['Status', escapeHtml(status.label)]
  ].filter(function(f) { return f[1]; });

  const glanceHtml =
    '<section class="line-section train-glance">' +
      '<h2>At a glance</h2>' +
      '<dl class="train-facts">' +
        facts.map(function(f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '</dd></div>'; }).join('') +
      '</dl>' +
      (typeExplained
        ? '<p class="train-explainer"><strong>In plain English:</strong> ' + escapeHtml(typeExplained) + '</p>'
        : '') +
      wheelHtml(specs.wheel_arrangement) +
    '</section>';

  // ── Specifications ────────────────────────────────────
  const specRows = Object.keys(specs).map(function(key) {
    return '<tr><td class="spec-label">' + escapeHtml(specLabel(key)) + '</td>' +
      '<td class="spec-value">' + specValue(key, specs[key]) + '</td></tr>';
  }).join('');

  // ── Lines served ──────────────────────────────────────
  const lines = lineLookup();
  const linesHtml = (d.lines || []).map(function(id) {
    const l = lines[id];
    const name = l ? l.name : id;
    const dot = l && l.colour ? '<span class="train-line-dot" style="background:' + l.colour + '"></span>' : '';
    return '<a class="train-line-tag" href="line.html?id=' + encodeURIComponent(id) + '">' +
      '<span class="train-line-tag-name">' + dot + escapeHtml(name) + '</span>' +
      '<span class="train-line-tag-arrow">→</span></a>';
  }).join('');

  // ── Survivors ─────────────────────────────────────────
  const preservedHtml = d.preserved && d.preserved.length
    ? '<section class="line-section train-preserved">' +
        '<h2>See one today</h2>' +
        d.preserved.map(function(p) {
          return '<p><strong>No. ' + escapeHtml(p.number) + '</strong> is preserved at ' + escapeHtml(p.location) + '.' +
            (p.notes ? ' ' + escapeHtml(p.notes) : '') + '</p>';
        }).join('') +
      '</section>'
    : '';

  // ── Fleet list ────────────────────────────────────────
  const locos = d.individual_locomotives || [];
  const fleetHtml = locos.length
    ? '<section class="line-section">' +
        '<h2>The locomotives</h2>' +
        '<p class="train-table-intro">Each engine in the class, with its running number, the builder\'s works number and what became of it.</p>' +
        '<div class="loco-table-wrap"><table class="loco-table">' +
          '<thead><tr><th>No.</th><th>Works no.</th><th>Built</th><th>Fate</th><th>Notes</th></tr></thead>' +
          '<tbody>' + locos.map(function(l) {
            const fate = l.fate || '';
            const fateClass = /preserved/i.test(fate) ? 'fate-preserved' : (fate ? 'fate-scrapped' : '');
            return '<tr>' +
              '<td><strong>' + escapeHtml(l.number) + '</strong></td>' +
              '<td>' + escapeHtml(l.works_number) + '</td>' +
              '<td>' + escapeHtml(l.year) + '</td>' +
              '<td>' + (fate ? '<span class="fate-pill ' + fateClass + '">' + escapeHtml(fate) + '</span>' : '') + '</td>' +
              '<td>' + escapeHtml(l.notes) + '</td>' +
            '</tr>';
          }).join('') + '</tbody>' +
        '</table></div>' +
      '</section>'
    : '';

  // ── Sources ───────────────────────────────────────────
  const sourcesHtml = d.sources && d.sources.length
    ? '<section class="line-section train-sources">' +
        '<h2>Sources and further reading</h2><ul>' +
        d.sources.map(function(s) {
          const url = safeUrl(s.url);
          return '<li>' + (url
            ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(s.title) + '</a>'
            : escapeHtml(s.title)) + '</li>';
        }).join('') +
        '</ul></section>'
    : '';

  return heroHtml +
    '<div class="line-body">' +
      '<div class="line-columns train-intro">' +
        '<section class="line-section"><h2>Overview</h2>' + paragraphs(d.overview) + '</section>' +
        glanceHtml +
      '</div>' +
      buildGallery(d.images, 'trains') +
      '<section class="line-section"><h2>History</h2>' + paragraphs(d.history) + '</section>' +
      preservedHtml +
      '<div class="line-columns">' +
        '<section class="line-section"><h2>Specifications</h2>' +
          '<table class="spec-table"><tbody>' + specRows + '</tbody></table></section>' +
        '<section class="line-section"><h2>Lines served</h2>' +
          '<div class="train-lines-list">' + linesHtml + '</div></section>' +
      '</div>' +
      fleetHtml +
      sourcesHtml +
      buildSiblingNav(d, all) +
    '</div>';
}

// Wheel arrangement explainer for steam classes
function wheelHtml(value) {
  const w = parseWheelArrangement(value);
  if (!w) return '';
  return '<div class="train-wheels">' +
    '<p><strong>Wheel arrangement ' + escapeHtml(value.replace(/\s*tender$/i, '')) + '</strong></p>' +
    wheelDiagramSvg(w) +
    '<p class="train-wheels-text">' + escapeHtml(wheelExplanation(w)) + '</p>' +
  '</div>';
}

// Previous / next train in the same group, plus a link to all trains
function buildSiblingNav(d, all) {
  const group = d.indexEntry.group;
  const siblings = all.trains.filter(function(t) { return t.indexEntry.group === group; });
  const i = siblings.findIndex(function(t) { return t.id === d.id; });
  const prev = siblings[i - 1], next = siblings[i + 1];
  const link = function(t, label, cls) {
    return t
      ? '<a class="train-sibling ' + cls + '" href="train.html?id=' + encodeURIComponent(t.id) + '">' +
          '<span class="train-sibling-label">' + label + '</span>' +
          '<span class="train-sibling-name">' + escapeHtml(t.name) + '</span></a>'
      : '<span class="train-sibling ' + cls + ' empty"></span>';
  };
  return '<nav class="train-siblings" aria-label="More trains">' +
    link(prev, '← Previous', 'prev') +
    '<a class="train-sibling all" href="trains.html">All trains</a>' +
    link(next, 'Next →', 'next') +
  '</nav>';
}

// -------------------------------------------------------
// initBackButton()
// -------------------------------------------------------
function initBackButton() {
  if (window.history.length > 1) {
    const backBtn = document.createElement('button');
    backBtn.className = 'back-btn';
    backBtn.textContent = '← Back';
    backBtn.addEventListener('click', function() { window.history.back(); });
    const hero = document.querySelector('.line-hero-inner');
    if (hero) hero.prepend(backBtn);
  }
}
