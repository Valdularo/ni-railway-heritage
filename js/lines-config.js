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
      sub: 'NI Railways & Iarnród Éireann · Operational',
      desc: 'The flagship cross-border service connecting Belfast Grand Central with Dublin Connolly, operated jointly across both jurisdictions.',
      service: 'Approximately 8 services per day in each direction between Belfast Grand Central and Dublin Connolly, operated jointly by NI Railways and Iarnród Éireann. Advance booking recommended.',
      stations: ['belfast-grand-central', 'portadown', 'newry'],
      trains: [{ id: 'de-dietrich', name: 'De Dietrich Mark 4' }]
    }
  ],

  historical: [
    {
      id: 'antrim-lisburn',
      name: 'Antrim–Lisburn Line',
      colour: '#8e44ad',
      file: 'lines/geo-json/antrim-lisburn.geojson',
      stationFile: 'data/antrim-lisburn-stations.geojson',
      sub: 'Translink NI Railways · Closed 2003',
      desc: 'A cross-country branch connecting the Belfast–Dublin and Belfast–Londonderry main lines, threading through the Antrim countryside via Crumlin. Used as a passenger and diversionary route for over 130 years before closure in 2003.',
      stations: ['antrim', 'aldergrove', 'crumlin', 'glenavy', 'legatiriff-halt', 'ballinderry', 'brookhill', 'brookmount', 'knockmore', 'lisburn']
    },
    {
      id: 'gnri-portadown-derry',
      name: 'GNR(I) Portadown–L/Derry',
      colour: '#c0392b',
      file: 'lines/geo-json/gnri-portadown-derry.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1965',
      desc: 'One of the most significant closures in Irish railway history, leaving a swathe of mid-Ulster without rail connection to this day.'
    },
    {
      id: 'gnri-omagh-enniskillen',
      name: 'GNR(I) Omagh–Enniskillen',
      colour: '#a93226',
      file: 'lines/geo-json/gnri-omagh-enniskillen.geojson',
      sub: 'Great Northern Railway (Ireland) · Closed 1957',
      desc: 'A 27-mile route through west Tyrone and Fermanagh, linking Omagh with Enniskillen. Famous for the Fintona Branch — worked by a single horse until closure in 1957.'
    },
    {
      id: 'bcdr-belfast-newcastle',
      name: 'Belfast & County Down Railway (BCDR)',
      colour: '#1a5276',
      file: 'lines/geo-json/bcdr-belfast-newcastle.geojson',
      stationFile: 'data/bcdr-stations.geojson',
      sub: 'Belfast & County Down Railway · Closed 1950',
      desc: 'One of the largest single railway closures in Irish history, leaving much of County Down without any rail connection.'
    },
    {
      id: 'ballycastle-railway',
      name: 'Ballycastle Railway',
      colour: '#d35400',
      file: 'lines/geo-json/ballycastle-railway.geojson',
      stationFile: 'data/ballycastle-stations.geojson',
      sub: 'Ballycastle Railway Company · Closed 1950',
      desc: 'A narrow gauge line connecting Ballymoney with the scenic north Antrim coast town of Ballycastle, operating for 70 years.',
      stations: ['ballymoney', 'dervock', 'stranocum', 'gracehill', 'armoy', 'capecastle', 'ballycastle']
    },
    {
      id: 'clogher-valley-railway',
      name: 'Clogher Valley Railway',
      colour: '#2980b9',
      file: 'lines/geo-json/clogher-valley-railway.geojson',
      sub: 'Clogher Valley Railway Company · Closed 1942',
      desc: 'A narrow gauge tramway running along public roads through the Clogher Valley, connecting communities across Counties Tyrone and Fermanagh.'
    },
    {
      id: 'ballymena-cushendall-redbay',
      name: 'Ballymena, Cushendall & Red Bay Railway',
      colour: '#27ae60',
      file: 'lines/geo-json/ballymena-cushendall-redbay.geojson',
      sub: 'Ballymena, Cushendall & Red Bay Railway / NCC · Closed 1930',
      desc: 'A narrow gauge line scaling the Antrim plateau to over 1,100 feet, terminating at Retreat just beyond Parkmore. Despite its name, the line never reached Cushendall or Red Bay — the coastal extension was never built.'
    },
    {
      id: 'ballymena-larne-doagh',
      name: 'Ballymena & Larne Railway',
      colour: '#16a085',
      file: 'lines/geo-json/ballymena-larne-doagh.geojson',
      sub: 'Ballymena & Larne Railway / NCC · Closed 1940',
      desc: 'A 3ft narrow gauge line connecting Larne Harbour with Ballymena via Ballyclare and Doagh, threading through the east Antrim countryside for over 60 years.'
    }
  ],

  tramway: [
    {
      id: 'portstewart-tramway',
      name: 'Portstewart Tramway',
      colour: '#795548',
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
    }
  ]

};
