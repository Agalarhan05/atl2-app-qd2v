# Карта Махачкалы без сети

Векторная карта целиком из локальных файлов: плитки, шрифты подписей и стиль лежат в приложении.
Ни одного обращения в интернет (проверено перехватом запросов в Playwright, см. `app2/maptest`).

## Что где

| Файл | Что это | Размер |
|---|---|---|
| `../vendor/maplibre-gl.js`, `maplibre-gl.css` | MapLibre GL JS **5.24.1** (npm, `dist/`, обычный `<script>`, глобал `maplibregl`) | 1 058 КБ + 70 КБ |
| `../vendor/pmtiles.js` | `pmtiles` **4.5.0** (npm, `dist/pmtiles.js`, глобал `pmtiles`) | 20 КБ |
| `makhachkala.pmtiles` | выгрузка Protomaps, сборка **20261210** (данные OSM на 10.12.2026, схема basemap 4.15.2), bbox 47.36,42.86,47.68,43.07 (Махачкала, Тарки-Тау, побережье, Каспийск), zoom 0-15 | **5,65 МБ** |
| `glyphs/Onest Regular`, `glyphs/Onest SemiBold` | SDF-глифы подписей из шрифта Onest (OFL, лицензия `glyphs/OFL-Onest.txt`): диапазоны 0-255, 256-511, 768-1023, 1024-1279, 8192-8447, 8448-8703, 8704-8959 | 578 КБ |
| `style.js` | `mapStyle(theme, {tilesUrl, glyphsUrl})`, темы `'dark'` и `'light'` | 15 КБ |

Итого `www/map` ≈ 6,25 МБ, `www/vendor` ≈ 1,2 МБ.

Размеры выгрузки: `--maxzoom=15` = 5 646 565 байт (5,65 МБ), `--maxzoom=14` = 2 634 606 байт (2,63 МБ).
Цель 12 МБ выдержана с запасом, поэтому взят zoom 15 (здания и улицы чёткие до zoom 15, дальше плитки растягиваются).
Если понадобится меньше, `--maxzoom=14` подойдёт: плитки растягиваются на 1 уровень.

Диапазоны глифов выбраны по реальным данным: скрипт `tools/ranges.mjs` обходит все названия в плитках
(в данных используются только эти 7 диапазонов; кириллица = 1024-1279).

## Шрифт: Onest получился

Готовых Windows-инструментов нет: `fontnik` (npm) не собирается на Node 24 / Windows (нативный аддон),
у `build_pbf_glyphs` (stadiamaps/sdf_font_tools) релизы только для Linux и macOS, `@maplibre/font-maker` в npm нет.
Поэтому глифы делает свой скрипт `tools/make_glyphs.py` (Python: `freetype-py` + `scipy` + `fonttools`):
тот же формат и параметры, что у fontnik/tiny-sdf (кегль 24, поле 3 px, радиус 8, cutoff 0.25), формула смещений
(`top = bearingY - ascender`) выведена из эталонных глифов Noto Sans из protomaps/basemaps-assets.
Проверено глазами на снимках: кириллица и цифры ровные, подписи лежат на своих местах.
Резервный вариант (Noto Sans Regular/Medium из `github.com/protomaps/basemaps-assets/tree/main/fonts`) не понадобился.

## Как пересобрать

```
# 1. вендор
cd app2/tools && npm i maplibre-gl@5 pmtiles@4
cp node_modules/maplibre-gl/dist/maplibre-gl.js node_modules/maplibre-gl/dist/maplibre-gl.css ../www/vendor/
cp node_modules/pmtiles/dist/pmtiles.js ../www/vendor/

# 2. плитки (go-pmtiles 1.31.2 лежит в tools/gopmtiles/pmtiles.exe; свежая сборка: https://maps.protomaps.com/builds/)
tools/gopmtiles/pmtiles.exe extract https://build.protomaps.com/20261210.pmtiles www/map/makhachkala.pmtiles \
    --bbox=47.36,42.86,47.68,43.07 --maxzoom=15

# 3. шрифты
curl -L -o tools/Onest.ttf "https://github.com/google/fonts/raw/main/ofl/onest/Onest%5Bwght%5D.ttf"
pip install fonttools freetype-py scipy numpy
python -m fontTools.varLib.instancer tools/Onest.ttf wght=400 -o tools/Onest-Regular.ttf
python -m fontTools.varLib.instancer tools/Onest.ttf wght=600 -o tools/Onest-SemiBold.ttf
python tools/make_glyphs.py tools/Onest-Regular.ttf  "Onest Regular"  www/map/glyphs 0,256,768,1024,8192,8448,8704
python tools/make_glyphs.py tools/Onest-SemiBold.ttf "Onest SemiBold" www/map/glyphs 0,256,768,1024,8192,8448,8704
```

Стиль написан руками (слои схемы Protomaps v4: `earth`, `landuse`, `water`, `buildings`, `roads`, `places`, `pois`).
Пакет `@protomaps/basemaps` в приложение не входит (он лишь помог свериться с полями схемы).

## Как подключить

Нужны два обычных скрипта (глобалы `maplibregl` и `pmtiles`) и стиль-модуль. Вариант **без HTTP Range**:
весь файл один раз читается через `fetch` в `ArrayBuffer`, библиотеке pmtiles отдаётся свой `Source`.
Внутри Capacitor и сервис-воркера Range-запросы ненадёжны, а 5,6 МБ в памяти телефона не проблема.

```html
<link rel="stylesheet" href="vendor/maplibre-gl.css">
<script src="vendor/maplibre-gl.js"></script>
<script src="vendor/pmtiles.js"></script>
<script type="module">
import { mapStyle } from './map/style.js';

class BufferSource {                       // Source для pmtiles 4.x
  constructor(buf, key) { this.buf = buf; this.key = key; }
  getKey() { return this.key; }
  async getBytes(offset, length) { return { data: this.buf.slice(offset, offset + length) }; }
}

const buf = await (await fetch('./map/makhachkala.pmtiles')).arrayBuffer();
const protocol = new pmtiles.Protocol();
maplibregl.addProtocol('pmtiles', protocol.tile);
protocol.add(new pmtiles.PMTiles(new BufferSource(buf, 'city')));

const map = new maplibregl.Map({
  container: 'map',
  style: mapStyle('dark', { tilesUrl: 'pmtiles://city', glyphsUrl: './map/glyphs' }),  // или 'light'
  center: [47.5112, 42.9831], zoom: 12.3, attributionControl: false, maxPitch: 70,
});
map.once('idle', () => console.log('карта готова'));
</script>
```

Смена темы: `map.setStyle(mapStyle('light', {...}))` (источник и протокол те же).
`glyphsUrl` без завершающего `/`, итоговый адрес `{glyphsUrl}/{fontstack}/{range}.pbf`; имена стеков `Onest Regular` и `Onest SemiBold`
(пробел в пути кодируется как `%20`, файловые серверы и Capacitor это понимают).
Параметр `buildings3d: false` в `mapStyle` отключает объёмные здания (для слабых телефонов).

## Особенности стиля

- Жёлтый `#FDDF40` на карте не используется, он только у маркеров клубов (рисует приложение).
- Подписи `name:ru`, запасной `name`. Значков POI, щитов и номеров домов нет; из POI только парки, пляжи, аэропорт, порт и т. п.
- В данных OSM у Каспия нет названия и вершина Тарки-Тау появляется только с zoom 13, поэтому «Каспийское море» и «Тарки-Тау»
  (до zoom 13, координаты взяты из плиток) заданы маленьким GeoJSON внутри `style.js` (`EXTRAS`).
- Здания: плоские с z14, объёмные (`fill-extrusion`, `height`, запас 9 м, непрозрачность 0.9) с z15.
- Дорожные классы: магистрали = `highway` и `primary/trunk`, средние = остальные `major_road`, мелкие = `minor_road` (service с z14), железная дорога тонким пунктиром.
- Данные: © OpenStreetMap contributors (ODbL), сборка Protomaps. Показывать атрибуцию в «О приложении».
