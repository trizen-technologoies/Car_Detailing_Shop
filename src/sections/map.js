import { STUDIO } from '../data/studio.js';
import { ScrollTrigger, reducedMotion } from '../lib/motion.js';

// Real map data from OpenFreeMap (OpenStreetMap, no key needed), recoloured in the site's palette.
const STYLE = 'https://tiles.openfreemap.org/styles/positron';

const C = {
  ground: '#0b0c0e',
  residential: '#111216',
  green: '#0e1311',
  water: '#0e1a24',
  waterLine: '#16283a',
  building: '#1b1d22',
  minor: '#2a2c33',
  major: '#3b3e46',
  motorway: '#5d616b',
  rail: '#24262c',
  label: '#e2e1db',
  labelQuiet: '#9a9994',
  roadName: '#8a8b86',
  waterName: '#557086',
  accent: '#c6ebe5',
};

// Layers from the base style that a premium dark map doesn't need.
const HIDE = /^(aeroway|boundary|landcover_(ice|glacier)|highway-shield|road_shield|airport|label_(state|country)|highway-name-path)/;

// New colours for the base style's layers, matched by layer id.
const PAINT = [
  [/^background$/, { 'background-color': C.ground }],
  [/^park$/, { 'fill-color': C.green }],
  [/^landcover_wood$/, { 'fill-color': C.green }],
  [/^landuse_residential$/, { 'fill-color': C.residential }],
  [/^water$/, { 'fill-color': C.water }],
  [/^waterway$/, { 'line-color': C.waterLine }],
  [/^building$/, { 'fill-color': C.building, 'fill-outline-color': '#24262c' }],
  [/^road_(area_)?pier$/, { 'line-color': C.ground, 'fill-color': C.ground }],
  [/^highway_path$/, { 'line-color': '#1d1f24', 'line-opacity': 0.8 }],
  [/^highway_minor$/, { 'line-color': C.minor }],
  [/^highway_major_casing$/, { 'line-color': C.ground }],
  [/^highway_major_inner$/, { 'line-color': C.major }],
  [/^highway_major_subtle$/, { 'line-color': C.major }],
  [/^(tunnel_)?highway_motorway(_bridge)?_casing$|^tunnel_motorway_casing$/, { 'line-color': C.ground }],
  [/^highway_motorway(_bridge)?_inner$|^tunnel_motorway_inner$/, { 'line-color': C.motorway }],
  [/^highway_motorway_subtle$/, { 'line-color': C.motorway }],
  [/^railway(_transit|_service)?$/, { 'line-color': C.rail }],
  [/dashline$/, { 'line-color': C.ground }],
  [/^(waterway_line_label|water_name)/, { 'text-color': C.waterName, 'text-halo-color': C.ground }],
  [/^highway-name/, { 'text-color': C.roadName, 'text-halo-color': C.ground, 'text-halo-width': 1.2 }],
  [/^label_other$/, { 'text-color': C.labelQuiet, 'text-halo-color': C.ground }],
  [/^label_(village|town|city)/, { 'text-color': C.label, 'text-halo-color': C.ground, 'text-halo-width': 1.5 }],
];

/** Takes OpenFreeMap's light style and turns it into the studio's night map. */
function restyle(style) {
  const font = style.layers.find((l) => l.id === 'label_town')?.layout?.['text-font'] ?? ['Noto Sans Bold'];
  const layers = style.layers
    .filter((layer) => !HIDE.test(layer.id))
    .map((layer) => {
      const rule = PAINT.find(([pattern]) => pattern.test(layer.id));
      if (!rule) return layer;
      const paint = Object.fromEntries(
        Object.entries(rule[1]).filter(([key]) => key.startsWith(layer.type === 'symbol' ? 'text' : layer.type)),
      );
      const out = { ...layer, paint: { ...layer.paint, ...paint } };
      if (/^label_(village|town|city)/.test(layer.id)) {
        out.layout = { ...layer.layout, 'text-transform': 'uppercase', 'text-letter-spacing': 0.22 };
      }
      return out;
    });

  // Buildings rise in 3D when the camera tilts in.
  const firstLabel = layers.findIndex((l) => l.type === 'symbol');
  layers.splice(firstLabel, 0, {
    id: 'obsidian-buildings-3d',
    type: 'fill-extrusion',
    source: 'openmaptiles',
    'source-layer': 'building',
    minzoom: 14,
    paint: {
      'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 6], 0, '#22242a', 30, '#30333b'],
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.2, ['coalesce', ['get', 'render_height'], 6]],
      'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
      'fill-extrusion-opacity': 0.92,
    },
  });

  // Motorway and A-road numbers (M25, A3) along their roads, in the accent colour.
  layers.push({
    id: 'obsidian-road-numbers',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'transportation_name',
    minzoom: 10,
    filter: ['all', ['has', 'ref'], ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]]],
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 420,
      'text-field': ['get', 'ref'],
      'text-font': font,
      'text-size': 11,
      'text-letter-spacing': 0.12,
    },
    paint: { 'text-color': C.accent, 'text-halo-color': C.ground, 'text-halo-width': 2 },
  });

  return { ...style, layers };
}

function pin() {
  const el = document.createElement('div');
  el.className = 'pin';
  el.innerHTML = `
    <div class="pin__card"><strong>OBSIDIAN</strong><em>${STUDIO.address[0]}</em></div>
    <div class="pin__mark"><i class="pin__pulse"></i><i class="pin__dot"></i></div>`;
  return el;
}

const VIEW = {
  // Where the map starts: wide enough to see the motorway junction and the studio.
  start: {
    center: [(STUDIO.location.lng + STUDIO.approach.lng) / 2, (STUDIO.location.lat + STUDIO.approach.lat) / 2],
    zoom: 12.6,
    pitch: 0,
    bearing: 0,
  },
  // Where it glides to: tilted, close in over the studio.
  end: { center: [STUDIO.location.lng, STUDIO.location.lat], zoom: 15.4, pitch: 58, bearing: -24 },
};

/**
 * The map in the Visit section. MapLibre and the map data only load as the section comes near, so
 * the opening stays quick. When the map comes into view the camera glides from the motorway to the
 * studio. Until the map has drawn, or if it can't (no WebGL, offline), the drawn map stays.
 */
export function initMap(root) {
  const holder = root.querySelector('[data-map]');
  const live = root.querySelector('[data-map-live]');
  let map = null;
  let flown = false;
  let wantFly = false;

  const fly = () => {
    if (!map || flown) return;
    flown = true;
    if (reducedMotion) map.jumpTo(VIEW.end);
    else map.flyTo({ ...VIEW.end, duration: 4200, curve: 1.3, essential: true });
  };

  async function load() {
    try {
      const [{ default: maplibregl }, style] = await Promise.all([
        import('maplibre-gl'),
        fetch(STYLE).then((response) => {
          if (!response.ok) throw new Error(`Map style ${response.status}`);
          return response.json();
        }),
        import('maplibre-gl/dist/maplibre-gl.css'),
      ]);
      map = new maplibregl.Map({
        container: live,
        style: restyle(style),
        ...(reducedMotion ? VIEW.end : VIEW.start),
        attributionControl: false,
        // Scrolling the page over the map scrolls the page; zooming takes Ctrl, or two fingers.
        cooperativeGestures: true,
        maxPitch: 70,
        fadeDuration: 0,
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      // The map data's own credits (OpenFreeMap, OpenMapTiles, OpenStreetMap) show here.
      map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right');
      if (import.meta.env.DEV) window.obsidianMap = map;
      new maplibregl.Marker({ element: pin(), anchor: 'bottom' }).setLngLat(VIEW.end.center).addTo(map);
      map.once('load', () => {
        holder.classList.add('has-map');
        if (wantFly) setTimeout(fly, 400);
      });
      map.on('error', (event) => console.warn('Map:', event.error?.message ?? event));
    } catch (error) {
      // The drawn map stays.
      console.warn('The live map could not load:', error.message);
    }
  }

  const directions = root.querySelector('[data-directions]');
  if (directions) {
    directions.href = `https://www.google.com/maps/dir/?api=1&destination=${STUDIO.location.lat},${STUDIO.location.lng}`;
  }

  // These are made before the opening's pin exists, so they measure after it (refreshPriority -1).
  ScrollTrigger.create({ trigger: holder, start: 'top bottom+=120%', once: true, refreshPriority: -1, onEnter: load });
  ScrollTrigger.create({
    trigger: holder,
    start: 'top 70%',
    once: true,
    refreshPriority: -1,
    onEnter: () => {
      wantFly = true;
      if (holder.classList.contains('has-map')) fly();
    },
  });
}
