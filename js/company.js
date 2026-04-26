const params = new URLSearchParams(window.location.search);
const companyId = params.get('id');

if (!companyId) {
  document.getElementById('company-content').innerHTML = '<p class="error">No company specified.</p>';
} else {
  fetch('companies/json/' + companyId + '.json')
    .then(function(r) {
      if (!r.ok) throw new Error('Company not found');
      return r.json();
    })
    .then(function(data) {
      document.title = data.name + ' — Northern Ireland Railway Heritage';
      document.getElementById('company-content').innerHTML = buildPage(data);
      initGallery();
      initBackButton();
    })
    .catch(function() {
      document.getElementById('company-content').innerHTML =
        '<p class="error">Could not load company information.</p>';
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
  const isCurrent = d.type === 'current';
  const accentColour = d.colour || '#1D9E75';

  const statusBadge = isCurrent
    ? '<span class="company-status-badge company-status-current">Current Operator</span>'
    : '<span class="company-status-badge company-status-historical">Historical Operator</span>';

  const dissolvedLabel = d.dissolved
    ? '<span>Status: <strong style="color:#e05252">Dissolved</strong></span>'
    : '<span>Status: <strong style="color:#1D9E75">Operational</strong></span>';

  const timelineItems = d.timeline.map(function(t) {
    return '<div class="timeline-item">' +
      '<span class="timeline-year">' + t.year + '</span>' +
      '<span class="timeline-event">' + t.event + '</span>' +
      '</div>';
  }).join('');

  const yearClosureHtml = d.year_closure
    ? '<span>Year of Closure: <strong>' + d.year_closure + '</strong></span>'
    : '';


  const linesHtml = d.lines && d.lines.length > 0
    ? '<section class="line-section lines-operated">' +
      '<h2>Lines Operated</h2>' +
      '<div class="line-trains-list">' +
      d.lines.map(function(line) {
        return '<a class="line-train-item" href="line.html?id=' + line.id + '">' +
          '<span class="line-train-name">' + line.name + '</span>' +
          '<span class="line-train-arrow">\u2192</span>' +
          '</a>';
      }).join('') +
      '</div>' +
      '</section>'
    : '';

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
    const hero = document.querySelector('.company-hero-inner');
    if (hero) hero.prepend(backBtn);
  }
}
