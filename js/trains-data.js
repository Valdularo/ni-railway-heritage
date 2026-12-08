// -------------------------------------------------------
// TRAINS-DATA.JS — shared rolling stock data and helpers
// -------------------------------------------------------
// Used by trains.html, train.html (train.js) and line.html
// (line.js). trains/index.json lists every train page, its
// group and its JSON folder; everything else (names, years,
// summaries) is read from the train's own JSON file, so
// there is one place to edit each fact.
//
// To add a train: create trains/json/<folder>/<id>.json and
// add { id, group, folder } to trains/index.json.
// -------------------------------------------------------

// Plain-English explanations of train types, shown on train
// pages and in the glossary on trains.html.
const TRAIN_GLOSSARY = {
  'Diesel Multiple Unit': 'A self-propelled train. The engines sit under the carriages and there is a driving cab at each end, so no separate locomotive is needed.',
  'Locomotive-hauled coaches': 'Passenger carriages with no engine of their own, moved by a separate locomotive.',
  'Steam Tank Locomotive': 'A steam engine that carries its coal and water on the locomotive itself, in tanks and a bunker, so it can run equally well in either direction.',
  'Steam Tender Locomotive': 'A steam engine that pulls its coal and water behind it in a separate wagon called a tender, allowing longer runs between stops.',
  'Diesel Locomotive': 'A locomotive with a diesel engine, usually driving a generator that powers electric motors on the axles. It pulls or pushes separate carriages.',
  'Electric Tram': 'A light passenger car that takes electricity from a rail or an overhead wire, often pulling one or more unpowered trailers.',
  'Steam Tram Engine': 'A small steam locomotive with its wheels and moving parts boxed in, so it could run safely along a public street pulling tramcars.',
  'Horse Tram': 'A tramcar running on rails and pulled by a horse. Rails let one horse pull far more passengers than it could on the road.',
  'Steam Locomotives (various)':'A group of different steam engine designs used by the railway in its early years.'
};

// Further terms for the glossary on trains.html
const TRAIN_TERMS = [
  ['Wheel arrangement', 'Steam engines are described by counting their wheels from front to back: small leading wheels, large driving wheels (turned by the pistons), then small trailing wheels. A 4-4-2T has 4 leading, 4 driving and 2 trailing wheels. "T" means tank engine.'],
  ['Works number', 'The serial number the builder gave each locomotive. It stays with the engine even if the railway changes its running number.'],
  ['Running number', 'The number painted on the engine by the railway. Numbers were sometimes reused, and the UTA added 200 to BCDR numbers after 1948.'],
  ['UTA', 'The Ulster Transport Authority, set up in 1948. It took over the BCDR that year and the Northern Counties Committee in 1949, and closed all but the Bangor line of the BCDR in 1950.'],
  ['Withdrawn / scrapped / preserved', 'Withdrawn means taken out of service. Most withdrawn engines were scrapped (cut up); a lucky few were preserved for museums or heritage railways.'],
  ['Irish gauge', 'Mainline track in Ireland is 5 ft 3 in (1,600 mm) between the rails, wider than the 4 ft 8½ in used in Great Britain.']
];

let _trainIndexPromise = null;

// Load trains/index.json once per page
function loadTrainIndex() {
  if (!_trainIndexPromise) {
    _trainIndexPromise = fetch('trains/index.json', { cache: 'no-cache' }).then(function(r) {
      if (!r.ok) throw new Error('Train index not found');
      return r.json();
    });
  }
  return _trainIndexPromise;
}

// Load one train's JSON by id. Resolves to the data object,
// with .indexEntry holding its { id, group, folder }.
function loadTrain(id) {
  return loadTrainIndex().then(function(index) {
    const entry = index.trains.find(function(t) { return t.id === id; });
    if (!entry) throw new Error('Unknown train: ' + id);
    return fetch('trains/json/' + entry.folder + '/' + entry.id + '.json', { cache: 'no-cache' })
      .then(function(r) {
        if (!r.ok) throw new Error('Train not found');
        return r.json();
      })
      .then(function(d) { d.indexEntry = entry; return d; });
  });
}

// Load every train in index order
function loadAllTrains() {
  return loadTrainIndex().then(function(index) {
    return Promise.all(index.trains.map(function(t) { return loadTrain(t.id); }))
      .then(function(trains) { return { index: index, trains: trains }; });
  });
}

// "1901–1962" or "2011–present"
function trainYears(d) {
  return d.introduced + '–' + (d.retired || 'present');
}

// Status label and colour. A class with survivors is shown as
// "1 preserved" rather than "Preserved", as most were scrapped.
function trainStatus(d) {
  if (d.status === 'active') return { label: 'In service', colour: '#1D9E75' };
  if (d.preserved && d.preserved.length) {
    return { label: d.preserved.length + ' preserved', colour: '#2980b9' };
  }
  if (d.status === 'preserved') return { label: 'Preserved', colour: '#2980b9' };
  return { label: 'All scrapped', colour: '#7f8c8d' };
}

// Parse a Whyte wheel arrangement such as "4-4-2T" or "0-6-0 tender".
// Returns null for anything that isn't a single steam arrangement.
function parseWheelArrangement(value) {
  const m = /^(\d+)-(\d+)-(\d+)\s*(T)?\b/.exec(String(value || '').trim());
  if (!m) return null;
  return { leading: +m[1], driving: +m[2], trailing: +m[3], tank: !!m[4] || /tank/i.test(value) };
}

// Small side-view diagram of a wheel arrangement: small circles
// for carrying wheels, large ones for driving wheels. Each circle
// stands for one axle (two wheels).
function wheelDiagramSvg(w) {
  const axles = [];
  for (let i = 0; i < w.leading / 2; i++)  axles.push('small');
  for (let i = 0; i < w.driving / 2; i++)  axles.push('big');
  for (let i = 0; i < w.trailing / 2; i++) axles.push('small');

  let x = 14, circles = '';
  axles.forEach(function(a, i) {
    const r = a === 'big' ? 16 : 9;
    if (i > 0) x += (axles[i - 1] === 'big' ? 16 : 9) + r + 8;
    circles += '<circle cx="' + x + '" cy="' + (46 - r) + '" r="' + r + '" class="' +
      (a === 'big' ? 'wheel-driving' : 'wheel-carrying') + '"/>';
  });
  const width = x + 30;
  return '<svg class="wheel-diagram" viewBox="-6 0 ' + width + ' 52" width="' + width + '" height="52" role="img" aria-label="Wheel arrangement diagram, front of the engine on the left">' +
    '<line x1="-4" y1="47" x2="' + (width - 8) + '" y2="47" class="wheel-rail"/>' +
    circles + '</svg>';
}

// Sentence explaining a wheel arrangement
function wheelExplanation(w) {
  const parts = [];
  parts.push(w.leading ? w.leading + ' small leading wheels' : 'no leading wheels');
  parts.push(w.driving + ' large driving wheels');
  parts.push(w.trailing ? w.trailing + ' small trailing wheels' : 'no trailing wheels');
  return 'From front to back: ' + parts.join(', ') + '. ' +
    (w.tank
      ? '"T" means a tank engine, carrying its own coal and water.'
      : 'Coal and water are carried in a separate tender behind the engine.');
}
