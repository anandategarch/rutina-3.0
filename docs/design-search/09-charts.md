## UI Pro Max Search Results
**Domain:** chart | **Query:** radar chart heatmap trend comparison
**Source:** charts.csv | **Found:** 6 results

### Result 1
- **Data Type:** Multi-Variable Comparison
- **Keywords:** radar, spider, multi-variable, attributes, dimensions, comparison, accessible chart, keyboard accessible chart
- **Best Chart Type:** Radar / Spider Chart
- **Secondary Options:** Parallel Coordinates, Grouped Bar
- **When to Use:** Comparing multiple entities across the same fixed set of attributes (e.g., product feature comparison)
- **When NOT to Use:** Axes > 8 (unreadable); values need precise comparison (use grouped bar); audience unfamiliar with radar charts
- **Data Volume Threshold:** 2–3 datasets maximum per chart; 5–8 axes; beyond 8 axes switch to parallel coordinates
- **Color Guidance:** Single dataset: #0080FF at 20% fill. Multiple: distinct hues with 30% fill. Border: full opacity
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Use line styles, point shapes, and direct series labels in addition to color. Do not rely on color alone.
- **A11y Fallback:** Raw data table and grouped-bar alternative plus comparison summary. Keyboard: focus reveals values; buttons toggle series.
- **Library Recommendation:** Chart.js, Recharts, ApexCharts
- **Interactive Level:** Hover + Toggle

### Result 2
- **Data Type:** Heatmap / Intensity
- **Keywords:** heatmap, heat-map, intensity, density, matrix, calendar, accessible chart, keyboard accessible chart
- **Best Chart Type:** Heat Map or Choropleth
- **Secondary Options:** Grid Heat Map, Bubble Heat
- **When to Use:** Showing intensity/density across a 2D grid; time-based patterns (e.g., activity by hour × day)
- **When NOT to Use:** Fewer than 20 cells (use bar); user needs to read exact values; colorblind users without pattern fallback
- **Data Volume Threshold:** Up to 10,000 cells efficiently; beyond that aggregate; calendar heatmap: 365 cells max per SVG
- **Color Guidance:** Gradient: Cool (blue) to Hot (red). Divergent scale for ±data. Always include numeric color legend
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Print values or symbols in cells and use texture/labels in addition to the color scale. Do not rely on color alone.
- **A11y Fallback:** Grid data table plus intensity summary. Keyboard: focus reveals cell values; +/- buttons zoom; Reset restores the grid.
- **Library Recommendation:** D3.js, Plotly, ApexCharts
- **Interactive Level:** Hover + Zoom

### Result 3
- **Data Type:** Trend Over Time
- **Keywords:** trend, time-series, line, growth, timeline, progress, accessible chart, keyboard accessible chart
- **Best Chart Type:** Line Chart
- **Secondary Options:** Area Chart, Smooth Area
- **When to Use:** Data has a time axis; user needs to observe rise/fall trends or rate of change over a continuous period
- **When NOT to Use:** Fewer than 4 data points (use stat card); more than 6 series (visual noise); no time dimension exists
- **Data Volume Threshold:** <1000 pts: SVG; ≥1000 pts: Canvas + downsampling; >10000: aggregate to intervals
- **Color Guidance:** Primary: #0080FF. Multiple series: distinct colors + distinct line styles. Fill: 20% opacity
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:low
- **Accessibility Notes:** Use solid, dashed, and dotted line styles plus direct series labels; never distinguish series by hue alone.
- **A11y Fallback:** Visible data table plus concise trend summary. Keyboard: focus reveals hover values; +/- buttons zoom; Reset restores the full range.
- **Library Recommendation:** Chart.js, Recharts, ApexCharts
- **Interactive Level:** Hover + Zoom

### Result 4
- **Data Type:** Geographic Data
- **Keywords:** geographic, map, location, region, geo, spatial, choropleth, accessible chart, keyboard accessible chart
- **Best Chart Type:** Choropleth Map or Bubble Map
- **Secondary Options:** Geographic Heat Map
- **When to Use:** Data has a regional/location dimension; spatial distribution is the core insight for the user
- **When NOT to Use:** Regions have very different sizes making visual comparison misleading (use bar); mobile-primary context
- **Data Volume Threshold:** <1000 regions: SVG; ≥1000: Canvas/WebGL (Deck.gl); global maps: tile-based rendering
- **Color Guidance:** Single color gradient per region group. Categorized colors for discrete types. Legend with clear scale breaks
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:conditional
- **Accessibility Notes:** Label regions directly and pair fills with boundaries or patterns; location meaning cannot depend on color alone.
- **A11y Fallback:** Sortable region table plus geographic summary. Keyboard: arrow keys or labeled pan buttons move the map; +/- buttons zoom; Enter drills into a focused region; Back returns.
- **Library Recommendation:** D3.js, Mapbox, Leaflet
- **Interactive Level:** Pan + Zoom + Drill

### Result 5
- **Data Type:** Compare Categories
- **Keywords:** compare, categories, bar, comparison, ranking, accessible chart, keyboard accessible chart
- **Best Chart Type:** Bar Chart (Horizontal or Vertical)
- **Secondary Options:** Column Chart, Grouped Bar
- **When to Use:** Comparing discrete categories by magnitude; ranking or ordering is the core insight; categories ≤ 15
- **When NOT to Use:** Categories > 15 (use table or search); data has time dimension (use line); showing proportions (use waffle/stacked)
- **Data Volume Threshold:** <20 categories: vertical bar; 20–50: horizontal bar; >50: paginated table
- **Color Guidance:** Each bar: distinct color. Grouped: same hue family. Always sort descending by value
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:low
- **Accessibility Notes:** Use direct category/value labels and group outlines or patterns; never encode category solely by bar color. Do not rely on color alone.
- **A11y Fallback:** Visible sortable data table plus concise comparison summary. Keyboard: focus reveals hover values; focusable headers with Enter/Space sort and aria-sort reports direction.
- **Library Recommendation:** Chart.js, Recharts, D3.js
- **Interactive Level:** Hover + Sort

### Result 6
- **Data Type:** Performance vs Target
- **Keywords:** performance, target, kpi, gauge, goal, threshold, progress, accessible chart, keyboard accessible chart
- **Best Chart Type:** Gauge Chart or Bullet Chart
- **Secondary Options:** Dial, Thermometer
- **When to Use:** Single KPI measured against a defined target or threshold; dashboard summary context
- **When NOT to Use:** No target or benchmark exists; comparing multiple KPIs at once (use bullet chart grid)
- **Data Volume Threshold:** Single metric per gauge; for 3+ KPIs use bullet chart grid layout
- **Color Guidance:** Performance: Red → Yellow → Green gradient. Target: marker line. Threshold zones clearly differentiated
- **Accessibility Grade:** deprecated: use Accessibility Risk
- **Accessibility Risk:** risk:low
- **Accessibility Notes:** Place the number and target text beside the gauge and label threshold zones; red/yellow/green alone is insufficient.
- **A11y Fallback:** Visible KPI/target text and a one-row data table plus status summary. Keyboard: focus reveals the same detail as hover.
- **Library Recommendation:** D3.js, ApexCharts, Custom SVG
- **Interactive Level:** Hover

