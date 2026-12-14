# Plan: extending the site to the whole of Ireland

Last updated: 14 December 2026

## Where things stand

| Phase | What | Status |
|---|---|---|
| 0 | Foundations: new sidebar, line data, on-demand loading | Built, being tested locally, not committed |
| 1a | The Clones hub (Great Northern) | Not started |
| 1b | Donegal | Not started |
| 1c | Louth and the Dublin direction | Not started |
| 1d | Sligo | Not started |
| 2 | Dublin–Belfast main line in full, and the north-east | To decide after Phase 1 |
| 3 | The rest of today's Irish Rail network | To decide after Phase 1 |
| 4 | Narrow-gauge and tramway lines across the island | To decide after Phase 1 |

## Phase 0: foundations (no new lines)

Done:
- [x] Every line has a company, a list of regions and, where relevant, a narrow-gauge tag
- [x] Sidebar grouped by company, with a search box and filters for region and for open or closed lines
- [x] Routes load the first time a line is switched on
- [x] Legend lists only the lines that are on
- [x] Station dots hide when zoomed out
- [x] Border arrows can link to the line they continue as, once that line exists
- [x] Contribute page: type-to-search station box
- [x] Site search finds lines by company and region
- [x] Welcome popup and About page reworded for the whole island

Still to do:
- [ ] Test locally, including on a real phone
- [ ] Choose the sidebar search wording ("Search lines…" is the suggestion, as it only finds lines)
- [ ] Commit on `main` when ready. The work is currently on the branch `phase-0-all-ireland`

Moved to Phase 1:
- [ ] Open the map on the whole island, once there are Republic lines to see
- [ ] Decide whether to colour lines by company. Lines of one company meet at junctions, so shades of one colour may be hard to tell apart

To test: run `python3 -m http.server 8000` in the project folder, then open http://localhost:8000

To undo Phase 0 before it is committed: `git restore .` discards every uncommitted change to the site's existing files. This file stays.

## Phase 1: lines crossing from the north

Nine lines already have a border arrow showing where they continue, so they are the starting list.

### 1a. The Clones hub (Great Northern)
- [ ] Enniskillen–Newtownbutler, on to Clones
- [ ] Portadown–Armagh–Tynan, on to Monaghan and Clones
- [ ] Armagh–Keady, on to Castleblayney
- [ ] Other Great Northern branches in the area

Settle exactly where each line starts and ends once the tracing pieces are in view.

### 1b. Donegal
- [ ] County Donegal Railways beyond Strabane
- [ ] Lough Swilly: Derry–Buncrana and the Letterkenny line
- [ ] The Derry Road's stretch through Donegal
- [ ] Bundoran branch, on from Belleek to Ballyshannon and Bundoran

### 1c. Louth and the Dublin direction
- [ ] Newry–Greenore, and Greenore–Dundalk
- [ ] The Enterprise route on to Dundalk and Dublin (if included: see Decisions)

### 1d. Sligo
- [ ] Sligo, Leitrim & Northern Counties past Belcoo to Manorhamilton and Sligo
- [ ] Any other nearby lines worth including

## Later phases

- **Phase 2:** the Dublin–Belfast main line in full, Dundalk–Drogheda and the other north-eastern lines
- **Phase 3:** the rest of the current Irish Rail network
- **Phase 4:** narrow-gauge and tramway lines across the island

## Steps for each new line

1. Route file, with its source and credit recorded
2. Station points file
3. Line page file: overview, history, timeline and sources
4. Entry in `js/lines-config.js`
5. Company page, if the company is new
6. Station pages, or stubs (see Decisions)
7. Rebuild the search index with `tools/build_search_index.py`

## Where the route data comes from

- **Closed lines:** Wikimedia Commons tracings by Madfly2 (CC BY 4.0). They cover the Great Northern, County Donegal, Lough Swilly, Sligo Leitrim & Northern Counties, Dundalk Newry & Greenore, Midland Great Western, and Great Southern & Western.
- **Today's Irish Rail lines:** OpenStreetMap (ODbL), as there is no Wikimedia tracing.
- **Credits:** the About page builds its list from the credit recorded in each route file.

## Decisions still to make

1. Should the current Dublin–Belfast Enterprise route be in Phase 1, or closed lines only at first?
2. Are short stub pages enough for Republic stations to begin with (name, county, opening and closing dates), with full pages for notable ones later? This is the suggestion.
3. Which sources to use for Republic line and station histories? Some used so far, such as Disused Stations, may not cover it.

Already settled: lines are grouped by company in the sidebar, not by region.

## Things to watch

- **Writing is the slow part.** Routes are mostly quick to get. Accurate history for each line and station is not.
- **Station names may clash.** Pages are named after the station, so add the county where two share a name.
- **Border wording needs care.** Use "Northern Ireland" and "Republic of Ireland", with counties in station details.

## Ideas parked for later

- **Satellite background.** OpenStreetMap has no imagery. Options are Esri World Imagery (check its terms first), or MapTiler or Mapbox with a free-tier key. Lines may need a white outline to show up.
- **Sidebar search that also finds stations,** zooming to the one clicked. It could then be called "Search map".
- **OpenRailwayMap overlay,** showing railways in OpenStreetMap, including abandoned ones. Useful for comparison.
- **More old maps.** Keep the current 1898–1902 one-inch layer, which covers the whole island. The open six-inch scans from OpenDataNI only run to 1862 and need processing and hosting. Later editions would be more useful: ask opendatani@nidirect.gov.uk.
- **Industrial Heritage Record** (Northern Ireland, Open Government Licence): over 9,000 mapped sites, downloadable as GeoJSON. Might support a "railway remains" layer. Not yet checked for railway sites. https://www.data.gov.uk/dataset/industrial-heritage-record
