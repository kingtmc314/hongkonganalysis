import { useState } from 'react';
import {
  AlertTriangle,
  Construction,
  Droplets,
  Gauge,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';

export default function CityAlertsDrawer({
  lang,
  trafficData,
  cityLive,
  onFocusPoi,
  onRefreshAll,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState('incidents'); // 'incidents' | 'roadworks' | 'water' | 'power'

  const incidents = trafficData?.incidents || [];
  const roadworks = trafficData?.roadworks || [];
  const journeyTimes = trafficData?.journeyTimes || [];
  const waters = cityLive?.waterSuspensions || [];
  const outages = cityLive?.powerOutages || [];

  return (
    <aside className="inspector" aria-label="Traffic Accidents, Roadworks, Water & Power Outages">
      <div className="sheet-handle" />
      <div className="inspector-header">
        <div className="inspector-breadcrumb">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#dc2626', fontWeight: 700 }}>
            <AlertTriangle size={13} />
            {isZh ? '全港即時意外 · 道路工程 · 停水 · 停電監察' : 'Traffic, Roadworks, Water & Power Alerts'}
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="btn btn-sm" onClick={onRefreshAll} style={{ padding: '2px 6px' }} title="Refresh">
              <RefreshCw size={12} />
            </button>
            <button className="btn btn-sm" onClick={onClose} style={{ padding: '2px 5px' }}>
              <X size={14} />
            </button>
          </div>
        </div>

        <h2 className="inspector-title" style={{ fontSize: 16 }}>
          {isZh ? '🚨 城市突發 · 意外維修停水電' : '🚨 Live City Alerts & Utilities'}
        </h2>

        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 8 }}>
          {[
            { id: 'incidents', zh: `🚨 意外/消息 (${incidents.length})`, en: `🚨 Incidents (${incidents.length})` },
            { id: 'roadworks', zh: `🚧 道路維修 (${roadworks.length})`, en: `🚧 Roadworks (${roadworks.length})` },
            { id: 'water', zh: `🚰 停水 (${waters.length})`, en: `🚰 Water (${waters.length})` },
            { id: 'power', zh: `⚡ 停電/隧道 (${outages.length})`, en: `⚡ Power/Tunnels` },
          ].map((t) => (
            <button
              key={t.id}
              className={`pill-btn ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ fontSize: 10.8, padding: '2px 7px' }}
            >
              {isZh ? t.zh : t.en}
            </button>
          ))}
        </div>
      </div>

      <div className="inspector-body">
        {tab === 'incidents' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {incidents.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '現時運輸署特別交通消息一切正常' : 'No special traffic incidents reported'}
              </div>
            ) : (
              incidents.map((it) => {
                const isCleared = it.kind === 'cleared';
                const badgeCol = isCleared
                  ? '#16a34a'
                  : it.kind === 'accident'
                  ? '#dc2626'
                  : it.kind === 'water_burst'
                  ? '#0284c7'
                  : it.kind === 'closure'
                  ? '#ea580c'
                  : '#4f46e5';
                const badgeLbl = isCleared
                  ? isZh ? '✅ 已解封' : '✅ Re-opened'
                  : it.kind === 'accident'
                  ? isZh ? '🚨 交通意外' : '🚨 Accident'
                  : it.kind === 'water_burst'
                  ? isZh ? '💦 爆水管/封路' : '💦 Water Burst'
                  : it.kind === 'closure'
                  ? isZh ? '🚧 緊急維修/封路' : '🚧 Closure'
                  : isZh ? '📢 交通公告' : '📢 Notice';
                return (
                  <button
                    key={it.id}
                    className="child-row"
                    onClick={() => onFocusPoi(it.lat, it.lng, 'traffic_incidents', it)}
                    style={{ alignItems: 'flex-start', textAlign: 'left' }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3, flexWrap: 'wrap' }}>
                        <span style={{ background: `${badgeCol}18`, color: badgeCol, fontWeight: 800, fontSize: 10, padding: '1px 6px', borderRadius: 999 }}>
                          {badgeLbl}
                        </span>
                        {it.matchedLocation && (
                          <span style={{ fontSize: 10, fontWeight: 700, color: '#0f172a' }}>📍 {it.matchedLocation}</span>
                        )}
                        {it.refDate && <span className="num" style={{ fontSize: 10, color: 'var(--text-muted)' }}>{it.refDate}</span>}
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.4 }}>{it.zh}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.45 }}>
                        {it.desc.slice(0, 120)}{it.desc.length > 120 ? '…' : ''}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {tab === 'roadworks' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {roadworks.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-muted)' }}>
                {isZh ? '暫無運輸署進行中道路工程座標資料' : 'No active TD roadworks'}
              </div>
            ) : (
              roadworks.map((rw) => (
                <button
                  key={rw.id}
                  className="child-row"
                  onClick={() => onFocusPoi(rw.lat, rw.lng, 'roadworks', rw)}
                  style={{ alignItems: 'flex-start', textAlign: 'left' }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Construction size={12} color="#ea580c" />
                      <strong style={{ fontSize: 12 }}>{isZh ? rw.roadZh : rw.roadEn}</strong>
                      <span style={{ fontSize: 10, background: '#ffedd5', color: '#9a3412', fontWeight: 700, padding: '0 6px', borderRadius: 999 }}>
                        {isZh ? rw.districtZh : rw.districtEn}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                      {isZh ? rw.worksTypeZh : rw.worksTypeEn} · {isZh ? rw.locDetailZh : rw.locDetailEn}
                    </div>
                    <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                      🕒 {rw.start} → {rw.end}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'water' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {waters.length === 0 ? (
              <div className="stat-card" style={{ textAlign: 'center', fontSize: 12, color: '#0f766e', background: '#f0fdfa' }}>
                🟢 {isZh ? '全港暫無水務署停水通告（或載入中）' : 'No active WSD water suspension notices'}
              </div>
            ) : (
              waters.map((w) => {
                const isEmg = /緊急|emergency/i.test(`${w.natureZh} ${w.natureEn}`);
                return (
                  <button
                    key={w.id}
                    className="child-row"
                    onClick={() =>
                      onFocusPoi(w.lat, w.lng, 'water_suspensions', {
                        ...w,
                        name_zh: `${w.districtZh} ${w.natureZh} (${w.waterTypeZh})`,
                        name_en: `${w.districtEn} ${w.natureEn} (${w.waterTypeEn})`,
                      })
                    }
                    style={{ alignItems: 'flex-start', textAlign: 'left' }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <Droplets size={12} color={isEmg ? '#dc2626' : '#0284c7'} />
                        <span style={{ fontWeight: 800, fontSize: 12 }}>{isZh ? w.districtZh : w.districtEn}</span>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '0 6px', borderRadius: 999, background: isEmg ? '#fee2e2' : '#e0f2fe', color: isEmg ? '#b91c1c' : '#0369a1' }}>
                          {isZh ? `${w.natureZh} · ${w.waterTypeZh}` : `${w.natureEn} · ${w.waterTypeEn}`}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-primary)', marginTop: 3, lineHeight: 1.4 }}>
                        {isZh ? w.addrZh : w.addrEn}
                      </div>
                      <div className="num" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                        🕒 {w.startTime} → {w.resumeTime} ({isZh ? w.statusZh : w.statusEn})
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        )}

        {tab === 'power' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="stat-card">
              <div style={{ fontWeight: 800, fontSize: 12, color: '#b45309', marginBottom: 5, display: 'flex', alignItems: 'center', gap: 5 }}>
                <Zap size={13} />
                <span>{isZh ? '中電 / 港燈 供電及停電事故監察' : 'CLP & HK Electric Power Supply Monitor'}</span>
              </div>
              {outages.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {outages.map((o) => (
                    <button
                      key={o.id}
                      className="child-row"
                      onClick={() => onFocusPoi(o.lat, o.lng, 'power_outages', o)}
                      style={{ borderColor: '#fca5a5', background: '#fef2f2', textAlign: 'left' }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 12, color: '#991b1b' }}>⚡ {o.zh}</div>
                        <div style={{ fontSize: 11, color: '#7f1d1d', marginTop: 2 }}>{o.desc}</div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 11.5, color: '#15803d', background: '#f0fdf4', padding: '7px 9px', borderRadius: 7 }}>
                  🟢 {isZh ? '電網監察正常：過去 24 小時運輸署及政府新聞公報未錄得大規模停電或電力故障。' : 'Grid Monitor Normal: No active major power outages in Gov/TD feeds.'}
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap', fontSize: 11 }}>
                <a href="tel:27288333" className="btn btn-sm" style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}>
                  📞 {isZh ? '中電 24h 熱線 2728 8333' : 'CLP 2728 8333'}
                </a>
                <a href="tel:25554000" className="btn btn-sm" style={{ textDecoration: 'none', flex: 1, justifyContent: 'center' }}>
                  📞 {isZh ? '港燈 24h 熱線 2555 4000' : 'HKE 2555 4000'}
                </a>
              </div>
            </div>

            {journeyTimes.length > 0 && (
              <div className="stat-card">
                <div style={{ fontWeight: 800, fontSize: 12, color: '#0369a1', marginBottom: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
                  <Gauge size={13} />
                  <span>{isZh ? '運輸署實時過海及主要隧道行車時間' : 'TD Live Tunnel & Highway Journey Times'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {journeyTimes.slice(0, 12).map((jt) => {
                    const col = jt.colorId === 1 ? '#dc2626' : jt.colorId === 2 ? '#d97706' : '#15803d';
                    const bg = jt.colorId === 1 ? '#fef2f2' : jt.colorId === 2 ? '#fffbeb' : '#f0fdf4';
                    return (
                      <div key={jt.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 8px', borderRadius: 7, background: bg, fontSize: 11.5 }}>
                        <span style={{ fontWeight: 600 }}>{isZh ? jt.labelZh : jt.labelEn}</span>
                        <strong className="num" style={{ color: col }}>{jt.mins} {isZh ? '分鐘' : 'min'}</strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
