import { useCallback, useEffect, useMemo, useState } from 'react';
import AnalyticsView from './components/AnalyticsView';
import ComparisonView from './components/ComparisonView';
import HKMapCanvas from './components/HKMapCanvas';
import InspectorDrawer from './components/InspectorDrawer';
import LeftControlPanel from './components/LeftControlPanel';
import TopBar from './components/TopBar';
import { DISTRICTS, SUBDISTRICTS, computeRegionStats } from './data/hkData';
import { fetchAllRealtimeData } from './services/realtimeApi';

export default function App() {
  const [lang, setLang] = useState('zh');
  const [activeView, setActiveView] = useState('map');
  const [geoLevel, setGeoLevel] = useState('district'); // 'region' | 'district' | 'subdistrict'
  const [regionFilter, setRegionFilter] = useState('all'); // 'all' | 'hki' | 'kln' | 'nt'
  const [activeMetric, setActiveMetric] = useState('medianIncome');
  const [basemap, setBasemap] = useState('hk_topo'); // Default to Official HK LandsD GeoInfo Map
  const [measureMode, setMeasureMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [overlays, setOverlays] = useState({
    weather: true,
    aqhi: false,
    hospitals: false,
    carparks: false,
    mtr: true,
    subdistricts: false,
  });

  const [liveData, setLiveData] = useState(null);
  const [loadingLive, setLoadingLive] = useState(true);

  const [selectedKey, setSelectedKey] = useState(null); // { level, id }
  const [flyTarget, setFlyTarget] = useState(null);
  const [compareIds, setCompareIds] = useState([
    'region:hki',
    'region:kln',
    'region:nt',
  ]);

  const loadLive = useCallback(async () => {
    setLoadingLive(true);
    try {
      const data = await fetchAllRealtimeData();
      setLiveData(data);
    } catch (err) {
      console.error('Live data fetch failed:', err);
    } finally {
      setLoadingLive(false);
    }
  }, []);

  useEffect(() => {
    loadLive();
    const timer = setInterval(loadLive, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [loadLive]);

  // Enrich 18 Districts with live metrics (HKO, EPD, HA, TD)
  const enrichedDistricts = useMemo(() => {
    const liveMap = liveData?.districtLiveMap || {};
    return DISTRICTS.map((d) => ({
      ...d,
      ...(liveMap[d.id] || {}),
    }));
  }, [liveData]);

  // Compute 3 Regional aggregates with live metrics
  const enrichedRegions = useMemo(
    () => computeRegionStats(enrichedDistricts),
    [enrichedDistricts]
  );

  // Enrich 54 Sub-Districts (分區) with parent district live metrics
  const enrichedSubdistricts = useMemo(() => {
    const dMap = Object.fromEntries(enrichedDistricts.map((d) => [d.id, d]));
    return SUBDISTRICTS.map((s) => {
      const parent = dMap[s.districtId] || {};
      return {
        ...s,
        liveTemp: parent.liveTemp ?? null,
        liveRainfall: parent.liveRainfall ?? 0,
        liveAqhi: parent.liveAqhi ?? null,
        liveAedWaitHrs: parent.liveAedWaitHrs ?? null,
        liveParkingSpaces: parent.liveParkingSpaces ?? null,
        greenSpacePct: parent.greenSpacePct ?? null,
        hospitals: parent.hospitals || [],
      };
    });
  }, [enrichedDistricts]);

  const allSearchableItems = useMemo(
    () => [...enrichedRegions, ...enrichedDistricts, ...enrichedSubdistricts],
    [enrichedRegions, enrichedDistricts, enrichedSubdistricts]
  );

  const selectedEntity = useMemo(() => {
    if (!selectedKey) return null;
    if (selectedKey.level === 'region') {
      return enrichedRegions.find((r) => r.id === selectedKey.id) || null;
    }
    if (selectedKey.level === 'subdistrict') {
      return enrichedSubdistricts.find((s) => s.id === selectedKey.id) || null;
    }
    return enrichedDistricts.find((d) => d.id === selectedKey.id) || null;
  }, [selectedKey, enrichedRegions, enrichedDistricts, enrichedSubdistricts]);

  // Territory-wide summary for KPI ribbon
  const territorySummary = useMemo(() => {
    const totalPop = enrichedDistricts.reduce((s, d) => s + d.population, 0);
    const weighted = (k) =>
      enrichedDistricts.reduce((s, d) => s + d[k] * d.population, 0) / totalPop;
    const avgOf = (arr) =>
      arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

    const temps = enrichedDistricts.map((d) => d.liveTemp).filter((v) => v != null);
    const aqhis = enrichedDistricts.map((d) => d.liveAqhi).filter((v) => v != null);
    const aeds = enrichedDistricts.map((d) => d.liveAedWaitHrs).filter((v) => v != null);
    const parks = enrichedDistricts.map((d) => d.liveParkingSpaces).filter((v) => v != null);

    return {
      totalPop,
      medianIncome: Math.round(weighted('medianIncome')),
      avgPriceSqft: Math.round(weighted('propertyPriceSqft')),
      avgYield: Number(weighted('rentalYieldPct').toFixed(2)),
      avgTemp: avgOf(temps),
      avgAqhi: avgOf(aqhis),
      avgAedWaitHrs: avgOf(aeds),
      totalParking: parks.length ? parks.reduce((a, b) => a + b, 0) : null,
    };
  }, [enrichedDistricts]);

  const handleSelectEntity = useCallback((entity) => {
    if (!entity) return;
    setSelectedKey({ level: entity.level, id: entity.id });
    if (entity.level === 'subdistrict') {
      setGeoLevel('subdistrict');
      setFlyTarget({ center: [entity.lat, entity.lng], zoom: 14, ts: Date.now() });
    } else if (entity.level === 'region') {
      setFlyTarget({ center: entity.center, zoom: entity.zoom || 12, ts: Date.now() });
    } else if (entity.center) {
      setFlyTarget({ center: entity.center, zoom: 13, ts: Date.now() });
    }
  }, []);

  const handleInspectOnMap = useCallback(
    (entity) => {
      setActiveView('map');
      handleSelectEntity(entity);
    },
    [handleSelectEntity]
  );

  const handleToggleCompare = useCallback((compareKey) => {
    setCompareIds((prev) => {
      if (prev.includes(compareKey)) {
        return prev.length > 1 ? prev.filter((k) => k !== compareKey) : prev;
      }
      if (prev.length >= 4) {
        return [...prev.slice(1), compareKey];
      }
      return [...prev, compareKey];
    });
  }, []);

  return (
    <div className="app-shell">
      <TopBar
        lang={lang}
        setLang={setLang}
        activeView={activeView}
        setActiveView={setActiveView}
        compareCount={compareIds.length}
        liveData={liveData}
        loadingLive={loadingLive}
        onRefreshLive={loadLive}
        territorySummary={territorySummary}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      {activeView === 'map' && (
        <main className="workspace">
          <LeftControlPanel
            lang={lang}
            geoLevel={geoLevel}
            setGeoLevel={setGeoLevel}
            regionFilter={regionFilter}
            setRegionFilter={setRegionFilter}
            activeMetric={activeMetric}
            setActiveMetric={setActiveMetric}
            overlays={overlays}
            setOverlays={setOverlays}
            basemap={basemap}
            setBasemap={setBasemap}
            measureMode={measureMode}
            setMeasureMode={setMeasureMode}
            allSearchableItems={allSearchableItems}
            onSelectEntity={handleSelectEntity}
            sidebarOpen={sidebarOpen}
            onCloseSidebar={() => setSidebarOpen(false)}
            carparkCount={liveData?.carparks?.length || 0}
          />

          <HKMapCanvas
            lang={lang}
            geoLevel={geoLevel}
            regionFilter={regionFilter}
            activeMetric={activeMetric}
            overlays={overlays}
            basemap={basemap}
            measureMode={measureMode}
            districts={enrichedDistricts}
            regions={enrichedRegions}
            subdistricts={enrichedSubdistricts}
            liveData={liveData}
            selectedEntity={selectedEntity}
            onSelectEntity={handleSelectEntity}
            flyTarget={flyTarget}
          />

          {selectedEntity && (
            <InspectorDrawer
              lang={lang}
              entity={selectedEntity}
              districts={enrichedDistricts}
              subdistricts={enrichedSubdistricts}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onSelectEntity={handleSelectEntity}
              onClose={() => setSelectedKey(null)}
              onOpenCompareView={() => setActiveView('compare')}
            />
          )}
        </main>
      )}

      {activeView === 'compare' && (
        <ComparisonView
          lang={lang}
          regions={enrichedRegions}
          districts={enrichedDistricts}
          subdistricts={enrichedSubdistricts}
          compareIds={compareIds}
          setCompareIds={setCompareIds}
          onInspectOnMap={handleInspectOnMap}
        />
      )}

      {activeView === 'analytics' && (
        <AnalyticsView
          lang={lang}
          regions={enrichedRegions}
          districts={enrichedDistricts}
          subdistricts={enrichedSubdistricts}
          liveData={liveData}
          onInspectOnMap={handleInspectOnMap}
          onAddToCompare={(key) => {
            handleToggleCompare(key);
            setActiveView('compare');
          }}
        />
      )}
    </div>
  );
}
