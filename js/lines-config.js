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
// Current lines only:
//   mapName     — matches feature.properties.name in current-network.geojson
//
// Historical / tramway lines only:
//   file        — path to .geojson file
//   stationFile — path to station .geojson (if stations exist for this line)

const LINES_CONFIG = {

  current: [
    {
      id: 'belfast-newry',
      name: 'Belfast–Newry',
      mapName: 'Belfast-Newry',
      colour: '#1D9E75',
      sub: 'NI Railways · Operational',
      desc: 'Running south from Belfast through Lisburn, Lurgan and Portadown to Newry. Also forms the northern section of the Enterprise cross-border service.',
      service: 'Approximately 2 trains per hour between Belfast Grand Central and Lisburn, reducing to hourly south of Lisburn. Additional peak services operate on weekdays.',
      stations: ['belfast-grand-central', 'adelaide', 'balmoral', 'finaghy', 'dunmurry', 'derriaghy', 'lambeg', 'hilden', 'lisburn', 'moira', 'lurgan', 'portadown', 'scarva', 'poyntzpass', 'newry'],
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-bangor',
      name: 'Belfast–Bangor',
      mapName: 'Belfast-Bangor',
      colour: '#f1c40f',
      sub: 'NI Railways · Operational',
      desc: 'One of the busiest commuter routes in Northern Ireland, running east along the southern shore of Belfast Lough to the seaside town of Bangor.',
      service: 'Approximately 2–3 trains per hour throughout the day, with additional peak services on weekdays.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'titanic-quarter', 'sydenham', 'holywood', 'marino', 'cultra', 'seahill', 'helens-bay', 'carnalea', 'bangor-west', 'bangor'],
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-larne',
      name: 'Belfast–Larne',
      mapName: 'Belfast-Larne',
      colour: '#e74c3c',
      sub: 'NI Railways · Operational',
      desc: 'Running north along the Antrim coast to Larne Harbour, connecting Belfast with the busiest port in Northern Ireland and ferry services to Scotland.',
      service: 'Approximately 2 trains per hour between Belfast Grand Central and Carrickfergus, with hourly service continuing to Larne. Additional peak services operate on weekdays.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'york-street', 'whiteabbey', 'jordanstown', 'greenisland', 'trooperslane', 'clipperstown', 'carrickfergus', 'downshire', 'whitehead', 'ballycarry', 'magheramorne', 'glynn', 'larne-town', 'larne-harbour'],
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'belfast-derry',
      name: 'Belfast–L/Derry',
      mapName: 'Belfast-L/Derry',
      colour: '#2980b9',
      sub: 'NI Railways · Operational',
      desc: 'The longest route on the NI Railways network at 95 miles, connecting Belfast with L/Derry via Antrim, Ballymena, Ballymoney and Coleraine.',
      service: 'Hourly service throughout the day between Belfast Grand Central and Derry~Londonderry, with additional peak services on weekdays. Some services extend to Portrush via the Coleraine–Portrush branch.',
      stations: ['belfast-grand-central', 'botanic', 'city-hospital', 'lanyon-place', 'york-street', 'mossley-west', 'antrim', 'ballymena', 'cullybackey', 'ballymoney', 'coleraine', 'castlerock', 'downhill', 'bellarena', 'derry-londonderry'],
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'coleraine-portrush',
      name: 'Coleraine–Portrush',
      mapName: 'Coleraine-Portrush',
      colour: '#2c3e88',
      sub: 'NI Railways · Operational',
      desc: 'A short but historically significant branch to the north Antrim coast. Site of the world\'s first electric railway in 1883.',
      service: 'Regular services connecting with Belfast–L/Derry trains at Coleraine. Some through services operate between Portrush and Belfast Grand Central.',
      stations: ['coleraine', 'university', 'duvarren', 'portrush'],
      trains: [{ id: 'caf-3000', name: 'CAF Class 3000' }, { id: 'caf-4000', name: 'CAF Class 4000' }]
    },
    {
      id: 'enterprise',
      name: 'Enterprise — Belfast–Dublin',
      mapName: 'Enterprise Belfast - Dublin',
      colour: '#8e44ad',
      border: [{ lat: 54.06481, lng: -6.37470, bearing: 150, to: 'Dundalk & Dublin' }],
      sub: 'NI Railways & Iarnród Éireann · Operational',
      desc: 'The flagship cross-border service connecting Belfast Grand Central with Dublin Connolly, operated jointly across both jurisdictions.',
      service: 'Approximately 8 services per day in each direction between Belfast Grand Central and Dublin Connolly, operated jointly by NI Railways and Iarnród Éireann. Advance booking recommended.',
      stations: ['belfast-grand-central', 'portadown', 'newry'],
      trains: [{ id: 'de-dietrich', name: 'Enterprise De Dietrich coaches' }]
    }
  ],

  historical: [
    {
      id: 'antrim-lisburn',
      name: 'Antrim–Lisburn Line',
      colour: '#c2185b',
      file: 'lines/geo-json/antrim-lisburn.geojson',
      stationFile: 'data/antrim-lisburn-stations.geojson',
      sub: 'Translink NI Railways · Closed 2003',
      desc: 'A cross-country branch connecting the Belfast–Dublin and Belfast–Londonderry main lines, threading through the Antrim countryside via Crumlin. Used as a passenger and diversionary route for over 130 years before closure in 2003.',
      stations: ['antrim', 'aldergrove', 'crumlin', 'glenavy', 'legatiriff-halt', 'ballinderry', 'brookhill', 'brookmount', 'knockmore', 'lisburn']
    },
    {
      id: 'gnri-portadown-derry',
      name: 'GNR(I) Portadown–L/Derry',
      colour: '#8e1b1b',
      border: [{ lat: 54.86115, lng: -7.45672, bearing: 357, to: 'Through Co. Donegal to Derry' }],
      file: 'lines/geo-json/gnri-portadown-derry.geojson',
      stationFile: 'data/gnri-portadown-derry-stations.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1965',
      desc: 'The "Derry Road" from Portadown via Dungannon, Omagh and Strabane to Derry Foyle Road. Its closure in 1965 left a swathe of mid-Ulster without a railway to this day.',
      stations: ['portadown', 'annakeera-crossing', 'annaghmore', 'vernersbridge', 'trew-and-moy', 'dungannon', 'donaghmore', 'pomeroy', 'carrickmore', 'sixmilecross', 'beragh', 'omagh', 'mountjoy', 'newtownstewart', 'victoria-bridge', 'sion-mills', 'strabane', 'porthall', 'st-johnston', 'carrigans', 'derry-foyle-road']
    },
    {
      id: 'gnri-cookstown-branch',
      name: 'GNR(I) Cookstown Branch',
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
      colour: '#ba68c8',
      file: 'lines/geo-json/bcdr-ardglass-branch.geojson',
      stationFile: 'data/bcdr-ardglass-stations.geojson',
      sub: 'Downpatrick, Killough & Ardglass Railway / BCDR · Closed 1950',
      desc: 'A state-aided light railway from Downpatrick to the herring port of Ardglass, worked by the BCDR.',
      stations: ['downpatrick-loop-platform', 'ballynoe', 'bright-halt', 'killough', 'coney-island', 'ardglass']
    },
    {
      id: 'ballycastle-railway',
      name: 'Ballycastle Railway',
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
      colour: '#c0ca33',
      file: 'lines/geo-json/ballymena-larne-doagh-branch.geojson',
      stationFile: 'data/ballymena-larne-doagh-branch-stations.geojson',
      sub: 'Ballymena & Larne Railway / NCC · Closed 1950',
      desc: 'The branch from Ballyboley Junction through Ballynure and Ballyclare to Doagh. Goods trains served Ballyclare paper mill until 1950.',
      stations: ['ballyboley-junction', 'ballynure', 'ballyclare-blr', 'doagh-blr']
    }
  ],

  tramway: [
    {
      id: 'portstewart-tramway',
      name: 'Portstewart Tramway',
      colour: '#f06292',
      file: 'lines/geo-json/portstewart-tramway.geojson',
      stationFile: 'data/portstewart-stations.geojson',
      sub: 'Portstewart Tramway Company · Closed 1926',
      desc: 'A short steam tramway linking the NCC main line station with the seaside town of Portstewart, one of Ireland\'s earliest tramways and a vital connection for Victorian holidaymakers.',
      stations: ['portstewart', 'portstewart-tramway-terminus']
    },
    {
      id: 'giantscauseway-bushmills',
      name: "Giant's Causeway Tramway",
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
      colour: '#a1887f',
      file: 'lines/geo-json/fintona-horse-tram.geojson',
      stationFile: 'data/fintona-stations.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1957',
      desc: 'A horse-drawn tram that carried passengers the last mile from Fintona Junction into Fintona from 1883 until 1957. The horse was always called "Dick".',
      stations: ['fintona-junction', 'fintona']
    }
  ]

};
