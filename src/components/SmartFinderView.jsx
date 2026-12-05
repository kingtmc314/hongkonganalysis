import { useMemo, useState } from 'react';
import { GitCompareArrows, MapPin, Sliders, Sparkles } from 'lucide-react';
import { REGION_BY_ID } from '../data/hkData';

export default function SmartFinderView({
  lang,
  districts,
  onInspectOnMap,
  onCompareTop,
}) {
  const isZh = lang === 'zh';

  const [weights, setWeights] = useState({
    affordability: 70,
    transit: 85,
    green: 60,
    income: 55,
    schools: 65,
    safety: 75,
  });

  const presets = [
    {
      id: 'family',
      zh: '👨‍👩‍👧 家庭育兒 / 名校網',
      en: 'Family & Schools',
      w: { affordability: 55, transit: 75, green: 75, income: 60, schools: 100, safety: 90 },
    },
    {
      id: 'commuter',
      zh: '🚇 上班族 / 交通商業核心',
      en: 'Urban Commuter',
      w: { affordability: 40, transit: 100, green: 30, income: 85, schools: 35, safety: 60 },
    },
    {
      id: 'value',
      zh: '💰 高性價比 / 上車首選',
      en: 'Best Value / First Home',
      w: { affordability: 100, transit: 75, green: 65, income: 40, schools: 50, safety: 70 },
    },
    {
      id: 'nature',
      zh: '🌿 慢活綠化 / 低密度海景',
      en: 'Nature & Low Density',
      w: { affordability: 65, transit: 50, green: 100, income: 65, schools: 45, safety: 95 },
    },
  ];

  const ranked = useMemo(() => {
    const norm = (val, min, max, invert = false) => {
      if (max <= min) return 0.5;
      const r = Math.max(0, Math.min(1, (val - min) / (max - min)));
      return invert ? 1 - r : r;
    };

    const prices = districts.map((d) => d.propertyPriceSqft);
    const incomes = districts.map((d) => d.medianIncome);
    const schools = districts.map((d) => d.schoolsCount);
    const crimes = districts.map((d) => d.crimeRatePer100k);

    const minP = Math.min(...prices), maxP = Math.max(...prices);
    const minI = Math.min(...incomes), maxI = Math.max(...incomes);
    const minS = Math.min(...schools), maxS = Math.max(...schools);
    const minC = Math.min(...crimes), maxC = Math.max(...crimes);

    const totalW =
      weights.affordability +
        weights.transit +
        weights.green +
        weights.income +
        weights.schools +
        weights.safety || 1;

    return districts
      .map((d) => {
        const score =
          (norm(d.propertyPriceSqft, minP, maxP, true) * weights.affordability +
            (d.transitScore / 100) * weights.transit +
            (d.greenSpacePct / 90) * weights.green +
            norm(d.medianIncome, minI, maxI) * weights.income +
            norm(d.schoolsCount, minS, maxS) * weights.schools +
            norm(d.crimeRatePer100k, minC, maxC, true) * weights.safety) /
          totalW;
        return {
          ...d,
          matchScore: Math.round(score * 100),
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [districts, weights]);

  const sliders = [
    { key: 'affordability', zh: '樓價親民度 (低呎價優先)', en: 'Affordability (Lower Price/ft²)' },
    { key: 'transit', zh: '港鐵及交通便利度', en: 'MTR & Transit Connectivity' },
    { key: 'green', zh: '綠化與郊野環境', en: 'Green Space & Nature' },
    { key: 'income', zh: '社區消費與入息水平', en: 'Household Income Level' },
    { key: 'schools', zh: '學校數目與教育配套', en: 'Schools & Education' },
    { key: 'safety', zh: '低罪案率 / 治安環境', en: 'Low Crime / Safety' },
  ];

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="var(--accent-primary)" />
              <span>
                {isZh ? '智能選區配對推薦器 (Smart District Finder)' : 'Smart Hong Kong District Finder'}
              </span>
            </h2>
            <p className="page-desc">
              {isZh
                ? '拉動下方權重滑桿或揀選生活場景，即時以全港 18 區真實數據為你配對最合適嘅居住／投資區域！'
                : 'Adjust your lifestyle priorities or pick a preset to rank Hong Kong’s 18 districts in real time.'}
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => onCompareTop(ranked.slice(0, 4).map((d) => `district:${d.id}`))}
          >
            <GitCompareArrows size={15} />
            <span>{isZh ? '一鍵對比前 4 名推薦區' : 'Compare Top 4 Matches'}</span>
          </button>
        </div>

        {/* Presets + Weight Sliders */}
        <div className="panel">
          <div className="panel-header">
            <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sliders size={15} />
              <span>{isZh ? '揀選生活模式或自訂權重' : 'Lifestyle Presets & Custom Weights'}</span>
            </h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {presets.map((p) => (
                <button
                  key={p.id}
                  className="pill-btn"
                  onClick={() => setWeights(p.w)}
                >
                  {isZh ? p.zh : p.en}
                </button>
              ))}
            </div>
          </div>

          <div className="compare-slots">
            {sliders.map((s) => (
              <div key={s.key} className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
                  <span style={{ fontWeight: 600 }}>{isZh ? s.zh : s.en}</span>
                  <strong className="num" style={{ color: 'var(--accent-primary)' }}>
                    {weights[s.key]}%
                  </strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={weights[s.key]}
                  onChange={(e) =>
                    setWeights((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))
                  }
                  style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Top 6 Recommendations Cards */}
        <div className="compare-slots" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))' }}>
          {ranked.slice(0, 6).map((d, idx) => {
            const reg = REGION_BY_ID[d.regionId];
            return (
              <div
                key={d.id}
                className="panel"
                style={{
                  borderTop: `3px solid ${idx === 0 ? '#0b5cab' : reg?.color || '#64748b'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)' }}>
                      #{idx + 1} · {isZh ? reg?.short_zh : reg?.short_en} ·{' '}
                      {isZh ? `${d.schoolNet}校網` : `Net ${d.schoolNet}`}
                    </div>
                    <div style={{ fontSize: 17, fontWeight: 700 }}>
                      {isZh ? d.name_zh : d.name_en}
                    </div>
                  </div>
                  <div
                    className="num"
                    style={{
                      background: idx === 0 ? '#0b5cab' : 'var(--bg-active)',
                      color: idx === 0 ? '#ffffff' : 'var(--accent-primary)',
                      padding: '4px 10px',
                      borderRadius: 8,
                      fontWeight: 700,
                      fontSize: 15,
                    }}
                  >
                    {d.matchScore}%
                  </div>
                </div>

                <div className="stat-grid">
                  <div>
                    <div className="stat-card-label">{isZh ? '平均呎價 / 回報' : 'Price / Yield'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                      HK${d.propertyPriceSqft.toLocaleString()} · {d.rentalYieldPct}%
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '交通 / 港鐵站' : 'Transit / MTR'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {d.transitScore}/100 · {d.mtrStations} {isZh ? '站' : 'stns'}
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '綠化 / 罪案率' : 'Green / Crime'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {d.greenSpacePct}% · {d.crimeRatePer100k}
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '年齡中位 / 性別比' : 'Med Age / Sex Ratio'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {d.medianAge}歲 · {d.sexRatio}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, marginTop: 2 }}>
                  <button
                    className="btn btn-sm btn-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => onInspectOnMap(d)}
                  >
                    <MapPin size={13} />
                    <span>{isZh ? '地圖詳細查看' : 'Explore on Map'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
