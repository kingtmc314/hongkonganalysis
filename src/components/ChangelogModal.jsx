import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, History, Sparkles, X } from 'lucide-react';
import {
  APP_RELEASE_DATE,
  APP_VERSION,
  CHANGELOG_RELEASES,
  QUICK_GUIDE_SECTIONS,
} from '../data/changelogData';

const TYPE_STYLE = {
  feat: { zh: '新功能', en: 'Feature', bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  improve: { zh: '優化', en: 'Improve', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
  fix: { zh: '修復', en: 'Fix', bg: '#fef3c7', color: '#b45309', border: '#fde68a' },
};

export default function ChangelogModal({
  lang,
  isOpen,
  onClose,
  initialTab = 'changelog',
  liveUpdatedAt,
}) {
  const isZh = lang === 'zh';
  const [tab, setTab] = useState(initialTab);
  const [filterType, setFilterType] = useState('all');

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab || 'changelog');
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="changelog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isZh ? '版本歷程與使用說明書' : 'Version History & User Guide'}
      onClick={onClose}
    >
      <div className="changelog-modal" onClick={(e) => e.stopPropagation()}>
        <div className="changelog-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {isZh ? '港脈通 HK Pulse' : 'HK Pulse (港脈通)'}
                </span>
                <span
                  className="num"
                  style={{
                    background: 'var(--accent-primary)',
                    color: '#fff',
                    fontSize: 11,
                    fontWeight: 800,
                    padding: '2px 8px',
                    borderRadius: 999,
                  }}
                >
                  {APP_VERSION}
                </span>
                <span className="num" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {isZh ? `最新更新：${APP_RELEASE_DATE}` : `Updated ${APP_RELEASE_DATE}`}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                {isZh
                  ? '香港全能實時生活與地圖平台（原 HK InfoMap Pro）— 版本更新歷程及操作手冊'
                  : 'Hong Kong All-in-One Live Civic Map (formerly HK InfoMap Pro) — Release Notes & Guide'}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <a
                href="https://github.com/kingtmc314/hongkonganalysis/commits/main"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm"
                style={{ textDecoration: 'none', fontSize: 11 }}
              >
                <ExternalLink size={12} />
                <span>GitHub</span>
              </a>
              <button
                type="button"
                className="btn btn-sm"
                onClick={onClose}
                style={{ padding: '4px 6px' }}
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`pill-btn ${tab === 'changelog' ? 'active' : ''}`}
                onClick={() => setTab('changelog')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '4px 10px' }}
              >
                <History size={13} />
                <span>{isZh ? '版本歷程與更新日誌' : 'Version History'}</span>
              </button>
              <button
                type="button"
                className={`pill-btn ${tab === 'guide' ? 'active' : ''}`}
                onClick={() => setTab('guide')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, padding: '4px 10px' }}
              >
                <BookOpen size={13} />
                <span>{isZh ? '點用？操作說明書' : 'User Guide'}</span>
              </button>
            </div>

            {tab === 'changelog' && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {[
                  { id: 'all', zh: '全部', en: 'All' },
                  { id: 'feat', zh: '新功能', en: 'Features' },
                  { id: 'improve', zh: '優化', en: 'Improvements' },
                  { id: 'fix', zh: '修復', en: 'Fixes' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`chip-pill ${filterType === f.id ? 'active' : ''}`}
                    onClick={() => setFilterType(f.id)}
                    style={{ fontSize: 11, padding: '2px 8px' }}
                  >
                    {isZh ? f.zh : f.en}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="changelog-body">
          {/* Live System Sync Strip */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 8,
              padding: '8px 11px',
              borderRadius: 10,
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              fontSize: 11.5,
              color: '#1e3a8a',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={13} color="#2563eb" />
              <span>
                <strong>Vercel：</strong>hongkonganalysis.kingaihome.org · <strong>GitHub Pages：</strong>kingtmc314.github.io/hongkonganalysis
              </span>
            </div>
            {liveUpdatedAt && (
              <span className="num" style={{ fontSize: 11, color: '#047857', fontWeight: 700 }}>
                🟢 {isZh ? `實時數據同步於 ${new Date(liveUpdatedAt).toLocaleTimeString()}` : `Live synced ${new Date(liveUpdatedAt).toLocaleTimeString()}`}
              </span>
            )}
          </div>

          {tab === 'changelog' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {CHANGELOG_RELEASES.map((rel) => {
                const items = rel.items.filter((it) => filterType === 'all' || it.type === filterType);
                if (!items.length) return null;
                return (
                  <div key={rel.version} className="changelog-timeline-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            className="num"
                            style={{
                              background: rel.latest ? '#0b5cab' : '#e2e8f0',
                              color: rel.latest ? '#ffffff' : '#0f172a',
                              fontWeight: 800,
                              fontSize: 11.5,
                              padding: '2px 8px',
                              borderRadius: 6,
                            }}
                          >
                            {rel.version}
                          </span>
                          {rel.latest && (
                            <span style={{ background: '#dcfce7', color: '#15803d', fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 999 }}>
                              LATEST
                            </span>
                          )}
                          <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>
                            {isZh ? rel.titleZh : rel.titleEn}
                          </strong>
                        </div>
                        {(rel.highlightsZh || rel.highlightsEn) && (
                          <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 4, lineHeight: 1.5 }}>
                            {isZh ? rel.highlightsZh : rel.highlightsEn}
                          </div>
                        )}
                      </div>
                      <span className="num" style={{ fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>
                        {rel.date}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
                      {items.map((it, idx) => {
                        const meta = TYPE_STYLE[it.type] || TYPE_STYLE.feat;
                        return (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 7,
                              fontSize: 12,
                              lineHeight: 1.5,
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span
                              style={{
                                background: meta.bg,
                                color: meta.color,
                                border: `1px solid ${meta.border}`,
                                fontSize: 10,
                                fontWeight: 800,
                                padding: '0 6px',
                                borderRadius: 4,
                                flexShrink: 0,
                                marginTop: 2,
                              }}
                            >
                              {isZh ? meta.zh : meta.en}
                            </span>
                            <span>{isZh ? it.zh : it.en}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {QUICK_GUIDE_SECTIONS.map((sec, idx) => (
                <div key={idx} className="changelog-timeline-card">
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 6 }}>
                    {sec.emoji} {isZh ? sec.titleZh : sec.titleEn}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                    {(isZh ? sec.stepsZh : sec.stepsEn).map((st, sIdx) => (
                      <li key={sIdx}>{st}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
