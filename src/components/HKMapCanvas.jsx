import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Compass, Trash2 } from 'lucide-react';
import { MTR_LINES, REGION_BY_ID } from '../data/hkData';
import {
  METRIC_BY_KEY,
  getAqhiBadgeStyle,
  getChoroplethColor,
  haversineKm,
} from '../utils/metrics';

const BASEMAPS = {
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  voyager: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
  },
};

const HK_DEFAULT_CENTER = [22.345, 114.145];
const HK_DEFAULT_ZOOM = 11;

export default function HKMapCanvas({
  lang,
  geoLevel,
  regionFilter,
  activeMetric,
  overlays,
  basemap,
  measureMode,
  districts,
  regions,
  subdistricts,
  liveData,
  selectedEntity,
  onSelectEntity,
  flyTarget,
}) {
  const isZh = lang === 'zh';
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const geoLayerRef = useRef(null);
  const subLayerRef = useRef(null);
  const weatherLayerRef = useRef(null);
  const aqhiLayerRef = useRef(null);
  const hospLayerRef = useRef(null);
  const mtrLayerRef = useRef(null);
  const measureLayerRef = useRef(null);

  const [geoJson, setGeoJson] = useState(null);
  const [hovered, setHovered] = useState(null);
  const [measurePts, setMeasurePts] = useState([]);

  const metricDef = METRIC_BY_KEY[activeMetric] || METRIC_BY_KEY.population;

  const districtMap = useMemo(
    () => Object.fromEntries(districts.map((d) => [d.id, d])),
    [districts]
  );
  const regionMap = useMemo(
    () => Object.fromEntries(regions.map((r) => [r.id, r])),
    [regions]
  );

  // Min/Max for choropleth scale
  const { minVal, maxVal } = useMemo(() => {
    const source =
      geoLevel === 'region'
        ? regions
        : geoLevel === 'subdistrict'
        ? subdistricts
        : districts;
    const vals = source
      .map((item) => item[activeMetric])
      .filter((v) => typeof v === 'number' && !Number.isNaN(v));
    if (!vals.length) return { minVal: 0, maxVal: 10 };
    return { minVal: Math.min(...vals), maxVal: Math.max(...vals) };
  }, [geoLevel, regions, districts, subdistricts, activeMetric]);

  // Load official 18 Districts GeoJSON once
  useEffect(() => {
    fetch('./data/hk-18-districts.geojson')
      .then((r) => r.json())
      .then((data) => setGeoJson(data))
      .catch((err) => console.error('Failed to load HK GeoJSON:', err));
  }, []);

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const map = L.map(mapElRef.current, {
      center: HK_DEFAULT_CENTER,
      zoom: HK_DEFAULT_ZOOM,
      minZoom: 10,
      maxZoom: 17,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomright', imperial: false }).addTo(map);

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update basemap tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const cfg = BASEMAPS[basemap] || BASEMAPS.light;
    tileRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [basemap]);

  // Smooth flyTo when user searches or picks a child entity
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    map.flyTo(flyTarget.center, flyTarget.zoom || 13, { duration: 0.75 });
  }, [flyTarget]);

  // Measure mode click handler
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!measureMode) {
      setMeasurePts([]);
      return;
    }
    const onClick = (e) => {
      setMeasurePts((prev) => [...prev, [e.latlng.lat, e.latlng.lng]]);
    };
    map.on('click', onClick);
    map.getContainer().style.cursor = 'crosshair';
    return () => {
      map.off('click', onClick);
      map.getContainer().style.cursor = '';
    };
  }, [measureMode]);

  // Render measure polyline & markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (measureLayerRef.current) {
      map.removeLayer(measureLayerRef.current);
      measureLayerRef.current = null;
    }
    if (!measurePts.length) return;
    const group = L.layerGroup();
    if (measurePts.length >= 2) {
      L.polyline(measurePts, {
        color: '#0b5cab',
        weight: 3,
        dashArray: '6 5',
      }).addTo(group);
    }
    measurePts.forEach((pt, idx) => {
      L.circleMarker(pt, {
        radius: 5,
        color: '#ffffff',
        weight: 2,
        fillColor: idx === 0 ? '#0d9468' : '#0b5cab',
        fillOpacity: 1,
      }).addTo(group);
    });
    group.addTo(map);
    measureLayerRef.current = group;
  }, [measurePts]);

  const totalMeasureKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < measurePts.length; i++) {
      sum += haversineKm(measurePts[i - 1], measurePts[i]);
    }
    return sum;
  }, [measurePts]);

  // Render 18-District / Regional GeoJSON Choropleth Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !geoJson) return;
    if (geoLayerRef.current) {
      map.removeLayer(geoLayerRef.current);
      geoLayerRef.current = null;
    }

    const layer = L.geoJSON(geoJson, {
      filter: (feature) => {
        if (regionFilter === 'all') return true;
        const d = districtMap[feature.properties.id];
        return d && d.regionId === regionFilter;
      },
      style: (feature) => {
        const d = districtMap[feature.properties.id];
        if (!d) return { fillOpacity: 0.1 };
        const reg = regionMap[d.regionId];
        const target = geoLevel === 'region' ? reg : d;
        const val = target?.[activeMetric];

        const isSelected =
          (selectedEntity?.level === 'district' && selectedEntity.id === d.id) ||
          (selectedEntity?.level === 'region' && selectedEntity.id === d.regionId);

        const fillColor =
          geoLevel === 'subdistrict'
            ? REGION_BY_ID[d.regionId]?.color || '#64748b'
            : getChoroplethColor(val, minVal, maxVal, metricDef.palette);

        return {
          fillColor,
          fillOpacity: geoLevel === 'subdistrict' ? 0.14 : isSelected ? 0.85 : 0.68,
          color: isSelected
            ? '#0f172a'
            : geoLevel === 'region'
            ? reg?.color || '#334155'
            : basemap === 'dark'
            ? '#334155'
            : '#ffffff',
          weight: isSelected ? 2.6 : geoLevel === 'region' ? 1.5 : 1.2,
          opacity: 0.95,
        };
      },
      onEachFeature: (feature, featureLayer) => {
        const d = districtMap[feature.properties.id];
        if (!d) return;
        const reg = regionMap[d.regionId];
        const entity = geoLevel === 'region' ? reg : d;

        featureLayer.on({
          mouseover: (e) => {
            if (!measureMode) {
              e.target.setStyle({
                weight: 2.5,
                color: '#0f172a',
                fillOpacity: geoLevel === 'subdistrict' ? 0.25 : 0.86,
              });
              setHovered(entity);
            }
          },
          mouseout: (e) => {
            layer.resetStyle(e.target);
            setHovered(null);
          },
          click: () => {
            if (!measureMode) {
              onSelectEntity(entity);
            }
          },
        });
      },
    });

    layer.addTo(map);
    geoLayerRef.current = layer;
  }, [
    geoJson,
    geoLevel,
    regionFilter,
    activeMetric,
    districtMap,
    regionMap,
    minVal,
    maxVal,
    metricDef,
    selectedEntity,
    basemap,
    measureMode,
    onSelectEntity,
  ]);

  // Render Sub-Districts (54 分區) Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (subLayerRef.current) {
      map.removeLayer(subLayerRef.current);
      subLayerRef.current = null;
    }
    const showSubs = geoLevel === 'subdistrict' || overlays.subdistricts;
    if (!showSubs) return;

    const group = L.layerGroup();
    const filteredSubs = subdistricts.filter(
      (s) => regionFilter === 'all' || s.regionId === regionFilter
    );

    filteredSubs.forEach((sub) => {
      const val = sub[activeMetric];
      const fillColor = getChoroplethColor(val, minVal, maxVal, metricDef.palette);
      const isSelected =
        selectedEntity?.level === 'subdistrict' && selectedEntity.id === sub.id;
      const radius =
        geoLevel === 'subdistrict'
          ? Math.max(7, Math.min(16, 6 + (sub.population / 290000) * 10))
          : 6;

      const marker = L.circleMarker([sub.lat, sub.lng], {
        radius: isSelected ? radius + 3 : radius,
        fillColor,
        color: isSelected ? '#0f172a' : '#ffffff',
        weight: isSelected ? 2.8 : 1.6,
        fillOpacity: 0.9,
      });

      marker.on('mouseover', () => {
        if (!measureMode) setHovered(sub);
      });
      marker.on('mouseout', () => setHovered(null));
      marker.on('click', () => {
        if (!measureMode) onSelectEntity(sub);
      });

      marker.addTo(group);
    });

    group.addTo(map);
    subLayerRef.current = group;
  }, [
    geoLevel,
    overlays.subdistricts,
    subdistricts,
    regionFilter,
    activeMetric,
    minVal,
    maxVal,
    metricDef,
    selectedEntity,
    measureMode,
    onSelectEntity,
  ]);

  // Render MTR Rail Network Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (mtrLayerRef.current) {
      map.removeLayer(mtrLayerRef.current);
      mtrLayerRef.current = null;
    }
    if (!overlays.mtr) return;

    const group = L.layerGroup();
    MTR_LINES.forEach((line) => {
      const poly = L.polyline(line.coords, {
        color: line.color,
        weight: 3.2,
        opacity: 0.85,
      });
      poly.bindTooltip(isZh ? line.name_zh : line.name_en, { sticky: true });
      poly.addTo(group);
    });
    group.addTo(map);
    mtrLayerRef.current = group;
  }, [overlays.mtr, isZh]);

  // Render Live HKO Weather Stations Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (weatherLayerRef.current) {
      map.removeLayer(weatherLayerRef.current);
      weatherLayerRef.current = null;
    }
    if (!overlays.weather || !liveData?.weatherStations?.length) return;

    const group = L.layerGroup();
    liveData.weatherStations.forEach((st) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-station-badge">${st.temp}°</div>`,
        iconSize: [34, 20],
        iconAnchor: [17, 10],
      });
      const m = L.marker([st.lat, st.lng], { icon });
      m.bindPopup(
        `<strong>${isZh ? st.name_zh : st.place}</strong><br/>` +
          `${isZh ? '實時氣溫' : 'Live Temp'}: <strong>${st.temp}°C</strong><br/>` +
          `<span style="color:#64748b;font-size:11px">HKO Open Data</span>`
      );
      m.addTo(group);
    });
    group.addTo(map);
    weatherLayerRef.current = group;
  }, [overlays.weather, liveData, isZh]);

  // Render Live EPD AQHI Stations Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (aqhiLayerRef.current) {
      map.removeLayer(aqhiLayerRef.current);
      aqhiLayerRef.current = null;
    }
    if (!overlays.aqhi || !liveData?.aqhiStations?.length) return;

    const group = L.layerGroup();
    liveData.aqhiStations.forEach((st) => {
      if (st.aqhi == null) return;
      const style = getAqhiBadgeStyle(st.aqhi);
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-aqhi-badge" style="background:${style.bg};color:${style.color}">${st.aqhi}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const m = L.marker([st.lat, st.lng], { icon });
      m.bindPopup(
        `<strong>${isZh ? st.name_zh : st.station}</strong><br/>` +
          `AQHI: <strong>${st.aqhi} (${isZh ? style.label_zh : style.label_en})</strong><br/>` +
          `<span style="color:#64748b;font-size:11px">EPD Real-Time</span>`
      );
      m.addTo(group);
    });
    group.addTo(map);
    aqhiLayerRef.current = group;
  }, [overlays.aqhi, liveData, isZh]);

  // Render Live Hospital Authority A&E Overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hospLayerRef.current) {
      map.removeLayer(hospLayerRef.current);
      hospLayerRef.current = null;
    }
    if (!overlays.hospitals || !liveData?.hospitals?.length) return;

    const group = L.layerGroup();
    liveData.hospitals.forEach((h) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="hk-hosp-badge">H</div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const m = L.marker([h.lat, h.lng], { icon });
      m.bindPopup(
        `<strong>${isZh ? h.name_zh : h.apiName}</strong><br/>` +
          `${isZh ? '次緊急/非緊急輪候 (中位數)' : 'Semi/Non-Urgent Wait (p50)'}: <strong>${h.t45p50 || '—'}</strong><br/>` +
          `${isZh ? '緊急 (中位數)' : 'Urgent (T3 p50)'}: ${h.t3p50 || '—'}<br/>` +
          `<span style="color:#64748b;font-size:11px">Hospital Authority Live</span>`
      );
      m.addTo(group);
    });
    group.addTo(map);
    hospLayerRef.current = group;
  }, [overlays.hospitals, liveData, isZh]);

  const handleResetView = () => {
    mapRef.current?.flyTo(HK_DEFAULT_CENTER, HK_DEFAULT_ZOOM, { duration: 0.65 });
  };

  return (
    <div className="map-stage">
      <div ref={mapElRef} className="leaflet-container" />

      {/* Top-Left Quick Map Toolbar */}
      <div className="map-toolbar-top">
        <button
          id="btn-reset-map"
          className="btn btn-sm hud-card"
          onClick={handleResetView}
        >
          <Compass size={14} />
          <span>{isZh ? '重置全港視圖' : 'Reset HK View'}</span>
        </button>
      </div>

      {/* Top-Right Hover HUD */}
      {hovered && (
        <div className="hud-card hover-hud">
          <div className="hover-hud-title">
            {isZh ? hovered.name_zh : hovered.name_en}
          </div>
          <div className="hover-hud-sub">
            {isZh ? hovered.name_en : hovered.name_zh}
            {hovered.tag_zh || hovered.tag_en
              ? ` · ${isZh ? hovered.tag_zh : hovered.tag_en}`
              : ''}
          </div>
          <div className="hover-hud-metric">
            <span style={{ color: 'var(--text-muted)' }}>
              {isZh ? metricDef.label_zh : metricDef.label_en}
            </span>
            <strong className="num">{metricDef.format(hovered[activeMetric])}</strong>
          </div>
          {hovered.liveTemp != null && activeMetric !== 'liveTemp' && (
            <div className="hover-hud-metric" style={{ borderTop: 'none', paddingTop: 3 }}>
              <span style={{ color: 'var(--text-muted)' }}>
                {isZh ? '實時氣溫 / AQHI' : 'Live Temp / AQHI'}
              </span>
              <span className="num">
                {hovered.liveTemp}°C · {hovered.liveAqhi ?? '—'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Dynamic Choropleth Legend */}
      <div className="hud-card map-legend">
        <div className="legend-title">
          <span>{isZh ? metricDef.label_zh : metricDef.label_en}</span>
          <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
            {isZh ? metricDef.unit_zh : metricDef.unit_en}
          </span>
        </div>
        <div className="legend-ramp">
          {metricDef.palette.map((c) => (
            <span key={c} style={{ background: c }} />
          ))}
        </div>
        <div className="legend-labels num">
          <span>{metricDef.format(minVal)}</span>
          <span>{metricDef.format((minVal + maxVal) / 2)}</span>
          <span>{metricDef.format(maxVal)}</span>
        </div>
      </div>

      {/* Measure Tool Active Banner */}
      {measureMode && (
        <div className="hud-card measure-banner">
          <div>
            <strong>{isZh ? '距離測量' : 'Distance'}: </strong>
            <span className="num">
              {totalMeasureKm < 1
                ? `${Math.round(totalMeasureKm * 1000)} m`
                : `${totalMeasureKm.toFixed(2)} km`}
            </span>
            <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: 11.5 }}>
              {measurePts.length === 0
                ? isZh
                  ? '點擊地圖以標記起點'
                  : 'Click map to place points'
                : `${measurePts.length} ${isZh ? '點' : 'pts'}`}
            </span>
          </div>
          {measurePts.length > 0 && (
            <button
              className="btn btn-sm"
              onClick={() => setMeasurePts([])}
              title="Clear points"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
