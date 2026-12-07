// -------------------------------------------------------
// GALLERY.JS — shared image gallery, credits and lightbox
// -------------------------------------------------------
// Used by station.js, line.js, train.js and company.js.
// Load this before the page script.
//
// Image entries in the JSON look like:
//   {
//     "file":    "adelaide/adelaide-1.jpg",   // local, relative to images/<type>/
//     "url":     "https://upload.wikimedia.org/...", // OR a remote image
//     "caption": "Plain-text caption",
//     "credit": {                             // optional
//       "author":      "Albert Bridge",
//       "license":     "CC BY-SA 2.0",
//       "license_url": "https://creativecommons.org/licenses/by-sa/2.0/",
//       "source":      "https://commons.wikimedia.org/wiki/File:...",
//       "source_name": "Wikimedia Commons"
//     }
//   }
//
// Captions and credit fields are plain text: they are
// escaped before being inserted, so HTML in them is shown
// literally rather than interpreted.
// -------------------------------------------------------

// Escape a value for safe use in HTML text and attributes
function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Only allow http(s) links from data files
function safeUrl(url) {
  return /^https?:\/\//i.test(url || '') ? url : '';
}

// Resolve the src for an image entry. Remote images use
// "url"; local ones use "file" relative to images/<type>/.
function galleryImageSrc(img, type) {
  if (img.url) return safeUrl(img.url);
  return 'images/' + type + '/' + img.file;
}

// Build the credit line, e.g.
//   Photo: Albert Bridge · CC BY-SA 2.0 · Wikimedia Commons
function buildCreditHtml(credit) {
  if (!credit) return '';
  const parts = [];

  if (credit.author) parts.push('Photo: ' + escapeHtml(credit.author));

  if (credit.license) {
    const licUrl = safeUrl(credit.license_url);
    parts.push(licUrl
      ? '<a href="' + escapeHtml(licUrl) + '" target="_blank" rel="noopener license">' + escapeHtml(credit.license) + '</a>'
      : escapeHtml(credit.license));
  }

  const srcUrl = safeUrl(credit.source);
  if (srcUrl) {
    parts.push('<a href="' + escapeHtml(srcUrl) + '" target="_blank" rel="noopener">' +
      escapeHtml(credit.source_name || 'Source') + '</a>');
  }

  if (parts.length === 0) return '';
  return '<span class="img-credit">' + parts.join(' · ') + '</span>';
}

// Build the gallery <figure> elements for an images array.
// imgClass is the class used to find thumbnails in initGallery().
function buildGalleryItems(images, type, imgClass, figureClass) {
  return images.map(function(img) {
    const caption = escapeHtml(img.caption);
    const credit  = buildCreditHtml(img.credit);
    return '<figure' + (figureClass ? ' class="' + figureClass + '"' : '') + '>' +
      '<img src="' + escapeHtml(galleryImageSrc(img, type)) + '" alt="' + caption + '"' +
      ' class="' + imgClass + '" loading="lazy" decoding="async" />' +
      '<figcaption>' +
        (caption ? '<span class="img-caption">' + caption + '</span>' : '') +
        credit +
      '</figcaption>' +
      '</figure>';
  }).join('');
}

// Lightbox overlay markup (hidden until initGallery() opens it)
function buildLightboxHtml() {
  return '<div class="lightbox" id="lightbox">' +
    '<div class="lightbox-backdrop"></div>' +
    '<div class="lightbox-content">' +
      '<img class="lightbox-img" id="lightbox-img" src="" alt="" />' +
      '<p class="lightbox-caption" id="lightbox-caption"></p>' +
      '<button class="lightbox-prev" id="lightbox-prev" aria-label="Previous image">&#8592;</button>' +
      '<button class="lightbox-next" id="lightbox-next" aria-label="Next image">&#8594;</button>' +
      '<button class="lightbox-close" id="lightbox-close" aria-label="Close">&#10005;</button>' +
    '</div>' +
  '</div>';
}

// Standard gallery section used by line, train and company pages
function buildGallery(images, type) {
  if (!images || images.length === 0) return '';
  return '<section class="line-section">' +
    '<h2>Gallery</h2>' +
    '<div class="gallery">' + buildGalleryItems(images, type, 'gallery-img', 'gallery-item') + '</div>' +
    '</section>' +
    buildLightboxHtml();
}

// -------------------------------------------------------
// initGallery(selector)
// -------------------------------------------------------
// Wires up click-to-open lightbox behaviour for every
// thumbnail matching selector (default .gallery-img).
// The lightbox caption reuses the thumbnail's figcaption,
// so the credit line is shown full-size too.
// Handles prev/next and keyboard shortcuts.
// Safe to call when no gallery images exist.
// -------------------------------------------------------
function initGallery(selector) {
  const imgs = document.querySelectorAll(selector || '.gallery-img');
  if (imgs.length === 0) return;

  const lightbox        = document.getElementById('lightbox');
  const lightboxImg     = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const closeBtn        = document.getElementById('lightbox-close');
  const prevBtn         = document.getElementById('lightbox-prev');
  const nextBtn         = document.getElementById('lightbox-next');
  const backdrop        = lightbox.querySelector('.lightbox-backdrop');

  let currentIndex = 0;

  function openLightbox(index) {
    currentIndex = index;
    const img = imgs[currentIndex];
    const figcaption = img.closest('figure') && img.closest('figure').querySelector('figcaption');
    lightboxImg.src = img.src;
    lightboxImg.alt = img.alt;
    // figcaption content was built from escaped data in buildGalleryItems()
    lightboxCaption.innerHTML = figcaption ? figcaption.innerHTML : '';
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
    img.addEventListener('click', function() { openLightbox(index); });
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
