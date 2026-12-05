import { useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  Legend,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Scatter } from 'react-chartjs-2';
import { ArrowUpDown, CloudSun, MapPin } from 'lucide-react';
import { REGION_BY_ID } from '../data/hkData';
import { METRICS, getAqhiBadgeStyle } from '../utils/metrics';

ChartJS.register(LinearScale, PointElement, Tooltip, Legend);

export default function AnalyticsView({
  lang,
  regions,
  districts,
  subdistricts,
  liveData,
  onInspectOnMap,
  onAddToCompare,
}) {
  const isZh = lang === 'zh';
  const [tableLevel, setTableLevel] = useState('district');
  const [sortKey, setSortKey] = useState('medianIncome');
  const [sortDir, setSortDir] = useState('desc');
  const [xMetric, setXMetric] = useState('medianIncome');
  const [yMetric, setYMetric] = useState('propertyPriceSqft');

  const activeRows = useMemo(() => {
    const src =
      tableLevel === 'region'
        ? regions
        : tableLevel === 'subdistrict'
        ? subdistricts
        : districts;
    return [...src].sort((a, b) => {
      const av = a[sortKey] ?? -Infinity;
      const bv = b[sortKey] ?? -Infinity;
      return sortDir === 'desc' ? bv - av : av - bv;
    });
  }, [tableLevel, regions, districts, subdistricts, sortKey, sortDir]);

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const scatterData = useMemo(() => {
    return {
      datasets: regions.map((reg) => ({
        label: isZh ? reg.name_zh : reg.name_en,
        backgroundColor: reg.color,
        pointRadius: 7,
        pointHoverRadius: 10,
        data: districts
          .filter((d) => d.regionId === reg.id)
          .map((d) => ({
            x: d[xMetric] ?? 0,
            y: d[yMetric] ?? 0,
            district: d,
          })),
      })),
    };
  }, [regions, districts, xMetric, yMetric, isZh]);

  const xDef = METRICS.find((m) => m.key === xMetric) || METRICS[10];
  const yDef = METRICS.find((m) => m.key === yMetric) || METRICS[11];

  const flw = isZh ? liveData?.localForecast?.zh : liveData?.localForecast?.en;

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h2 className="page-title">
              {isZh
                ? '全港統計排名、關聯分析與 4 大官方實時監察'
                : 'Territory Analytics, Rankings & 4 Official Live Feeds'}
            </h2>
            <p className="page-desc">
              {isZh
                ? '結合香港天文台、環保署、醫管局及運輸署實時開放數據，全面分析區域與 54 分區指標。'
                : 'Live HKO weather bulletins & forecasts, EPD AQHI, Hospital Authority A&E boards, Transport Dept parking vacancies, and full rankings.'}
            </p>
          </div>
        </div>

        {/* Live HKO Bilingual Weather Bulletin */}
        {flw && (flw.generalSituation || flw.forecastDesc) && (
          <div className="panel" style={{ background: 'var(--bg-subtle)' }}>
            <div className="panel-header" style={{ marginBottom: 8 }}>
              <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <CloudSun size={16} color="var(--accent-primary)" />
                <span>
                  {isZh ? '香港天文台實時本港天氣概況' : 'HKO Live Local Weather Bulletin'}
                </span>
              </h3>
              <span className="live-tag">HKO Live</span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
              {flw.generalSituation} {flw.forecastDesc} {flw.outlook}
            </p>
          </div>
        )}

        {/* 3 Regions Executive Summary Strip */}
        <div className="compare-slots">
          {regions.map((r) => {
            const aqhiStyle = getAqhiBadgeStyle(r.liveAqhi);
            return (
              <div
                key={r.id}
                className="panel"
                style={{ borderTop: `3px solid ${r.color}` }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>
                      {isZh ? r.name_zh : r.name_en}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {r.districtCount} {isZh ? '個行政區' : 'Districts'} · {r.areaKm2} km² ·{' '}
                      {r.schoolsCount} {isZh ? '間學校' : 'schools'}
                    </div>
                  </div>
                  <button
                    className="btn btn-sm"
                    onClick={() => onInspectOnMap(r)}
                  >
                    <MapPin size={13} />
                    <span>{isZh ? '地圖' : 'Map'}</span>
                  </button>
                </div>
                <div className="stat-grid">
                  <div>
                    <div className="stat-card-label">{isZh ? '人口 / 住戶' : 'Pop / Households'}</div>
                    <div className="num" style={{ fontWeight: 700 }}>
                      {(r.population / 1_000_000).toFixed(2)}M · {(r.households / 1000).toFixed(0)}k
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '家庭入息 / 呎價' : 'Income / Price'}</div>
                    <div className="num" style={{ fontWeight: 700 }}>
                      ${(r.medianIncome / 1000).toFixed(1)}k · ${(r.propertyPriceSqft / 1000).toFixed(1)}k
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '租金回報 / 樓價比' : 'Yield / P-I Ratio'}</div>
                    <div className="num" style={{ fontWeight: 700 }}>
                      {r.rentalYieldPct}% · {r.priceToIncomeRatio}x
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '氣溫 / AQHI / 車位' : 'Temp / AQHI / Park'}</div>
                    <div className="num" style={{ fontWeight: 700 }}>
                      {r.liveTemp ?? '—'}° ·{' '}
                      <span style={{ color: aqhiStyle.color }}>{r.liveAqhi ?? '—'}</span> ·{' '}
                      {r.liveParkingSpaces != null ? r.liveParkingSpaces.toLocaleString() : '—'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Correlation Scatter Plot */}
        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              {isZh
                ? '十八區 19 項指標關聯散點圖 (點擊圓點跳轉至地圖)'
                : '18-District Correlation Scatter (Click dot to locate)'}
            </h3>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>X:</label>
              <select
                className="slot-select"
                style={{ width: 'auto' }}
                value={xMetric}
                onChange={(e) => setXMetric(e.target.value)}
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {isZh ? m.label_zh : m.label_en}
                  </option>
                ))}
              </select>
              <label style={{ fontSize: 12, color: 'var(--text-muted)' }}>Y:</label>
              <select
                className="slot-select"
                style={{ width: 'auto' }}
                value={yMetric}
                onChange={(e) => setYMetric(e.target.value)}
              >
                {METRICS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {isZh ? m.label_zh : m.label_en}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="chart-box" style={{ height: 320 }}>
            <Scatter
              data={scatterData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                onClick: (_, elements) => {
                  if (elements.length > 0) {
                    const { datasetIndex, index } = elements[0];
                    const pt = scatterData.datasets[datasetIndex].data[index];
                    if (pt?.district) onInspectOnMap(pt.district);
                  }
                },
                plugins: {
                  legend: { position: 'bottom' },
                  tooltip: {
                    callbacks: {
                      label: (ctx) => {
                        const d = ctx.raw.district;
                        return `${isZh ? d.name_zh : d.name_en}: ${xDef.format(ctx.raw.x)} | ${yDef.format(ctx.raw.y)}`;
                      },
                    },
                  },
                },
                scales: {
                  x: {
                    title: { display: true, text: isZh ? xDef.label_zh : xDef.label_en },
                    grid: { color: '#f1f5f9' },
                  },
                  y: {
                    title: { display: true, text: isZh ? yDef.label_zh : yDef.label_en },
                    grid: { color: '#f1f5f9' },
                  },
                },
              }}
            />
          </div>
        </div>

        {/* Live HKO 7-Day Weather Forecast */}
        {liveData?.forecast?.length > 0 && (
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                {isZh ? '香港天文台實時七天天氣預報 (HKO Live)' : 'HKO Live 7-Day Hong Kong Weather Forecast'}
              </h3>
              <span className="live-tag">HKO API</span>
            </div>
            <div className="forecast-grid">
              {liveData.forecast.map((day) => (
                <div key={day.date} className="forecast-card">
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
                    {day.date.slice(4, 6)}/{day.date.slice(6, 8)} · {day.week.slice(0, 3)}
                  </div>
                  <div className="num" style={{ fontSize: 16, fontWeight: 700, margin: '4px 0' }}>
                    {day.minTemp}° – {day.maxTemp}°C
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.35 }}>
                    {day.weather}
                  </div>
                  <div className="num" style={{ fontSize: 10.5, color: 'var(--accent-primary)', marginTop: 4 }}>
                    RH {day.minRh}–{day.maxRh}% · PSR {day.psr}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Hospital Authority A&E Wait Board */}
        {liveData?.hospitals?.length > 0 && (
          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">
                {isZh
                  ? '醫管局全港 18 間公立醫院急症室實時輪候時間'
                  : 'Hospital Authority Live Public A&E Waiting Times (18 Hospitals)'}
              </h3>
              <span className="live-tag">HA Open Data</span>
            </div>
            <div className="hospital-grid">
              {liveData.hospitals.map((h) => (
                <div key={h.apiName} className="hospital-card">
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {isZh ? h.name_zh : h.apiName}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {isZh ? '次緊急/非緊急 (中位數)' : 'T4/5 Median'}
                    </span>
                    <strong className="num" style={{ color: '#b91c1c' }}>
                      {h.t45p50 || '—'}
                    </strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5 }}>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {isZh ? '緊急 (中位數)' : 'Urgent T3'}
                    </span>
                    <span className="num">{h.t3p50 || '—'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Full Sortable Rankings Table */}
        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title">
              {isZh ? '全港完整數據排名表 (支援 3 層級切換與排序)' : 'Complete Sortable Rankings Table (3 Levels)'}
            </h3>
            <div className="segmented-control" style={{ width: 290 }}>
              <button
                className={`seg-btn ${tableLevel === 'region' ? 'active' : ''}`}
                onClick={() => setTableLevel('region')}
              >
                {isZh ? '3 區域' : 'Regions'}
              </button>
              <button
                className={`seg-btn ${tableLevel === 'district' ? 'active' : ''}`}
                onClick={() => setTableLevel('district')}
              >
                {isZh ? '18 區' : '18 Districts'}
              </button>
              <button
                className={`seg-btn ${tableLevel === 'subdistrict' ? 'active' : ''}`}
                onClick={() => setTableLevel('subdistrict')}
              >
                {isZh ? '54 分區' : '54 Sub-Dist'}
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>{isZh ? '地區名稱' : 'Area Name'}</th>
                  <th onClick={() => handleSort('population')}>
                    {isZh ? '人口' : 'Pop.'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('medianIncome')}>
                    {isZh ? '入息中位數' : 'Income'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('propertyPriceSqft')}>
                    {isZh ? '呎價' : 'Price/ft²'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('rentalYieldPct')}>
                    {isZh ? '回報率' : 'Yield'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('commercialIndex')}>
                    {isZh ? '商業活力' : 'Comm.'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('transitScore')}>
                    {isZh ? '交通' : 'Transit'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('liveParkingSpaces')}>
                    {isZh ? '實時車位' : 'Parking'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('liveTemp')}>
                    {isZh ? '氣溫' : 'Temp'} <ArrowUpDown size={11} />
                  </th>
                  <th onClick={() => handleSort('liveAqhi')}>
                    AQHI <ArrowUpDown size={11} />
                  </th>
                  <th>{isZh ? '操作' : 'Action'}</th>
                </tr>
              </thead>
              <tbody>
                {activeRows.map((row, idx) => {
                  const reg = row.regionId ? REGION_BY_ID[row.regionId] : null;
                  return (
                    <tr key={`${row.level}-${row.id}`}>
                      <td className="num" style={{ color: 'var(--text-muted)' }}>
                        {idx + 1}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {isZh ? row.name_zh : row.name_en}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {reg ? `${isZh ? reg.short_zh : reg.short_en} · ` : ''}
                          {row.schoolNet ? `${isZh ? '校網' : 'Net'} ${row.schoolNet}` : isZh ? row.name_en : row.name_zh}
                        </div>
                      </td>
                      <td className="num">{row.population?.toLocaleString()}</td>
                      <td className="num">HK${row.medianIncome?.toLocaleString()}</td>
                      <td className="num">HK${row.propertyPriceSqft?.toLocaleString()}</td>
                      <td className="num">
                        {row.rentalYieldPct != null ? `${row.rentalYieldPct}%` : '—'}
                      </td>
                      <td className="num">
                        {row.commercialIndex != null ? `${row.commercialIndex}` : '—'}
                      </td>
                      <td className="num">{row.transitScore}/100</td>
                      <td className="num">
                        {row.liveParkingSpaces != null
                          ? row.liveParkingSpaces.toLocaleString()
                          : '—'}
                      </td>
                      <td className="num">
                        {row.liveTemp != null ? `${row.liveTemp}°C` : '—'}
                      </td>
                      <td className="num">{row.liveAqhi ?? '—'}</td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            className="btn btn-sm"
                            onClick={() => onInspectOnMap(row)}
                          >
                            {isZh ? '地圖' : 'Map'}
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={() => onAddToCompare(`${row.level}:${row.id}`)}
                          >
                            {isZh ? '+對比' : '+Cmp'}
                          </button>
                        </div>
                      </td>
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
