import {
  Check,
  ChevronRight,
  Footprints,
  GitCompareArrows,
  GraduationCap,
  Home,
  LocateFixed,
  MapPin,
  Plus,
  TrainFront,
  X,
} from 'lucide-react';
import { DISTRICT_BY_ID, REGION_BY_ID } from '../data/hkData';
import { AREA_GEO_HISTORY } from '../data/hkGeologyHistoryData';
import { MTR_STATION_LIST } from '../data/mtrData';
import { getAqhiBadgeStyle } from '../utils/metrics';

export default function InspectorDrawer({
  lang,
  entity,
  districts,
  subdistricts,
  compareIds,
  onToggleCompare,
  onSelectEntity,
  onSelectMtrStation,
  onSimulateLocation,
  onOpenRunningDrawer,
  onOpenSchoolsForArea,
  onOpenFinderView,
  onClose,
  onOpenCompareView,
}) {
  const isZh = lang === 'zh';
  if (!entity) return null;

  const compareKey = `${entity.level}:${entity.id}`;
  const isCompared = compareIds.includes(compareKey);
  const aqhiStyle = getAqhiBadgeStyle(entity.liveAqhi);

  const levelBadge =
    entity.level === 'region'
      ? isZh
        ? '三大區域 · Regional'
        : 'Region Level'
      : entity.level === 'district'
      ? isZh
        ? '十八區 · District'
        : '18-District Level'
      : isZh
      ? '分區社區 · Sub-District'
      : 'Sub-District (分區)';

  const parentRegion = entity.regionId ? REGION_BY_ID[entity.regionId] : null;
  const parentDistrict = entity.districtId ? DISTRICT_BY_ID[entity.districtId] : null;

  const childDistricts =
    entity.level === 'region'
      ? districts.filter((d) => d.regionId === entity.id)
      : [];
  const childSubs =
    entity.level === 'district'
      ? subdistricts.filter((s) => s.districtId === entity.id)
      : [];

  // MTR Stations inside this district (or parent district for sub-district)
  const targetDistId =
    entity.level === 'district'
      ? entity.id
      : entity.level === 'subdistrict'
      ? entity.districtId
      : null;
  const districtMtrStations = targetDistId
    ? MTR_STATION_LIST.filter((s) => s.districtId === targetDistId)
    : [];

  const getRank = (field) => {
    if (entity.level !== 'district' || entity[field] == null) return null;
    const sorted = [...districts]
      .filter((d) => d[field] != null)
      .sort((a, b) => b[field] - a[field]);
    const idx = sorted.findIndex((d) => d.id === entity.id);
    return idx >= 0 ? `#${idx + 1}/18` : null;
  };

  const ageBands =
    entity.age0_14Pct != null
      ? [
          { label: '0–14', val: entity.age0_14Pct, color: '#38bdf8' },
          { label: '15–24', val: entity.age15_24Pct, color: '#34d399' },
          { label: '25–44', val: entity.age25_44Pct, color: '#0b5cab' },
          { label: '45–64', val: entity.age45_64Pct, color: '#d97706' },
          { label: '65+', val: entity.age65PlusPct, color: '#dc2626' },
        ]
      : [];

  return (
    <aside className="inspector" aria-label="Area Inspector">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span>
            {levelBadge}
            {parentRegion ? ` · ${isZh ? parentRegion.short_zh : parentRegion.short_en}` : ''}
            {parentDistrict ? ` › ${isZh ? parentDistrict.name_zh : parentDistrict.name_en}` : ''}
          </span>
          <button
            className="btn btn-sm"
            onClick={onClose}
            style={{ padding: '2px 5px' }}
            aria-label="Close inspector"
          >
            <X size={14} />
          </button>
        </div>

        <div className="inspector-title-row">
          <div>
            <h2 className="inspector-title">
              {isZh ? entity.name_zh : entity.name_en}
            </h2>
            <div className="inspector-subtitle">
              {isZh ? entity.name_en : entity.name_zh}
              {entity.tag_zh || entity.tag_en
                ? ` — ${isZh ? entity.tag_zh : entity.tag_en}`
                : ''}
            </div>
          </div>
        </div>

        <div className="inspector-actions">
          <button
            id="btn-inspector-compare"
            className={`btn btn-sm ${isCompared ? 'btn-active' : 'btn-primary'}`}
            onClick={() => onToggleCompare(compareKey)}
            style={{ flex: 1, justifyContent: 'center' }}
          >
            {isCompared ? <Check size={14} /> : <Plus size={14} />}
            <span>
              {isCompared
                ? isZh
                  ? '已加入對比'
                  : 'Added to Compare'
                : isZh
                ? '加入多區對比'
                : 'Add to Compare'}
            </span>
          </button>
          <button
            className="btn btn-sm"
            onClick={onOpenCompareView}
            title={isZh ? '前往對比分析頁' : 'Open Comparison View'}
          >
            <GitCompareArrows size={14} />
            <span>{isZh ? '對比頁' : 'Compare'}</span>
          </button>
        </div>

        {/* Cross-Module Quick Connections (區域互聯互通快捷鍵) */}
        <div className="connect-grid" style={{ marginTop: 8 }}>
          {entity.center && onSimulateLocation && (
            <button
              type="button"
              className="connect-pill"
              onClick={() => onSimulateLocation(entity.center[0], entity.center[1])}
            >
              <LocateFixed size={12} color="#2563eb" />
              <span>{isZh ? '本區周邊配套' : 'Nearby Hub'}</span>
            </button>
          )}
          {onOpenSchoolsForArea && (
            <button
              type="button"
              className="connect-pill"
              onClick={() => onOpenSchoolsForArea(entity)}
            >
              <GraduationCap size={12} color="#1d4ed8" />
              <span>{isZh ? '本區學校校網' : 'Area Schools'}</span>
            </button>
          )}
          {onOpenRunningDrawer && (
            <button
              type="button"
              className="connect-pill"
              onClick={onOpenRunningDrawer}
            >
              <Footprints size={12} color="#ea580c" />
              <span>{isZh ? '跑步與行山徑' : 'Run & Hike'}</span>
            </button>
          )}
          {onOpenFinderView && (
            <button
              type="button"
              className="connect-pill"
              onClick={onOpenFinderView}
            >
              <Home size={12} color="#0d9468" />
              <span>{isZh ? '買樓按揭計算' : 'Buy/Rent Calc'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="inspector-body">
        {entity.description_zh && (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {isZh ? entity.description_zh : entity.description_en}
          </p>
        )}

        {(() => {
          const prof = AREA_GEO_HISTORY[entity.id] || (entity.districtId ? AREA_GEO_HISTORY[entity.districtId] : null);
          if (!prof) return null;
          return (
            <div
              className="stat-card"
              style={{
                background: 'linear-gradient(135deg, #fffbeb 0%, #f8fafc 100%)',
                borderColor: '#fde68a',
                display: 'flex',
                flexDirection: 'column',
                gap: 5,
              }}
            >
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#92400e' }}>
                {isZh ? '地區簡介 · 地質與歷史' : 'Area Overview, Geology & History'}
              </div>
              <div style={{ fontSize: 11.2, color: '#334155', lineHeight: 1.48 }}>
                <strong>{isZh ? '簡介：' : 'Overview: '}</strong>
                {isZh ? prof.overviewZh : (prof.overviewEn || prof.overviewZh)}
              </div>
              <div style={{ fontSize: 11.2, color: '#92400e', lineHeight: 1.48 }}>
                <strong>{isZh ? '地質：' : 'Geology: '}</strong>
                {isZh ? prof.geologyZh : (prof.geologyEn || prof.geologyZh)}
              </div>
              <div style={{ fontSize: 11.2, color: '#3730a3', lineHeight: 1.48 }}>
                <strong>{isZh ? '歷史：' : 'History: '}</strong>
                {isZh ? prof.historyZh : (prof.historyEn || prof.historyZh)}
              </div>
            </div>
          );
        })()}

        {/* Real-Time Live Snapshot */}
        <div>
          <div className="section-title">
            <span>{isZh ? '實時環境、醫療與泊車數據' : 'Real-Time Live Feed'}</span>
            <span className="live-tag">{isZh ? '官方實時' : 'LIVE'}</span>
          </div>
          <div className="stat-grid">
            <div className="live-card">
              <div className="live-card-label">{isZh ? '實時氣溫 / 雨量' : 'Temp / Rain'}</div>
              <div className="live-card-value num">
                {entity.liveTemp != null ? `${entity.liveTemp}°C` : '—'}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {isZh ? '雨量' : 'Rain'}: {entity.liveRainfall ?? 0} mm
              </div>
            </div>
            <div className="live-card">
              <div className="live-card-label">{isZh ? '空氣質素 AQHI' : 'Air Quality AQHI'}</div>
              <div className="live-card-value num">
                {entity.liveAqhi != null ? entity.liveAqhi : '—'}
              </div>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: aqhiStyle.color }}>
                {isZh ? aqhiStyle.label_zh : aqhiStyle.label_en}
              </div>
            </div>
            <div className="live-card">
              <div className="live-card-label">{isZh ? '急症室輪候' : 'A&E Median Wait'}</div>
              <div className="live-card-value num">
                {entity.liveAedWaitHrs != null ? `${entity.liveAedWaitHrs}h` : '—'}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {isZh ? '醫管局公立醫院' : 'Hospital Authority'}
              </div>
            </div>
            <div className="live-card">
              <div className="live-card-label">{isZh ? '實時空置車位' : 'Vacant Parking'}</div>
              <div className="live-card-value num">
                {entity.liveParkingSpaces != null
                  ? entity.liveParkingSpaces.toLocaleString()
                  : '—'}
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                {entity.carparkCount
                  ? `${entity.carparkCount} ${isZh ? '個停車場' : 'carparks'}`
                  : isZh
                  ? '運輸署實時'
                  : 'Transport Dept'}
              </div>
            </div>
          </div>
        </div>

        {/* District MTR Stations Quick Live ETA Chips */}
        {districtMtrStations.length > 0 && (
          <div>
            <div className="section-title">
              <span>
                {isZh
                  ? `區內港鐵站實時到站 (${districtMtrStations.length} 站)`
                  : `District MTR Live Arrivals (${districtMtrStations.length})`}
              </span>
              <TrainFront size={13} color="var(--accent-primary)" />
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {districtMtrStations.map((st) => (
                <button
                  key={st.code}
                  className="pill-btn"
                  onClick={() => onSelectMtrStation(st.code)}
                  title={isZh ? '點擊查看實時列車到站時間' : 'Click for live next train'}
                >
                  <span
                    className="region-swatch"
                    style={{ background: st.lines[0]?.color || '#0b5cab' }}
                  />
                  <span>{isZh ? st.name_zh : st.name_en}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gender & 5-Band Age Distribution */}
        {entity.malePct != null && (
          <div className="stat-card">
            <div className="section-title" style={{ marginBottom: 6 }}>
              <span>{isZh ? '性別分佈與年齡組別' : 'Gender & Age-Group Breakdown'}</span>
              <span className="num">
                {isZh ? '性別比' : 'Sex Ratio'}: {entity.sexRatio}
              </span>
            </div>

            {/* Gender Split Bar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, marginBottom: 4 }}>
              <span style={{ color: '#0b5cab', fontWeight: 600 }}>
                {isZh ? '男性' : 'Male'} {entity.malePct}%
              </span>
              <span style={{ color: '#be185d', fontWeight: 600 }}>
                {isZh ? '女性' : 'Female'} {entity.femalePct}%
              </span>
            </div>
            <div className="stacked-bar" style={{ height: 9, margin: '0 0 12px' }}>
              <div style={{ width: `${entity.malePct}%`, background: '#0b5cab' }} />
              <div style={{ width: `${entity.femalePct}%`, background: '#ec4899' }} />
            </div>

            {/* 5 Age Bands Horizontal Bars */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {ageBands.map((b) => (
                <div
                  key={b.label}
                  style={{ display: 'grid', gridTemplateColumns: '46px 1fr 42px', alignItems: 'center', gap: 8, fontSize: 11.5 }}
                >
                  <span className="num" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {b.label}
                  </span>
                  <div style={{ height: 8, background: 'var(--bg-subtle)', borderRadius: 4, overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${Math.min(100, (b.val / 36) * 100)}%`,
                        height: '100%',
                        background: b.color,
                        borderRadius: 4,
                      }}
                    />
                  </div>
                  <span className="num" style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                    {b.val}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Demographics & Society */}
        <div>
          <div className="section-title">
            <span>{isZh ? '人口、住戶與教育結構' : 'Demographics & Education'}</span>
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">{isZh ? '總人口' : 'Population'}</div>
              <div className="stat-card-val num">
                {entity.population?.toLocaleString()}
              </div>
              <div className="stat-card-meta num">
                {getRank('population') || (entity.areaKm2 ? `${entity.areaKm2} km²` : '')}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">{isZh ? '人口密度' : 'Density'}</div>
              <div className="stat-card-val num">
                {entity.density?.toLocaleString()}/km²
              </div>
              <div className="stat-card-meta num">{getRank('density') || ''}</div>
            </div>
            {entity.households != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '家庭住戶數' : 'Households'}</div>
                <div className="stat-card-val num">
                  {entity.households.toLocaleString()}
                </div>
                <div className="stat-card-meta num">
                  {isZh ? '每戶平均' : 'Avg size'}: {entity.avgHouseholdSize}
                </div>
              </div>
            )}
            {entity.medianAge != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '年齡中位數' : 'Median Age'}</div>
                <div className="stat-card-val num">{entity.medianAge} {isZh ? '歲' : 'yrs'}</div>
                <div className="stat-card-meta num">
                  {isZh ? '大學學歷' : 'Degree'}: {entity.degreePct}%
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Economy & Property Market */}
        <div>
          <div className="section-title">
            <span>{isZh ? '經濟入息與樓市指標' : 'Economy & Property Market'}</span>
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">{isZh ? '家庭月入中位數' : 'Household Income'}</div>
              <div className="stat-card-val num">
                HK${entity.medianIncome?.toLocaleString()}
              </div>
              <div className="stat-card-meta num">
                {entity.individualIncome
                  ? `${isZh ? '個人' : 'Indiv'}: HK$${entity.individualIncome.toLocaleString()}`
                  : getRank('medianIncome') || ''}
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">{isZh ? '平均住宅呎價' : 'Avg Price / ft²'}</div>
              <div className="stat-card-val num">
                HK${entity.propertyPriceSqft?.toLocaleString()}
              </div>
              <div className="stat-card-meta num">
                {isZh ? '呎租' : 'Rent'}: HK${entity.medianRentSqft} · {entity.rentalYieldPct}%
              </div>
            </div>
            {entity.schoolNet && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '小學校網 / 學校' : 'School Net'}</div>
                <div className="stat-card-val num">
                  {isZh ? `${entity.schoolNet} 網` : `Net ${entity.schoolNet}`}
                </div>
                <div className="stat-card-meta">
                  {entity.schoolsCount ? `${entity.schoolsCount} ${isZh ? '間中小學' : 'schools'}` : ''}
                </div>
              </div>
            )}
            {entity.crimeRatePer100k != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '罪案率 / 商業活力' : 'Crime / Commercial'}</div>
                <div className="stat-card-val num">
                  {entity.crimeRatePer100k.toLocaleString()}
                </div>
                <div className="stat-card-meta num">
                  {isZh ? '商業活力' : 'Comm.'}: {entity.commercialIndex}/100
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Housing Mix Breakdown */}
        {entity.privateHousingPct != null && (
          <div>
            <div className="section-title">
              <span>{isZh ? '房屋類型分佈' : 'Housing Tenure Mix'}</span>
              <span className="num">
                {isZh ? '自置居所' : 'Owned'}: {entity.homeOwnershipPct}%
              </span>
            </div>
            <div className="stacked-bar">
              <div style={{ width: `${entity.privateHousingPct}%`, background: '#0b5cab' }} />
              <div style={{ width: `${entity.hosPct}%`, background: '#0d9468' }} />
              <div style={{ width: `${entity.publicHousingPct}%`, background: '#d97706' }} />
            </div>
            <div className="bar-legend">
              <span className="bar-legend-item">
                <span className="bar-dot" style={{ background: '#0b5cab' }} />
                {isZh ? '私樓' : 'Private'} {entity.privateHousingPct}%
              </span>
              <span className="bar-legend-item">
                <span className="bar-dot" style={{ background: '#0d9468' }} />
                {isZh ? '居屋' : 'HOS'} {entity.hosPct}%
              </span>
              <span className="bar-legend-item">
                <span className="bar-dot" style={{ background: '#d97706' }} />
                {isZh ? '公屋' : 'Public'} {entity.publicHousingPct}%
              </span>
            </div>
          </div>
        )}

        {/* Drill-Down: Sub-Districts (分區) inside District */}
        {childSubs.length > 0 && (
          <div>
            <div className="section-title">
              <span>
                {isZh
                  ? `轄下分區 / 社區 (${childSubs.length})`
                  : `Sub-Districts / 分區 (${childSubs.length})`}
              </span>
              <MapPin size={13} />
            </div>
            <div className="child-list">
              {childSubs.map((sub) => (
                <button
                  key={sub.id}
                  className="child-row"
                  onClick={() => onSelectEntity(sub)}
                >
                  <div>
                    <div className="child-name">
                      {isZh ? sub.name_zh : sub.name_en}
                    </div>
                    <div className="child-sub">
                      {isZh ? sub.tag_zh : sub.tag_en} · HK$
                      {sub.propertyPriceSqft.toLocaleString()}/ft² ·{' '}
                      {isZh ? `${sub.schoolNet}校網` : `Net ${sub.schoolNet}`}
                    </div>
                  </div>
                  <ChevronRight size={15} color="var(--text-muted)" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Drill-Down: Districts inside Region */}
        {childDistricts.length > 0 && (
          <div>
            <div className="section-title">
              <span>
                {isZh
                  ? `轄下行政區 (${childDistricts.length})`
                  : `Constituent Districts (${childDistricts.length})`}
              </span>
            </div>
            <div className="child-list">
              {childDistricts.map((d) => (
                <button
                  key={d.id}
                  className="child-row"
                  onClick={() => onSelectEntity(d)}
                >
                  <div>
                    <div className="child-name">
                      {isZh ? d.name_zh : d.name_en}
                    </div>
                    <div className="child-sub num">
                      {d.population.toLocaleString()} · HK$
                      {d.medianIncome.toLocaleString()}/mo
                    </div>
                  </div>
                  <ChevronRight size={15} color="var(--text-muted)" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Nearby Public Hospitals Live A&E */}
        {entity.hospitals?.length > 0 && (
          <div>
            <div className="section-title">
              <span>{isZh ? '區內公立醫院急症室實時輪候' : 'District Public Hospital A&E'}</span>
            </div>
            <div className="child-list">
              {entity.hospitals.map((h) => (
                <div
                  key={h.apiName}
                  className="stat-card"
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {isZh ? h.name_zh : h.apiName}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                      {isZh ? '次緊急/非緊急中位數' : 'T4/5 Median Wait'}
                    </div>
                  </div>
                  <strong className="num" style={{ color: '#b91c1c', fontSize: 13 }}>
                    {h.t45p50 || '—'}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
