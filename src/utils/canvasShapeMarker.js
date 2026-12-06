import L from 'leaflet';

/**
 * Custom 60fps Canvas Shape Marker extending L.CircleMarker so high-volume map layers
 * (thousands of Bus Stops, GMB Stops, Schools, Banks, Toilets, Convenience Stores, Recycling Points)
 * render as crisp geometric symbols & directional bus stop signplates on a single Leaflet Canvas.
 * Hit testing automatically works cleanly because Leaflet Canvas checks proximity inside this._radius.
 */
const CanvasShapeMarker = L.CircleMarker.extend({
  options: {
    shape: 'roundedRect', // 'busStopDir' | 'diamond' | 'hexagon' | 'triangle' | 'house' | 'roundedRect'
    bearing: null,
    isShared: false,
    radius: 5,
  },

  _updatePath() {
    const renderer = this._renderer;
    if (!renderer || !renderer._drawing || this._empty()) return;

    const ctx = renderer._ctx;
    if (!ctx) {
      renderer._updateCircle(this);
      return;
    }

    const p = this._point;
    const r = Math.max(Math.round(this._radius), 1);
    const shape = this.options.shape || 'roundedRect';

    const drawRoundedRect = (cx, cy, halfW, halfH, cr) => {
      const x = cx - halfW;
      const y = cy - halfH;
      const w = halfW * 2;
      const h = halfH * 2;
      const c = Math.min(cr, halfW, halfH);
      ctx.beginPath();
      ctx.moveTo(x + c, y);
      ctx.lineTo(x + w - c, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + c);
      ctx.lineTo(x + w, y + h - c);
      ctx.quadraticCurveTo(x + w, y + h, x + w - c, y + h);
      ctx.lineTo(x + c, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - c);
      ctx.lineTo(x, y + c);
      ctx.quadraticCurveTo(x, y, x + c, y);
      ctx.closePath();
    };

    const drawRegularPoly = (cx, cy, rad, sides, startAngle = -Math.PI / 2) => {
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = startAngle + (i * Math.PI * 2) / sides;
        const px = cx + rad * Math.cos(a);
        const py = cy + rad * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    ctx.save();

    if (shape === 'busStopDir') {
      const hasBearing =
        this.options.bearing !== null &&
        this.options.bearing !== undefined &&
        Number.isFinite(Number(this.options.bearing));
      const halfW = this.options.isShared ? r * 1.15 : r * 0.92;
      const halfH = r * 0.92;

      if (hasBearing) {
        // Draw clean directional signplate (rounded base + pointing chevron nose in compass heading)
        const angle = ((Number(this.options.bearing) - 90) * Math.PI) / 180;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const tr = (lx, ly) => [p.x + lx * cos - ly * sin, p.y + lx * sin + ly * cos];

        const nose = r * 1.48;
        const back = -r * 0.85;
        const shoulder = r * 0.55;
        const hw = halfW;

        const [x0, y0] = tr(nose, 0);
        const [x1, y1] = tr(shoulder, hw);
        const [x2, y2] = tr(back, hw * 0.88);
        const [x3, y3] = tr(back, -hw * 0.88);
        const [x4, y4] = tr(shoulder, -hw);

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.lineTo(x3, y3);
        ctx.lineTo(x4, y4);
        ctx.closePath();
        renderer._fillStroke(ctx, this);
      } else {
        // Non-directional terminus / shared hub -> clean wide rounded pill signplate
        drawRoundedRect(p.x, p.y, halfW, halfH, r * 0.42);
        renderer._fillStroke(ctx, this);
      }

      // Crisp inner roof bar mark on medium/large bus stops for instant bus-sign silhouette
      if (r >= 5) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.25;
        ctx.lineCap = 'round';
        ctx.moveTo(p.x - r * 0.36, p.y);
        ctx.lineTo(p.x + r * 0.36, p.y);
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (shape === 'diamond') {
      const s = r * 1.15;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - s);
      ctx.lineTo(p.x + s, p.y);
      ctx.lineTo(p.x, p.y + s);
      ctx.lineTo(p.x - s, p.y);
      ctx.closePath();
      renderer._fillStroke(ctx, this);
    } else if (shape === 'hexagon') {
      drawRegularPoly(p.x, p.y, r * 1.12, 6, -Math.PI / 6);
      renderer._fillStroke(ctx, this);
    } else if (shape === 'triangle') {
      drawRegularPoly(p.x, p.y, r * 1.25, 3, -Math.PI / 2);
      renderer._fillStroke(ctx, this);
    } else if (shape === 'house') {
      const hw = r * 1.02;
      const top = p.y - r * 1.18;
      const eave = p.y - r * 0.25;
      const bot = p.y + r * 0.95;
      ctx.beginPath();
      ctx.moveTo(p.x, top);
      ctx.lineTo(p.x + hw, eave);
      ctx.lineTo(p.x + hw * 0.86, bot);
      ctx.lineTo(p.x - hw * 0.86, bot);
      ctx.lineTo(p.x - hw, eave);
      ctx.closePath();
      renderer._fillStroke(ctx, this);
    } else if (shape === 'emojiBadge' && this.options.emoji) {
      // Crisp white circular badge with category-colored ring + centered category emoji on Canvas (60fps, zero DOM)
      const rad = Math.max(r, 8);
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.96;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = this.options.fillColor || '#0284c7';
      ctx.stroke();

      const fontSize = Math.round(rad * 1.22);
      ctx.font = `${fontSize}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 1;
      ctx.fillText(this.options.emoji, p.x, p.y + 0.5);
    } else {
      // 'roundedRect' default
      const hw = r * 0.92;
      drawRoundedRect(p.x, p.y, hw, hw, r * 0.45);
      renderer._fillStroke(ctx, this);
    }

    ctx.restore();
  },
});

export function createShapeMarker(latlng, options = {}) {
  return new CanvasShapeMarker(latlng, options);
}
