#!/usr/bin/env python3
"""
Suggest freely licensed station photos from Wikimedia Commons.

For each station in stations/json/ this script:
  1. Finds the station's Wikidata item: the "wikidata" field in the
     station JSON if present, otherwise the nearest railway station
     on Wikidata within --radius metres of the station's lat/lng.
  2. Collects the item's lead image (P18) plus photos from its
     Commons category (P373).
  3. Keeps only images under a licence that allows reuse with
     attribution (CC0, public domain, CC BY, CC BY-SA).
  4. Appends up to --max images to the station's "images" array,
     each with a "url" (a Wikimedia-hosted thumbnail) and a
     "credit" block (author, licence, source page), and records
     the matched "wikidata" id so later runs are stable.

Nothing is published: review the result with `git diff` and delete
anything you don't want before committing.

Where Wikidata has nothing useful, hand-pick in the station JSON:
  "commons_files": ["Some photo.jpg", ...]   specific Commons files (no "File:")
  "commons_category": "Downhill railway station"   a Commons category to draw from
These are used before (or instead of) anything from Wikidata, and
work even with "wikidata": false.

Stations that already have a Wikimedia Commons image are skipped,
so images you delete won't come back, unless you name the station
with --station. Set "wikidata": false in a station's JSON to make
the script ignore that station entirely, or set it to the correct
Q-id to fix a wrong match.

Usage:
  python3 tools/fetch_commons_images.py --dry-run          # report only
  python3 tools/fetch_commons_images.py                    # write JSON
  python3 tools/fetch_commons_images.py --station antrim --max 6
  python3 tools/fetch_commons_images.py --dir trains/json   # hand-picked only

Wikimedia rate-limits heavily (sometimes one request a minute), so a
full run can take a while; responses are cached in tools/.cache for a
week, so re-runs are fast.

Python 3.8+, standard library only.
"""
import argparse
import glob
import hashlib
import html
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stationjson import dumps  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIONS_DIR = os.path.join(ROOT, 'stations', 'json')

# Wikimedia asks automated clients to identify themselves with contact
# details (a URL and/or email) and rate-limits anonymous ones harder.
# The project URL is public; an email can be added without committing it
# by putting it on one line in tools/.contact (gitignored).
# COMMONS_USER_AGENT overrides the whole string.
PROJECT_URL = 'https://github.com/Valdularo/ni-railway-heritage'


def _user_agent():
    if os.environ.get('COMMONS_USER_AGENT'):
        return os.environ['COMMONS_USER_AGENT']
    contact = [PROJECT_URL]
    local = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.contact')
    if os.path.exists(local):
        with open(local, encoding='utf-8') as fh:
            extra = fh.read().strip()
        if extra:
            contact.append(extra)
    return 'ni-railway-heritage-image-fetcher/1.0 (%s) python-urllib/%d.%d' % (
        '; '.join(contact), sys.version_info[0], sys.version_info[1])


USER_AGENT = _user_agent()
SPARQL_URL = 'https://query.wikidata.org/sparql'
COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
THUMB_WIDTH = 960       # one of Wikimedia's standard thumbnail widths
MIN_WIDTH = 640         # skip originals smaller than this

# Licences we accept, matched against Commons' LicenseShortName
ALLOWED_LICENSE = re.compile(
    r'^(CC0( 1\.0)?|Public domain|PD.*|No restrictions|CC BY(-SA)? \d\.\d( [a-z]{2})?)$',
    re.I)

# File names that are usually not photos of the station
SKIP_NAME = re.compile(r'(\bmap\b|diagram|logo|plan\b|timetable|\.svg$|\.pdf$|\.tiff?$|\.djvu$)', re.I)

# Northern Ireland bounding box, with a margin for border stations
BOX_SW = 'Point(-8.3 53.9)'
BOX_NE = 'Point(-5.3 55.4)'


# ---------------------------------------------------------------- HTTP

CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '.cache')
USE_CACHE = True


def get_json(url, params):
    query = urllib.parse.urlencode(params)
    cache_path = os.path.join(CACHE_DIR, hashlib.sha1((url + '?' + query).encode()).hexdigest() + '.json')
    if USE_CACHE and os.path.exists(cache_path) and time.time() - os.path.getmtime(cache_path) < 7 * 86400:
        with open(cache_path, encoding='utf-8') as fh:
            return json.load(fh)
    data = _fetch_json(url, query)
    os.makedirs(CACHE_DIR, exist_ok=True)
    with open(cache_path, 'w', encoding='utf-8') as fh:
        json.dump(data, fh)
    return data


def _fetch_json(url, query):
    req = urllib.request.Request(url + '?' + query, headers={
        'User-Agent': USER_AGENT,
        'Accept': 'application/json, application/sparql-results+json',
    })
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                return json.load(resp)
        except urllib.error.HTTPError as e:
            if e.code in (429, 503) and attempt < 3:
                # The Wikidata query service sometimes limits clients to
                # one request a minute; respect its Retry-After header.
                wait = e.headers.get('Retry-After', '')
                wait = int(wait) if wait.isdigit() else 30 * (attempt + 1)
                print('  rate limited by %s, waiting %ds…' % (urllib.parse.urlparse(url).netloc, wait),
                      file=sys.stderr)
                time.sleep(min(wait, 180))
                continue
            raise


# ---------------------------------------------------------- Wikidata

def wikidata_stations():
    """All railway stations (and subclasses) with coordinates in the NI box."""
    query = """
    SELECT ?item ?itemLabel ?coord ?image ?commonscat WHERE {
      SERVICE wikibase:box {
        ?item wdt:P625 ?coord .
        bd:serviceParam wikibase:cornerSouthWest "%s"^^geo:wktLiteral .
        bd:serviceParam wikibase:cornerNorthEast "%s"^^geo:wktLiteral .
      }
      ?item wdt:P31/wdt:P279* wd:Q55488 .
      OPTIONAL { ?item wdt:P18 ?image }
      OPTIONAL { ?item wdt:P373 ?commonscat }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    }""" % (BOX_SW, BOX_NE)
    data = get_json(SPARQL_URL, {'query': query, 'format': 'json'})
    return _collect_items(data)


WIKIDATA_API = 'https://www.wikidata.org/w/api.php'


def wikidata_items(qids):
    """Lead images and Commons categories for specific Q-ids (manual overrides).
    Uses the regular Wikidata API rather than the query service."""
    items = {}
    for i in range(0, len(qids), 50):
        data = get_json(WIKIDATA_API, {
            'action': 'wbgetentities', 'ids': '|'.join(qids[i:i + 50]),
            'props': 'labels|claims', 'languages': 'en', 'format': 'json',
        })
        for qid, ent in data.get('entities', {}).items():
            if 'missing' in ent:
                continue
            claims = ent.get('claims', {})

            def values(prop):
                return [c['mainsnak']['datavalue']['value'] for c in claims.get(prop, [])
                        if c['mainsnak'].get('datavalue')]
            coords = values('P625')
            cats = values('P373')
            items[qid] = {
                'qid': qid,
                'label': ent.get('labels', {}).get('en', {}).get('value', qid),
                'lat': coords[0]['latitude'] if coords else None,
                'lng': coords[0]['longitude'] if coords else None,
                'images': values('P18'),
                'category': cats[0] if cats else None,
            }
    return items


def _collect_items(data):
    items = {}
    for b in data['results']['bindings']:
        qid = b['item']['value'].rsplit('/', 1)[1]
        item = items.setdefault(qid, {
            'qid': qid, 'label': b['itemLabel']['value'],
            'lat': None, 'lng': None, 'images': [], 'category': None,
        })
        coord = b.get('coord', {}).get('value', '')
        m = re.match(r'Point\(([-\d.]+) ([-\d.]+)\)', coord)
        if m:
            item['lng'], item['lat'] = float(m.group(1)), float(m.group(2))
        if 'image' in b:
            name = urllib.parse.unquote(b['image']['value'].rsplit('/', 1)[1])
            if name not in item['images']:
                item['images'].append(name)
        if 'commonscat' in b:
            item['category'] = b['commonscat']['value']
    return items


def distance_m(lat1, lng1, lat2, lng2):
    r = 6371000
    x = math.radians(lng2 - lng1) * math.cos(math.radians((lat1 + lat2) / 2))
    y = math.radians(lat2 - lat1)
    return r * math.hypot(x, y)


# ----------------------------------------------------------- Commons

IMAGEINFO = {
    'prop': 'imageinfo',
    'iiprop': 'url|extmetadata|mime|size|user',
    'iiurlwidth': THUMB_WIDTH,
    'iiextmetadatafilter': 'LicenseShortName|LicenseUrl|Artist|Credit|ObjectName|DateTimeOriginal|DateTime',
    'format': 'json',
    'formatversion': 2,
}


def commons_files(titles):
    """imageinfo for specific File: titles."""
    pages = []
    for i in range(0, len(titles), 50):
        params = dict(IMAGEINFO, action='query',
                      titles='|'.join('File:' + t for t in titles[i:i + 50]))
        pages += get_json(COMMONS_API, params).get('query', {}).get('pages', [])
    return pages


def commons_category(category, limit=100):
    """imageinfo for files directly in a Commons category (not subcategories)."""
    params = dict(IMAGEINFO, action='query', generator='categorymembers',
                  gcmtitle='Category:' + category, gcmtype='file', gcmlimit=limit)
    return get_json(COMMONS_API, params).get('query', {}).get('pages', [])


def strip_html(value):
    text = re.sub(r'<[^>]+>', ' ', value or '')
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()


def meta(info, key):
    return strip_html(info.get('extmetadata', {}).get(key, {}).get('value', ''))


def year_of(info):
    m = re.search(r'\b(1[89]\d\d|20\d\d)\b', meta(info, 'DateTimeOriginal'))
    return int(m.group(1)) if m else None


def caption_for(page, info):
    title = meta(info, 'ObjectName')
    if not title:
        title = page['title'][len('File:'):]
        title = re.sub(r'\.[a-z0-9]+$', '', title, flags=re.I)
    title = re.sub(r'\s*-\s*geograph\.org\.uk\s*-\s*\d+', '', title)
    title = re.sub(r'\s*\(\d{6,}\)\s*$', '', title)   # Flickr ids
    title = re.sub(r'\s*\(geograph \d+\)', '', title)
    title = re.sub(r'\s*-\s*geograph-\d+-by-[\w-]+', '', title)
    title = title.replace('_', ' ').strip()
    if len(title) > 140:
        title = title[:137].rstrip() + '…'
    year = year_of(info)
    if year and str(year) not in title:
        title += ' (%d)' % year
    return title


def clean_author(author):
    """Tidy common Commons boilerplate in author names."""
    m = re.match(r'The original uploader was (.+?) at .*Wikipedia', author)
    if m:
        author = m.group(1)
    author = re.sub(r'\s*\(talk\)\s*$', '', author)
    if re.fullmatch(r'(unknown( author)?\s*)+|none provided\.?|not provided\.?', author, re.I):
        return 'Unknown'
    return author.strip(' .') or 'Unknown'


def to_entry(page):
    """Convert a Commons API page into a station image entry, or None to skip it."""
    if page.get('missing') or not page.get('imageinfo'):
        return None
    info = page['imageinfo'][0]
    name = page['title']
    if SKIP_NAME.search(name):
        return None
    if info.get('mime') not in ('image/jpeg', 'image/png', 'image/webp'):
        return None
    if info.get('width', 0) < MIN_WIDTH:
        return None

    license_name = meta(info, 'LicenseShortName')
    if not ALLOWED_LICENSE.match(license_name):
        return None

    author = meta(info, 'Artist') or meta(info, 'Credit') or 'Unknown'
    author = re.split(r'\s+(?:Credit information|This work was|Licen[cs]e:)', author)[0].strip()
    author = re.sub(r'\s*\(\s*(.*?)\s*\)', r' (\1)', author)
    author = clean_author(author)
    # "Own work" uploads with no author field: the uploader is the author
    if author == 'Unknown' and re.search(r'own work', meta(info, 'Credit'), re.I) and info.get('user'):
        author = info['user']
    if len(author) > 80:
        author = author[:77].rstrip() + '…'

    # CC BY / BY-SA require naming the author; skip images we can't credit
    if author == 'Unknown' and license_name.upper().startswith('CC BY'):
        return None

    url = info.get('thumburl') or info.get('url')
    url = url.split('?', 1)[0]  # drop tracking parameters

    credit = {
        'author': author,
        'license': license_name,
        'source': info['descriptionurl'],
        'source_name': 'Wikimedia Commons',
    }
    license_url = meta(info, 'LicenseUrl')
    if license_url:
        credit['license_url'] = license_url
    return {'url': url, 'caption': caption_for(page, info), 'credit': credit,
            '_year': year_of(info), '_pageid': page.get('pageid')}


def pick_images(item, max_count):
    """Lead image(s) first, then category photos spread across the years."""
    chosen, seen = [], set()

    for page in commons_files(item['images']):
        entry = to_entry(page)
        if entry and entry['credit']['source'] not in seen:
            chosen.append(entry)
            seen.add(entry['credit']['source'])

    if item['category'] and len(chosen) < max_count:
        pool = [e for e in (to_entry(p) for p in commons_category(item['category'])) if e]
        pool = [e for e in pool if e['credit']['source'] not in seen]
        # Oldest first, undated last, then take evenly spaced picks so a
        # station gets a spread from historic to recent where possible.
        pool.sort(key=lambda e: (e['_year'] is None, e['_year'] or 0))
        need = max_count - len(chosen)
        if len(pool) > need:
            step = (len(pool) - 1) / max(need - 1, 1)
            pool = [pool[round(i * step)] for i in range(need)] if need > 1 else pool[:1]
        chosen += pool

    return chosen[:max_count]


def already_have(images):
    """Sources (file page URLs and Commons page ids) of images already listed.
    Hand-added credits often link to ...index.php?curid=<pageid>."""
    urls, pageids = set(), set()
    for img in images:
        source = (img.get('credit') or {}).get('source') or ''
        urls.add(source)
        m = re.search(r'[?&]curid=(\d+)', source)
        if m:
            pageids.add(int(m.group(1)))
    return urls, pageids


# -------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--station', action='append', help='only this station (or train) id (repeatable)')
    ap.add_argument('--dir', default=STATIONS_DIR,
                    help='folder of JSON files to update, searched recursively (default stations/json; '
                         'use trains/json for rolling stock, which needs commons_files/commons_category)')
    ap.add_argument('--max', type=int, default=4, help='images to add per station (default 4)')
    ap.add_argument('--radius', type=float, default=800, help='max match distance in metres (default 800)')
    ap.add_argument('--dry-run', action='store_true', help='report matches without writing files')
    ap.add_argument('--no-cache', action='store_true', help='ignore cached API responses (kept for 7 days in tools/.cache)')
    args = ap.parse_args()
    global USE_CACHE
    USE_CACHE = not args.no_cache

    paths = sorted(glob.glob(os.path.join(os.path.abspath(args.dir), '**', '*.json'), recursive=True))
    stations = []
    for path in paths:
        with open(path, encoding='utf-8') as fh:
            data = json.load(fh)
        if args.station and data['id'] not in args.station:
            continue
        stations.append((path, data))

    print('Querying Wikidata…', file=sys.stderr)
    by_area = wikidata_stations()
    overrides = [d['wikidata'] for _, d in stations
                 if isinstance(d.get('wikidata'), str) and d['wikidata'] not in by_area]
    by_area.update(wikidata_items(overrides))

    added_total = 0
    for path, data in stations:
        sid = data['id']
        images = data.get('images') or []
        explicit = bool(args.station)

        hand_files = data.get('commons_files') or []
        hand_cat = data.get('commons_category')
        hand_picked = bool(hand_files or hand_cat)

        if data.get('wikidata') is False and not hand_picked:
            print('%-30s skipped (wikidata: false)' % sid)
            continue
        if not explicit and any((i.get('credit') or {}).get('source_name') == 'Wikimedia Commons'
                                and i.get('url') for i in images):
            print('%-30s skipped (already has Commons images)' % sid)
            continue

        if isinstance(data.get('wikidata'), str):
            item = by_area.get(data['wikidata'])
            how = 'from JSON'
        elif data.get('wikidata') is False or hand_picked:
            # No Wikidata match wanted/possible: use only the hand-picked files/category
            item = {'qid': None, 'label': '(hand-picked)', 'images': [], 'category': None}
            how = ''
        else:
            if 'lat' not in data or 'lng' not in data:
                print('%-30s no coordinates' % sid)
                continue
            candidates = [i for i in by_area.values() if i['lat'] is not None]
            item = min(candidates, key=lambda i: distance_m(data['lat'], data['lng'], i['lat'], i['lng']))
            dist = distance_m(data['lat'], data['lng'], item['lat'], item['lng'])
            if dist > args.radius:
                print('%-30s no match (nearest: %s %s, %.0f m)' % (sid, item['label'], item['qid'], dist))
                continue
            how = '%.0f m' % dist

        if not item:
            print('%-30s Wikidata item %s not found' % (sid, data.get('wikidata')))
            continue

        if hand_picked:
            # Hand-picked files come first; a hand-picked category replaces Wikidata's
            item = dict(item, images=list(hand_files) + [n for n in item['images'] if n not in hand_files],
                        category=hand_cat or item['category'])

        urls, pageids = already_have(images)
        new = [e for e in pick_images(item, args.max)
               if e['credit']['source'] not in urls and e['_pageid'] not in pageids]
        for e in new:
            e.pop('_year', None)
            e.pop('_pageid', None)
        print('%-30s %s %-40s %s → %d image(s)' % (sid, item['qid'] or '-', item['label'], how, len(new)))
        for e in new:
            print('    + %s — %s, %s' % (e['caption'], e['credit']['author'], e['credit']['license']))

        if args.dry_run:
            continue
        changed = False
        if item['qid'] and data.get('wikidata') != item['qid']:
            data['wikidata'] = item['qid']
            changed = True
        if new:
            data['images'] = images + new
            added_total += len(new)
            changed = True
        if changed:
            with open(path, 'w', encoding='utf-8') as fh:
                fh.write(dumps(data))

    if not args.dry_run:
        print('\nAdded %d image(s). Review with: git diff %s' % (added_total, os.path.relpath(args.dir, ROOT)), file=sys.stderr)


if __name__ == '__main__':
    main()
