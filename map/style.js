// Фирменный стиль карты Махачкалы для плиток Protomaps basemap v4 (схема 4.x).
// Две темы: 'dark' (мужская сторона) и 'light' (женская сторона).
// Жёлтый #FDDF40 на карте не используется: он только у маркеров клубов (рисует приложение).
//
//   import { mapStyle } from './map/style.js';
//   map.setStyle(mapStyle('dark', { tilesUrl: 'pmtiles://city', glyphsUrl: './map/glyphs' }));

const PALETTE = {
  dark: {
    land: '#0F0E0C', block: '#171613', water: '#1B2325', waterEdge: '#2B3538', green: '#161911',
    building: '#201E19', buildingLine: '#292620',
    roadMinor: '#2B2822', roadMed: '#3B362E', roadMajor: '#514A3F',
    casingMed: '#0F0E0C', casingMajor: '#0F0E0C', roadPath: '#1B1915',
    street: '#8C867A', place: '#C9C3B6', poi: '#8C867A', waterLabel: '#5E6A6D',
    halo: '#0F0E0C', rail: '#332F28', beach: '#1B1913', pedestrian: '#191813', pier: '#2A2722',
    greenSoft: '#12130E', airfield: '#12110F', extrusionOpacity: 0.9,
  },
  light: {
    land: '#F4F0EA', block: '#EFE9DF', water: '#DCE3E4', waterEdge: '#CBD5D7', green: '#E3E6D6',
    building: '#E7E0D3', buildingLine: '#DDD5C8',
    roadMinor: '#FFFFFF', roadMed: '#FFFFFF', roadMajor: '#FBF9F5',
    casingMed: '#DDD5C8', casingMajor: '#CFC6B6', roadPath: '#E9E2D6',
    street: '#7A7368', place: '#141310', poi: '#7A7368', waterLabel: '#7E9195',
    halo: '#F4F0EA', rail: '#C9C0B0', beach: '#EDE3CE', pedestrian: '#F8F5EF', pier: '#E4DCCD',
    greenSoft: '#E9EBDE', airfield: '#EEE9E0', extrusionOpacity: 0.9,
  },
};

const NAME = ['coalesce', ['get', 'name:ru'], ['get', 'name']];
const FONT = ['Onest Regular'];
const FONT_BOLD = ['Onest SemiBold'];
const ROAD = ['exponential', 1.6];
const CITY = ['==', ['get', 'kind_detail'], 'city'];

const GREEN_KINDS = ['park', 'wood', 'forest', 'grass', 'grassland', 'cemetery', 'playground', 'recreation_ground',
  'pitch', 'allotments', 'national_park', 'nature_reserve', 'protected_area', 'golf_course', 'village_green', 'zoo'];
const SOFT_GREEN_KINDS = ['scrub', 'farmland', 'wetland', 'meadow'];
const URBAN_KINDS = ['residential', 'commercial', 'retail', 'industrial', 'hospital', 'school', 'university', 'college',
  'kindergarten', 'military', 'railway', 'urban_area', 'other'];

// Классы дорог схемы Protomaps v4: kind + kind_detail
const MAJOR = ['any', ['==', ['get', 'kind'], 'highway'],
  ['all', ['==', ['get', 'kind'], 'major_road'], ['in', ['get', 'kind_detail'], ['literal', ['trunk', 'trunk_link', 'primary', 'primary_link']]]]];
const MEDIUM = ['all', ['==', ['get', 'kind'], 'major_road'],
  ['!', ['in', ['get', 'kind_detail'], ['literal', ['trunk', 'trunk_link', 'primary', 'primary_link']]]]];
const MINOR = ['all', ['==', ['get', 'kind'], 'minor_road'], ['!=', ['get', 'kind_detail'], 'service']];
const SERVICE = ['all', ['==', ['get', 'kind'], 'minor_road'], ['==', ['get', 'kind_detail'], 'service']];

const EXTRAS = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { kind: 'sea', name: 'Каспийское море' }, geometry: { type: 'Point', coordinates: [47.516, 43.012] } },
    // координаты вершины — из плиток (pois, kind=peak)
    { type: 'Feature', properties: { kind: 'peak', name: 'Тарки-Тау' }, geometry: { type: 'Point', coordinates: [47.4535, 42.9409] } },
  ],
};

export function mapStyle(theme = 'dark', { tilesUrl, glyphsUrl, buildings3d = true } = {}) {
  const c = PALETTE[theme] || PALETTE.dark;
  const base = glyphsUrl.replace(/\/+$/, '');
  const SRC = 'protomaps';
  const layer = (id, type, sourceLayer, extra) => ({ id, type, source: SRC, 'source-layer': sourceLayer, ...extra });

  const textPaint = (color, halo = c.halo, w = 1.4) => ({
    'text-color': color, 'text-halo-color': halo, 'text-halo-width': w, 'text-halo-blur': 0.3,
  });

  const layers = [
    { id: 'background', type: 'background', paint: { 'background-color': c.land } },
    layer('earth', 'fill', 'earth', { filter: ['==', ['get', 'kind'], 'earth'], paint: { 'fill-color': c.land } }),

    // кварталы, зелень, пляж
    layer('landuse_urban', 'fill', 'landuse', {
      filter: ['in', ['get', 'kind'], ['literal', URBAN_KINDS]], paint: { 'fill-color': c.block } }),
    layer('landuse_green_soft', 'fill', 'landuse', {
      filter: ['in', ['get', 'kind'], ['literal', SOFT_GREEN_KINDS]], paint: { 'fill-color': c.greenSoft } }),
    layer('landuse_green', 'fill', 'landuse', {
      filter: ['in', ['get', 'kind'], ['literal', GREEN_KINDS]], paint: { 'fill-color': c.green } }),
    layer('landuse_beach', 'fill', 'landuse', {
      filter: ['in', ['get', 'kind'], ['literal', ['beach', 'sand']]], paint: { 'fill-color': c.beach } }),
    layer('landuse_pedestrian', 'fill', 'landuse', {
      filter: ['==', ['get', 'kind'], 'pedestrian'], paint: { 'fill-color': c.pedestrian } }),
    layer('landuse_aerodrome', 'fill', 'landuse', {
      filter: ['==', ['get', 'kind'], 'aerodrome'], paint: { 'fill-color': c.airfield } }),
    layer('landuse_runway', 'fill', 'landuse', {
      filter: ['in', ['get', 'kind'], ['literal', ['runway', 'taxiway']]], paint: { 'fill-color': c.roadMed } }),
    layer('landuse_pier', 'fill', 'landuse', {
      filter: ['==', ['get', 'kind'], 'pier'], paint: { 'fill-color': c.pier } }),

    // вода: море, озёра, каналы
    layer('water', 'fill', 'water', {
      filter: ['all', ['==', ['geometry-type'], 'Polygon'],
        ['!', ['in', ['get', 'kind'], ['literal', ['fountain', 'swimming_pool']]]]],
      paint: { 'fill-color': c.water, 'fill-outline-color': c.waterEdge } }),
    layer('water_line', 'line', 'water', {
      filter: ['all', ['==', ['geometry-type'], 'LineString'], ['in', ['get', 'kind'], ['literal', ['river', 'canal', 'stream', 'drain', 'ditch']]]],
      paint: { 'line-color': c.water, 'line-width': ['interpolate', ROAD, ['zoom'], 9, 0.4, 14, 1.4, 18, 7] } }),

    // здания: плоские на z14, объёмные с z15
    layer('buildings_flat', 'fill', 'buildings', {
      minzoom: 14, maxzoom: buildings3d ? 15 : 24, filter: ['==', ['get', 'kind'], 'building'],
      paint: { 'fill-color': c.building, 'fill-outline-color': c.buildingLine,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, 1] } }),

    // железная дорога: тонкий пунктир
    layer('roads_rail', 'line', 'roads', {
      minzoom: 11, filter: ['==', ['get', 'kind'], 'rail'],
      paint: { 'line-color': c.rail, 'line-dasharray': [3, 3], 'line-width': ['interpolate', ROAD, ['zoom'], 11, 0.5, 18, 1.4] } }),

    // дороги: мелкие -> средние -> магистрали (каждый класс: обводка, заливка)
    layer('roads_path', 'line', 'roads', {
      minzoom: 15, filter: ['all', ['==', ['get', 'kind'], 'path'], ['in', ['get', 'kind_detail'], ['literal', ['pedestrian', 'footway', 'path']]]],
      paint: { 'line-color': c.roadPath, 'line-width': ['interpolate', ROAD, ['zoom'], 15, 0.4, 20, 4] } }),
    layer('roads_service', 'line', 'roads', {
      minzoom: 14, filter: SERVICE,
      paint: { 'line-color': c.roadMinor, 'line-width': ['interpolate', ROAD, ['zoom'], 14, 0.3, 18, 6] } }),
    layer('roads_minor', 'line', 'roads', {
      minzoom: 11.5, filter: MINOR, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMinor, 'line-width': ['interpolate', ROAD, ['zoom'], 11.5, 0.2, 13, 0.7, 15, 2, 18, 11] } }),
    layer('roads_medium_casing', 'line', 'roads', {
      minzoom: 12, filter: MEDIUM, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.casingMed, 'line-width': ['interpolate', ROAD, ['zoom'], 12, 1.4, 15, 4, 18, 15] } }),
    layer('roads_medium', 'line', 'roads', {
      minzoom: 9, filter: MEDIUM, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMed, 'line-width': ['interpolate', ROAD, ['zoom'], 9, 0.3, 12, 1.4, 15, 3, 18, 13] } }),
    layer('roads_major_casing', 'line', 'roads', {
      minzoom: 11, filter: MAJOR, layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.casingMajor, 'line-width': ['interpolate', ROAD, ['zoom'], 11, 1.6, 15, 6, 18, 20] } }),
    layer('roads_major', 'line', 'roads', {
      layout: { 'line-cap': 'round', 'line-join': 'round' }, filter: MAJOR,
      paint: { 'line-color': c.roadMajor, 'line-width': ['interpolate', ROAD, ['zoom'], 6, 0.5, 11, 1.8, 15, 4.5, 18, 17] } }),

    // объёмные здания
    ...(buildings3d ? [
      layer('buildings_3d', 'fill-extrusion', 'buildings', {
        minzoom: 15, filter: ['==', ['get', 'kind'], 'building'],
        paint: {
          'fill-extrusion-color': c.building,
          'fill-extrusion-height': ['to-number', ['coalesce', ['get', 'height'], 9], 9],
          'fill-extrusion-base': ['to-number', ['coalesce', ['get', 'min_height'], 0], 0],
          'fill-extrusion-opacity': c.extrusionOpacity,
          'fill-extrusion-vertical-gradient': true,
        } }),
    ] : []),

    // подписи: вода
    layer('water_label_sea', 'symbol', 'water', {
      filter: ['all', ['has', 'name'], ['in', ['get', 'kind'], ['literal', ['ocean', 'sea', 'bay', 'strait']]]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 12, 14, 16],
        'text-letter-spacing': 0.25, 'text-max-width': 8 },
      paint: textPaint(c.waterLabel) }),
    layer('water_label_lake', 'symbol', 'water', {
      minzoom: 10, filter: ['all', ['has', 'name'], ['in', ['get', 'kind'], ['literal', ['lake', 'water', 'reservoir']]]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': 11.5, 'text-letter-spacing': 0.1, 'text-max-width': 6 },
      paint: textPaint(c.waterLabel) }),

    // подписи улиц
    layer('roads_label_major', 'symbol', 'roads', {
      minzoom: 12.5, filter: ['all', ['has', 'name'], ['any', MAJOR, MEDIUM]],
      layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT,
        'text-size': ['interpolate', ['linear'], ['zoom'], 12.5, 10.5, 17, 13], 'symbol-spacing': 320, 'text-letter-spacing': 0.03,
        'text-padding': 6, 'text-max-angle': 35 },
      paint: textPaint(c.street) }),
    layer('roads_label_minor', 'symbol', 'roads', {
      minzoom: 14.5, filter: ['all', ['has', 'name'], ['==', ['get', 'kind'], 'minor_road']],
      layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': FONT,
        'text-size': ['interpolate', ['linear'], ['zoom'], 14.5, 10, 18, 12.5], 'symbol-spacing': 280, 'text-letter-spacing': 0.03,
        'text-padding': 6, 'text-max-angle': 35 },
      paint: textPaint(c.street) }),

    // ориентиры: только крупные, без значков
    layer('pois_landmarks', 'symbol', 'pois', {
      minzoom: 11.5,
      filter: ['all', ['has', 'name'], ['in', ['get', 'kind'], ['literal',
        ['park', 'beach', 'peak', 'volcano', 'station', 'train_station', 'aerodrome', 'marina', 'harbour', 'port', 'ferry_terminal',
          'pedestrian', 'bus_station', 'stadium']]]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 10, 17, 12],
        'text-max-width': 7, 'text-padding': 4,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'min_zoom'], 15], 15] },
      paint: textPaint(c.poi, c.halo, 1.3) }),

    // подписи, которых нет в плитках: море (в данных OSM у воды нет названия) и гора до z13, дальше её даёт слой pois
    { id: 'extras_sea', type: 'symbol', source: 'extras', filter: ['==', ['get', 'kind'], 'sea'],
      layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 8, 12, 13, 17],
        'text-letter-spacing': 0.2, 'text-max-width': 6 },
      paint: textPaint(c.waterLabel) },
    { id: 'extras_peak', type: 'symbol', source: 'extras', maxzoom: 13, filter: ['==', ['get', 'kind'], 'peak'],
      layout: { 'text-field': ['get', 'name'], 'text-font': FONT, 'text-size': 11, 'text-letter-spacing': 0.04 },
      paint: textPaint(c.poi, c.halo, 1.3) },

    // населённые пункты и районы
    layer('places_subplace', 'symbol', 'places', {
      minzoom: 11, filter: ['all', ['has', 'name'], ['in', ['get', 'kind'], ['literal', ['neighbourhood', 'macrohood']]]],
      layout: { 'text-field': NAME, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10.5, 15, 13],
        'text-max-width': 7, 'text-letter-spacing': 0.06, 'text-padding': 8,
        'symbol-sort-key': ['to-number', ['coalesce', ['get', 'min_zoom'], 15], 15] },
      paint: { ...textPaint(c.place, c.halo, 1.6), 'text-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.75, 15, 0.9, 17.5, 0.9, 18.5, 0] } }),
    layer('places_locality', 'symbol', 'places', {
      filter: ['all', ['has', 'name'], ['==', ['get', 'kind'], 'locality']],
      layout: {
        'text-field': NAME,
        'text-font': ['case', ['==', ['get', 'kind_detail'], 'city'], ['literal', FONT_BOLD], ['literal', FONT]],
        'text-size': ['interpolate', ['linear'], ['zoom'],
          6, ['case', CITY, 13, 11], 12, ['case', CITY, 19, 14], 15, ['case', CITY, 22, 15]],
        'text-max-width': 8, 'text-letter-spacing': 0.04, 'text-padding': 6,
        'symbol-sort-key': ['case', ['==', ['get', 'kind_detail'], 'city'], 0, ['==', ['get', 'kind_detail'], 'town'], 1, 2] },
      paint: { ...textPaint(c.place, c.halo, 1.8), 'text-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 1, 16, 0] } }),
  ];

  return {
    version: 8,
    name: `atletica-${theme}`,
    glyphs: `${base}/{fontstack}/{range}.pbf`,
    sources: {
      protomaps: { type: 'vector', url: tilesUrl, attribution: '© OpenStreetMap' },
      extras: { type: 'geojson', data: EXTRAS },
    },
    layers,
  };
}
