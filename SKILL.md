---
name: hk-infomap-pro
description: Development, data-pipeline, transit-geometry, geocoding, and deployment guide for HK InfoMap Pro (kingtmc314/hongkonganalysis). Use whenever editing map layers, MTR/Light Rail/Bus tracks, journey planning, live HK government feeds, Leaflet popups/drawers, or deploying updates to Vercel and GitHub Pages.
---

# HK InfoMap Pro (`kingtmc314/hongkonganalysis`)

## 1. Repository & Live Deployments
- **Workspace**: `/home/antigravity/kingtmc314/hongkonganalysis`
- **Stack**: React 19 + Vite 8 + Leaflet (`leaflet`, no react-leaflet) + `lucide-react` + Python 3.12 data scripts.
- **Dual Live Production Domains** (both deploy automatically from `main`):
  - **Vercel (custom domain)**: `https://hongkonganalysis.kingaihome.org/`
  - **GitHub Pages**: `https://kingtmc314.github.io/hongkonganalysis/`
- **Hourly Auto-Refresh Note**: GitHub Actions periodically pushes live-data refresh commits to `main`. Always run `git pull --rebase origin main && git push origin main` if a push is rejected.

## 2. Core Architecture & File Map
| Area | Key Files | Notes |
| --- | --- | --- |
| App State & Drawers | `src/App.jsx` | Central overlay toggles, `selectedPoi`, `selectedMtrStation`, `poiExpanded`, `userLocation`, and data fetches. |
| Interactive Map | `src/components/HKMapCanvas.jsx` | All 50+ Leaflet layers, custom panes (`mtrTrackPane`, `mtrStationPane`, `poiBadgePane`), universal `popupopen` + `MutationObserver` `"詳情 ›"` button injection, and live MTR/LRT/Bus popup ETAs. |
| Detail Drawers | `src/components/PoiDetailDrawer.jsx`, `src/components/MtrLiveDrawer.jsx`, `src/components/RouteSearchDrawer.jsx`, `src/components/JourneyPlannerDrawer.jsx` | Full side drawers opened **only** after user clicks `"詳情 ›"` inside a map popup (2-stage UX across all layers). |
| Main Stylesheet | `src/styles/index.css` | Main CSS file (NOT `src/index.css`). Includes `.hk-popup-detail-footer`, `.hk-popup-detail-btn`, MTR interchange capsules, etc. |
| Changelog & Version | `src/data/changelogData.js` | Exports `APP_VERSION` (`v4.x.y`), `APP_RELEASE_DATE`, `CHANGELOG_RELEASES`. Always bump `APP_VERSION` and prepend a release entry on every deploy. |
| MTR Data & Live API | `src/data/mtrData.js` | Exports `ALL_MTR_LINES`, `MTR_LINE_BY_CODE` (NOT `MTR_LINES`), `MTR_STATIONS`, `MTR_STATION_LIST`, `fetchMtrStationSchedule`. |
| Light Rail Geometry | `scripts/build_lrt_curved_routes.py` -> `public/data/hk-light-rail.json` | Builds 11 curved Light Rail routes + per-direction `dirTracks` (`1`/`2`) from OSM rails with exact platform overrides and terminus loops. Bump `?v=N` in `src/App.jsx` & `src/components/HKMapCanvas.jsx` whenever regenerated. |
| Bus/GMB Road Geometry | `src/utils/roadRouteGeometry.js` | Tier 1: HK Gov CSDI TD FeatureServer (`portal.csdi.gov.hk`); Tier 2: bearing-guided OSRM fallback. Includes `patchStaleWuiTungStreetDetour` using exact LandsD official Road Centreline (`STREETCODE 13864` 怡東路 + `14550` 匯東街). |
| Multimodal Planner | `src/utils/journeyPlanner.js` | MTR + Light Rail + Bus + GMB + Tram + Walk routing. Includes direct paid-area/subway `MTR_WALK_INTERCHANGES` (`CEN <-> HOK` 4.0m, `TST <-> ETS` 4.5m). |
| Live Alerts, News & Geocoder | `src/services/cityLiveApi.js`, `api/city-live.js`, `scripts/fetch_city_feeds.py` | 4-tier HK geocoder (Exact Landmarks/Sections/Estates -> HK Gov ALS `www.als.gov.hk/lookup` -> Nominatim -> fine-grained sub-area anchors with `±25m` de-overlap) + live HK News RSS (`RTHK` local + `news.gov.hk` top stories) with automatic HK location extraction (`liveNews`). |
| Live Highway Traffic Polylines | `public/data/hk-highway-segments.json`, `src/data/tunnelsBridgesData.js`, `src/components/TunnelsBridgesDrawer.jsx` | 66 total monitored corridors (27 tunnels/bridges + 39 finely-divided highway sub-segments) rendered as Google-Maps-style colored HK LandsD Road Centreline polylines (1,056 survey-grade lines, NO circle halos) across 4 states: `incident` (`#dc2626`), `congested` (`#ea580c`), `moderate` (`#f59e0b`), `smooth` (`#16a34a`). |
| Modern Vector Map Icons | `src/utils/mapPinIcons.js` | Minimalist geometric SVG map pins (`buildVectorPinHtml`, `renderSvgGlyph`) with optional pulse rings. Always use vector SVG pins instead of traditional OS emoji markers on the map. |
| Official HK Geology & Timelapse | `public/data/hk-geology-map.json`, `src/data/hkGeologyMapMeta.js`, `src/data/hkHistoryTimelapseData.js`, `src/components/HKAtlasDrawer.jsx` | CEDD 1:100,000 geological map (891 units + 45 exact 2025 LandsD coastline-subtracted modern reclamations = 936 polygons, 389 faults, 5 mines) + animated 1841–2026 HK historical map timelapse (including 1941 Battle of HK). |
| Private vs Public Medical Pricing | `src/data/privateSurgeryPricing.js`, `src/components/SopcWaitingDrawer.jsx` | All 13 HK private hospitals + 12 common surgeries side-by-side with HA 2026 public fees & waiting times (`viewMode === 'private_price'`). |
| Solar / Wind / Feng Shui Simulator | `src/utils/solarWindFengShui.js`, `src/components/EnvironmentFengShuiDrawer.jsx` | Pure-JS NOAA solar position/shadow calculator, seasonal HK wind presets, 2026 Nine Flying Stars, Eight Mansions compass & HK Dragon Veins (`overlays.wind_sun_fengshui`). |
| Live Stocks, CPI, Dining & Lunar | `api/market-live.js`, `scripts/fetch_market_live.py`, `public/data/hk-market-live.json`, `src/data/hkEconomyLifeData.js`, `src/components/LifeMarketDrawer.jsx` | Live HK/US/China stock indices & blue chips (Yahoo Finance v8 with `User-Agent: Mozilla/5.0` to avoid 429), HK C&SD CPI + 18-district goods comparison, live dining queue estimator, and Gregorian/Lunar calendar + 24 solar terms. |
| Math Utilities | `src/utils/metrics.js` | **GOTCHA**: `haversineKm([lat1, lon1], [lat2, lon2])` takes **two `[lat, lng]` arrays**, NOT 4 scalar arguments! |

## 3. Domain Rules & Invariants

### A. Clean-Start Defaults & Mobile-First HUD (`<= 820px`)
- **Zero Default Clutter**: On initial load (`src/App.jsx`), `activeMetric` MUST default to `'none'` (clean HK topo map without heavy choropleth fills) and ALL map overlays (`mtr`, `light_rail`, `weather`, `events`, `tunnels_bridges`, `live_news`, etc.) MUST default to `false`. Users enable layers on demand and can clear all active layers in 1 tap via `LeftControlPanel` (`清空圖層`).
- **Mobile Deduplication (`@media (max-width: 820px)`)**:
  - TopBar KPI ribbon hides secondary desktop chips via `.kpi-desktop-only`, keeping only 5 core live chips (`氣溫`, `即時新聞`, `突發`, `路況/隧道`, `警告`).
  - Map floating toolbar hides redundant buttons via `.desktop-only-tool`, keeping only `定位`, `車程`, `全港`.
  - Empty choropleth legend hides on mobile via `.legend-clean-hidden` when `activeMetric === 'none'`.
  - Mobile bottom navigation provides 5 thumb-friendly tabs: `地圖` / `圖層` (with active layer count) / `新聞` (with live news count) / `路線` / `分析`.

### B. Universal 2-Stage Map Info Card UX & Modern Vector Pins
- Tapping **any** marker across all 50+ layers (including Heavy Rail MTR stations) MUST first show the Leaflet map popup above the pin — NEVER auto-open the full detail drawer on first tap.
- `HKMapCanvas.jsx` hooks `map.on('popupopen')` + `MutationObserver` on `.leaflet-popup-content` to keep the **`詳情 ›` / `Details ›`** button pinned at the bottom even after async live-ETA `setPopupContent()` updates (Light Rail, Heavy Rail MTR, Bus, Carpark).
- Clicking **`詳情 ›`** closes the popup and sets `poiExpanded = true` to open `PoiDetailDrawer` / `MtrLiveDrawer`.
- **No Traditional Emoji Map Markers**: Use `buildVectorPinHtml` / `renderSvgGlyph` from `src/utils/mapPinIcons.js` for sleek, crisp geometric vector SVG markers (accidents, roadworks, water, power, live news, tunnels, bridges).

### C. Light Rail Track Calibration (`scripts/build_lrt_curved_routes.py`)
- Always verify platform layouts against **香港鐵路大典 (`hkrail.fandom.com`)** and user-supplied official diagrams.
- Graph uses `5.5m` node merge radius (`2.5m` inside Tin Shui Wai station box `114.0053..114.0068, 22.4489..22.4502` so P2 `way#71` and P3 `way#2` stay distinct), `8x` stitch penalty for rail switches, and 3-pass `smooth_curve`.
- Use `PLATFORM_OVERRIDES`, `DIR_PLATFORM_OVERRIDES`, `HOP_WAYPOINTS`, `START_LOOPS`, and `END_LOOPS` so:
  - Every terminus has a closed turning loop (zero dead-end stubs).
  - Unused/special platforms stay empty (e.g., Tai Hing North P3 loop, Town Centre inner P2/P3, Tin Yat P3, Tuen Mun Pier P1/P6, Yuen Long P1, Sam Shing P2).
  - After running `python3 scripts/build_lrt_curved_routes.py`, verify **`0` jumps > 40m** across all 11 routes in both `routeTracks` and `dirTracks`, and bump `hk-light-rail.json?v=N` in both `src/App.jsx` and `src/components/HKMapCanvas.jsx`.

### D. Heavy Rail MTR, Highway Traffic & Bus Alignments
- **Direct MTR Interchanges**: `CEN ↔ HOK` (paid-area walkway) and `TST ↔ ETS` (subway) are connected in `journeyPlanner.js` (`WALK_XFER`), drawn as white-cased dashed connector bars in `HKMapCanvas.jsx`, and shown in station popups.
- **Official HK LandsD Road Centrelines**: When CSDI Bus FeatureServer or OSRM lags behind newly opened HK roads (e.g., Tung Chung East 匯東街) or when aligning highway segments / Tsing Yi crossings, query LandsD Road Centreline (`https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637310758814_80061/FeatureServer/0/query`) for exact survey-grade WGS84 vertices rather than hand-estimating coordinates.
- **Traffic Visualization**: Always clearly distinguish `incident` (accident) vs `congested` vs `moderate` vs `smooth`, and render affected highway sections as actual colored road polylines (Google Maps style), NEVER circular range rings.

### E. Live News, Alert, Traffic & Utility Geocoding (`cityLiveApi.js`, `api/city-live.js`, `fetch_city_feeds.py`)
- Never let a generic multi-km highway (e.g., `青山公路`, `大埔公路`) override a `近XXX` landmark or a dashed road section (`－XXX段`).
- Always support dashed road sections (`青山公路－深井段`) and broad estate/interchange suffixes (`半島|園|城|灣|山莊|村|轉車站|收費廣場|...`).
- Keep de-overlap jitter tiny (`±25m`), never `±600–800m` (which throws coastal pins into the sea or mountains).
- Live HK News (`liveNews`) is fetched from **RTHK Local TC RSS** (`https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml`) and **HKGov News Top Stories RSS** (`https://www.news.gov.hk/tc/common/html/topstories.rss.xml`) in both Vercel `/api/city-live` and GitHub Actions `fetch_city_feeds.py`, with automatic HK landmark/district geocoding (`locationZh`, `lat`, `lng`, `hasLocation`).
- Do NOT overwrite `public/data/hk-city-live.json` locally if sandbox blocks `consumer.org.hk`; let the GitHub Actions deploy job refresh it live.

## 4. Mandatory Pre-Commit & Post-Deploy Checklist
1. **Editing hygiene**: Never make parallel `replace_file_content` calls to the same file.
2. **Lint (`no-undef`)**:
   ```bash
   npx oxlint -A all -D no-undef src/ 2>&1 | grep -E "is not defined" | grep -vE "'(window|document|navigator|fetch|localStorage|sessionStorage|console|setTimeout|clearTimeout|setInterval|clearInterval|requestAnimationFrame|cancelAnimationFrame|URL|URLSearchParams|AbortController|FormData|Blob|FileReader|Image|Event|CustomEvent|ResizeObserver|IntersectionObserver|MutationObserver|performance|HTMLElement|Element|Node|DOMParser|crypto|atob|btoa|structuredClone|alert|confirm|prompt|history|location|screen|Intl|Map|Set|Promise|Symbol|Proxy|Reflect|WeakMap|WeakSet|Error|TypeError|RangeError|JSON|Math|Date|RegExp|Array|Object|String|Number|Boolean|Function|parseInt|parseFloat|isNaN|isFinite|encodeURIComponent|decodeURIComponent|encodeURI|decodeURI|Infinity|NaN|undefined|globalThis|process|Audio|Worker|WebSocket|Headers|Request|Response|ReadableStream|TextDecoder|TextEncoder|ClipboardItem|Notification|Geolocation|getComputedStyle|matchMedia)'" || echo "OXlint no-undef clean!"
   ```
3. **Production Build**:
   ```bash
   npm run build
   ```
4. **Commit & Push** (with automatic rebase fallback for hourly data commits):
   ```bash
   git push origin main || (git pull --rebase origin main && git push origin main)
   ```
5. **Watch GitHub Actions Deploy**:
   ```bash
   RUN_ID=$(gh run list -R kingtmc314/hongkonganalysis -L 1 --json databaseId -q '.[0].databaseId')
   gh run watch "$RUN_ID" -R kingtmc314/hongkonganalysis --exit-status
   ```
6. **Verify BOTH Live Domains** return `HTTP 200` and the new `APP_VERSION`:
   ```bash
   for URL in "https://hongkonganalysis.kingaihome.org/" "https://kingtmc314.github.io/hongkonganalysis/"; do
     CODE=$(curl -s -o /tmp/page.html -w "%{http_code}" "$URL")
     JS=$(grep -oE 'assets/index-[^"]+\.js' /tmp/page.html | head -n 1)
     VER=$(curl -s "${URL%/}/$JS" | grep -oE 'v4\.[0-9]+\.[0-9]+' | head -n 1)
     echo "$URL -> HTTP $CODE | JS=$JS | VER=$VER"
   done
   ```
