/**
 * Modern minimalist geometric vector SVG map pin icons (Apple/Google Maps style).
 * Replaces traditional OS emoji pins with crisp, consistent, high-contrast vector glyphs.
 */

const SVG_GLYPHS = {
  // Traffic accident / exclamation diamond
  accident:
    '<path d="M12 3.5L21 19H3L12 3.5Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><line x1="12" y1="9.5" x2="12" y2="13.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1.15" fill="currentColor"/>',
  // Traffic congestion / double chevron pulse
  congestion:
    '<path d="M5 12h14M14.5 7.5L19 12l-4.5 4.5M9.5 7.5L14 12l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>',
  // Roadworks / geometric barrier
  roadworks:
    '<rect x="3.5" y="7" width="17" height="6" rx="1.6" fill="none" stroke="currentColor" stroke-width="2"/><line x1="7" y1="13" x2="7" y2="19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="17" y1="13" x2="17" y2="19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="9" y1="7" x2="11.5" y2="13" stroke="currentColor" stroke-width="1.8"/><line x1="14" y1="7" x2="16.5" y2="13" stroke="currentColor" stroke-width="1.8"/>',
  // Water burst / droplet
  water:
    '<path d="M12 3.2C12 3.2 6.2 10.2 6.2 14.4a5.8 5.8 0 0 0 11.6 0C17.8 10.2 12 3.2 12 3.2Z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M9.6 15.2a2.5 2.5 0 0 0 2.4 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  // Power outage / sharp bolt
  power:
    '<path d="M13.2 2.8L5.8 13h5.4l-1.4 8.2L18.2 11h-5.4l.4-8.2Z" fill="currentColor"/>',
  // Live news / modern radar/headline card
  news:
    '<rect x="4" y="4.5" width="16" height="15" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="8" y1="9" x2="16" y2="9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="8" y1="12.5" x2="14" y2="12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><line x1="8" y1="15.8" x2="12" y2="15.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  // Breaking news / broadcast pulse
  breaking:
    '<circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.8 4.8a10.2 10.2 0 0 0 0 14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  // Tunnel arch portal
  tunnel:
    '<path d="M4 19V11a8 8 0 0 1 16 0v8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M8.5 19v-6.5a3.5 3.5 0 0 1 7 0V19" fill="none" stroke="currentColor" stroke-width="1.9"/><line x1="2.5" y1="19" x2="21.5" y2="19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  // Suspension bridge
  bridge:
    '<path d="M3 16h18M6.5 6.5v11.5M17.5 6.5v11.5M3 11.5c1.8 0 3.5-2.5 3.5-5M17.5 6.5c0 2.5 1.7 5 3.5 5M6.5 6.5c1.8 4.5 9.2 4.5 11 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  // Highway / expressway
  highway:
    '<path d="M8 3.5L4.5 20.5M16 3.5l3.5 17M12 5v3M12 11v3M12 17v3" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  // Event / sparkle star
  event:
    '<path d="M12 3l2.3 5.7L20 11l-5.7 2.3L12 19l-2.3-5.7L4 11l5.7-2.3L12 3Z" fill="currentColor"/>',
  // Cleared / check
  cleared:
    '<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  // Notice / info
  notice:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><line x1="12" y1="10.5" x2="12" y2="16" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/>',
  // Geology / layered mountain & hexagonal rock
  geology:
    '<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M4 13l5-3.5 4 3 3-2.5 4 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  // History / classical heritage columns
  history:
    '<path d="M4 9L12 4l8 5H4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><line x1="6.5" y1="9" x2="6.5" y2="17.5" stroke="currentColor" stroke-width="2"/><line x1="12" y1="9" x2="12" y2="17.5" stroke="currentColor" stroke-width="2"/><line x1="17.5" y1="9" x2="17.5" y2="17.5" stroke="currentColor" stroke-width="2"/><line x1="3.5" y1="19.5" x2="20.5" y2="19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};

export function renderSvgGlyph(type = 'notice', size = 14) {
  const path = SVG_GLYPHS[type] || SVG_GLYPHS.notice;
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="display:block;flex-shrink:0" aria-hidden="true">${path}</svg>`;
}

/**
 * Modern circular/squircle vector map badge (no OS emoji)
 */
export function buildVectorPinHtml({
  type = 'notice',
  bg = '#0f172a',
  size = 26,
  pulse = false,
  label = '',
}) {
  const glyphSize = Math.round(size * 0.56);
  const pulseRing = pulse
    ? `<span style="position:absolute;inset:-4px;border-radius:999px;border:2px solid ${bg};opacity:0.45;animation:hkPinPulse 1.8s ease-out infinite;pointer-events:none;"></span>`
    : '';

  if (label) {
    return `<div style="position:relative;display:inline-flex;align-items:center;gap:4px;background:${bg};color:#ffffff;padding:3px 8px 3px 5px;border-radius:999px;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.28);font-family:Inter,'Noto Sans TC',sans-serif;font-size:10.5px;font-weight:800;white-space:nowrap;line-height:1;">
      ${pulseRing}
      <span style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border-radius:999px;background:rgba(255,255,255,0.18);">${renderSvgGlyph(type, 11)}</span>
      <span>${label}</span>
    </div>`;
  }

  return `<div style="position:relative;width:${size}px;height:${size}px;border-radius:${Math.round(size * 0.34)}px;background:${bg};color:#ffffff;display:flex;align-items:center;justify-content:center;border:2px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.32);">
    ${pulseRing}
    ${renderSvgGlyph(type, glyphSize)}
  </div>`;
}
