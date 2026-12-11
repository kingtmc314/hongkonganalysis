import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, MapPin, Search, X } from 'lucide-react';
import { HOSPITALS } from '../data/hkData';
import {
  HA_PUBLIC_FEES_2026,
  PRIVATE_HOSPITAL_TIERS,
  SURGERY_COMPARISONS,
  estimatePrivateHospitalPrice,
} from '../data/privateSurgeryPricing';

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
  const [viewMode, setViewMode] = useState(
    initialSpec === 'private_price' ? 'private_price' : initialCluster && initialCluster !== 'all' ? 'cluster' : 'specialty'
  );
  const [selectedSpec, setSelectedSpec] = useState(initialSpec || 'med');
  const [selectedCluster, setSelectedCluster] = useState(
    initialCluster && initialCluster !== 'all' ? initialCluster : 'kcc'
  );
  const [selectedAhDept, setSelectedAhDept] = useState('pt');
  const [selectedSurgery, setSelectedSurgery] = useState('cataract');
  const [selectedPriceSurg, setSelectedPriceSurg] = useState('cataract');
  const [clinicQuery, setClinicQuery] = useState('');
  const [showGuide, setShowGuide] = useState(false);
  const [isPeek, setIsPeek] = useState(false);

  const specialties = sopcData?.specialties || [];
  const clusters = sopcData?.clusters || [];
  const grid = sopcData?.grid || {};
  const clinics = sopcData?.clinics || [];
  const electiveSurgeries = sopcData?.electiveSurgeries || [];
  const ahDepts = sopcData?.alliedHealth?.departments || [];
  const ahFy = sopcData?.alliedHealth?.fy || '';

  const curAhObj = useMemo(
    () => ahDepts.find((d) => d.id === selectedAhDept) || ahDepts[0] || null,
    [ahDepts, selectedAhDept]
  );

  const curSurgObj = useMemo(
    () => electiveSurgeries.find((s) => s.id === selectedSurgery) || electiveSurgeries[0] || null,
    [electiveSurgeries, selectedSurgery]
  );

  const clusterById = useMemo(() => {
    const m = {};
    clusters.forEach((c) => {
      m[c.id] = c;
    });
    return m;
  }, [clusters]);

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
    <aside className={`inspector ${isPeek ? 'sheet-peek' : ''}`} aria-label="HA Specialist Outpatient Waiting Times">
      <div
        className="sheet-handle"
        onClick={() => setIsPeek((v) => !v)}
        title={isZh ? '點擊縮細／展開面板' : 'Tap to collapse / expand'}
      />
      {/* Header */}
      <div
        className="inspector-header"
        style={{
          background: 'linear-gradient(135deg, #0f766e, #0369a1)',
          color: '#fff',
          ...(isPeek ? { padding: '8px 12px 10px' } : {}),
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14.5, fontWeight: 900 }}>
                🩺 {isZh ? '醫院專科 · 專職醫療 · 預約手術' : 'HA Specialist, Allied & Surgery'}
              </span>
              <span
                style={{
                  fontSize: 9.8,
                  fontWeight: 800,
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.22)',
                }}
              >
                {isZh ? '8專科 · 12專職醫療 · 2手術' : '8 Specs · 12 Allied · 2 Surgeries'}
              </span>
            </div>
            {!isPeek && sopcData?.period && (
              <div style={{ fontSize: 10.2, opacity: 0.9, marginTop: 3 }}>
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
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', padding: '4px 7px' }}
              title={isPeek ? (isZh ? '展開' : 'Expand') : (isZh ? '縮細睇地圖' : 'Peek Map')}
            >
              {isPeek ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onClose}
              style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', padding: '4px 7px' }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </div>

      {!isPeek && (
        <div className="inspector-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {!sopcData ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 12, color: '#64748b' }}>
              🔄 {isZh ? '正在載入醫管局專科門診官方輪候數據…' : 'Loading official HA SOPC data…'}
            </div>
          ) : (
            <>
              {/* 5-Tab Categorized Mode Switcher */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 5 }}>
                {[
                  { id: 'specialty', zh: '🩺 8 大專科門診', en: '🩺 8 Specialties', col: '#0f766e', bg: '#f0fdfa' },
                  { id: 'allied', zh: '🏃 物理治療/專職醫療 (12)', en: '🏃 Physio & Allied (12)', col: '#0284c7', bg: '#f0f9ff' },
                  { id: 'surgery', zh: '🔪 公立預約手術輪候', en: '🔪 Public Surgery Wait', col: '#7c3aed', bg: '#f5f3ff' },
                  { id: 'cluster', zh: '🏥 7 大醫院聯網／診所', en: '🏥 7 Clusters & Clinics', col: '#0369a1', bg: '#eff6ff' },
                  { id: 'private_price', zh: '💰 私院 vs 公立手術價錢 (13私院)', en: '💰 Private vs Public Surgery (13)', col: '#be123c', bg: '#fff1f2', span2: true },
                ].map((tab) => {
                  const act = viewMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setViewMode(tab.id)}
                      style={{
                        padding: '6px 6px',
                        borderRadius: 8,
                        fontSize: 11.2,
                        fontWeight: 800,
                        cursor: 'pointer',
                        border: act ? `1.8px solid ${tab.col}` : '1px solid var(--border-subtle)',
                        background: act ? tab.bg : '#ffffff',
                        color: act ? tab.col : '#475569',
                      }}
                    >
                      {isZh ? tab.zh : tab.en}
                    </button>
                  );
                })}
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

              {/* VIEW 3: 12 ALLIED HEALTH OUTPATIENT SERVICES (PHYSIOTHERAPY, OT, SPEECH, DIETETICS, ETC.) */}
              {viewMode === 'allied' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                    {ahDepts.map((d) => {
                      const act = d.id === curAhObj?.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSelectedAhDept(d.id)}
                          style={{
                            padding: '5px 4px',
                            borderRadius: 8,
                            border: `1.5px solid ${act ? d.color : '#e2e8f0'}`,
                            background: act ? d.color : '#ffffff',
                            color: act ? '#ffffff' : '#1e293b',
                            fontSize: 10.5,
                            fontWeight: 800,
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 1,
                          }}
                        >
                          <span style={{ fontSize: 13 }}>{d.emoji}</span>
                          <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                            {isZh ? d.zh : d.en.split(' ')[0]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {curAhObj && (
                    <div className="stat-card" style={{ borderColor: curAhObj.color, background: curAhObj.bg, display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 900, color: curAhObj.color }}>
                          {curAhObj.emoji} {isZh ? curAhObj.zh : curAhObj.en}
                        </span>
                        {curAhObj.haGo && (
                          <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 999, background: '#16a34a', color: '#ffffff' }}>
                            ✅ {isZh ? '支援 HA Go 預約通' : 'HA Go BookHA'}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11, color: '#334155', lineHeight: 1.48 }}>
                        {isZh ? curAhObj.descZh : curAhObj.descEn}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5, fontSize: 10.5, textAlign: 'center' }}>
                        <div style={{ background: '#ffffff', borderRadius: 7, padding: '5px 4px' }}>
                          <div style={{ color: '#64748b', fontSize: 9.8 }}>{isZh ? '提供服務醫院／門診' : 'Hospitals / Clinics'}</div>
                          <div className="num" style={{ fontWeight: 900, color: '#0f172a', fontSize: 13 }}>{curAhObj.clinicCount} {isZh ? '間' : ''}</div>
                        </div>
                        <div style={{ background: '#ffffff', borderRadius: 7, padding: '5px 4px' }}>
                          <div style={{ color: '#64748b', fontSize: 9.8 }}>{isZh ? `${ahFy} 全年門診人次` : `${ahFy} Attendances`}</div>
                          <div className="num" style={{ fontWeight: 900, color: curAhObj.color, fontSize: 13 }}>{curAhObj.totalAttendances?.toLocaleString()}</div>
                        </div>
                      </div>
                      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 7, padding: '6px 8px', fontSize: 10.4, color: '#78350f', lineHeight: 1.45 }}>
                        ℹ️ {isZh
                          ? '醫管局開放數據目前並無公開物理治療等專職醫療的聯網輪候星期數；病人憑醫管局醫生轉介信可透過「HA Go 預約通」或親臨下列提供服務的醫院部門查詢實際排期（按緊急程度分流）。'
                          : 'HA Open Data does not publish cluster wait-week tables for Allied Health; patients with an HA doctor referral can book & check exact dates via HA Go ("BookHA") or the departments below.'}
                      </div>
                    </div>
                  )}

                  {curAhObj && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#475569' }}>
                        🏥 {isZh ? `提供「${curAhObj.zh}」門診的醫管局醫院／診所（按年度服務量排序）` : `HA Hospitals/Clinics Offering ${curAhObj.en}`}
                      </div>
                      {(curAhObj.clinics || []).map((row, idx) => {
                        const cl = clusterById[row.clusterId];
                        return (
                          <div
                            key={`${row.clinicZh}-${idx}`}
                            style={{
                              padding: '8px 9px',
                              borderRadius: 9,
                              border: '1px solid var(--border-subtle)',
                              background: '#ffffff',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 4,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                              <button
                                type="button"
                                onClick={() => focusHospitalByName(row.clinicZh)}
                                style={{
                                  border: 'none',
                                  background: 'transparent',
                                  padding: 0,
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                  fontSize: 12,
                                  fontWeight: 800,
                                  color: '#0f172a',
                                }}
                              >
                                {idx + 1}. {row.clinicZh} 📍
                              </button>
                              <span className="num" style={{ fontSize: 10.2, fontWeight: 800, color: curAhObj.color, flexShrink: 0 }}>
                                {row.attendances?.toLocaleString()} {isZh ? '人次/年' : '/yr'}
                              </span>
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center', fontSize: 10 }}>
                              <span style={{ color: '#64748b' }}>{cl ? (isZh ? cl.shortZh : cl.shortEn) : ''}</span>
                              <span style={{ background: '#fffbeb', color: '#92400e', border: '1px solid #fde68a', padding: '1px 6px', borderRadius: 999, fontWeight: 700 }}>
                                ⏱ {isZh ? '醫管局無公開輪候週數（按轉介分流）' : 'Wait time not published by HA'}
                              </span>
                            </div>
                            {row.phone && (
                              <div style={{ fontSize: 10.5, color: '#0b5cab', fontWeight: 700 }}>
                                📞{' '}
                                <a
                                  href={`tel:${String(row.phone).split('/')[0].replace(/[^0-9+]/g, '')}`}
                                  style={{ color: '#0b5cab', textDecoration: 'none' }}
                                >
                                  {row.phone}
                                </a>
                                <span style={{ color: '#64748b', fontWeight: 500 }}>
                                  {isZh ? '（致電部門查詢即時排期）' : ' (Call dept for queue)'}
                                </span>
                              </div>
                            )}
                            {row.loc && (
                              <div style={{ fontSize: 10.2, color: '#475569' }}>
                                📍 {row.loc}
                              </div>
                            )}
                            {row.hours && (
                              <div style={{ fontSize: 10, color: '#64748b', lineHeight: 1.4 }}>
                                🕒 {row.hours}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* VIEW 4: ELECTIVE SURGERY WAITING TIMES (CATARACT & TOTAL JOINT REPLACEMENT) */}
              {viewMode === 'surgery' && (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {electiveSurgeries.map((sg) => {
                      const act = sg.id === curSurgObj?.id;
                      return (
                        <button
                          key={sg.id}
                          type="button"
                          onClick={() => setSelectedSurgery(sg.id)}
                          style={{
                            padding: '8px 6px',
                            borderRadius: 8,
                            border: `1.8px solid ${act ? sg.color : '#e2e8f0'}`,
                            background: act ? sg.color : '#ffffff',
                            color: act ? '#ffffff' : '#1e293b',
                            fontSize: 11.5,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {sg.emoji} {isZh ? sg.zh : sg.en}
                        </button>
                      );
                    })}
                  </div>

                  {curSurgObj && (
                    <>
                      <div className="stat-card" style={{ borderColor: curSurgObj.color, background: curSurgObj.bg }}>
                        <div style={{ fontSize: 13, fontWeight: 900, color: curSurgObj.color, marginBottom: 3 }}>
                          {curSurgObj.emoji} {isZh ? curSurgObj.zh : curSurgObj.en}
                        </div>
                        <div style={{ fontSize: 10.8, color: '#334155', lineHeight: 1.45 }}>
                          {isZh ? curSurgObj.descZh : curSurgObj.descEn}
                        </div>
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                        {clusters
                          .map((cl) => ({ ...cl, row: curSurgObj.byCluster?.[cl.id] || {} }))
                          .sort((a, b) => (a.row.medianMonths ?? 999) - (b.row.medianMonths ?? 999))
                          .map((cl, idx) => {
                            const r = cl.row;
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
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                                  <span style={{ fontSize: 12.2, fontWeight: 900, color: '#0f172a' }}>
                                    {idx + 1}. {isZh ? cl.zh : cl.en}
                                    {idx === 0 && (
                                      <span style={{ marginLeft: 5, fontSize: 9.8, fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#16a34a', color: '#fff' }}>
                                        🏆 {isZh ? '最快聯網' : 'Fastest'}
                                      </span>
                                    )}
                                  </span>
                                  <span className="num" style={{ fontSize: 11.5, fontWeight: 900, color: curSurgObj.color }}>
                                    {isZh ? `中位 ${r.medianMonths ?? '—'} 個月` : `Med ${r.medianMonths ?? '—'} mos`}
                                  </span>
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, fontSize: 10, textAlign: 'center' }}>
                                  <div style={{ background: '#f0f9ff', borderRadius: 6, padding: '4px 2px' }}>
                                    <div style={{ color: '#0369a1' }}>{isZh ? '中位數' : 'Median'}</div>
                                    <div className="num" style={{ fontWeight: 900, color: '#0369a1' }}>{r.medianMonths ?? '—'} {isZh ? '月' : 'm'}</div>
                                  </div>
                                  <div style={{ background: '#fef2f2', borderRadius: 6, padding: '4px 2px' }}>
                                    <div style={{ color: '#b91c1c' }}>{isZh ? '90%最長' : '90th Pct'}</div>
                                    <div className="num" style={{ fontWeight: 900, color: '#b91c1c' }}>{r.p90Months ?? '—'} {isZh ? '月' : 'm'}</div>
                                  </div>
                                  <div style={{ background: '#fffbeb', borderRadius: 6, padding: '4px 2px' }}>
                                    <div style={{ color: '#b45309' }}>{isZh ? '輪候宗數' : 'Waitlist'}</div>
                                    <div className="num" style={{ fontWeight: 900, color: '#b45309' }}>{r.bookingWL?.toLocaleString() ?? '—'}</div>
                                  </div>
                                  <div style={{ background: '#f0fdf4', borderRadius: 6, padding: '4px 2px' }}>
                                    <div style={{ color: '#15803d' }}>{isZh ? '全年完成' : 'Done/yr'}</div>
                                    <div className="num" style={{ fontWeight: 900, color: '#15803d' }}>{r.performed?.toLocaleString() ?? '—'}</div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </>
                  )}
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

              {viewMode === 'private_price' && (() => {
                const activeSurg =
                  SURGERY_COMPARISONS.find((s) => s.id === selectedPriceSurg) || SURGERY_COMPARISONS[0];
                const sortedHosp = [...PRIVATE_HOSPITAL_TIERS].sort((a, b) => a.mult - b.mult);
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Public HA 2026 Fee Banner */}
                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 9,
                        background: 'linear-gradient(135deg, #ecfdf5 0%, #f0f9ff 100%)',
                        border: '1px solid #a7f3d0',
                        fontSize: 11,
                        lineHeight: 1.55,
                        color: '#0f172a',
                      }}
                    >
                      <div style={{ fontWeight: 800, color: '#065f46', marginBottom: 4 }}>
                        🏥 {isZh ? '醫管局公立醫院 2026 收費標準（符合資格人士）' : 'HA Public Hospital 2026 Fee Schedule (Eligible)'}
                      </div>
                      <div>• {isZh ? HA_PUBLIC_FEES_2026.aeZh : HA_PUBLIC_FEES_2026.aeEn}</div>
                      <div>• {isZh ? HA_PUBLIC_FEES_2026.sopcZh : HA_PUBLIC_FEES_2026.sopcEn}</div>
                      <div>• {isZh ? HA_PUBLIC_FEES_2026.inpatientZh : HA_PUBLIC_FEES_2026.inpatientEn}</div>
                      <div style={{ fontSize: 10.2, color: '#475569', marginTop: 4 }}>
                        {isZh ? HA_PUBLIC_FEES_2026.noteZh : HA_PUBLIC_FEES_2026.noteEn}
                      </div>
                    </div>

                    {/* 12 Common Surgeries Picker */}
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 5 }}>
                        🔪 {isZh ? '選擇常見手術／檢查項目（共 12 項）' : 'Select Surgery / Procedure (12 Common Procedures)'}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {SURGERY_COMPARISONS.map((s) => {
                          const on = s.id === activeSurg.id;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => setSelectedPriceSurg(s.id)}
                              style={{
                                padding: '4px 8px',
                                borderRadius: 999,
                                fontSize: 10.6,
                                fontWeight: on ? 800 : 600,
                                border: `1px solid ${on ? '#0f766e' : '#cbd5e1'}`,
                                background: on ? '#0f766e' : '#ffffff',
                                color: on ? '#ffffff' : '#334155',
                                cursor: 'pointer',
                              }}
                            >
                              {isZh ? `${s.catZh}·${s.zh.split('（')[0]}` : s.en}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Public vs Private Side-by-Side Summary Card */}
                    <div
                      style={{
                        borderRadius: 10,
                        border: '1px solid #cbd5e1',
                        background: '#ffffff',
                        padding: '10px 11px',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
                        {isZh ? activeSurg.zh : activeSurg.en}
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: 10,
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 999,
                            background: '#f1f5f9',
                            color: '#475569',
                          }}
                        >
                          {activeSurg.stayZh}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div style={{ padding: '7px 9px', borderRadius: 8, background: '#ecfdf5', border: '1px solid #a7f3d0' }}>
                          <div style={{ fontSize: 10.2, fontWeight: 800, color: '#047857' }}>
                            🏛️ {isZh ? '公立醫院（醫管局）' : 'Public (HA)'}
                          </div>
                          <div style={{ fontSize: 11.2, fontWeight: 800, color: '#0f172a', marginTop: 3 }}>
                            {activeSurg.publicFeeZh}
                          </div>
                          <div style={{ fontSize: 10.2, color: '#b45309', fontWeight: 700, marginTop: 3 }}>
                            ⏱ {isZh ? `排期：${activeSurg.publicWaitZh}` : `Wait: ${activeSurg.publicWaitZh}`}
                          </div>
                        </div>
                        <div style={{ padding: '7px 9px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
                          <div style={{ fontSize: 10.2, fontWeight: 800, color: '#1d4ed8' }}>
                            🏨 {isZh ? '私家醫院（全港中位參考）' : 'Private (HK Median)'}
                          </div>
                          <div style={{ fontSize: 12.5, fontWeight: 800, color: '#0f172a', marginTop: 3 }}>
                            HK${activeSurg.basePrivateMed.toLocaleString()}
                          </div>
                          <div style={{ fontSize: 10.2, color: '#15803d', fontWeight: 700, marginTop: 3 }}>
                            ⚡ {isZh ? `排期：${activeSurg.privateWaitZh}` : `Wait: ${activeSurg.privateWaitZh}`}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* All 13 Private Hospitals Breakdown */}
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#334155', marginBottom: 5 }}>
                        🏥 {isZh ? '全港 13 間私家醫院估算收費及房價比較（由親民至高階排序）' : 'All 13 HK Private Hospitals — Est. Surgery & Ward Fees'}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {sortedHosp.map((h) => {
                          const est = estimatePrivateHospitalPrice(activeSurg.basePrivateMed, h.mult);
                          const matchedPoi = HOSPITALS.find(
                            (p) =>
                              (p.name_zh && (p.name_zh.includes(h.zh.slice(0, 3)) || h.zh.includes(p.name_zh.slice(0, 3)))) ||
                              (p.name_en && p.name_en.toLowerCase().includes(h.en.toLowerCase().slice(0, 7)))
                          );
                          return (
                            <div
                              key={h.id}
                              style={{
                                padding: '8px 10px',
                                borderRadius: 8,
                                border: '1px solid var(--border-subtle)',
                                background: '#ffffff',
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                                <div>
                                  <div style={{ fontSize: 11.8, fontWeight: 800, color: '#0f172a' }}>
                                    {isZh ? h.zh : h.en}{' '}
                                    <span style={{ fontSize: 10, fontWeight: 600, color: '#64748b' }}>
                                      ({h.areaZh})
                                    </span>
                                  </div>
                                  <div style={{ fontSize: 10.2, color: '#475569', marginTop: 2 }}>
                                    {h.pkgNoteZh}
                                  </div>
                                </div>
                                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                                  <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f766e' }}>
                                    HK${est.low.toLocaleString()}–${est.high.toLocaleString()}
                                  </div>
                                  <div style={{ fontSize: 9.8, color: '#64748b' }}>
                                    {isZh ? `中位 ~HK$${est.med.toLocaleString()}` : `Med ~HK$${est.med.toLocaleString()}`}
                                  </div>
                                </div>
                              </div>
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 6,
                                  marginTop: 6,
                                  paddingTop: 5,
                                  borderTop: '1px dashed #e2e8f0',
                                  fontSize: 10,
                                  color: '#475569',
                                }}
                              >
                                <span>
                                  🛏 {isZh ? `標準 $${h.wardStd} · 半私家 $${h.wardSemi} · 私家 $${h.wardPriv}/日` : `Std $${h.wardStd} · Semi $${h.wardSemi} · Priv $${h.wardPriv}/d`}
                                  {' · '}
                                  🩺 {isZh ? `門診 $${h.opd}` : `OPD $${h.opd}`}
                                </span>
                                {matchedPoi && Number.isFinite(matchedPoi.lat) && Number.isFinite(matchedPoi.lng) && onFocusPoi && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onFocusPoi(matchedPoi.lat, matchedPoi.lng, 'private_hospitals', {
                                        ...matchedPoi,
                                        overlayKey: 'private_hospitals',
                                      })
                                    }
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 3,
                                      padding: '2px 6px',
                                      borderRadius: 6,
                                      border: '1px solid #cbd5e1',
                                      background: '#f8fafc',
                                      color: '#0369a1',
                                      fontSize: 10,
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <MapPin size={10} /> {isZh ? '地圖定位' : 'Map'}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div style={{ fontSize: 10, color: '#64748b', marginTop: 6, lineHeight: 1.45 }}>
                        ※ {isZh
                          ? '以上私家醫院手術估算參考衞生署及香港私家醫院聯會公開歷史收費統計（標準房總賬單範圍，已包含醫院費、手術室、麻醉及醫生費估算），實際收費視乎病情複雜程度、主診醫生定價及自選耗材而定。'
                          : 'Private hospital estimates are based on DH / PHA historical bill statistics (standard ward all-inclusive estimate); actual bills depend on doctor fees, room class, and consumables.'}
                      </div>
                    </div>
                  </div>
                );
              })()}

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
