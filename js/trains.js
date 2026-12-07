// -------------------------------------------------------
// TRAINS.JS — trains listing page (trains.html)
// -------------------------------------------------------
// Builds one card per train, grouped as in trains/index.json,
// from each train's own JSON (name, years, status, summary,
// first image). Also fills in the glossary from trains-data.js.
// Depends on gallery.js (escapeHtml, galleryImageSrc) and
// trains-data.js.
// -------------------------------------------------------

(function() {
  const container = document.getElementById('trains-groups');

  loadAllTrains()
    .then(function(all) {
      container.innerHTML = all.index.groups.map(function(group) {
        const trains = all.trains.filter(function(t) { return t.indexEntry.group === group.id; });
        if (trains.length === 0) return '';
        return '<section class="lines-section">' +
          '<h2>' + escapeHtml(group.title) + '</h2>' +
          (group.intro ? '<p class="trains-group-intro">' + escapeHtml(group.intro) + '</p>' : '') +
          '<div class="lines-grid">' + trains.map(buildCard).join('') + '</div>' +
          '</section>';
      }).join('');
    })
    .catch(function() {
      container.innerHTML = '<p class="error">Could not load the list of trains.</p>';
    });

  function buildCard(d) {
    const status = trainStatus(d);
    const img = d.images && d.images[0];
    const thumb = img
      ? '<img class="train-card-thumb" src="' + escapeHtml(galleryImageSrc(img, 'trains')) + '" alt="" loading="lazy" />'
      : '<span class="line-card-dot" style="background:' + status.colour + '"></span>';
    return '<a class="line-card train-card' + (d.status === 'active' ? '' : ' line-card-closed') + '" href="train.html?id=' + encodeURIComponent(d.id) + '">' +
      thumb +
      '<div class="line-card-body">' +
        '<div class="line-card-name">' + escapeHtml(d.name) + '</div>' +
        '<div class="line-card-sub">' + escapeHtml(d.type) + ' · ' + escapeHtml(trainYears(d)) +
          ' · <span class="train-card-status" style="color:' + status.colour + '">' + escapeHtml(status.label) + '</span></div>' +
        '<p class="line-card-desc">' + escapeHtml(d.summary || '') + '</p>' +
      '</div>' +
      '<span class="line-card-arrow">→</span>' +
    '</a>';
  }

  // Glossary: train types first, then general terms
  const terms = Object.keys(TRAIN_GLOSSARY)
    .filter(function(k) { return !/various/i.test(k); })
    .map(function(k) { return [k, TRAIN_GLOSSARY[k]]; })
    .concat(TRAIN_TERMS);
  document.getElementById('trains-glossary-list').innerHTML = terms.map(function(t) {
    return '<div><dt>' + escapeHtml(t[0]) + '</dt><dd>' + escapeHtml(t[1]) + '</dd></div>';
  }).join('');
})();
