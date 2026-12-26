import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../styles/map3d.css';

// MapLibre worker 複製咗落 public/maplibre（避免 base './' 令 worker 路徑解析錯誤）
maplibregl.setWorkerUrl(new URL(`${import.meta.env.BASE_URL}maplibre/maplibre-gl-worker.mjs`, window.location.href).href);

// 全部使用免 API key 的開源／公開資料源
// - OpenFreeMap (OpenStreetMap 向量圖磚): https://openfreemap.org
// - CARTO basemaps (OSM): https://carto.com/basemaps
// - AWS Open Data Terrain Tiles (Terrarium DEM): https://registry.opendata.aws/terrain-tiles/
// - Esri World Imagery (衛星影像, 需標示來源)
const DEM_TILES = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];
const SATELLITE_STYLE = {
  version: 8,
  sources: {
    sat: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
    },
  },
  layers: [{ id: 'sat', type: 'raster', source: 'sat' }],
};

export const BASE_STYLES = [
  { id: 'liberty', zh: '標準 (Liberty)', en: 'Standard (Liberty)', style: 'https://tiles.openfreemap.org/styles/liberty' },
  { id: 'bright', zh: '明亮 (Bright)', en: 'Bright', style: 'https://tiles.openfreemap.org/styles/bright' },
  { id: 'positron', zh: '簡約淺色 (Positron)', en: 'Light (Positron)', style: 'https://tiles.openfreemap.org/styles/positron' },
  { id: 'dark', zh: '暗色 (Dark Matter)', en: 'Dark', style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json' },
  { id: 'satellite', zh: '衛星影像', en: 'Satellite', style: SATELLITE_STYLE },
];

export const VIEWPOINTS = [
  { id: 'harbour', zh: '維多利亞港', en: 'Victoria Harbour', center: [114.1694, 22.2855], zoom: 14.6, pitch: 65, bearing: 20 },
  { id: 'peak', zh: '太平山頂', en: 'Victoria Peak', center: [114.1496, 22.2759], zoom: 14.2, pitch: 70, bearing: -30 },
  { id: 'lantau', zh: '大嶼山 / 鳳凰山', en: 'Lantau Peak', center: [113.9455, 22.2515], zoom: 12.8, pitch: 70, bearing: 40 },
  { id: 'saikung', zh: '西貢', en: 'Sai Kung', center: [114.3, 22.38], zoom: 11.6, pitch: 68, bearing: 90 },
  { id: 'taimoshan', zh: '大帽山', en: 'Tai Mo Shan', center: [114.1245, 22.4116], zoom: 12.6, pitch: 70, bearing: 200 },
  { id: 'all', zh: '全港鳥瞰', en: 'Territory Overview', center: [114.16, 22.35], zoom: 9.6, pitch: 55, bearing: 0 },
];

const HK_BOUNDS = [
  [113.7, 22.1],
  [114.6, 22.6],
];

const DEFAULTS = {
  base: 'liberty',
  terrain: true,
  exaggeration: 1.6,
  hillshade: true,
  buildings: true,
  districts: false,
  pitch: 60,
  bearing: 20,
  rotate: false,
};

const DISTRICT_COLORS = [
  '#0c5496', '#c2410c', '#0d7a5f', '#7c3aed', '#be185d', '#ca8a04',
  '#0891b2', '#4d7c0f', '#b91c1c', '#4338ca', '#047857', '#a21caf',
  '#ea580c', '#0369a1', '#65a30d', '#9333ea', '#db2777', '#0f766e',
];

function firstVectorSource(map) {
  const sources = map.getStyle()?.sources || {};
  return Object.keys(sources).find((k) => sources[k].type === 'vector') || null;
}

export default function Map3DView({ lang }) {
  const isZh = lang === 'zh';
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const stateRef = useRef(DEFAULTS);
  const districtsRef = useRef(null);
  const [opts, setOpts] = useState(DEFAULTS);
  const [panelOpen, setPanelOpen] = useState(true);
  const [error, setError] = useState('');

  // 將目前選項套用到已載入的 style（style 切換後需重複套用）
  const applyOverlays = useCallback(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const o = stateRef.current;

    // Terrain + hillshade
    if (!map.getSource('terrain-dem')) {
      map.addSource('terrain-dem', {
        type: 'raster-dem',
        tiles: DEM_TILES,
        encoding: 'terrarium',
        tileSize: 256,
        maxzoom: 15,
        attribution: 'Terrain © Mapzen / AWS Open Data',
      });
    }
    if (o.terrain) map.setTerrain({ source: 'terrain-dem', exaggeration: o.exaggeration });
    else map.setTerrain(null);

    if (!map.getLayer('hillshade-x')) {
      map.addLayer({
        id: 'hillshade-x',
        type: 'hillshade',
        source: 'terrain-dem',
        paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': '#1e293b' },
      });
    }
    map.setLayoutProperty('hillshade-x', 'visibility', o.hillshade && o.base !== 'satellite' ? 'visible' : 'none');

    // 3D buildings (OpenMapTiles schema)
    const vs = firstVectorSource(map);
    if (vs && !map.getLayer('buildings-3d-x')) {
      try {
        map.addLayer({
          id: 'buildings-3d-x',
          type: 'fill-extrusion',
          source: vs,
          'source-layer': 'building',
          minzoom: 13,
          filter: ['!=', ['get', 'hide_3d'], true],
          paint: {
            'fill-extrusion-color': o.base === 'dark' ? '#475569' : '#cbd5e1',
            'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 8],
            'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
            'fill-extrusion-opacity': 0.88,
          },
        });
      } catch {
        /* style without building layer */
      }
    }
    (map.getStyle().layers || []).forEach((l) => {
      if (l.id === 'building-3d') map.setLayoutProperty(l.id, 'visibility', 'none');
    });
    if (map.getLayer('buildings-3d-x')) {
      map.setLayoutProperty('buildings-3d-x', 'visibility', o.buildings ? 'visible' : 'none');
    }

    // 18 districts overlay
    if (districtsRef.current && !map.getSource('hk-districts')) {
      map.addSource('hk-districts', { type: 'geojson', data: districtsRef.current });
      map.addLayer({
        id: 'hk-districts-fill',
        type: 'fill',
        source: 'hk-districts',
        paint: {
          'fill-color': ['get', '_color'],
          'fill-opacity': 0.18,
        },
      });
      map.addLayer({
        id: 'hk-districts-line',
        type: 'line',
        source: 'hk-districts',
        paint: { 'line-color': ['get', '_color'], 'line-width': 1.6 },
      });
      map.addLayer({
        id: 'hk-districts-label',
        type: 'symbol',
        source: 'hk-districts',
        layout: {
          'text-field': ['get', isZh ? 'name_zh' : 'name_en'],
          'text-size': 12,
          'text-font': ['Noto Sans Regular'],
        },
        paint: { 'text-color': '#0f172a', 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
      });
    }
    ['hk-districts-fill', 'hk-districts-line', 'hk-districts-label'].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', o.districts ? 'visible' : 'none');
    });
  }, [isZh]);

  // 初始化地圖
  useEffect(() => {
    const base = BASE_STYLES.find((b) => b.id === DEFAULTS.base);
    let map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: base.style,
        center: [114.16, 22.3],
        zoom: 10.5,
        pitch: DEFAULTS.pitch,
        bearing: DEFAULTS.bearing,
        maxPitch: 85,
        maxBounds: [[113.2, 21.7], [115.1, 23.0]],
        attributionControl: { compact: true },
      });
    } catch (e) {
      setError(String(e.message || e));
      return undefined;
    }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    map.addControl(new maplibregl.FullscreenControl(), 'top-right');
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }),
      'top-right',
    );
    map.fitBounds(HK_BOUNDS, { pitch: DEFAULTS.pitch, bearing: DEFAULTS.bearing, duration: 0, padding: 20 });
    map.on('style.load', applyOverlays);
    map.on('error', (e) => {
      if (e?.error?.status === 404) return;
    });
    map.on('pitch', () => {
      const p = Math.round(map.getPitch());
      setOpts((s) => (s.pitch === p ? s : { ...s, pitch: p }));
    });
    map.on('rotate', () => {
      const b = Math.round(map.getBearing());
      setOpts((s) => (s.bearing === b ? s : { ...s, bearing: b }));
    });

    fetch(`${import.meta.env.BASE_URL}data/hk-18-districts.geojson`)
      .then((r) => r.json())
      .then((gj) => {
        gj.features.forEach((f, i) => {
          f.properties._color = DISTRICT_COLORS[i % DISTRICT_COLORS.length];
        });
        districtsRef.current = gj;
        applyOverlays();
      })
      .catch(() => {});

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [applyOverlays]);

  // 自動旋轉
  useEffect(() => {
    if (!opts.rotate) return undefined;
    let raf;
    let last = performance.now();
    const tick = (now) => {
      const map = mapRef.current;
      if (map) {
        map.setBearing(map.getBearing() + ((now - last) / 1000) * 6);
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [opts.rotate]);

  const update = (patch) => {
    const next = { ...stateRef.current, ...patch };
    stateRef.current = next;
    setOpts(next);
    const map = mapRef.current;
    if (!map) return;
    if ('base' in patch) {
      const base = BASE_STYLES.find((b) => b.id === next.base);
      map.setStyle(base.style); // style.load 會重新套用圖層
      return;
    }
    if ('pitch' in patch) map.setPitch(next.pitch);
    if ('bearing' in patch) map.setBearing(next.bearing);
    if ('rotate' in patch) return;
    applyOverlays();
  };

  // 讓 pitch/bearing 由地圖手勢更新時也同步 stateRef
  useEffect(() => {
    stateRef.current = { ...stateRef.current, pitch: opts.pitch, bearing: opts.bearing };
  }, [opts.pitch, opts.bearing]);

  const flyTo = (vp) => {
    mapRef.current?.flyTo({
      center: vp.center,
      zoom: vp.zoom,
      pitch: vp.pitch,
      bearing: vp.bearing,
      duration: 3500,
      essential: true,
    });
  };

  const reset = () => {
    const map = mapRef.current;
    update({ ...DEFAULTS, base: stateRef.current.base });
    map?.fitBounds(HK_BOUNDS, { pitch: DEFAULTS.pitch, bearing: DEFAULTS.bearing, duration: 1500, padding: 20 });
  };

  return (
    <main className="map3d-view" id="map3d-view">
      <div ref={containerRef} className="map3d-canvas" />
      {error && <div className="map3d-error">{error}</div>}

      <button
        type="button"
        className="map3d-toggle"
        onClick={() => setPanelOpen((v) => !v)}
        aria-expanded={panelOpen}
      >
        {panelOpen ? '✕' : '⚙'} {isZh ? '3D 設定' : '3D Settings'}
      </button>

      {panelOpen && (
        <aside className="map3d-panel" aria-label={isZh ? '3D 地圖設定' : '3D map settings'}>
          <h3>{isZh ? '3D 地圖設定' : '3D Map Settings'}</h3>

          <label className="m3-field">
            <span>{isZh ? '底圖樣式' : 'Base map'}</span>
            <select value={opts.base} onChange={(e) => update({ base: e.target.value })}>
              {BASE_STYLES.map((b) => (
                <option key={b.id} value={b.id}>
                  {isZh ? b.zh : b.en}
                </option>
              ))}
            </select>
          </label>

          <div className="m3-checks">
            <label>
              <input type="checkbox" checked={opts.terrain} onChange={(e) => update({ terrain: e.target.checked })} />
              {isZh ? '3D 地形' : '3D terrain'}
            </label>
            <label>
              <input type="checkbox" checked={opts.buildings} onChange={(e) => update({ buildings: e.target.checked })} />
              {isZh ? '3D 建築' : '3D buildings'}
            </label>
            <label>
              <input type="checkbox" checked={opts.hillshade} onChange={(e) => update({ hillshade: e.target.checked })} />
              {isZh ? '山影' : 'Hillshade'}
            </label>
            <label>
              <input type="checkbox" checked={opts.districts} onChange={(e) => update({ districts: e.target.checked })} />
              {isZh ? '18 區界線' : '18 districts'}
            </label>
            <label>
              <input type="checkbox" checked={opts.rotate} onChange={(e) => update({ rotate: e.target.checked })} />
              {isZh ? '自動旋轉' : 'Auto-rotate'}
            </label>
          </div>

          <label className="m3-field">
            <span>
              {isZh ? '地形誇張度' : 'Terrain exaggeration'}: {opts.exaggeration.toFixed(1)}×
            </span>
            <input
              type="range"
              min="0.5"
              max="4"
              step="0.1"
              value={opts.exaggeration}
              onChange={(e) => update({ exaggeration: Number(e.target.value) })}
            />
          </label>
          <label className="m3-field">
            <span>
              {isZh ? '傾斜角' : 'Pitch'}: {opts.pitch}°
            </span>
            <input
              type="range"
              min="0"
              max="85"
              value={opts.pitch}
              onChange={(e) => update({ pitch: Number(e.target.value) })}
            />
          </label>
          <label className="m3-field">
            <span>
              {isZh ? '方位角' : 'Bearing'}: {opts.bearing}°
            </span>
            <input
              type="range"
              min="-180"
              max="180"
              value={opts.bearing}
              onChange={(e) => update({ bearing: Number(e.target.value) })}
            />
          </label>

          <div className="m3-field">
            <span>{isZh ? '熱門視角' : 'Viewpoints'}</span>
            <div className="m3-vps">
              {VIEWPOINTS.map((vp) => (
                <button key={vp.id} type="button" onClick={() => flyTo(vp)}>
                  {isZh ? vp.zh : vp.en}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="m3-reset" onClick={reset}>
            {isZh ? '重設' : 'Reset'}
          </button>
          <p className="m3-credit">
            © OpenStreetMap · OpenFreeMap · CARTO · AWS Terrain Tiles · Esri · MapLibre GL JS
          </p>
        </aside>
      )}
    </main>
  );
}
