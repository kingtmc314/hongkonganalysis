# HK InfoMap Pro — 香港實時地理數據與分區分析平台

An interactive Hong Kong GIS & Real-Time Data Analytics Dashboard inspired by Hong Kong's InfoMap / GeoInfo Map, expanded with **3-level geographic granularity (3 Regions · 18 Districts · 54 Sub-Districts / 分區)**, **live official Hong Kong Government Open Data feeds**, and a **multi-area comparison & correlation engine**.

**Live Demo:** https://kingtmc314.github.io/hongkonganalysis/

## Key Features

- **3-Level Interactive Map (區域 + 十八區 + 分區)**:
  - **Regional (三大區域)**: Hong Kong Island (香港島), Kowloon (九龍), New Territories (新界) with aggregated metrics.
  - **18 Districts (十八區)**: Official WGS84 GeoJSON choropleth polygons with hover HUD, dynamic color scales, and click-to-inspect drill-down.
  - **54 Sub-Districts (分區 / 社區)**: Fine-grained local nodes (Central, Mid-Levels, Causeway Bay, Kai Tak, Tseung Kwan O, Sha Tin, Yuen Long, Tung Chung, etc.) with property price, income, density, and transit metrics.
- **Official Real-Time Hong Kong Open Data APIs**:
  - **Hong Kong Observatory (HKO)**: Live temperature across 25 stations, 18-district rainfall, humidity, active weather warnings, and 7-day forecast.
  - **Environmental Protection Department (EPD)**: Real-time Air Quality Health Index (AQHI) across 18 general & roadside stations.
  - **Hospital Authority (HA)**: Live Accident & Emergency (A&E) waiting times across all 18 public hospitals.
- **InfoMap+ GIS Overlays & Tools**:
  - Toggleable Weather Stations, AQHI Stations, Public Hospital A&E Pins, 8-line MTR Rail Network, and Sub-District nodes.
  - 4 Basemap styles (Carto Light, Street Map, Dark Slate, Satellite Imagery).
  - Interactive **Spatial Distance Measurement Ruler** (click points on map to calculate distance in m / km).
- **Multi-Area Comparison Engine**:
  - Compare up to 4 Regions, Districts, or Sub-Districts side-by-side with presets, Normalized Radar Chart, Grouped Bar Chart, % Delta Matrix Table, and 1-click **CSV / JSON export**.
- **Territory Analytics & Rankings**:
  - Interactive 18-district Correlation Scatter Plot (any X vs Y metric, click dot to locate on map), Regional executive cards, live HKO forecast & HA A&E boards, and sortable tables across all 3 levels.
- **Bilingual (繁體中文 / English)**: Instant UI and data label switching.

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
```
