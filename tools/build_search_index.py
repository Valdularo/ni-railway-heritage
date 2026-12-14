"""Build data/search-index.json, the list the site search (js/search.js) looks in.

Run from the repository root after adding or renaming stations, lines,
trains or companies:

    python3 tools/build_search_index.py

Each entry is { "t": type, "id", "n": name, "s": one-line description,
"a": [other names to match], "k": [extra words to match], "c": colour?,
"i": thumbnail URL? }. Stations with a photo get "i", a small version of
their first image, which stations.html shows on the station cards.
Types: "line", "station", "train", "company". Only lines listed in
js/lines-config.js are included, so unused files are never offered.
"""
import json, glob, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(p): return json.load(open(os.path.join(ROOT, p), encoding='utf-8'))

cfg = open(os.path.join(ROOT, 'js/lines-config.js'), encoding='utf-8').read()
# id, name, colour and sub of every line in LINES_CONFIG, in order
lines = []
for m in re.finditer(r"\n    \{\n(.*?)\n    \}", cfg, re.S):
    body = m.group(1)
    def field(f):
        r = re.search(r"^\s+" + f + r": (['\"])(.*?)(?<!\\)\1,?$", body, re.M)
        return r.group(2).replace("\\'", "'") if r else None
    if field('id'):
        regions = re.search(r"^\s+regions: \[([^\]]*)\]", body, re.M)
        lines.append(dict(id=field('id'), name=field('name'), colour=field('colour'), sub=field('sub'),
                          company=field('company'),
                          regions=re.findall(r"'([^']+)'", regions.group(1)) if regions else []))
line_ids = {l['id'] for l in lines}

# Company and region display names (LINE_COMPANIES, LINE_REGIONS), so a
# search for a company or "Republic of Ireland" finds its lines
def name_table(const):
    block = re.search(const + r" = \{(.*?)\n\};", cfg, re.S)
    if not block: return {}
    return {k: v.replace("\\'", "'") for k, v in re.findall(r"^\s+'([^']+)':\s+(?:'|\")(.*?)(?:'|\"),?$", block.group(1), re.M)}
company_names = name_table('LINE_COMPANIES')
region_names = name_table('LINE_REGIONS')
colour_by_name = {l['name']: l['colour'] for l in lines}

def thumb(img, width=120):
    """A small version of an image for list cards. Wikimedia Commons
    pictures use Commons' own thumbnails (120px is one of its standard
    widths); a photo kept on the site is used as it is."""
    url = img.get('url')
    if not url:
        return 'images/stations/' + img['file'] if img.get('file') else None
    m = re.match(r'https://(?:upload|thumb)\.wikimedia\.org/wikipedia/commons/thumb/(\w/\w\w/[^/]+)/\d+px-[^/]+$', url)
    if m:
        path = m.group(1)
    else:
        m = re.match(r'https://upload\.wikimedia\.org/wikipedia/commons/(\w/\w\w/[^/]+)$', url)
        if not m:
            return url
        path = m.group(1)
    name = path.split('/')[-1]
    return 'https://upload.wikimedia.org/wikipedia/commons/thumb/' + path + '/' + str(width) + 'px-' + name

out = []
for l in lines:
    info_path = 'lines/json/' + l['id'] + '-info.json'
    info = load(info_path) if os.path.exists(os.path.join(ROOT, info_path)) else {}
    out.append({"t": "line", "id": l['id'], "n": l['name'], "s": l['sub'] or info.get('subtitle', ''),
                "a": [], "k": [k for k in [info.get('subtitle', ''), company_names.get(l['company'])]
                               + [region_names.get(r) for r in l['regions']] if k],
                "c": l['colour']})

for p in sorted(glob.glob(os.path.join(ROOT, 'stations/json/*.json'))):
    d = json.load(open(p, encoding='utf-8'))
    aliases = [f['name'] for f in d.get('former_names', []) if f.get('name')]
    if isinstance(d.get('formerly'), dict) and d['formerly'].get('name'): aliases.append(d['formerly']['name'])
    status = 'Open' if d.get('status') != 'closed' else 'Closed ' + (re.search(r'\d{4}', str(d.get('closed') or '')) or [''])[0]
    lines_txt = ', '.join(d.get('lines', [])[:2]) + (' and more' if len(d.get('lines', [])) > 2 else '')
    out.append({"t": "station", "id": d['id'], "n": d['name'], "s": (lines_txt + ' · ' if lines_txt else '') + status.strip(),
                "a": aliases, "k": [d.get('address', ''), d.get('operator', '')],
                "c": next((colour_by_name[n] for n in d.get('lines', []) if n in colour_by_name), None)})
    if d.get('images'):
        img = thumb(d['images'][0])
        if img: out[-1]['i'] = img

ti = load('trains/index.json')
for t in ti['trains']:
    d = load('trains/json/' + t['folder'] + '/' + t['id'] + '.json')
    years = str(d.get('introduced', '')) + '–' + str(d.get('retired') or 'present')
    out.append({"t": "train", "id": d['id'], "n": d['name'], "s": d.get('type', '') + ' · ' + years,
                "a": [], "k": [d.get('operator', ''), d.get('manufacturer', '')]})

for p in sorted(glob.glob(os.path.join(ROOT, 'companies/json/*.json'))):
    d = json.load(open(p, encoding='utf-8'))
    yrs = str(d.get('founded', '')) + ('–' + str(d['year_closure']) if d.get('year_closure') else '–present')
    abbrev = re.findall(r'\(([A-Z&()]{2,})\)', d.get('overview', ''))[:1]
    out.append({"t": "company", "id": d['id'], "n": d['name'], "s": ('Historical company' if d.get('type') == 'historical' else 'Operator today') + ' · ' + yrs,
                "a": abbrev, "k": [d.get('area', '')], "c": d.get('colour')})

for e in out:   # drop empty values to keep the file small
    e['a'] = [x for x in e['a'] if x]; e['k'] = [x for x in e['k'] if x]
    for f in ('a', 'k', 'c'):
        if not e.get(f): e.pop(f, None)
open(os.path.join(ROOT, 'data/search-index.json'), 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(out), 'entries:', {t: sum(1 for e in out if e['t'] == t) for t in ('line', 'station', 'train', 'company')})
