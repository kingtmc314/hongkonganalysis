import { useMemo, useState } from 'react';
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  RadialLinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Radar } from 'react-chartjs-2';
import { Download, Plus, Trash2 } from 'lucide-react';
import { METRICS, downloadFile } from '../utils/metrics';

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

const SERIES_COLORS = [
  { solid: '#0b5cab', fill: 'rgba(11, 92, 171, 0.16)' },
  { solid: '#c2410c', fill: 'rgba(194, 65, 12, 0.16)' },
  { solid: '#0d7a5f', fill: 'rgba(13, 122, 95, 0.16)' },
  { solid: '#b45309', fill: 'rgba(180, 83, 9, 0.16)' },
];

const PRESETS = [
  {
    id: 'regions',
    label_en: '3 Regions (HKI / KLN / NT)',
    label_zh: '三大區域對比 (港島/九龍/新界)',
    keys: ['region:hki', 'region:kln', 'region:nt'],
  },
  {
    id: 'cbd',
    label_en: 'Core Districts (C&W / WC / YTM / KT)',
    label_zh: '核心商區 (中西/灣仔/油尖旺/觀塘)',
    keys: ['district:cw', 'district:wc', 'district:ytm', 'district:kt'],
  },
  {
    id: 'newtowns',
    label_en: 'Major New Towns (ST / YL / SK / TM)',
    label_zh: '新市鎮大區 (沙田/元朗/西貢/屯門)',
    keys: ['district:st', 'district:yl', 'district:sk', 'district:tm'],
  },
  {
    id: 'subs',
    label_en: 'Hot Sub-Districts (Central / Kai Tak / TKO / Sha Tin)',
    label_zh: '熱門分區 (中環/啟德/將軍澳/沙田)',
    keys: [
      'subdistrict:cw-central',
      'subdistrict:kc-kaitak',
      'subdistrict:sk-tko',
      'subdistrict:st-center',
    ],
  },
];

export default function ComparisonView({
  lang,
  regions,
  districts,
  subdistricts,
  compareIds,
  setCompareIds,
  onInspectOnMap,
}) {
  const isZh = lang === 'zh';
  const [barMetric, setBarMetric] = useState('medianIncome');

  const entityLookup = useMemo(() => {
    const map = {};
    regions.forEach((r) => (map[`region:${r.id}`] = r));
    districts.forEach((d) => (map[`district:${d.id}`] = d));
    subdistricts.forEach((s) => (map[`subdistrict:${s.id}`] = s));
    return map;
  }, [regions, districts, subdistricts]);

  const items = useMemo(
    () => compareIds.map((k) => ({ key: k, data: entityLookup[k] })).filter((x) => x.data),
    [compareIds, entityLookup]
  );

  const handleReplaceSlot = (idx, newKey) => {
    setCompareIds((prev) => {
      const next = [...prev];
      next[idx] = newKey;
      return Array.from(new Set(next));
    });
  };

  const handleRemoveSlot = (idx) => {
    setCompareIds((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddSlot = () => {
    if (compareIds.length >= 4) return;
    const candidate = districts.find((d) => !compareIds.includes(`district:${d.id}`));
    if (candidate) setCompareIds((prev) => [...prev, `district:${candidate.id}`]);
  };

  // 7-Axis Normalized Radar Chart
  const radarData = useMemo(() => {
    const dims = [
      { key: 'medianIncome', max: 70000, label_en: 'Income', label_zh: '家庭入息' },
      { key: 'propertyPriceSqft', max: 30000, label_en: 'Property Value', label_zh: '平均呎價' },
      { key: 'transitScore', max: 100, label_en: 'Transit', label_zh: '交通便利' },
      { key: 'commercialIndex', max: 100, label_en: 'Commercial', label_zh: '商業活力' },
      { key: 'density', max: 65000, label_en: 'Density', label_zh: '人口密度' },
      { key: 'greenSpacePct', max: 90, label_en: 'Green Space', label_zh: '綠化比率' },
      { key: 'airScore', max: 100, label_en: 'Live Air Quality', label_zh: '實時空氣' },
    ];

    return {
      labels: dims.map((d) => (isZh ? d.label_zh : d.label_en)),
      datasets: items.map((item, idx) => {
        const c = SERIES_COLORS[idx % SERIES_COLORS.length];
        return {
          label: isZh ? item.data.name_zh : item.data.name_en,
          data: dims.map((dim) => {
            if (dim.key === 'airScore') {
              const aqhi = item.data.liveAqhi ?? 3;
              return Math.max(10, Math.min(100, Math.round(110 - aqhi * 10)));
            }
            const raw = item.data[dim.key];
            if (raw == null) return 50;
            return Math.min(100, Math.round((raw / dim.max) * 100));
          }),
          backgroundColor: c.fill,
          borderColor: c.solid,
          borderWidth: 2,
          pointBackgroundColor: c.solid,
        };
      }),
    };
  }, [items, isZh]);

  const barData = useMemo(() => {
    const mDef = METRICS.find((m) => m.key === barMetric) || METRICS[0];
    return {
      labels: items.map((x) => (isZh ? x.data.name_zh : x.data.name_en)),
      datasets: [
        {
          label: isZh ? mDef.label_zh : mDef.label_en,
          data: items.map((x) => x.data[barMetric] ?? 0),
          backgroundColor: items.map((_, idx) => SERIES_COLORS[idx % SERIES_COLORS.length].solid),
          borderRadius: 6,
          maxBarThickness: 56,
        },
      ],
    };
  }, [items, barMetric, isZh]);

  const compareRows = [
    { key: 'population', label_en: 'Population', label_zh: '總人口', fmt: (v) => v?.toLocaleString() ?? '—' },
    { key: 'households', label_en: 'Households', label_zh: '家庭住戶數', fmt: (v) => v?.toLocaleString() ?? '—' },
    { key: 'density', label_en: 'Density (/km²)', label_zh: '人口密度 (/km²)', fmt: (v) => v?.toLocaleString() ?? '—' },
    { key: 'malePct', label_en: 'Male (%)', label_zh: '男性比例 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'femalePct', label_en: 'Female (%)', label_zh: '女性比例 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'sexRatio', label_en: 'Sex Ratio (M per 1k F)', label_zh: '性別比率 (每千女對男)', fmt: (v) => (v != null ? `${v}` : '—') },
    { key: 'medianAge', label_en: 'Median Age (yrs)', label_zh: '年齡中位數 (歲)', fmt: (v) => (v != null ? `${v}` : '—') },
    { key: 'age0_14Pct', label_en: 'Age 0–14 (%)', label_zh: '0–14歲 兒童 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'age15_24Pct', label_en: 'Age 15–24 (%)', label_zh: '15–24歲 青年 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'age25_44Pct', label_en: 'Age 25–44 (%)', label_zh: '25–44歲 壯年 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'age45_64Pct', label_en: 'Age 45–64 (%)', label_zh: '45–64歲 中年 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'age65PlusPct', label_en: 'Age 65+ (%)', label_zh: '65歲+ 長者 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'degreePct', label_en: 'Degree Education (%)', label_zh: '專上 / 大學學歷 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'medianIncome', label_en: 'Median Household Income', label_zh: '家庭月入中位數', fmt: (v) => (v != null ? `HK$${v.toLocaleString()}` : '—') },
    { key: 'individualIncome', label_en: 'Individual Median Income', label_zh: '個人月入中位數', fmt: (v) => (v != null ? `HK$${v.toLocaleString()}` : '—') },
    { key: 'propertyPriceSqft', label_en: 'Avg Property Price (/ft²)', label_zh: '平均住宅呎價', fmt: (v) => (v != null ? `HK$${v.toLocaleString()}` : '—') },
    { key: 'medianRentSqft', label_en: 'Avg Rent (/ft²)', label_zh: '平均呎租', fmt: (v) => (v != null ? `HK$${v}` : '—') },
    { key: 'rentalYieldPct', label_en: 'Gross Rental Yield (%)', label_zh: '租金回報率 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'priceToIncomeRatio', label_en: 'Price-to-Income Ratio', label_zh: '樓價入息比率', fmt: (v) => (v != null ? `${v}x` : '—') },
    { key: 'publicHousingPct', label_en: 'Public Housing (%)', label_zh: '公屋比例 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'homeOwnershipPct', label_en: 'Home Ownership (%)', label_zh: '自置居所 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'transitScore', label_en: 'Transit Score (/100)', label_zh: '交通便利指數', fmt: (v) => (v != null ? `${v}/100` : '—') },
    { key: 'commercialIndex', label_en: 'Commercial Vibrancy (/100)', label_zh: '商業零售活力指數', fmt: (v) => (v != null ? `${v}/100` : '—') },
    { key: 'schoolsCount', label_en: 'Primary & Sec. Schools', label_zh: '中小學學校數目', fmt: (v) => (v != null ? `${v}` : '—') },
    { key: 'greenSpacePct', label_en: 'Green Space (%)', label_zh: '綠化面積 (%)', fmt: (v) => (v != null ? `${v}%` : '—') },
    { key: 'crimeRatePer100k', label_en: 'Crime Rate (/100k)', label_zh: '罪案率 (每10萬人)', fmt: (v) => (v != null ? v.toLocaleString() : '—') },
    { key: 'liveTemp', label_en: 'Live Temp (°C)', label_zh: '實時氣溫 (°C)', fmt: (v) => (v != null ? `${v}°C` : '—') },
    { key: 'liveRainfall', label_en: 'Live Rainfall (mm)', label_zh: '實時雨量 (mm)', fmt: (v) => (v != null ? `${v} mm` : '—') },
    { key: 'liveAqhi', label_en: 'Live AQHI', label_zh: '實時空氣 AQHI', fmt: (v) => (v != null ? `${v}` : '—') },
    { key: 'liveAedWaitHrs', label_en: 'Live A&E Wait (hrs)', label_zh: '實時急症輪候 (小時)', fmt: (v) => (v != null ? `${v}h` : '—') },
    { key: 'liveParkingSpaces', label_en: 'Live Vacant Parking', label_zh: '實時空置車位', fmt: (v) => (v != null ? v.toLocaleString() : '—') },
  ];

  const handleExportCsv = () => {
    const header = ['Metric', ...items.map((x) => `${x.data.name_en} (${x.data.name_zh})`)];
    const rows = compareRows.map((row) => [
      row.label_en,
      ...items.map((x) => x.data[row.key] ?? ''),
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    downloadFile(csv, 'hk-comparison.csv', 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    downloadFile(
      JSON.stringify(
        items.map((x) => x.data),
        null,
        2
      ),
      'hk-comparison.json',
      'application/json'
    );
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h2 className="page-title">
              {isZh
                ? '多區域 / 十八區 / 分區對比分析'
                : 'Multi-Area Comparison Engine'}
            </h2>
            <p className="page-desc">
              {isZh
                ? '同時對比最多 4 個三大區域、十八區或 54 個分區的 23 項人口、經濟、樓市回報、配套與實時數據。'
                : 'Compare up to 4 Regions, 18 Districts, or 54 Sub-Districts across 23 census, property, urban, and live HK Gov indicators.'}
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button id="btn-export-csv" className="btn btn-sm" onClick={handleExportCsv}>
              <Download size={14} />
              <span>CSV</span>
            </button>
            <button id="btn-export-json" className="btn btn-sm" onClick={handleExportJson}>
              <Download size={14} />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Presets & Slot Pickers */}
        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              {isZh ? '快速預設組合 & 自訂對比對象 (最多 4 項)' : 'Quick Presets & Selection Slots (Up to 4)'}
            </h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  className="pill-btn"
                  onClick={() => setCompareIds(p.keys)}
                >
                  {isZh ? p.label_zh : p.label_en}
                </button>
              ))}
            </div>
          </div>

          <div className="compare-slots">
            {items.map((item, idx) => {
              const color = SERIES_COLORS[idx % SERIES_COLORS.length].solid;
              return (
                <div
                  key={`${item.key}-${idx}`}
                  className="compare-slot"
                  style={{ borderTop: `3px solid ${color}` }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color }}>
                      #{idx + 1} ·{' '}
                      {item.data.level === 'region'
                        ? isZh
                          ? '區域'
                          : 'Region'
                        : item.data.level === 'district'
                        ? isZh
                          ? '18區'
                          : 'District'
                        : isZh
                        ? '分區'
                        : 'Sub-District'}
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        className="btn btn-sm"
                        style={{ padding: '2px 6px', fontSize: 11 }}
                        onClick={() => onInspectOnMap(item.data)}
                      >
                        {isZh ? '地圖定位' : 'Locate'}
                      </button>
                      {items.length > 2 && (
                        <button
                          className="btn btn-sm"
                          style={{ padding: '2px 5px' }}
                          onClick={() => handleRemoveSlot(idx)}
                          aria-label="Remove slot"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  <select
                    className="slot-select"
                    value={item.key}
                    onChange={(e) => handleReplaceSlot(idx, e.target.value)}
                  >
                    <optgroup label={isZh ? '三大區域 (Regional)' : '3 Regions'}>
                      {regions.map((r) => (
                        <option key={`region:${r.id}`} value={`region:${r.id}`}>
                          {isZh ? `${r.name_zh} (${r.name_en})` : `${r.name_en} (${r.name_zh})`}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={isZh ? '十八區 (18 Districts)' : '18 Districts'}>
                      {districts.map((d) => (
                        <option key={`district:${d.id}`} value={`district:${d.id}`}>
                          {isZh ? `${d.name_zh} (${d.name_en})` : `${d.name_en} (${d.name_zh})`}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label={isZh ? '54 分區 / 社區 (Sub-Districts)' : '54 Sub-Districts (分區)'}>
                      {subdistricts.map((s) => (
                        <option key={`subdistrict:${s.id}`} value={`subdistrict:${s.id}`}>
                          {isZh ? `${s.name_zh} (${s.name_en})` : `${s.name_en} (${s.name_zh})`}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
              );
            })}

            {items.length < 4 && (
              <button
                className="compare-slot"
                onClick={handleAddSlot}
                style={{
                  justifyContent: 'center',
                  alignItems: 'center',
                  cursor: 'pointer',
                  borderStyle: 'dashed',
                  color: 'var(--accent-primary)',
                  fontWeight: 600,
                }}
              >
                <Plus size={18} />
                <span>{isZh ? '新增對比地區 / 分區' : 'Add Area to Compare'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Visual Charts */}
        <div className="charts-two-col">
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                {isZh ? '七維度綜合實力雷達圖 (標準化 0–100)' : '7-Axis Profile Radar (Normalized 0–100)'}
              </h3>
            </div>
            <div className="chart-box">
              <Radar
                data={radarData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  scales: {
                    r: {
                      min: 0,
                      max: 100,
                      ticks: { stepSize: 25, backdropColor: 'transparent', font: { size: 10 } },
                      pointLabels: { font: { size: 11.5 } },
                    },
                  },
                  plugins: { legend: { position: 'bottom' } },
                }}
              />
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                {isZh ? '單項指標橫向對比' : 'Direct Metric Comparison'}
              </h3>
              <select
                className="slot-select"
                style={{ width: 'auto', minWidth: 190 }}
                value={barMetric}
                onChange={(e) => setBarMetric(e.target.value)}
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {isZh ? m.label_zh : m.label_en}
                  </option>
                ))}
              </select>
            </div>
            <div className="chart-box">
              <Bar
                data={barData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    y: { beginAtZero: true, grid: { color: '#f1f5f9' } },
                    x: { grid: { display: false } },
                  },
                }}
              />
            </div>
          </div>
        </div>

        {/* 23-Row Detailed Comparison Matrix Table */}
        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              {isZh ? '23 項完整指標對比矩陣 (含與首選區差異 %)' : '23-Indicator Comparison Matrix (% Delta vs. Primary)'}
            </h3>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{isZh ? '指標' : 'Indicator'}</th>
                  {items.map((item, idx) => (
                    <th key={item.key} style={{ color: SERIES_COLORS[idx % SERIES_COLORS.length].solid }}>
                      {isZh ? item.data.name_zh : item.data.name_en}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {compareRows.map((row) => {
                  const vals = items.map((x) => x.data[row.key]);
                  const numericVals = vals.filter((v) => typeof v === 'number');
                  const maxVal = numericVals.length ? Math.max(...numericVals) : null;
                  const baseVal = typeof vals[0] === 'number' && vals[0] !== 0 ? vals[0] : null;

                  return (
                    <tr key={row.key}>
                      <td style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                        {isZh ? row.label_zh : row.label_en}
                      </td>
                      {items.map((item, idx) => {
                        const val = item.data[row.key];
                        const isLeader = typeof val === 'number' && val === maxVal && numericVals.length > 1;
                        let deltaStr = null;
                        if (idx > 0 && baseVal != null && typeof val === 'number') {
                          const pct = ((val - baseVal) / baseVal) * 100;
                          if (Math.abs(pct) >= 0.5) {
                            deltaStr = `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`;
                          }
                        }
                        return (
                          <td
                            key={item.key}
                            className={`num ${isLeader ? 'leader-cell' : ''}`}
                          >
                            {row.fmt(val)}
                            {deltaStr && (
                              <span className={deltaStr.startsWith('+') ? 'delta-pos' : 'delta-neg'}>
                                {deltaStr}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
