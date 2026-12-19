// The examples are individual facts checked against the LEGO instructions
// page at settings.original + set number, grouped for this comparison.
export const settings = {
  original:'https://www.lego.com/en-ca/service/buildinginstructions/',
  reviewed:'19 December 2026',
  theme:'Modular streets',
  first:2007, second:2017
};

export const limits = {bytes:16*1024*1024, rows:100000, columns:40, field:2048, themes:5000, pageSize:12};

// [set number, name, instruction listing year, listed pieces]
const selection = {
  "Modular streets": [
    ["10182", "Café Corner", 2007, 2058],
    ["10185", "Green Grocer", 2008, 2352],
    ["10197", "Fire Brigade", 2009, 2231],
    ["10211", "Grand Emporium", 2010, 2182],
    ["10218", "Pet Shop", 2011, 2032],
    ["10224", "Town Hall", 2012, 2766],
    ["10232", "Palace Cinema", 2013, 2194],
    ["10243", "Parisian Restaurant", 2014, 2469],
    ["10246", "Detective's Office", 2015, 2262],
    ["10251", "Brick Bank", 2016, 2382],
    ["10255", "Assembly Square", 2017, 4002],
    ["10260", "Downtown Diner", 2018, 2480],
    ["10264", "Corner Garage", 2019, 2569],
    ["10270", "Bookshop", 2020, 2504],
    ["10278", "Police Station", 2021, 2923],
    ["10297", "Boutique Hotel", 2022, 3066],
    ["10312", "Jazz Club", 2023, 2899],
    ["10326", "Natural History Museum", 2023, 4014],
    ["10350", "Tudor Corner", 2025, 3266],
    ["11371", "Shopping Street", 2026, 3456],
  ],
  "Spaceflight": [
    ["7470", "Space Shuttle Discovery", 2003, 826],
    ["10213", "Shuttle Adventure", 2010, 1204],
    ["10231", "Shuttle Expedition", 2011, 1230],
    ["21104", "NASA Mars Science Laboratory Curiosity Rover", 2014, 295],
    ["21309", "NASA Apollo Saturn V", 2017, 1969],
    ["21312", "Women of NASA", 2017, 231],
    ["10266", "NASA Apollo 11 Lunar Lander", 2019, 1087],
    ["92176", "NASA Apollo Saturn V", 2020, 1969],
    ["10283", "NASA Space Shuttle Discovery", 2021, 2354],
    ["42158", "NASA Mars Rover Perseverance", 2023, 1132],
    ["10341", "NASA Artemis Space Launch System", 2024, 3601],
    ["10360", "Shuttle Carrier Aircraft", 2025, 2417],
  ],
  "Architecture": [
    ["21000", "Willis Tower", 2008, 69],
    ["21002", "Empire State Building", 2008, 77],
    ["21005", "Fallingwater", 2009, 815],
    ["21009", "Farnsworth House", 2011, 546],
    ["21010", "Robie House", 2011, 2276],
    ["21014", "Villa Savoye", 2012, 660],
    ["21019", "The Eiffel Tower", 2014, 321],
    ["21020", "Trevi Fountain", 2014, 731],
    ["21024", "Louvre", 2015, 695],
    ["21028", "New York City", 2016, 598],
    ["21034", "London", 2017, 468],
    ["21036", "Arc de Triomphe", 2017, 386],
    ["21042", "Statue of Liberty", 2018, 1685],
    ["21045", "Trafalgar Square", 2019, 1197],
    ["21051", "Tokyo", 2020, 547],
    ["21054", "The White House", 2020, 1483],
    ["21056", "Taj Mahal", 2021, 2022],
    ["21058", "Great Pyramid of Giza", 2022, 1476],
    ["21060", "Himeji Castle", 2023, 2125],
    ["21061", "Notre-Dame de Paris", 2024, 4383],
    ["21062", "Trevi Fountain", 2025, 1880],
  ],
};

export const examples = Object.entries(selection).flatMap(([theme,group])=>
  group.map(([id,name,year,parts])=>({id,name,year,parts,theme,path:[theme],themeName:theme})));
