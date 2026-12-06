import { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CloudRain,
  CloudSun,
  Compass,
  Droplets,
  RefreshCw,
  Waves,
  X,
} from 'lucide-react';

export default function WeatherForecastDrawer({
  lang,
  weatherSuite,
  weatherCams,
  onFocusPoi,
  onRefreshWeather,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('fnd'); // 'fnd' | 'today' | 'cams' | 'marine'
  const [camTick, setCamTick] = useState(0);

  const fnd = weatherSuite?.nineDay || [];
  const flw = weatherSuite?.localForecast;
  const warnings = weatherSuite?.warnings || [];
  const tips = weatherSuite?.specialTips || [];
  const tides = weatherSuite?.tides || [];
  const cams = weatherCams || [];

  const getIconUrl = (iconCode) =>
    iconCode ? `https://www.hko.gov.hk/images/HKOWxIconOutline/pic${iconCode}.png` : '';

  return (
    <aside className="inspector" aria-label="Hong Kong Observatory 9-Day Forecast & Webcams">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#0284c7', fontWeight: 700 }}>
            <CloudSun size={13} />
            {isZh ? '香港天文台 · 9 天天氣預報與實景鏡頭' : 'HKO Forecast, Warnings & Live Webcams'}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-sm" onClick={onRefreshWeather} style={{ padding: '2px 6px' }} title="Refresh">
              <RefreshCw size={12} />
            </button>
            <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '🌦️ 天氣預測 / 警告 / 天文台鏡頭' : '🌦️ Weather Forecast & Live Cams'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'fnd', zh: '9 天預報', en: '9-Day' },
            { id: 'today', zh: '今日展望/潮汐', en: 'Outlook/Tide' },
            { id: 'cams', zh: `實景鏡頭 (${cams.length})`, en: `Webcams (${cams.length})` },
            { id: 'marine', zh: '水溫/雷達連結', en: 'Sea/Radar' },
          ].map((t) => (
            <button
              key={t.id}
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 11, padding: '2px 8px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {/* Prominent Active HKO Weather Warnings & Labour Dept Heat Stress Warning Card */}
        <div
          className="stat-card"
          style={{
            borderColor: weatherSuite?.heatStress || warnings.length > 0 ? '#ef4444' : '#cbd5e1',
            background: weatherSuite?.heatStress || warnings.length > 0 ? '#fef2f2' : '#f8fafc',
            fontSize: 11.5,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 800, color: weatherSuite?.heatStress || warnings.length > 0 ? '#b91c1c' : '#0f172a' }}>
              <AlertTriangle size={13} />
              {isZh ? '當前天氣警告 & 工作暑熱警告' : 'Active Weather & Heat Stress Warnings'}
            </span>
            <span style={{ fontSize: 9.5, color: '#64748b' }}>HKO / LD Live</span>
          </div>

          {/* Labour Dept Heat Stress at Work Warning */}
          {weatherSuite?.heatStress ? (
            <div
              style={{
                padding: '6px 9px',
                borderRadius: 8,
                background: weatherSuite.heatStress.bg,
                border: `1.5px solid ${weatherSuite.heatStress.border}`,
                color: weatherSuite.heatStress.color,
                fontWeight: 800,
                marginBottom: 6,
              }}
            >
              <div>🥵 {isZh ? weatherSuite.heatStress.labelZh : weatherSuite.heatStress.labelEn}</div>
              {weatherSuite.heatStress.desc && (
                <div style={{ fontSize: 10.5, fontWeight: 500, marginTop: 2, opacity: 0.92 }}>
                  {weatherSuite.heatStress.desc}
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600, marginBottom: warnings.length || tips.length ? 5 : 0 }}>
              🟢 {isZh ? '工作暑熱警告：現時沒有生效' : 'Heat Stress at Work Warning: None in force'}
            </div>
          )}

          {/* HKO Weather Warnings */}
          {warnings.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: tips.length ? 6 : 0 }}>
              {warnings.map((w, i) => (
                <span
                  key={`${w.code || w.name}-${i}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 8px',
                    borderRadius: 999,
                    background: '#dc2626',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 800,
                  }}
                >
                  🌩️ {w.name}{w.type ? ` (${w.type})` : ''}
                </span>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 11, color: '#15803d', fontWeight: 600, marginBottom: tips.length ? 5 : 0 }}>
              🟢 {isZh ? '天文台天氣警告：現時沒有生效' : 'HKO Weather Warnings: None in force'}
            </div>
          )}

          {tips.slice(0, 3).map((tip, i) => (
            <div key={i} style={{ color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 6, padding: '4px 7px', fontSize: 10.5, marginTop: 4 }}>
              📢 {tip.desc}
            </div>
          ))}
        </div>

        {tab === 'fnd' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {weatherSuite?.generalSituation && (
              <div className="stat-card" style={{ fontSize: 11.5, lineHeight: 1.55, color: 'var(--text-secondary)' }}>
                <strong style={{ color: '#0284c7' }}>{isZh ? '天氣概況：' : 'Situation: '}</strong>
                {weatherSuite.generalSituation}
              </div>
            )}

            {fnd.map((day, idx) => {
              const dStr = `${day.forecastDate?.slice(4, 6)}/${day.forecastDate?.slice(6, 8)}`;
              return (
                <div
                  key={day.forecastDate || idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'var(--bg-surface)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {day.ForecastIcon && (
                    <img
                      src={getIconUrl(day.ForecastIcon)}
                      alt=""
                      style={{ width: 34, height: 34, objectFit: 'contain', background: '#0f172a', borderRadius: 8, padding: 3, flexShrink: 0 }}
                    />
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>
                        {dStr} · {day.week}
                      </strong>
                      <div className="num" style={{ fontWeight: 800, fontSize: 12.5 }}>
                        <span style={{ color: '#0284c7' }}>{day.forecastMintemp?.value}°</span>
                        <span style={{ color: 'var(--text-muted)' }}> – </span>
                        <span style={{ color: '#ea580c' }}>{day.forecastMaxtemp?.value}°C</span>
                      </div>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>
                      {day.forecastWeather}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 3, fontSize: 10, color: 'var(--text-muted)' }}>
                      <span>💨 {day.forecastWind}</span>
                      <span>💧 {day.forecastMinrh?.value}–{day.forecastMaxrh?.value}%</span>
                      {day.PSR && (
                        <span style={{ color: '#0369a1', fontWeight: 600 }}>
                          <CloudRain size={10} style={{ verticalAlign: -1, marginRight: 2 }} />
                          {isZh ? `降雨概率: ${day.PSR}` : `Rain: ${day.PSR}`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'today' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {flw && (
              <div className="stat-card" style={{ fontSize: 12, lineHeight: 1.6 }}>
                <div style={{ fontWeight: 800, color: '#0284c7', marginBottom: 4 }}>
                  {isZh ? '本港地區天氣預報' : 'Local Weather Forecast'}
                </div>
                {flw.forecastPeriod && <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>{flw.forecastPeriod}</div>}
                <div>{flw.forecastDesc}</div>
                {flw.outlook && <div style={{ marginTop: 6, color: 'var(--text-secondary)' }}><strong>{isZh ? '展望：' : 'Outlook: '}</strong>{flw.outlook}</div>}
              </div>
            )}

            <div className="stat-card">
              <div style={{ fontWeight: 800, fontSize: 12, color: '#0369a1', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Waves size={13} />
                <span>{isZh ? '今日鰂魚涌潮汐預報 (天文台)' : 'Today Tides · Quarry Bay (HKO)'}</span>
              </div>
              {tides.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                  {tides.map((t, i) => (
                    <div key={i} style={{ padding: '6px 8px', borderRadius: 7, background: 'var(--bg-subtle)', display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span className="num" style={{ fontWeight: 700 }}>{t.time}</span>
                      <span className="num" style={{ fontWeight: 800, color: t.height >= 1.8 ? '#0284c7' : '#64748b' }}>
                        {t.height.toFixed(2)} m
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {isZh ? '暫無今日潮汐紀錄' : 'Tide table unavailable'}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'cams' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {isZh ? '天文台全港實景天氣攝影機（每5分鐘更新）' : 'HKO Live Weather Webcams (5-min refresh)'}
              </span>
              <button className="btn btn-sm" onClick={() => setCamTick((t) => t + 1)} style={{ fontSize: 10.5 }}>
                <RefreshCw size={11} />
                <span>{isZh ? '更新鏡頭' : 'Reload'}</span>
              </button>
            </div>
            {cams.map((c) => (
              <div
                key={c.code}
                className="ui-card"
                style={{ padding: 7, cursor: 'pointer' }}
                onClick={() => onFocusPoi(c.lat, c.lng, 'weather_cams', c)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                  <span style={{ fontWeight: 700, fontSize: 12 }}>
                    <Camera size={12} style={{ verticalAlign: -2, marginRight: 4, color: '#0284c7' }} />
                    {isZh ? c.zh : c.en}
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--accent-primary)', fontWeight: 600 }}>
                    {isZh ? '地圖定位 ›' : 'Map ›'}
                  </span>
                </div>
                <img
                  src={`${c.url}?t=${camTick}`}
                  alt={c.en}
                  style={{ width: '100%', borderRadius: 7, display: 'block', maxHeight: 155, objectFit: 'cover', background: '#0f172a' }}
                />
              </div>
            ))}
          </div>
        )}

        {tab === 'marine' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {weatherSuite?.seaTemp && (
              <div className="stat-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{isZh ? `海水溫度 (${weatherSuite.seaTemp.place})` : `Sea Temp (${weatherSuite.seaTemp.place})`}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{weatherSuite.seaTemp.recordTime?.slice(0, 16).replace('T', ' ')}</div>
                </div>
                <strong className="num" style={{ fontSize: 22, color: '#0284c7' }}>
                  {weatherSuite.seaTemp.value}°{weatherSuite.seaTemp.unit}
                </strong>
              </div>
            )}

            <div className="stat-card" style={{ fontSize: 12, lineHeight: 1.6 }}>
              <div style={{ fontWeight: 800, marginBottom: 6 }}>
                <Compass size={13} style={{ verticalAlign: -2, marginRight: 4, color: '#0284c7' }} />
                {isZh ? '天文台官方即時遙測頁面' : 'Official HKO Live Radar & Tropical Cyclone'}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                <a href="https://www.hko.gov.hk/tc/wxinfo/radars/radar.htm" target="_blank" rel="noopener noreferrer" className="btn btn-sm" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
                  <span>📡 {isZh ? '256 公里天氣雷達實時動態圖' : 'HKO 256km Weather Radar'}</span>
                  <span>↗</span>
                </a>
                <a href="https://www.hko.gov.hk/tc/wxinfo/currwx/tc_gis.htm" target="_blank" rel="noopener noreferrer" className="btn btn-sm" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
                  <span>🌀 {isZh ? '熱帶氣旋實時路徑資訊' : 'HKO Tropical Cyclone Track'}</span>
                  <span>↗</span>
                </a>
                <a href="https://www.epd.gov.hk/epd/tc_chi/environmentinhk/water/beach_quality/bwq_current.html" target="_blank" rel="noopener noreferrer" className="btn btn-sm" style={{ justifyContent: 'space-between', textDecoration: 'none' }}>
                  <span>🏖️ {isZh ? '環保署全港憲報泳灘水質等級' : 'EPD Beach Water Quality Grades'}</span>
                  <span>↗</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
