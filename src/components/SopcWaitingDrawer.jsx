import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Search, X } from 'lucide-react';
import { HOSPITALS } from '../data/hkData';

export const HOSPITAL_TO_CLUSTER = {
  'Pamela Youde Nethersole Eastern Hospital': 'hkec',
  'Ruttonjee Hospital': 'hkec',
  'St John Hospital': 'hkec',
  'Queen Mary Hospital': 'hkwc',
  'Queen Elizabeth Hospital': 'kcc',
  'Kwong Wah Hospital': 'kcc',
  'United Christian Hospital': 'kec',
  'Tseung Kwan O Hospital': 'kec',
  'Princess Margaret Hospital': 'kwc',
  'Caritas Medical Centre': 'kwc',
  'Yan Chai Hospital': 'kwc',
  'North Lantau Hospital': 'kwc',
  'Prince of Wales Hospital': 'ntec',
  'Alice Ho Miu Ling Nethersole Hospital': 'ntec',
  'North District Hospital': 'ntec',
  'Tuen Mun Hospital': 'ntwc',
  'Pok Oi Hospital': 'ntwc',
  'Tin Shui Wai Hospital': 'ntwc',
};

function waitSeverityStyle(wks) {
  if (wks == null) return { bg: '#f1f5f9', color: '#475569', bar: '#94a3b8' };
  if (wks <= 24) return { bg: '#dcfce7', color: '#15803d', bar: '#16a34a' };
  if (wks <= 42) return { bg: '#fef3c7', color: '#b45309', bar: '#f59e0b' };
  return { bg: '#fee2e2', color: '#b91c1c', bar: '#dc2626' };
}

export default function SopcWaitingDrawer({
  lang,
  sopcData,
  initialSpec = 'med',
  initialCluster = 'all',
  onFocusPoi,
  onClose,
}) {
  const isZh = lang === 'zh';
  const [viewMode, setViewMode] = useState(initialCluster && initialCluster !== 'all' ? 'cluster' : 'specialty');
  const [selectedSpec, setSelectedSpec] = useState(initialSpec || 'med');
  const [selectedCluster, setSelectedCluster] = useState(
    initialCluster && initialCluster !== 'all' ? initialCluster : 'kcc'
  );
  const [clinicQuery, setClinicQuery] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [isPeek, setIsPeek] = useState(false);

  const specialties = sopcData?.specialties || [];
  const clusters = sopcData?.clusters || [];
  const grid = sopcData?.grid || {};
  const clinics = sopcData?.clinics || [];

  const curSpecObj = useMemo(
    () => specialties.find((s) => s.id === selectedSpec) || specialties[0] || null,
    [specialties, selectedSpec]
  );

  const curClusterObj = useMemo(
    () => clusters.find((c) => c.id === selectedCluster) || clusters[0] || null,
    [clusters, selectedCluster]
  );

  // Sorted clusters for the selected specialty (shortest stable median first)
  const sortedClustersForSpec = useMemo(() => {
    if (!curSpecObj) return [];
    const row = grid[curSpecObj.id] || {};
    return clusters
      .map((cl) => ({
        ...cl,
        cell: row[cl.id] || {},
      }))
      .sort((a, b) => (a.cell.stableMedWks ?? 999) - (b.cell.stableMedWks ?? 999));
  }, [curSpecObj, clusters, grid]);

  // Clinics inside the selected cluster
  const clusterClinics = useMemo(() => {
    const q = clinicQuery.trim().toLowerCase();
    return clinics.filter((c) => {
      if (viewMode === 'cluster' && c.clusterId !== selectedCluster) return false;
      if (q) {
        return `${c.zh} ${c.en} ${c.addrZh} ${c.addrEn}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [clinics, viewMode, selectedCluster, clinicQuery]);

  const focusHospitalByName = (nameZh) => {
    const h = HOSPITALS.find((x) => x.name_zh === nameZh);
    if (h && onFocusPoi) {
      onFocusPoi(h.lat, h.lng, 'hospitals', {
        ...h,
        name_zh: h.name_zh,
        name_en: h.apiName,
      });
      return;
    }
    const c = clinics.find((x) => x.zh.includes(nameZh) || nameZh.includes(x.zh));
    if (c && onFocusPoi) {
      onFocusPoi(c.lat, c.lng, 'sopc_clinics', {
        ...c,
        name_zh: c.zh,
        name_en: c.en,
        address_zh: c.addrZh,
        address_en: c.addrEn,
      });
    }
  };

  return (
    <aside className={`detail-drawer ${isPeek ? 'sheet-peek' : ''}`}>
      {/* Header */}
      <div className="drawer-header" style={{ background: 'linear-gradient(135deg, #0f766e, #0369a1)', color: '#fff' }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 15, fontWeight: 900 }}>
              🩺 {isZh ? '醫管局專科門診輪候時間（分類）' : 'HA Specialist Outpatient Waiting Times'}
            </span>
            <span
              style={{
                fontSize: 10,
                fontWeight: 800,
                padding: '1px 7px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.2)',
              }}
            >
              {isZh ? '8 大專科 · 7 聯網 · 49 診所' : '8 Specialties · 7 Clusters · 49 Clinics'}
            </span>
          </div>
          {sopcData?.period && (
            <div style={{ fontSize: 10.5, opacity: 0.9, marginTop: 2 }}>
              {isZh
                ? `統計期：${sopcData.period.from} 至 ${sopcData.period.to} · 下次更新：${sopcData.period.nextUpdateZh}`
                : `Period: ${sopcData.period.from} – ${sopcData.period.to} · Next: ${sopcData.period.nextUpdateEn}`}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setIsPeek((v) => !v)}
            style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#fff', padding: '4px 7px' }}
            title={isPeek ? (isZh ? '展開' : 'Expand') : (isZh ? '縮細睇地圖' : 'Peek Map')}
          >
            {isPeek ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onClose}
            style={{ background: 'rgba(255,255,255,0.18)', border: 'none', color: '#fff', padding: '4px 7px' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {!isPeek && (
        <div className="drawer-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!sopcData ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: '#64748b' }}>
              🔄 {isZh ? '正在載入醫管局專科門診官方輪候數據…' : 'Loading official HA SOPC data…'}
            </div>
          ) : (
            <>
              {/* Mode Switcher: By Specialty vs By Hospital Cluster */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => setViewMode('specialty')}
                  style={{
                    padding: '7px 8px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: viewMode === 'specialty' ? '1.8px solid #0f766e' : '1px solid var(--border-subtle)',
                    background: viewMode === 'specialty' ? '#f0fdfa' : '#ffffff',
                    color: viewMode === 'specialty' ? '#0f766e' : '#475569',
                  }}
                >
                  🩺 {isZh ? '按 8 大專科比較聯網' : 'By 8 Specialties'}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('cluster')}
                  style={{
                    padding: '7px 8px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: viewMode === 'cluster' ? '1.8px solid #0369a1' : '1px solid var(--border-subtle)',
                    background: viewMode === 'cluster' ? '#f0f9ff' : '#ffffff',
                    color: viewMode === 'cluster' ? '#0369a1' : '#475569',
                  }}
                >
                  🏥 {isZh ? '按 7 大醫院聯網／診所' : 'By 7 Clusters & Clinics'}
                </button>
              </div>

              {/* VIEW 1: BY 8 SPECIALTIES */}
              {viewMode === 'specialty' && (
                <>
                  {/* 8 Specialty Category Pills */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                    {specialties.map((sp) => {
                      const act = sp.id === curSpecObj?.id;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSelectedSpec(sp.id)}
                          style={{
                            padding: '6px 4px',
                            borderRadius: 8,
                            border: `1.5px solid ${act ? sp.color : '#e2e8f0'}`,
                            background: act ? sp.color : '#ffffff',
                            color: act ? '#ffffff' : '#1e293b',
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 2,
                          }}
                        >
                          <span style={{ fontSize: 14 }}>{sp.emoji}</span>
                          <span>{isZh ? sp.zh.replace('（矯形及創傷）', '') : sp.en.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Specialty Overview Card */}
                  {curSpecObj && (
                    <div
                      className="stat-card"
                      style={{
                        borderColor: curSpecObj.color,
                        background: curSpecObj.bg,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 900, color: curSpecObj.color }}>
                          {curSpecObj.emoji} {isZh ? curSpecObj.zh : curSpecObj.en}
                        </span>
                        <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#ffffff', color: curSpecObj.color }}>
                          {isZh ? curSpecObj.targetZh : curSpecObj.targetEn}
                        </span>
                      </div>
                      <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.45 }}>
                        {isZh ? curSpecObj.subZh : curSpecObj.subEn}
                      </div>
                      {curSpecObj.stats?.totalCases && (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 10, textAlign: 'center' }}>
                          <div style={{ background: '#fff', borderRadius: 6, padding: '4px 2px' }}>
                            <div style={{ color: '#64748b' }}>{isZh ? '全年新症' : 'Total'}</div>
                            <div className="num" style={{ fontWeight: 900, color: '#0f172a' }}>{curSpecObj.stats.totalCases}</div>
                          </div>
                          <div style={{ background: '#fff', borderRadius: 6, padding: '4px 2px' }}>
                            <div style={{ color: '#dc2626' }}>{isZh ? '緊急' : 'Urgent'}</div>
                            <div className="num" style={{ fontWeight: 900, color: '#dc2626' }}>{curSpecObj.stats.urgentPct || '—'}</div>
                          </div>
                          <div style={{ background: '#fff', borderRadius: 6, padding: '4px 2px' }}>
                            <div style={{ color: '#d97706' }}>{isZh ? '半緊急' : 'Semi'}</div>
                            <div className="num" style={{ fontWeight: 900, color: '#d97706' }}>{curSpecObj.stats.semiPct || '—'}</div>
                          </div>
                          <div style={{ background: '#fff', borderRadius: 6, padding: '4px 2px' }}>
                            <div style={{ color: '#0369a1' }}>{isZh ? '穩定' : 'Stable'}</div>
                            <div className="num" style={{ fontWeight: 900, color: '#0369a1' }}>{curSpecObj.stats.stablePct || '—'}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 7-Cluster Comparison List (Sorted Fastest -> Slowest Stable Median) */}
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#475569' }}>
                    📊 {isZh ? '全港 7 大醫院聯網對比（由穩定新症中位數最短排序）' : '7 Clusters Ranked (Shortest Stable Median First)'}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {sortedClustersForSpec.map((cl, idx) => {
                      const c = cl.cell;
                      const sev = waitSeverityStyle(c.stableMedWks);
                      const pctWidth = Math.min(100, Math.round(((c.stableMedWks || 0) / 70) * 100));
                      return (
                        <div
                          key={cl.id}
                          style={{
                            border: `1.5px solid ${idx === 0 ? '#16a34a' : 'var(--border-subtle)'}`,
                            background: idx === 0 ? '#f0fdf4' : '#ffffff',
                            borderRadius: 10,
                            padding: '8px 10px',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <span style={{ fontSize: 12.5, fontWeight: 900, color: '#0f172a' }}>
                                {idx + 1}. {isZh ? cl.zh : cl.en}
                              </span>
                              {idx === 0 && (
                                <span style={{ fontSize: 9.8, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#16a34a', color: '#fff' }}>
                                  🏆 {isZh ? '最快聯網' : 'Fastest'}
                                </span>
                              )}
                            </div>
                            <span
                              className="num"
                              style={{
                                fontSize: 11.5,
                                fontWeight: 900,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: sev.bg,
                                color: sev.color,
                              }}
                            >
                              {isZh ? `穩定中位 ${c.stableMedZh || '—'}` : `Stable ${c.stableMedEn || '—'}`}
                            </span>
                          </div>

                          {/* Visual progress bar */}
                          <div style={{ height: 5, background: '#e2e8f0', borderRadius: 999, margin: '6px 0', overflow: 'hidden' }}>
                            <div style={{ width: `${pctWidth}%`, height: '100%', background: sev.bar, borderRadius: 999 }} />
                          </div>

                          {/* 4 Triage Columns */}
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 10.2, textAlign: 'center' }}>
                            <div style={{ background: '#fef2f2', borderRadius: 6, padding: '4px 2px' }}>
                              <div style={{ color: '#991b1b', fontSize: 9.5 }}>{isZh ? '緊急中位' : 'Urgent'}</div>
                              <div className="num" style={{ fontWeight: 800, color: '#b91c1c' }}>{isZh ? c.urgentMedZh : c.urgentMedEn}</div>
                            </div>
                            <div style={{ background: '#fffbeb', borderRadius: 6, padding: '4px 2px' }}>
                              <div style={{ color: '#92400e', fontSize: 9.5 }}>{isZh ? '半緊急中位' : 'Semi-Urg'}</div>
                              <div className="num" style={{ fontWeight: 800, color: '#b45309' }}>{isZh ? c.semiMedZh : c.semiMedEn}</div>
                            </div>
                            <div style={{ background: '#f0f9ff', borderRadius: 6, padding: '4px 2px' }}>
                              <div style={{ color: '#075985', fontSize: 9.5 }}>{isZh ? '穩定中位' : 'Stable Med'}</div>
                              <div className="num" style={{ fontWeight: 800, color: '#0369a1' }}>{isZh ? c.stableMedZh : c.stableMedEn}</div>
                            </div>
                            <div style={{ background: '#f8fafc', borderRadius: 6, padding: '4px 2px' }}>
                              <div style={{ color: '#475569', fontSize: 9.5 }}>{isZh ? '穩定最長90%' : 'Stable 90%'}</div>
                              <div className="num" style={{ fontWeight: 800, color: '#334155' }}>{isZh ? c.stableMaxZh : c.stableMaxEn}</div>
                            </div>
                          </div>

                          {/* Major Hospitals in Cluster (clickable to focus map) */}
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                            {(isZh ? cl.hospitalsZh : cl.hospitalsEn).map((hName, hi) => (
                              <button
                                key={hName}
                                type="button"
                                onClick={() => focusHospitalByName(cl.hospitalsZh[hi])}
                                style={{
                                  fontSize: 10,
                                  fontWeight: 600,
                                  padding: '2px 6px',
                                  borderRadius: 999,
                                  border: '1px solid #cbd5e1',
                                  background: '#f8fafc',
                                  color: '#334155',
                                  cursor: 'pointer',
                                }}
                              >
                                🏥 {hName}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* VIEW 2: BY 7 HOSPITAL CLUSTERS & 49 SOPC CLINICS */}
              {viewMode === 'cluster' && (
                <>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {clusters.map((cl) => {
                      const act = cl.id === curClusterObj?.id;
                      return (
                        <button
                          key={cl.id}
                          type="button"
                          onClick={() => setSelectedCluster(cl.id)}
                          style={{
                            padding: '5px 9px',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 800,
                            cursor: 'pointer',
                            border: `1.5px solid ${act ? '#0369a1' : '#cbd5e1'}`,
                            background: act ? '#0369a1' : '#ffffff',
                            color: act ? '#ffffff' : '#334155',
                          }}
                        >
                          {isZh ? cl.shortZh : cl.shortEn}
                        </button>
                      );
                    })}
                  </div>

                  {curClusterObj && (
                    <div className="stat-card" style={{ borderColor: '#0369a1', background: '#f0f9ff' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 900, color: '#0369a1', marginBottom: 4 }}>
                        🏥 {isZh ? curClusterObj.zh : curClusterObj.en}
                      </div>
                      <div style={{ fontSize: 10.8, color: '#334155', lineHeight: 1.45, marginBottom: 8 }}>
                        {isZh ? '主要醫院：' : 'Major Hospitals: '}
                        {(isZh ? curClusterObj.hospitalsZh : curClusterObj.hospitalsEn).join(' · ')}
                      </div>

                      {/* 8 Specialties Table for this Cluster */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {specialties.map((sp) => {
                          const cell = grid[sp.id]?.[curClusterObj.id] || {};
                          const sev = waitSeverityStyle(cell.stableMedWks);
                          return (
                            <div
                              key={sp.id}
                              style={{
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: 8,
                                padding: '6px 8px',
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 6,
                              }}
                            >
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 11.8, fontWeight: 800, color: sp.color }}>
                                  {sp.emoji} {isZh ? sp.zh : sp.en}
                                </div>
                                <div style={{ fontSize: 10, color: '#64748b' }}>
                                  {isZh
                                    ? `緊急 ${cell.urgentMedZh || '—'} · 半緊急 ${cell.semiMedZh || '—'} · 90%最長 ${cell.stableMaxZh || '—'}`
                                    : `Urg ${cell.urgentMedEn || '—'} · Semi ${cell.semiMedEn || '—'} · 90% ${cell.stableMaxEn || '—'}`}
                                </div>
                              </div>
                              <span
                                className="num"
                                style={{
                                  fontSize: 11,
                                  fontWeight: 900,
                                  padding: '2px 7px',
                                  borderRadius: 999,
                                  background: sev.bg,
                                  color: sev.color,
                                  flexShrink: 0,
                                }}
                              >
                                {isZh ? `穩定 ${cell.stableMedZh || '—'}` : `Stable ${cell.stableMedEn || '—'}`}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Official SOPC Clinics in this Cluster */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 800, color: '#0f172a' }}>
                      📍 {isZh ? `本聯網官方專科門診診所 (${clusterClinics.length})` : `Official SOPC Clinics (${clusterClinics.length})`}
                    </span>
                  </div>
                  <div className="search-wrap">
                    <Search size={13} className="search-icon" />
                    <input
                      type="text"
                      className="search-input"
                      style={{ fontSize: 11.5, paddingTop: 5, paddingBottom: 5 }}
                      value={clinicQuery}
                      onChange={(e) => setClinicQuery(e.target.value)}
                      placeholder={isZh ? '搜尋專科門診名稱或地址…' : 'Search SOPC clinic name or address…'}
                    />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {clusterClinics.map((cln) => (
                      <button
                        key={cln.id}
                        type="button"
                        onClick={() =>
                          onFocusPoi?.(cln.lat, cln.lng, 'sopc_clinics', {
                            ...cln,
                            name_zh: cln.zh,
                            name_en: cln.en,
                            address_zh: cln.addrZh,
                            address_en: cln.addrEn,
                          })
                        }
                        style={{
                          textAlign: 'left',
                          padding: '7px 9px',
                          borderRadius: 8,
                          border: '1px solid var(--border-subtle)',
                          background: '#ffffff',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#0f172a' }}>
                            🩺 {isZh ? cln.zh : cln.en}
                          </span>
                          <MapPin size={12} color="#0369a1" style={{ flexShrink: 0 }} />
                        </div>
                        <div style={{ fontSize: 10.5, color: '#64748b', marginTop: 2 }}>
                          {isZh ? cln.addrZh : cln.addrEn}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {/* Booking & Triage Guide (Collapsible) */}
              <div style={{ border: '1px solid #cbd5e1', borderRadius: 9, background: '#f8fafc', overflow: 'hidden' }}>
                <button
                  type="button"
                  onClick={() => setShowGuide((v) => !v)}
                  style={{
                    width: '100%',
                    padding: '7px 10px',
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: 11.2,
                    fontWeight: 800,
                    color: '#0f172a',
                    cursor: 'pointer',
                  }}
                >
                  <span>ℹ️ {isZh ? '專科門診預約須知及分流定義' : 'SOPC Booking & Triage Guide'}</span>
                  {showGuide ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </button>
                {showGuide && (
                  <div style={{ padding: '0 10px 9px', fontSize: 10.8, color: '#334155', lineHeight: 1.55 }}>
                    <div>• <strong>{isZh ? '轉介信有效期：' : 'Referral Validity: '}</strong>{isZh ? '必須由本地註冊醫生於過去 3 個月內簽發，逾期無效。' : 'Must be issued by a locally registered doctor within the past 3 months.'}</div>
                    <div>• <strong>{isZh ? '預約途徑：' : 'How to Book: '}</strong>{isZh ? '可透過「HA Go」手機應用程式（預約通）提交轉介信，或親身／傳真至專科門診預約。' : 'Submit referral via HA Go app ("BookHA") or in person / fax at the clinic.'}</div>
                    <div>• <strong>{isZh ? '分流準則：' : 'Triage Targets: '}</strong>{isZh ? '緊急新症目標 ≤2 星期、半緊急 ≤8 星期（精神科分別為 ≤1 及 ≤4 星期）；穩定新症沒有既定輪候上限，「最長」為第 90 百分位數。' : 'Urgent ≤2 wks, Semi-urgent ≤8 wks (Psychiatry ≤1 / ≤4 wks); Stable cases have no fixed target ("Longest" = 90th percentile).'}</div>
                    <div>• <strong>{isZh ? '跨網選擇：' : 'Cross-Cluster Choice: '}</strong>{isZh ? '病人可參考各聯網輪候時間，於預約時向診所查詢跨聯網應診安排。' : 'Patients may refer to waiting times across clusters and enquire about cross-cluster booking.'}</div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </aside>
  );
}
