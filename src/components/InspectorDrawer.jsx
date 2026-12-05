import { Check, ChevronRight, GitCompareArrows, MapPin, Plus, X } from 'lucide-react';
import { DISTRICT_BY_ID, REGION_BY_ID } from '../data/hkData';
import { getAqhiBadgeStyle } from '../utils/metrics';

export default function InspectorDrawer({
  lang,
  entity,
  districts,
  subdistricts,
  compareIds,
  onToggleCompare,
  onSelectEntity,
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

  const getRank = (field) => {
    if (entity.level !== 'district' || entity[field] == null) return null;
    const sorted = [...districts]
      .filter((d) => d[field] != null)
      .sort((a, b) => b[field] - a[field]);
    const idx = sorted.findIndex((d) => d.id === entity.id);
    return idx >= 0 ? `#${idx + 1}/18` : null;
  };

  return (
    <aside className="inspector" aria-label="Area Inspector">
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
      </div>

      <div className="inspector-body">
        {entity.description_zh && (
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {isZh ? entity.description_zh : entity.description_en}
          </p>
        )}

        {/* Real-Time Live Snapshot (4 Official Sources) */}
        <div>
          <div className="section-title">
            <span>{isZh ? '實時環境、醫療與泊車數據' : 'Real-Time Live Feed (4 Gov APIs)'}</span>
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
                <div className="stat-card-label">
                  {isZh ? '年齡中位數 / 65+' : 'Median Age / 65+'}
                </div>
                <div className="stat-card-val num">{entity.medianAge}</div>
                <div className="stat-card-meta num">
                  65+: {entity.elderlyPct}% · &lt;15: {entity.youthPct}%
                </div>
              </div>
            )}
            {entity.degreePct != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '專上 / 大學學歷' : 'Degree Rate'}</div>
                <div className="stat-card-val num">{entity.degreePct}%</div>
                <div className="stat-card-meta num">{getRank('degreePct') || ''}</div>
              </div>
            )}
            {entity.labourForcePct != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '勞動人口參與率' : 'Labour Force'}</div>
                <div className="stat-card-val num">{entity.labourForcePct}%</div>
                <div className="stat-card-meta">
                  {isZh ? '就業活躍度' : 'Participation'}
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
                {isZh ? '平均呎租' : 'Rent'}: HK${entity.medianRentSqft}/ft²
              </div>
            </div>
            {entity.rentalYieldPct != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '住宅租金回報率' : 'Rental Yield'}</div>
                <div className="stat-card-val num">{entity.rentalYieldPct}%</div>
                <div className="stat-card-meta num">{getRank('rentalYieldPct') || ''}</div>
              </div>
            )}
            {entity.priceToIncomeRatio != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '樓價入息比率' : 'Price-to-Income'}</div>
                <div className="stat-card-val num">{entity.priceToIncomeRatio}x</div>
                <div className="stat-card-meta">
                  {isZh ? '500呎單位 ÷ 年入息' : '500ft² ÷ annual inc.'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Urban, Transit, Education & Safety */}
        <div>
          <div className="section-title">
            <span>{isZh ? '交通、商業、校網與社區配套' : 'Transit, Commercial, Schools & Safety'}</span>
          </div>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-card-label">{isZh ? '交通便利指數' : 'Transit Score'}</div>
              <div className="stat-card-val num">{entity.transitScore}/100</div>
              <div className="stat-card-meta">
                {entity.keyMtr
                  ? entity.keyMtr
                  : entity.mtrStations != null
                  ? `${entity.mtrStations} ${isZh ? '個港鐵站' : 'MTR stations'}`
                  : ''}
              </div>
            </div>
            {entity.commercialIndex != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '商業零售活力' : 'Commercial Index'}</div>
                <div className="stat-card-val num">{entity.commercialIndex}/100</div>
                <div className="stat-card-meta num">{getRank('commercialIndex') || ''}</div>
              </div>
            )}
            {entity.schoolNet && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '小學校網 / 學校' : 'School Net / Schools'}</div>
                <div className="stat-card-val num">
                  {isZh ? `${entity.schoolNet} 網` : `Net ${entity.schoolNet}`}
                </div>
                <div className="stat-card-meta">
                  {entity.schoolsCount
                    ? `${entity.schoolsCount} ${isZh ? '間中小學' : 'schools'}`
                    : isZh
                    ? '教育局官方校網'
                    : 'EDB Primary Net'}
                </div>
              </div>
            )}
            {entity.crimeRatePer100k != null && (
              <div className="stat-card">
                <div className="stat-card-label">{isZh ? '罪案率 (每10萬人)' : 'Crime / 100k'}</div>
                <div className="stat-card-val num">
                  {entity.crimeRatePer100k.toLocaleString()}
                </div>
                <div className="stat-card-meta">
                  {entity.communityFacilities
                    ? `${entity.communityFacilities} ${isZh ? '項康文設施' : 'LCSD facilities'}`
                    : ''}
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
