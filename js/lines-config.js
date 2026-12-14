// -------------------------------------------------------
// LINES_CONFIG — single source of truth for all railway lines
// -------------------------------------------------------
// Used by: map.js (layers, sidebar, legend)
//          lines.html (card grid generation)
//
// Fields:
//   id          — URL slug, e.g. used in line.html?id=…
//   name        — display name
//   colour      — hex accent colour
//   sub         — subtitle for lines.html cards
//   desc        — short description for lines.html cards
//   border      — optional; where the line crosses into the Republic of Ireland:
//                 [{ lat, lng, bearing (degrees, direction of travel into the
//                 Republic), to (where the line went next) }]. The map draws an
//                 arrow there. Points found by intersecting each route with the
//                 Natural Earth land border.
//
//   company     — id of the company the line is grouped under in the map
//                 sidebar; names are in LINE_COMPANIES below
//   regions     — where the line ran: 'ni' (Northern Ireland) and/or 'roi'
//                 (Republic of Ireland). Lines crossing the border have both.
//                 Lines in 'ni' are shown when the map opens.
//   gauge       — optional; 'narrow' for 3 ft lines (searchable on the map)
//
// Current lines only:
//   mapName     — matches feature.properties.name in current-network.geojson
//   historic    — optional; the line as it was when its closed stations were
//                 still open, for the "Historical railways" box on station
//                 pages: { name (company or route of the time), stations
//                 (every station ever on the route, in order, including ones
//                 still open), short (company abbreviation for the tab,
//                 e.g. 'NCC'), before / after (optional text for what lay
//                 beyond the first / last station) }. Closed stations' map
//                 markers are in data/former-stations.geojson.
//
// Historical / tramway lines only:
//   file        — path to .geojson file
//   stationFile — path to station .geojson (if stations exist for this line)
//   formerRoutes — (current lines) .geojson files of old routes the line's
//                 trains once took, e.g. the approach to Great Victoria
//                 Street; drawn dotted in the line's colour

const LINES_CONFIG = {

  current: [
    {
      id: 'belfast-newry',
      name: 'Belfast–Newry',
      company: 'nir',
      regions: ['ni'],
      mapName: 'Belfast-Newry',
      colour: '#1D9E75',
      sub: 'NI Railways · Operational',
      desc: 'Running south from Belfast through Lisburn, Lurgan and Portadown to Newry. Also forms the northern section of the Enterprise cross-border service.',
      service: 'Approximately 2 trains per hour between Belfast Grand Central and Lisburn, reducing to hourly south of Lisburn. Additional peak services operate on weekdays.',
      stations: ['belfast-grand-central', 'adelaide', 'balmoral', 'finaghy', 'dunmurry', 'derriaghy', 'lambeg', 'hilden', 'lisburn', 'moira', 'lurgan', 'portadown', 'scarva', 'poyntzpass', 'newry'],
      historic: {
        name: 'Great Northern Railway (Ireland)',
        short: 'GNR',
        stations: [
          'great-victoria-street', 'adelaide', 'balmoral', 'finaghy', 'dunmurry', 'derriaghy', 'lambeg', 'hilden',
          'lisburn', 'knockmore', 'maze', 'broomhedge-halt', 'damhead', 'moira', 'pritchards-bridge', 'lurgan', 'goodyear-halt', 'seagoe',
          'portadown', 'tanderagee', 'scarva', 'poyntzpass', 'goraghwood', 'newry'
        ]
      },
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-bangor',
      name: 'Belfast–Bangor',
      company: 'nir',
      regions: ['ni'],
      mapName: 'Belfast-Bangor',
      colour: '#f1c40f',
      sub: 'NI Railways · Operational',
      desc: 'One of the busiest commuter routes in Northern Ireland, running east along the southern shore of Belfast Lough to the seaside town of Bangor.',
      service: 'Approximately 2–3 trains per hour throughout the day, with additional peak services on weekdays.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'titanic-quarter', 'sydenham', 'holywood', 'marino', 'cultra', 'seahill', 'helens-bay', 'carnalea', 'bangor-west', 'bangor'],
      historic: {
        name: 'Belfast and County Down Railway',
        short: 'BCDR',
        stations: [
          'queens-quay', 'ballymacarrett', 'victoria-park', 'sydenham', 'tillysburn', 'kinnegar', 'holywood', 'marino', 'cultra',
          'craigavad', 'seahill', 'helens-bay', 'crawfordsburn', 'carnalea', 'bangor-west', 'bangor'
        ]
      },
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-larne',
      name: 'Belfast–Larne',
      company: 'nir',
      regions: ['ni'],
      mapName: 'Belfast-Larne',
      colour: '#e74c3c',
      sub: 'NI Railways · Operational',
      desc: 'Running north along the Antrim coast to Larne Harbour, connecting Belfast with the busiest port in Northern Ireland and ferry services to Scotland.',
      service: 'Approximately 2 trains per hour between Belfast Grand Central and Carrickfergus, with hourly service continuing to Larne. Additional peak services operate on weekdays.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'york-street', 'whiteabbey', 'jordanstown', 'greenisland', 'trooperslane', 'clipperstown', 'carrickfergus', 'downshire', 'whitehead', 'ballycarry', 'magheramorne', 'glynn', 'larne-town', 'larne-harbour'],
      historic: {
        name: 'Northern Counties Committee',
        short: 'NCC',
        stations: [
          'york-road', 'greencastle', 'whitehouse', 'whiteabbey', 'bleach-green', 'jordanstown', 'greenisland', 'trooperslane',
          'mount', 'clipperstown', 'carrickfergus', 'barn', 'downshire', 'eden', 'kilroot', 'whitehead',
          'ballycarry', 'magheramorne', 'glynn', 'larne-town', 'larne-harbour'
        ]
      },
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-derry',
      name: 'Belfast–L/Derry',
      company: 'nir',
      regions: ['ni'],
      mapName: 'Belfast-L/Derry',
      colour: '#2980b9',
      // Old routes drawn dotted in the line's colour, shown with the line
      formerRoutes: ['data/gvs-approach.geojson'],
      sub: 'NI Railways · Operational',
      desc: 'The longest route on the NI Railways network at 95 miles, connecting Belfast with L/Derry via Antrim, Ballymena, Ballymoney and Coleraine.',
      service: 'Hourly service throughout the day between Belfast Grand Central and Derry~Londonderry, with additional peak services on weekdays. Some services extend to Portrush via the Coleraine–Portrush branch.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'york-street', 'mossley-west', 'antrim', 'ballymena', 'cullybackey', 'ballymoney', 'coleraine', 'castlerock', 'bellarena', 'derry-londonderry'],
      historic: {
        name: 'Northern Counties Committee',
        short: 'NCC',
        stations: [
          'york-road', 'greencastle', 'whitehouse', 'whiteabbey', 'monkstown', 'mossley', 'ballyclare-junction', 'ballyrobert',
          'doagh-bbr', 'templepatrick', 'dunadry', 'muckamore', 'antrim', 'cookstown-junction', 'kellswater', 'andraid',
          'ballymena', 'cullybackey', 'glarryford', 'killagan', 'dunloy', 'ballymoney', 'macfin', 'coleraine',
          'barmouth', 'castlerock', 'downhill', 'umbra', 'magilligan', 'bellarena', 'limavady-junction', 'ballykelly',
          'carrichue', 'faughanvale', 'eglinton', 'culmore', 'derry-londonderry'
        ]
      },
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'coleraine-portrush',
      name: 'Coleraine–Portrush',
      company: 'nir',
      regions: ['ni'],
      mapName: 'Coleraine-Portrush',
      colour: '#2c3e88',
      sub: 'NI Railways · Operational',
      desc: 'A short but historically significant branch to the north Antrim coast. Site of the world\'s first electric railway in 1883.',
      service: 'Regular services connecting with Belfast–L/Derry trains at Coleraine. Some through services operate between Portrush and Belfast Grand Central.',
      stations: ['coleraine', 'university', 'duvarren', 'portrush'],
      historic: {
        name: 'Northern Counties Committee',
        short: 'NCC',
        stations: [
          'coleraine', 'university', 'portstewart', 'duvarren', 'portrush'
        ]
      },
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'enterprise',
      name: 'Enterprise — Belfast–Dublin',
      company: 'nir',
      regions: ['ni', 'roi'],
      mapName: 'Enterprise Belfast - Dublin',
      colour: '#8e44ad',
      border: [{ lat: 54.06481, lng: -6.37470, bearing: 150, to: 'Dundalk & Dublin' }],
      sub: 'NI Railways & Iarnród Éireann · Operational',
      desc: 'The flagship cross-border service connecting Belfast Grand Central with Dublin Connolly, operated jointly across both jurisdictions.',
      service: 'Approximately 8 services per day in each direction between Belfast Grand Central and Dublin Connolly, operated jointly by NI Railways and Iarnród Éireann. Advance booking recommended.',
      stations: ['belfast-grand-central', 'portadown', 'newry'],
      historic: {
        name: 'Great Northern Railway (Ireland)',
        short: 'GNR',
        after: 'Dundalk (Republic of Ireland)',
        stations: [
          'great-victoria-street', 'adelaide', 'balmoral', 'finaghy', 'dunmurry', 'derriaghy', 'lambeg', 'hilden',
          'lisburn', 'knockmore', 'maze', 'broomhedge-halt', 'damhead', 'moira', 'pritchards-bridge', 'lurgan', 'goodyear-halt', 'seagoe',
          'portadown', 'tanderagee', 'scarva', 'poyntzpass', 'goraghwood', 'newry', 'adavoyle'
        ]
      },
      trains: [{ id: 'ie-201', name: '201 Class locomotives' }, { id: 'de-dietrich', name: 'Enterprise De Dietrich coaches' }]
    }
  ],

  historical: [
    {
      id: 'antrim-lisburn',
      name: 'Antrim–Lisburn Line',
      company: 'nir',
      regions: ['ni'],
      colour: '#c2185b',
      file: 'lines/geo-json/antrim-lisburn.geojson',
      stationFile: 'data/antrim-lisburn-stations.geojson',
      sub: 'Translink NI Railways · Closed 2003',
      desc: 'A cross-country branch connecting the Belfast–Dublin and Belfast–Londonderry main lines, threading through the Antrim countryside via Crumlin. Used as a passenger and diversionary route for over 130 years before closure in 2003.',
      stations: ['antrim', 'millars-bridge-halt', 'aldergrove', 'crumlin', 'glenavy', 'legatiriff-halt', 'ballinderry', 'brookhill', 'brookmount', 'knockmore', 'lisburn']
    },
    {
      id: 'gnri-portadown-derry',
      name: 'GNR(I) Portadown–L/Derry',
      company: 'gnri',
      regions: ['ni', 'roi'],
      colour: '#8e1b1b',
      border: [{ lat: 54.86115, lng: -7.45672, bearing: 357, to: 'Through Co. Donegal to Derry' }],
      file: 'lines/geo-json/gnri-portadown-derry.geojson',
      stationFile: 'data/gnri-portadown-derry-stations.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1965',
      desc: 'The "Derry Road" from Portadown via Dungannon, Omagh and Strabane to Derry Foyle Road. Its closure in 1965 left a swathe of mid-Ulster without a railway to this day.',
      stations: ['portadown', 'annakeera-crossing', 'annaghmore', 'vernersbridge', 'trew-and-moy', 'dungannon', 'donaghmore', 'pomeroy', 'carrickmore', 'sixmilecross', 'beragh', 'omagh', 'mountjoy', 'newtownstewart', 'victoria-bridge', 'sion-mills', 'strabane', 'porthall', 'carrickmore-donegal', 'st-johnston', 'carrigans', 'londonderry-cow-market', 'derry-foyle-road']
    },
    {
      id: 'gnri-cookstown-branch',
      name: 'GNR(I) Cookstown Branch',
      company: 'gnri',
      regions: ['ni'],
      colour: '#ff8a65',
      file: 'lines/geo-json/gnri-cookstown-branch.geojson',
      stationFile: 'data/gnri-cookstown-stations.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed to passengers 1956',
      desc: 'A 14-mile branch from Dungannon through the Coalisland coalfield and Stewartstown to Cookstown, where the listed GNR station building still stands.',
      stations: ['dungannon', 'coalisland', 'stewartstown', 'cookstown-gnr']
    },
    {
      id: 'gnri-omagh-enniskillen',
      name: 'GNR(I) Omagh–Enniskillen',
      company: 'gnri',
      regions: ['ni'],
      colour: '#b5651d',
      file: 'lines/geo-json/gnri-omagh-enniskillen.geojson',
      stationFile: 'data/gnri-omagh-enniskillen-stations.geojson',
      stations: ['omagh', 'fintona-junction', 'dromore-road', 'trillick', 'bundoran-junction', 'ballinamallard', 'gortaloughan-halt', 'enniskillen'],
      sub: 'Great Northern Railway (Ireland) · Closed 1957',
      desc: 'A 27-mile route through west Tyrone and Fermanagh, linking Omagh with Enniskillen. Famous for the Fintona Branch — worked by a single horse until closure in 1957.'
    },
    {
      id: 'gnri-portadown-tynan',
      name: 'GNR(I) Portadown–Armagh–Tynan',
      company: 'gnri',
      regions: ['ni', 'roi'],
      colour: '#bf360c',
      border: [{ lat: 54.32489, lng: -6.86380, bearing: 278, to: 'Monaghan & Clones' }],
      file: 'lines/geo-json/gnri-portadown-tynan.geojson',
      stationFile: 'data/gnri-portadown-tynan-stations.geojson',
      sub: 'Ulster Railway / GNR(I) · Closed 1957',
      desc: 'From Portadown through Richhill to Armagh, then west past Killylea to Tynan, where it met the Clogher Valley Railway, and on across the border to Monaghan and Clones.',
      stations: ['portadown', 'richhill', 'retreat-halt', 'armagh', 'killylea', 'tynan']
    },
    {
      id: 'gnri-enniskillen-newtownbutler',
      name: 'GNR(I) Enniskillen–Newtownbutler',
      company: 'gnri',
      regions: ['ni', 'roi'],
      colour: '#5d4037',
      border: [{ lat: 54.17776, lng: -7.25784, bearing: 87, to: 'Clones' }],
      file: 'lines/geo-json/gnri-enniskillen-newtownbutler.geojson',
      stationFile: 'data/gnri-enniskillen-newtownbutler-stations.geojson',
      sub: 'Dundalk & Enniskillen Railway / GNR(I) · Closed 1957',
      desc: 'The Fermanagh end of the line from Dundalk: Enniskillen, Lisbellaw, Maguiresbridge (for the Clogher Valley Railway), Lisnaskea and Newtownbutler, then across the border to Clones.',
      stations: ['enniskillen', 'lisbellaw', 'maguiresbridge', 'lisnaskea', 'newtownbutler']
    },
    {
      id: 'bcdr-belfast-newcastle',
      name: 'BCDR Belfast–Newcastle',
      company: 'bcdr',
      regions: ['ni'],
      colour: '#00838f',
      file: 'lines/geo-json/bcdr-belfast-newcastle.geojson',
      stationFile: 'data/bcdr-stations.geojson',
      sub: 'Belfast & County Down Railway · Closed 1950',
      desc: "The BCDR main line from Queen's Quay through Comber, Saintfield and Downpatrick to Newcastle. Its closure in 1950 was one of the largest in Irish history, leaving much of County Down without a railway.",
      stations: ['queens-quay', 'fraser-street-halt', 'bloomfield', 'neills-hill', 'knock', 'dundonald', 'comber', 'ballygowan', 'shepherds-bridge-halt', 'saintfield', 'ballynahinch-junction', 'crossgar', 'kings-bridge-halt', 'downpatrick', 'downpatrick-loop-platform', 'tullymurry', 'ballykinlar-halt', 'dundrum', 'newcastle']
    },
    {
      id: 'bcdr-donaghadee-branch',
      name: 'BCDR Donaghadee Branch',
      company: 'bcdr',
      regions: ['ni'],
      colour: '#4dd0e1',
      file: 'lines/geo-json/bcdr-donaghadee-branch.geojson',
      stationFile: 'data/bcdr-donaghadee-stations.geojson',
      sub: 'Belfast & County Down Railway · Closed 1950',
      desc: 'From Comber through Newtownards and Conlig to the harbour town of Donaghadee.',
      stations: ['comber', 'newtownards', 'conlig', 'ballygrainey', 'millisle-road-halt', 'donaghadee']
    },
    {
      id: 'bcdr-ballynahinch-branch',
      name: 'BCDR Ballynahinch Branch',
      company: 'bcdr',
      regions: ['ni'],
      colour: '#7986cb',
      file: 'lines/geo-json/bcdr-ballynahinch-branch.geojson',
      stationFile: 'data/bcdr-ballynahinch-stations.geojson',
      sub: 'Belfast & County Down Railway · Closed 1950',
      desc: 'The short branch from Ballynahinch Junction to the market town of Ballynahinch.',
      stations: ['ballynahinch-junction', 'creevyargon-halt', 'ballynahinch']
    },
    {
      id: 'bcdr-ardglass-branch',
      name: 'BCDR Ardglass Branch',
      company: 'bcdr',
      regions: ['ni'],
      colour: '#ba68c8',
      file: 'lines/geo-json/bcdr-ardglass-branch.geojson',
      stationFile: 'data/bcdr-ardglass-stations.geojson',
      sub: 'Downpatrick, Killough & Ardglass Railway / BCDR · Closed 1950',
      desc: 'A state-aided light railway from Downpatrick to the herring port of Ardglass, worked by the BCDR.',
      stations: ['downpatrick-loop-platform', 'downpatrick-racecourse-platform', 'ballynoe', 'bright-halt', 'killough', 'coney-island', 'ardglass']
    },
    {
      id: 'ballycastle-railway',
      name: 'Ballycastle Railway',
      company: 'ballycastle-railway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#37474f',
      file: 'lines/geo-json/ballycastle-railway.geojson',
      stationFile: 'data/ballycastle-stations.geojson',
      sub: 'Ballycastle Railway Company · Closed 1950',
      desc: 'A narrow gauge line connecting Ballymoney with the scenic north Antrim coast town of Ballycastle, operating for 70 years.',
      stations: ['ballymoney', 'dervock', 'stranocum', 'gracehill', 'armoy', 'capecastle', 'ballycastle']
    },
    {
      id: 'clogher-valley-railway',
      name: 'Clogher Valley Railway',
      company: 'clogher-valley-railway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#827717',
      file: 'lines/geo-json/clogher-valley-railway.geojson',
      stationFile: 'data/clogher-valley-stations.geojson',
      sub: 'Clogher Valley Railway Company · Closed 1942',
      desc: 'A 3ft narrow gauge roadside tramway running 37 miles from Tynan to Maguiresbridge, through Aughnacloy, Clogher and Fivemiletown, and down the main streets of Caledon and Fivemiletown.',
      stations: ['tynan', 'caledon', 'aughnacloy', 'ballygawley', 'augher', 'clogher', 'fivemiletown', 'colebrooke', 'brookeborough', 'maguiresbridge']
    },
    {
      id: 'ballymena-cushendall-redbay',
      name: 'Ballymena, Cushendall & Red Bay Railway',
      company: 'ballymena-cushendall-redbay',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#7cb342',
      file: 'lines/geo-json/ballymena-cushendall-redbay.geojson',
      stationFile: 'data/ballymena-cushendall-stations.geojson',
      sub: 'Ballymena, Cushendall & Red Bay Railway / NCC · Closed 1940',
      desc: 'A narrow gauge iron-ore line climbing from Ballymena through the Glenravel valley to Retreat on the Antrim plateau, reaching the highest point of any railway in Ireland. Despite its name, it never reached Cushendall or Red Bay.',
      stations: ['ballymena', 'ballygarvey', 'ballycloughan', 'rathkenny', 'clough-road', 'knockanally', 'cross-roads', 'cargan', 'parkmore', 'retreat']
    },
    {
      id: 'ballymena-larne-doagh',
      name: 'Ballymena & Larne Railway',
      company: 'ballymena-larne-railway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#33691e',
      file: 'lines/geo-json/ballymena-larne-doagh.geojson',
      stationFile: 'data/ballymena-larne-stations.geojson',
      sub: 'Ballymena & Larne Railway / NCC · Closed 1950',
      desc: 'A 3ft narrow gauge line from Larne Harbour over the east Antrim hills via Ballyboley Junction and Kells to Ballymena, built for iron ore and later famous for its comfortable boat trains.',
      stations: ['larne-harbour', 'larne-town', 'killwaughter', 'headwood', 'ballyboley-junction', 'ballynashee', 'collin', 'moorfields', 'kells', 'ballymena']
    },
    {
      id: 'ballymena-larne-doagh-branch',
      name: 'Ballymena & Larne Railway (Doagh branch)',
      company: 'ballymena-larne-railway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#c0ca33',
      file: 'lines/geo-json/ballymena-larne-doagh-branch.geojson',
      stationFile: 'data/ballymena-larne-doagh-branch-stations.geojson',
      sub: 'Ballymena & Larne Railway / NCC · Closed 1950',
      desc: 'The branch from Ballyboley Junction through Ballynure and Ballyclare to Doagh. Goods trains served Ballyclare paper mill until 1950.',
      stations: ['ballyboley-junction', 'ballynure', 'ballyclare-blr', 'doagh-blr']
    },
    {
      id: 'ncc-cookstown-branch',
      name: 'NCC Cookstown Branch',
      company: 'ncc',
      regions: ['ni'],
      colour: '#4a148c',
      file: 'lines/geo-json/ncc-cookstown-branch.geojson',
      stationFile: 'data/ncc-cookstown-stations.geojson',
      sub: 'Belfast and Ballymena Railway / NCC · Closed 1950',
      desc: 'From Cookstown Junction near Randalstown, across the Bann at Toome, to Castledawson, Magherafelt, Moneymore and Cookstown. Magherafelt was the junction for the Derry Central and Draperstown lines.',
      stations: ['cookstown-junction', 'randalstown', 'staffordstown', 'toome-bridge', 'castledawson', 'magherafelt', 'moneymore', 'cookstown-ncc']
    },
    {
      id: 'derry-central-railway',
      name: 'Derry Central Railway',
      company: 'ncc',
      regions: ['ni'],
      colour: '#004d40',
      file: 'lines/geo-json/derry-central-railway.geojson',
      stationFile: 'data/derry-central-stations.geojson',
      sub: 'Derry Central Railway / NCC · Closed 1950',
      desc: 'From Magherafelt north through Maghera, Kilrea and Garvagh to Macfin Junction on the Ballymoney–Coleraine line. Opened 1880; passenger trains ended in 1950.',
      stations: ['magherafelt', 'knockloughrim', 'maghera', 'upperlands', 'tamlaght', 'kilrea', 'garvagh', 'moneycarrie', 'aghadowey', 'curragh-bridge-halt', 'macfin']
    },
    {
      id: 'draperstown-railway',
      name: 'Draperstown Railway',
      company: 'ncc',
      regions: ['ni'],
      colour: '#b388ff',
      file: 'lines/geo-json/draperstown-railway.geojson',
      stationFile: 'data/draperstown-stations.geojson',
      sub: 'Draperstown Railway / NCC · Closed 1930',
      desc: 'The eight-mile branch from just south of Magherafelt through Desertmartin to Draperstown. Passenger trains ended in 1930; goods in 1950.',
      stations: ['magherafelt', 'desertmartin', 'draperstown']
    },
    {
      id: 'gnri-knockmore-banbridge',
      name: 'GNR(I) Knockmore–Banbridge',
      company: 'gnri',
      regions: ['ni'],
      colour: '#880e4f',
      file: 'lines/geo-json/gnri-knockmore-banbridge.geojson',
      stationFile: 'data/gnri-knockmore-banbridge-stations.geojson',
      sub: 'Banbridge, Lisburn and Belfast Railway / GNR(I) · Closed 1956',
      desc: 'From Knockmore Junction, west of Lisburn, through Hillsborough and Dromore, over Dromore Viaduct, to Banbridge.',
      stations: ['hillsborough', 'ballygowan-halt', 'magherabeg', 'dromore', 'ashfield-halt', 'mullafernaghan', 'banbridge']
    },
    {
      id: 'gnri-scarva-banbridge',
      name: 'GNR(I) Scarva–Banbridge',
      company: 'gnri',
      regions: ['ni'],
      colour: '#595131',
      file: 'lines/geo-json/gnri-scarva-banbridge.geojson',
      stationFile: 'data/gnri-scarva-banbridge-stations.geojson',
      sub: 'Banbridge Junction Railway / GNR(I) · Closed 1955',
      desc: 'The branch from the main line at Scarva along the Bann valley past Laurencetown and Lenaderg to Banbridge. Opened 1859; closed 1955.',
      stations: ['scarva', 'laurencetown', 'lenaderg', 'smyths-siding', 'banbridge']
    },
    {
      id: 'gnri-banbridge-newcastle',
      name: 'GNR(I) Banbridge–Newcastle',
      company: 'gnri',
      regions: ['ni'],
      colour: '#23eaae',
      file: 'lines/geo-json/gnri-banbridge-newcastle.geojson',
      stationFile: 'data/gnri-banbridge-newcastle-stations.geojson',
      sub: 'GNR(I) · Closed 1955',
      desc: 'From Banbridge through Katesbridge and Ballyroney to Castlewellan, then over the BCDR to Newcastle. Opened 1880, extended 1906; closed 1955.',
      stations: ['banbridge', 'corbet', 'polands-bridge-halt', 'katesbridge', 'ballyroney', 'drumadonald', 'ballyward', 'leitrim', 'castlewellan', 'newcastle']
    },
    {
      id: 'gnri-goraghwood-warrenpoint',
      name: 'GNR(I) Goraghwood–Warrenpoint',
      company: 'gnri',
      regions: ['ni'],
      colour: '#0288d1',
      file: 'lines/geo-json/gnri-goraghwood-warrenpoint.geojson',
      stationFile: 'data/gnri-goraghwood-warrenpoint-stations.geojson',
      sub: 'NW&RR / GNR(I) / UTA · Closed 1965',
      desc: 'The branch from Goraghwood on the Belfast–Dublin main line down into Newry and along the shore of the Newry River to the port of Warrenpoint on Carlingford Lough. Closed in January 1965.',
      stations: ['goraghwood', 'newry-edward-street', 'newry-kilmorey-street', 'newry-dublin-bridge', 'narrow-water', 'warrenpoint']
    },
    {
      id: 'gnri-goraghwood-armagh',
      name: 'GNR(I) Goraghwood–Markethill–Armagh',
      company: 'gnri',
      regions: ['ni'],
      colour: '#afb42b',
      file: 'lines/geo-json/gnri-goraghwood-armagh.geojson',
      stationFile: 'data/gnri-goraghwood-armagh-stations.geojson',
      sub: 'Newry & Armagh Railway / GNR(I) · Closed to passengers 1933',
      desc: 'The hilly cross-country line from Goraghwood through the Lissummon tunnel, Glen Anne and Markethill to Armagh. Scene of the Armagh rail disaster of 1889. Passenger trains ended in 1933.',
      stations: ['goraghwood', 'glen-anne', 'markethill', 'hamiltons-bawn', 'armagh']
    },
    {
      id: 'gnri-armagh-keady',
      name: 'GNR(I) Armagh–Keady–Castleblayney',
      company: 'gnri',
      regions: ['ni', 'roi'],
      colour: '#e65100',
      border: [{ lat: 54.18370, lng: -6.73536, bearing: 192, to: 'Creaghanroe & Castleblayney' }],
      file: 'lines/geo-json/gnri-armagh-keady.geojson',
      stationFile: 'data/gnri-armagh-keady-stations.geojson',
      sub: 'CK&A / GNR(I) · Closed 1957',
      desc: 'One of the last lines built in Ireland: south from Armagh over the Tassagh Viaduct to Keady and across the border to Castleblayney. Cut at the border in 1923; passengers ended 1932, goods 1957.',
      stations: ['armagh', 'irish-street-halt', 'milford-armagh', 'ballyards', 'tassagh', 'keady', 'carnagh']
    },
    {
      id: 'gnri-bundoran-branch',
      name: 'GNR(I) Bundoran Branch',
      company: 'gnri',
      regions: ['ni', 'roi'],
      colour: '#3949ab',
      border: [{ lat: 54.48046, lng: -8.09162, bearing: 314, to: 'Ballyshannon & Bundoran' }],
      file: 'lines/geo-json/gnri-bundoran-branch.geojson',
      stationFile: 'data/gnri-bundoran-branch-stations.geojson',
      sub: 'Enniskillen & Bundoran Railway / GNR(I) · Closed 1957',
      desc: 'From Bundoran Junction through Irvinestown and Kesh, in and out of Donegal at Pettigo, past Lough Erne to Belleek and on to the seaside at Bundoran. Closed in 1957.',
      stations: ['bundoran-junction', 'irvinestown', 'kesh', 'pettigo', 'castlecaldwell', 'belleek']
    },
    {
      id: 'slncr-enniskillen-sligo',
      name: 'Sligo, Leitrim & Northern Counties Railway',
      company: 'slncr',
      regions: ['ni', 'roi'],
      colour: '#43a047',
      border: [{ lat: 54.29145, lng: -7.89017, bearing: 245, to: 'Blacklion, Manorhamilton & Sligo' }],
      file: 'lines/geo-json/slncr-enniskillen-sligo.geojson',
      stationFile: 'data/slncr-enniskillen-sligo-stations.geojson',
      sub: 'SL&NCR · Closed 1957',
      desc: 'The independent cross-border line from Enniskillen past Florencecourt to Belcoo and on through Manorhamilton to Sligo. The last private railway in Ireland, closed in 1957.',
      stations: ['enniskillen', 'florencecourt', 'abohill', 'belcoo']
    },
    {
      id: 'ncc-limavady-dungiven',
      name: 'NCC Limavady–Dungiven Branch',
      company: 'ncc',
      regions: ['ni'],
      colour: '#5e35b1',
      file: 'lines/geo-json/ncc-limavady-dungiven.geojson',
      stationFile: 'data/ncc-limavady-dungiven-stations.geojson',
      sub: 'L&CR / NCC · Closed 1955',
      desc: 'From Limavady Junction on the Derry line into Limavady, extended in 1883 up the Roe valley past Ardmore, Drumsurn and Derryork to Dungiven. Closed in stages from 1933 to 1955.',
      stations: ['limavady-junction', 'broighter', 'limavady', 'ardmore', 'drumsurn', 'derryork', 'dungiven']
    },
    {
      id: 'ncc-ballyclare-branch',
      name: 'NCC Ballyclare Branch',
      company: 'ncc',
      regions: ['ni'],
      colour: '#90a4ae',
      file: 'lines/geo-json/ncc-ballyclare-branch.geojson',
      stationFile: 'data/ncc-ballyclare-branch-stations.geojson',
      sub: 'B&NCR / NCC · Closed 1950',
      desc: 'A short standard-gauge branch from Kingsbog Junction on the Belfast–Antrim line north to Ballyclare. Passengers until 1938, wartime goods until 1950.',
      stations: ['ballyclare-ncc']
    },
    {
      id: 'dngr-newry-greenore',
      name: 'Dundalk, Newry & Greenore Railway',
      company: 'dngr',
      regions: ['ni', 'roi'],
      colour: '#26a69a',
      border: [{ lat: 54.11216, lng: -6.29184, bearing: 135, to: 'Omeath & Greenore' }],
      file: 'lines/geo-json/dngr-newry-greenore.geojson',
      stationFile: 'data/dngr-newry-greenore-stations.geojson',
      sub: 'DN&GR (LNWR) · Closed 1951',
      desc: 'The English-owned line from Newry Bridge Street down the western shore of Carlingford Lough to the ferry port of Greenore. Only its first few miles were in Northern Ireland. Closed at the end of 1951.',
      stations: ['newry-bridge-street']
    },
    {
      id: 'cdr-strabane-derry',
      name: 'County Donegal Railways Strabane–Derry',
      company: 'cdr',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#c62828',
      file: 'lines/geo-json/cdr-strabane-derry.geojson',
      stationFile: 'data/cdr-strabane-derry-stations.geojson',
      sub: 'Donegal Railway / CDRJC · Closed 1954',
      desc: 'The narrow-gauge line from Strabane along the east bank of the Foyle through Donemana and New Buildings to Derry Victoria Road, so Donegal trains could reach Derry. Closed at the end of 1954.',
      stations: ['strabane', 'ballymagorry', 'ballyheather-halt', 'donemana', 'cullion', 'desertone-halt', 'new-buildings', 'londonderry-victoria-road']
    },
    {
      id: 'llsr-derry-buncrana',
      name: 'Londonderry & Lough Swilly Railway',
      company: 'llsr',
      regions: ['ni', 'roi'],
      gauge: 'narrow',
      colour: '#1e88e5',
      border: [{ lat: 55.03761, lng: -7.36239, bearing: 310, to: 'Bridge End, Buncrana & Letterkenny' }],
      file: 'lines/geo-json/llsr-derry-buncrana.geojson',
      stationFile: 'data/llsr-derry-buncrana-stations.geojson',
      sub: 'L&LSR · Closed 1953',
      desc: 'The Derry end of the Lough Swilly system: from Graving Dock station past Gallagh Road to the border at Bridge End, and on to Buncrana, Letterkenny and Burtonport. Closed in 1953.',
      stations: ['londonderry-graving-dock', 'gallagh-road']
    },
    {
      id: 'belfast-central-railway',
      name: 'Belfast Central Railway',
      company: 'gnri',
      regions: ['ni'],
      colour: '#616161',
      file: 'lines/geo-json/belfast-central-railway.geojson',
      stationFile: 'data/belfast-central-railway-stations.geojson',
      sub: 'Belfast Central Railway / GNR(I) · Closed to passengers 1885',
      desc: 'The link line through central Belfast from Ulster Junction to Queen\'s Bridge and across the Lagan to the County Down line. Passenger trains lasted only from 1878 to 1885; the route was relaid for today\'s trains in 1976.',
      stations: ['ormeau', 'queens-bridge']
    }
  ],

  tramway: [
    {
      id: 'portstewart-tramway',
      name: 'Portstewart Tramway',
      company: 'portstewart-tramway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#f06292',
      file: 'lines/geo-json/portstewart-tramway.geojson',
      stationFile: 'data/portstewart-stations.geojson',
      sub: 'Portstewart Tramway Company · Closed 1926',
      desc: 'A short steam tramway linking the NCC station on the Portrush branch with the seaside town of Portstewart, one of Ireland\'s earliest tramways and a vital connection for Victorian holidaymakers.',
      stations: ['portstewart', 'portstewart-tramway-terminus']
    },
    {
      id: 'giantscauseway-bushmills',
      name: "Giant's Causeway Tramway",
      company: 'giants-causeway-electric-railway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#f39c12',
      file: 'lines/geo-json/giantscauseway-bushmills.geojson',
      stationFile: 'data/giantscauseway-stations.geojson',
      sub: "Giant's Causeway, Bushmills & Portrush Electric Railway · Closed 1949",
      desc: 'The world\'s first hydroelectric railway, opening in 1883 and running along the north Antrim clifftops from Portrush through Bushmills to the Giant\'s Causeway.',
      stations: ['portrush-tramway-terminus', 'bushmills', 'giants-causeway']
    },
    {
      id: 'fintona-horse-tram',
      name: 'Fintona Horse Tram',
      company: 'gnri',
      regions: ['ni'],
      colour: '#a1887f',
      file: 'lines/geo-json/fintona-horse-tram.geojson',
      stationFile: 'data/fintona-stations.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1957',
      desc: 'A horse-drawn tram that carried passengers the last mile from Fintona Junction into Fintona from 1883 until 1957. The horse was always called "Dick".',
      stations: ['fintona-junction', 'fintona']
    },
    {
      id: 'bessbrook-newry-tramway',
      name: 'Bessbrook & Newry Tramway',
      company: 'bessbrook-newry-tramway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#ffb300',
      file: 'lines/geo-json/bessbrook-newry-tramway.geojson',
      stationFile: 'data/bessbrook-newry-tramway-stations.geojson',
      sub: 'Bessbrook & Newry Tramway · Closed 1948',
      desc: 'A pioneering hydro-electric tramway that carried mill workers and goods three miles from Newry Edward Street, under the Craigmore Viaduct, to the model village of Bessbrook. Ran 1885–1948.',
      stations: ['newry-edward-street', 'craigmore', 'millvale', 'bessbrook-tramway']
    },
    {
      id: 'castlederg-victoria-bridge-tramway',
      name: 'Castlederg & Victoria Bridge Tramway',
      company: 'castlederg-victoria-bridge-tramway',
      regions: ['ni'],
      gauge: 'narrow',
      colour: '#9ccc65',
      file: 'lines/geo-json/castlederg-victoria-bridge-tramway.geojson',
      stationFile: 'data/castlederg-victoria-bridge-tramway-stations.geojson',
      sub: 'Castlederg & Victoria Bridge Tramway · Closed 1933',
      desc: 'A 3ft-gauge roadside steam tramway from the Great Northern\'s Victoria Bridge station along the Derg valley through Fyfin, Crew and Spamount to Castlederg. Ran 1884–1933.',
      stations: ['victoria-bridge', 'fyfin', 'crew', 'spamount', 'castlederg']
    }
  ]

};

// -------------------------------------------------------
// LINE_COMPANIES — names for the map sidebar's company groups
// -------------------------------------------------------
// Keyed by the company field above. Kept outside LINES_CONFIG
// because other pages loop over every LINES_CONFIG key.
const LINE_COMPANIES = {
  'nir': 'NI Railways',
  'gnri': 'Great Northern Railway (Ireland)',
  'ncc': 'Northern Counties Committee',
  'bcdr': 'Belfast & County Down Railway',
  'ballymena-larne-railway': 'Ballymena & Larne Railway',
  'ballycastle-railway': 'Ballycastle Railway',
  'clogher-valley-railway': 'Clogher Valley Railway',
  'ballymena-cushendall-redbay': 'Ballymena, Cushendall & Red Bay Railway',
  'slncr': 'Sligo, Leitrim & Northern Counties Railway',
  'dngr': 'Dundalk, Newry & Greenore Railway',
  'cdr': 'County Donegal Railways',
  'llsr': 'Londonderry & Lough Swilly Railway',
  'portstewart-tramway': 'Portstewart Tramway',
  'giants-causeway-electric-railway': "Giant's Causeway Tramway",
  'bessbrook-newry-tramway': 'Bessbrook & Newry Tramway',
  'castlederg-victoria-bridge-tramway': 'Castlederg & Victoria Bridge Tramway'
};

// Region ids used in the regions field, with their display names
const LINE_REGIONS = {
  'ni':  'Northern Ireland',
  'roi': 'Republic of Ireland'
};
