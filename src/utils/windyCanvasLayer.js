/**
 * Windy.com-style Animated HTML5 Canvas Overlay for Leaflet
 * Driven 100% by Live Hong Kong Observatory (HKO) Regional Weather Data:
 *  - Smooth bilinear/IDW color field for Wind Speed, Air Temperature, Relative Humidity, or Pressure
 *  - 340+ animated flowing wind-streamline particles with smooth fading trails
 */

import L from 'leaflet';
import { interpolateScalarAt, interpolateWindAt } from '../services/liveWindRadarApi';

function lerpColor(stops, val) {
  if (val <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (val <= stops[i][0]) {
      const t = (val - stops[i - 1][0]) / Math.max(1e-6, stops[i][0] - stops[i - 1][0]);
      const a = stops[i - 1][1];
      const b = stops[i][1];
      return [
        Math.round(a[0] + (b[0] - a[0]) * t),
        Math.round(a[1] + (b[1] - a[1]) * t),
        Math.round(a[2] + (b[2] - a[2]) * t),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

const PALETTES = {
  wind: [
    [0, [14, 116, 144]],
    [10, [16, 185, 129]],
    [22, [34, 197, 94]],
    [35, [234, 179, 8]],
    [50, [249, 115, 22]],
    [70, [220, 38, 38]],
    [95, [147, 51, 234]],
  ],
  temp: [
    [8, [37, 99, 235]],
    [15, [6, 182, 212]],
    [21, [34, 197, 94]],
    [26, [234, 179, 8]],
    [31, [249, 115, 22]],
    [36, [220, 38, 38]],
  ],
  humidity: [
    [35, [245, 158, 11]],
    [55, [132, 204, 22]],
    [72, [20, 184, 166]],
    [85, [14, 165, 233]],
    [96, [37, 99, 235]],
  ],
  pressure: [
    [995, [220, 38, 38]],
    [1005, [249, 115, 22]],
    [1012, [234, 179, 8]],
    [1018, [16, 185, 129]],
    [1025, [37, 99, 235]],
  ],
};

export function createWindyCanvasLayer({ weatherData, mode = 'wind' }) {
  const WindyLayer = L.Layer.extend({
    onAdd(map) {
      this._map = map;
      this._mode = mode;
      this._data = weatherData;

      const pane = map.getPane('overlayPane');
      const wrap = L.DomUtil.create('div', 'hk-windy-canvas-wrap');
      wrap.style.position = 'absolute';
      wrap.style.top = '0';
      wrap.style.left = '0';
      wrap.style.pointerEvents = 'none';
      wrap.style.zIndex = '380';

      this._bgCanvas = document.createElement('canvas');
      this._bgCanvas.style.position = 'absolute';
      this._bgCanvas.style.top = '0';
      this._bgCanvas.style.left = '0';
      this._bgCanvas.style.opacity = mode === 'rain' ? '0.18' : '0.46';

      this._ptCanvas = document.createElement('canvas');
      this._ptCanvas.style.position = 'absolute';
      this._ptCanvas.style.top = '0';
      this._ptCanvas.style.left = '0';

      wrap.appendChild(this._bgCanvas);
      wrap.appendChild(this._ptCanvas);
      pane.appendChild(wrap);
      this._wrap = wrap;

      this._particles = [];
      this._rafId = null;

      this._reset = this._reset.bind(this);
      map.on('moveend zoomend resize', this._reset);
      this._reset();
      this._startAnim();
    },

    onRemove(map) {
      map.off('moveend zoomend resize', this._reset);
      if (this._rafId) cancelAnimationFrame(this._rafId);
      if (this._wrap && this._wrap.parentNode) {
        this._wrap.parentNode.removeChild(this._wrap);
      }
      this._map = null;
    },

    _reset() {
      if (!this._map) return;
      const size = this._map.getSize();
      const topLeft = this._map.containerPointToLayerPoint([0, 0]);
      L.DomUtil.setPosition(this._wrap, topLeft);

      this._w = Math.max(1, size.x);
      this._h = Math.max(1, size.y);
      this._bgCanvas.width = this._w;
      this._bgCanvas.height = this._h;
      this._ptCanvas.width = this._w;
      this._ptCanvas.height = this._h;

      // Precompute coarse screen grid (e.g., 36x28) for fast 60fps particle lookup & smooth background fill
      const cols = 38;
      const rows = 28;
      this._cols = cols;
      this._rows = rows;
      this._gridU = new Float32Array(cols * rows);
      this._gridV = new Float32Array(cols * rows);
      this._gridVal = new Float32Array(cols * rows);

      const stations = this._data?.stations || [];
      const scalarPts =
        this._mode === 'temp'
          ? this._data?.temps || []
          : this._mode === 'humidity'
          ? this._data?.humidities || []
          : this._mode === 'pressure'
          ? this._data?.pressures || []
          : null;

      for (let r = 0; r < rows; r++) {
        const py = (r / (rows - 1)) * this._h;
        for (let c = 0; c < cols; c++) {
          const px = (c / (cols - 1)) * this._w;
          const ll = this._map.containerPointToLatLng([px, py]);
          const idx = r * cols + c;
          const vec = interpolateWindAt(ll.lat, ll.lng, stations);
          if (vec) {
            this._gridU[idx] = vec.u;
            this._gridV[idx] = vec.v;
          }
          if (scalarPts && scalarPts.length) {
            const sv = interpolateScalarAt(ll.lat, ll.lng, scalarPts);
            this._gridVal[idx] = sv != null ? sv : 0;
          } else {
            this._gridVal[idx] = vec ? vec.speedKmh : 0;
          }
        }
      }

      this._drawHeatmap();
      this._initParticles();
    },

    _drawHeatmap() {
      const ctx = this._bgCanvas.getContext('2d');
      ctx.clearRect(0, 0, this._w, this._h);
      if (this._mode === 'rain') return; // RainViewer radar tiles provide the rain color field

      const pal = PALETTES[this._mode] || PALETTES.wind;
      const off = document.createElement('canvas');
      off.width = this._cols;
      off.height = this._rows;
      const octx = off.getContext('2d');
      const img = octx.createImageData(this._cols, this._rows);

      for (let i = 0; i < this._cols * this._rows; i++) {
        const val = this._gridVal[i];
        const [r, g, b] = lerpColor(pal, val);
        const o = i * 4;
        img.data[o] = r;
        img.data[o + 1] = g;
        img.data[o + 2] = b;
        img.data[o + 3] = 225;
      }
      octx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, 0, 0, this._w, this._h);
    },

    _initParticles() {
      const count = Math.min(380, Math.max(180, Math.round((this._w * this._h) / 3600)));
      this._particles = [];
      for (let i = 0; i < count; i++) {
        this._particles.push({
          x: Math.random() * this._w,
          y: Math.random() * this._h,
          age: Math.floor(Math.random() * 75),
          maxAge: 55 + Math.floor(Math.random() * 45),
        });
      }
      const pctx = this._ptCanvas.getContext('2d');
      pctx.clearRect(0, 0, this._w, this._h);
    },

    _sampleGrid(x, y) {
      const fx = Math.max(0, Math.min(this._cols - 1.001, (x / this._w) * (this._cols - 1)));
      const fy = Math.max(0, Math.min(this._rows - 1.001, (y / this._h) * (this._rows - 1)));
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const i00 = y0 * this._cols + x0;
      const i10 = i00 + 1;
      const i01 = i00 + this._cols;
      const i11 = i01 + 1;

      const u =
        (this._gridU[i00] * (1 - tx) + this._gridU[i10] * tx) * (1 - ty) +
        (this._gridU[i01] * (1 - tx) + this._gridU[i11] * tx) * ty;
      const v =
        (this._gridV[i00] * (1 - tx) + this._gridV[i10] * tx) * (1 - ty) +
        (this._gridV[i01] * (1 - tx) + this._gridV[i11] * tx) * ty;
      return { u, v };
    },

    _startAnim() {
      const pctx = this._ptCanvas.getContext('2d');
      const step = () => {
        if (!this._map) return;
        // Fade previous frame to create sleek Windy.com streamline trails
        pctx.globalCompositeOperation = 'destination-in';
        pctx.fillStyle = 'rgba(0, 0, 0, 0.91)';
        pctx.fillRect(0, 0, this._w, this._h);
        pctx.globalCompositeOperation = 'source-over';

        pctx.lineWidth = 1.95;
        pctx.lineCap = 'round';

        for (let i = 0; i < this._particles.length; i++) {
          const p = this._particles[i];
          if (p.age >= p.maxAge || p.x < 0 || p.x > this._w || p.y < 0 || p.y > this._h) {
            p.x = Math.random() * this._w;
            p.y = Math.random() * this._h;
            p.age = 0;
            continue;
          }
          const { u, v } = this._sampleGrid(p.x, p.y);
          const spd = Math.sqrt(u * u + v * v);
          if (spd < 0.15) {
            p.age = p.maxAge;
            continue;
          }
          // Scale velocity for crisp visible flow (u = east, v = north -> screen y is -v)
          const scale = 0.115;
          const nx = p.x + u * scale;
          const ny = p.y - v * scale;

          pctx.beginPath();
          pctx.strokeStyle =
            spd >= 42
              ? 'rgba(254, 240, 138, 0.98)'
              : spd >= 20
              ? 'rgba(255, 255, 255, 0.95)'
              : 'rgba(241, 245, 249, 0.88)';
          pctx.moveTo(p.x, p.y);
          pctx.lineTo(nx, ny);
          pctx.stroke();

          p.x = nx;
          p.y = ny;
          p.age += 1;
        }
        this._rafId = requestAnimationFrame(step);
      };
      this._rafId = requestAnimationFrame(step);
    },
  });

  return new WindyLayer();
}
