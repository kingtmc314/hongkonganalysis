import { useMemo, useState } from 'react';
import { Calculator, GitCompareArrows, Home, MapPin, Sliders, Sparkles, TrainFront } from 'lucide-react';
import { REGION_BY_ID } from '../data/hkData';
import { haversineKm } from '../utils/metrics';

const WORK_HUBS = [
  { id: 'central', zh: '中環 / 金鐘', en: 'Central / Admiralty', lat: 22.2819, lng: 114.1582 },
  { id: 'tst', zh: '尖沙咀 / 西九', en: 'TST / West Kln', lat: 22.2988, lng: 114.1722 },
  { id: 'kt', zh: '九龍東 (觀塘/啟德)', en: 'Kowloon East (KT)', lat: 22.3122, lng: 114.2260 },
  { id: 'sp', zh: '沙田 / 科學園', en: 'Sha Tin / Science Park', lat: 22.4263, lng: 114.2114 },
  { id: 'airport', zh: '機場 / 東涌', en: 'Airport / Tung Chung', lat: 22.3080, lng: 113.9185 },
];

const ELITE_NETS = ['11', '12', '34', '41'];

function calcMonthlyMortgage(loanHKD, annualRatePct, years) {
  if (loanHKD <= 0) return 0;
  const r = annualRatePct / 100 / 12;
  const n = years * 12;
  if (r === 0) return loanHKD / n;
  return (loanHKD * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
}

export default function SmartFinderView({
  lang,
  districts,
  onInspectOnMap,
  onCompareTop,
}) {
  const isZh = lang === 'zh';

  // Buy / Rent Budget & Commute Calculator State
  const [finderMode, setFinderMode] = useState('calc'); // 'calc' | 'weights'
  const [dealType, setDealType] = useState('buy'); // 'buy' | 'rent'
  const [budgetM, setBudgetM] = useState(7.5); // Buy budget in HK$ Millions
  const [rentBudget, setRentBudget] = useState(20000); // Monthly rent HK$
  const [targetSqft, setTargetSqft] = useState(450);
  const [downPct, setDownPct] = useState(20);
  const [ratePct, setRatePct] = useState(3.625);
  const [workHubId, setWorkHubId] = useState('central');
  const [preferEliteNet, setPreferEliteNet] = useState(false);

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

  const workHub = WORK_HUBS.find((h) => h.id === workHubId) || WORK_HUBS[0];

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
        const estPrice = d.propertyPriceSqft * targetSqft;
        const estRent = Math.round((estPrice * (d.rentalYieldPct / 100)) / 12);
        const loanAmt = estPrice * (1 - downPct / 100);
        const monthlyPay = Math.round(calcMonthlyMortgage(loanAmt, ratePct, 30));
        const affordableSqft =
          dealType === 'buy'
            ? Math.round((budgetM * 1_000_000) / d.propertyPriceSqft)
            : Math.round(rentBudget / ((d.propertyPriceSqft * (d.rentalYieldPct / 100)) / 12));

        const distKm = d.center ? haversineKm(d.center, [workHub.lat, workHub.lng]) : 10;
        const commuteMins = Math.max(8, Math.round(7 + distKm * 2.3));
        const isEliteNet = ELITE_NETS.some((n) => String(d.schoolNet || '').includes(n));

        const withinBudget =
          dealType === 'buy'
            ? estPrice <= budgetM * 1_000_000 * 1.05
            : estRent <= rentBudget * 1.05;

        let calcScore = 50;
        // Budget fit (45 pts)
        const budgetRatio =
          dealType === 'buy'
            ? (budgetM * 1_000_000) / Math.max(1, estPrice)
            : rentBudget / Math.max(1, estRent);
        calcScore += Math.min(35, Math.max(-25, (budgetRatio - 0.85) * 45));
        // Commute speed (25 pts)
        calcScore += Math.max(0, 25 - commuteMins * 0.45);
        // Transit + green + safety (15 pts)
        calcScore += (d.transitScore / 100) * 10 + (d.greenSpacePct / 100) * 5;
        // Elite School Net bonus
        if (preferEliteNet && isEliteNet) calcScore += 18;

        const weightScore =
          (norm(d.propertyPriceSqft, minP, maxP, true) * weights.affordability +
            (d.transitScore / 100) * weights.transit +
            (d.greenSpacePct / 90) * weights.green +
            norm(d.medianIncome, minI, maxI) * weights.income +
            norm(d.schoolsCount, minS, maxS) * weights.schools +
            norm(d.crimeRatePer100k, minC, maxC, true) * weights.safety) /
          totalW;

        return {
          ...d,
          estPrice,
          estRent,
          monthlyPay,
          affordableSqft,
          commuteMins,
          withinBudget,
          isEliteNet,
          matchScore:
            finderMode === 'calc'
              ? Math.max(15, Math.min(99, Math.round(calcScore)))
              : Math.round(weightScore * 100),
        };
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [districts, weights, finderMode, dealType, budgetM, rentBudget, targetSqft, downPct, ratePct, workHub, preferEliteNet]);

  const sliders = [
    { key: 'affordability', zh: '樓價親民度 (低呎價優先)', en: 'Affordability (Lower Price/ft²)' },
    { key: 'transit', zh: '港鐵及交通便利度', en: 'MTR & Transit Connectivity' },
    { key: 'green', zh: '綠化與郊野環境', en: 'Green Space & Nature' },
    { key: 'income', zh: '社區消費與入息水平', en: 'Household Income Level' },
    { key: 'schools', zh: '學校數目與教育配套', en: 'Schools & Education' },
    { key: 'safety', zh: '低罪案率 / 治安環境', en: 'Low Crime / Safety' },
  ];

  const myMaxLoan = budgetM * 1_000_000 * (1 - downPct / 100);
  const myMaxMonthly = Math.round(calcMonthlyMortgage(myMaxLoan, ratePct, 30));

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="page-header">
          <div>
            <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={20} color="var(--accent-primary)" />
              <span>
                {isZh ? '智能置業 / 租樓預算與選區配對器' : 'Smart HK Property Budget & District Finder'}
              </span>
            </h2>
            <p className="page-desc">
              {isZh
                ? '輸入買樓／租樓預算、目標實用面積、返工地點及名校網要求，即時計算按揭月供、港鐵通勤時間及最抵買分區！'
                : 'Enter your Buy/Rent budget, target sqft, workplace & school net preference to rank HK’s 18 districts.'}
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

        {/* Mode Switcher: Property Budget Calculator vs Custom Weights */}
        <div className="segmented-control" style={{ maxWidth: 420 }}>
          <button
            className={`seg-btn ${finderMode === 'calc' ? 'active' : ''}`}
            onClick={() => setFinderMode('calc')}
          >
            <Calculator size={13} style={{ marginRight: 4, verticalAlign: -2 }} />
            {isZh ? '🏠 買樓 / 租樓預算計算機' : '🏠 Buy / Rent Calculator'}
          </button>
          <button
            className={`seg-btn ${finderMode === 'weights' ? 'active' : ''}`}
            onClick={() => setFinderMode('weights')}
          >
            <Sliders size={13} style={{ marginRight: 4, verticalAlign: -2 }} />
            {isZh ? '⚖️ 生活權重配對' : '⚖️ Lifestyle Weights'}
          </button>
        </div>

        {/* === BUY / RENT BUDGET + MORTGAGE + COMMUTE CALCULATOR === */}
        {finderMode === 'calc' && (
          <div className="panel">
            <div className="panel-header" style={{ flexWrap: 'wrap', gap: 8 }}>
              <h3 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Home size={15} color="var(--accent-primary)" />
                <span>{isZh ? '按揭供款 / 租金預算與返工通勤設定' : 'Mortgage / Rent Budget & Commute Setup'}</span>
              </h3>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className={`pill-btn ${dealType === 'buy' ? 'active' : ''}`}
                  onClick={() => setDealType('buy')}
                >
                  {isZh ? '🔑 買樓置業' : '🔑 Buy Home'}
                </button>
                <button
                  className={`pill-btn ${dealType === 'rent' ? 'active' : ''}`}
                  onClick={() => setDealType('rent')}
                >
                  {isZh ? '📋 租樓' : '📋 Rent Home'}
                </button>
              </div>
            </div>

            <div className="compare-slots">
              {dealType === 'buy' ? (
                <>
                  <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>{isZh ? '買樓預算' : 'Buy Budget'}</span>
                      <strong className="num" style={{ color: 'var(--accent-primary)' }}>HK${budgetM.toFixed(1)}M</strong>
                    </div>
                    <input type="range" min={3} max={25} step={0.5} value={budgetM} onChange={(e) => setBudgetM(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-primary)' }} />
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }} className="num">
                      {isZh ? `首期 ${downPct}%：` : `Down ${downPct}%: `}HK${((budgetM * downPct) / 100).toFixed(2)}M · {isZh ? '30年月供約' : '30y/mo'} HK${myMaxMonthly.toLocaleString()}
                    </div>
                  </div>

                  <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 6 }}>
                      <span style={{ fontWeight: 600 }}>{isZh ? '首期成數 / 利率' : 'Down % / Rate'}</span>
                      <strong className="num">{downPct}% · {ratePct}%</strong>
                    </div>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {[10, 20, 30].map((p) => (
                        <button key={p} className={`pill-btn ${downPct === p ? 'active' : ''}`} onClick={() => setDownPct(p)}>
                          {isZh ? `${p}% 首期` : `${p}% Down`}
                        </button>
                      ))}
                      {[3.5, 3.625, 4.125].map((r) => (
                        <button key={r} className={`pill-btn ${ratePct === r ? 'active' : ''}`} onClick={() => setRatePct(r)}>
                          {r}%
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600 }}>{isZh ? '每月租金預算' : 'Monthly Rent Budget'}</span>
                    <strong className="num" style={{ color: 'var(--accent-primary)' }}>HK${rentBudget.toLocaleString()}</strong>
                  </div>
                  <input type="range" min={10000} max={60000} step={1000} value={rentBudget} onChange={(e) => setRentBudget(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-primary)' }} />
                </div>
              )}

              <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                  <span style={{ fontWeight: 600 }}>{isZh ? '目標實用面積' : 'Target Area (sqft)'}</span>
                  <strong className="num" style={{ color: 'var(--accent-primary)' }}>{targetSqft} {isZh ? '呎' : 'ft²'}</strong>
                </div>
                <input type="range" min={250} max={1200} step={50} value={targetSqft} onChange={(e) => setTargetSqft(Number(e.target.value))} style={{ width: '100%', accentColor: 'var(--accent-primary)' }} />
                <label className="toggle-row" style={{ padding: '4px 0 0', fontSize: 11.5 }}>
                  <span>{isZh ? '🎓 傳統四大名校網加權 (11/12/34/41)' : '🎓 Elite School Net Bonus (11/12/34/41)'}</span>
                  <input type="checkbox" checked={preferEliteNet} onChange={(e) => setPreferEliteNet(e.target.checked)} />
                </label>
              </div>

              <div className="stat-card" style={{ background: 'var(--bg-subtle)' }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <TrainFront size={13} color="#0075c2" />
                  <span>{isZh ? '返工 / 主要通勤地點' : 'Workplace / Commute Hub'}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {WORK_HUBS.map((h) => (
                    <button
                      key={h.id}
                      className={`pill-btn ${workHubId === h.id ? 'active' : ''}`}
                      onClick={() => setWorkHubId(h.id)}
                    >
                      {isZh ? h.zh : h.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* === LIFESTYLE WEIGHT SLIDERS === */}
        {finderMode === 'weights' && (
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
        )}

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
                      <span style={{ color: d.isEliteNet ? '#2563eb' : undefined }}>
                        {isZh ? `${d.schoolNet}校網` : `Net ${d.schoolNet}`}
                      </span>
                      {d.withinBudget && (
                        <span style={{ marginLeft: 5, color: '#15803d' }}>
                          {isZh ? '✓ 符合預算' : '✓ In Budget'}
                        </span>
                      )}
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
                    <div className="stat-card-label">
                      {dealType === 'buy'
                        ? isZh ? `${targetSqft}呎估價 / 月供` : `${targetSqft}ft² Est / Mo`
                        : isZh ? `${targetSqft}呎估計月租` : `${targetSqft}ft² Est Rent`}
                    </div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13 }}>
                      {dealType === 'buy'
                        ? `$${(d.estPrice / 1_000_000).toFixed(2)}M · $${d.monthlyPay.toLocaleString()}/月`
                        : `HK$${d.estRent.toLocaleString()}/月`}
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? `往${workHub.zh}通勤` : `Commute to ${workHub.en}`}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13, color: '#0075c2' }}>
                      ~{d.commuteMins} {isZh ? '分鐘 (港鐵)' : 'min (MTR)'}
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '預算可買/租面積' : 'Affordable Area'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 13, color: '#15803d' }}>
                      ~{d.affordableSqft} {isZh ? '實呎' : 'sqft'}
                    </div>
                  </div>
                  <div>
                    <div className="stat-card-label">{isZh ? '呎價 / 回報 / 綠化' : 'Sqft / Yield / Green'}</div>
                    <div className="num" style={{ fontWeight: 700, fontSize: 12.5 }}>
                      ${d.propertyPriceSqft.toLocaleString()} · {d.rentalYieldPct}% · {d.greenSpacePct}%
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
