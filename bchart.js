/*!
 * BChart 1.0.0 — turns an HTML <table> into a chart.
 * One file, no dependencies.  https://github.com/wrappedman/Bchart
 * License: GPL-3.0
 *
 *   <script src="bchart.js"></script>
 *   <table data-bchart="bar"> … </table>            no code needed, or:
 *   BChart('#my-table', { type: 'line' });
 *
 * Contents
 *   1  Settings      defaults, palettes, themes, words
 *   2  Stylesheet    every rule the charts use (override any of it from your own CSS)
 *   3  Helpers       DOM, colours, text
 *   4  Table         cells → numbers → data model
 *   5  Spacing       ticks, margins, label placement
 *   6  Chart         life cycle, legend, tooltip, toolbar, animation
 *   7  Drawing       one function per chart family
 *   8  Export        SVG, PNG, CSV
 *   9  Public API
 */
(function (root, factory) {
  'use strict';
  const BChart = factory();
  if (typeof module === 'object' && module.exports) module.exports = BChart;
  else root.BChart = BChart;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ══════════════════════════════ 1 · Settings ══════════════════════════════ */

  const VERSION = '1.0.0';

  /** Every option with its default value. Change `BChart.defaults` to affect all new charts. */
  const DEFAULTS = {
    type: 'auto',            // see TYPES below; 'auto' picks one from the data

    // Data
    labelColumn: 'auto',     // column that names the rows: index (from 0) or header text
    columns: 'auto',         // columns to draw: [1, 2] or ['Sales', 'Profit']
    transpose: false,        // swap rows and columns
    aggregate: false,        // merge rows with the same label: 'sum' | 'avg' | 'min' | 'max' | 'count'
    filter: null,            // row => boolean
    sort: false,             // 'desc' | 'asc' | 'label' | (a, b) => number
    limit: 0,                // keep the n largest rows, fold the rest into "Other"
    skipTotals: true,        // leave out rows named "Total", "جمع کل" …
    decimalMark: 'auto',     // '.' | ',' | '/'

    // Text and numbers
    title: 'auto',           // 'auto' → the table's <caption>
    subtitle: '',
    lang: 'auto',            // 'fa', 'en', 'fr' …
    digits: 'auto',          // 'fa' | 'ar' | 'en'; 'auto' → same digits as the table
    format: 'auto',          // 'full' | 'compact' | Intl.NumberFormat options | (value, series) => text
    decimals: 'auto',
    prefix: 'auto',          // 'auto' → the unit found in the cells ($, %, تومان …)
    suffix: 'auto',
    strings: {},             // replace any built-in word

    // Place and size
    target: null,            // element that receives the chart; default: the place of the table
    table: 'auto',           // 'hide' | 'show'; 'auto' → hidden unless `target` is set
    height: 'auto',          // number of pixels, or a CSS size such as '100%' to fill the parent
    dir: 'auto',             // 'rtl' | 'ltr'; 'auto' → same as the table
    mirror: 'auto',          // run the label axis from right to left; 'auto' → when rtl

    // Look
    theme: 'auto',           // 'light' | 'dark' | 'midnight' | 'glass' | 'paper' | 'minimal' | your own
    palette: null,           // name, list of colours, or one colour to derive a palette from
    colorBy: 'auto',         // 'row' gives every bar its own colour
    card: true,              // frame, background and padding around the chart
    gradient: true,
    patterns: false,         // hatch the shapes, for print and colour-blind readers
    radius: 6,               // corner radius of bars and slices
    barWidth: 44,            // widest a bar may get
    curve: 'auto',           // 'straight' | 'smooth' | 'step'
    points: 'auto',          // dots on lines
    connect: false,          // draw lines across empty cells
    hole: 'auto',            // hole of donut charts, 0 – 0.9
    max: 'auto',             // full scale of gauge and radial charts
    zones: null,             // gauge colours: [{ to: 40, color: 'red' }, …]
    vars: {},                // CSS variables of this chart: { bg: '#fffbeb', radius: '4px' }
    css: '',                 // extra rules for this chart; & stands for the chart
    className: '',

    // Parts
    legend: 'auto',          // 'top' | 'bottom' | 'start' | 'end' | 'left' | 'right' | false
    labels: 'auto',          // values on the chart: true | false | 'inside' | '{label}: {percent}' | point => text
    total: true,             // totals of donut, stacked and waterfall charts
    center: 'auto',          // text in the middle of a donut: false | text | info => text
    grid: true,
    tooltip: true,           // false | info => text | info => ({ html }) | info => Node
    xAxis: {},               // label axis: { title, labels: 'auto' | 'wrap' | 'skip' | 45 | false }
    yAxis: {},               // value axis: { title, min, max, step, format, labels: false }
    y2Axis: {},              // second value axis
    lines: [],               // reference lines: [{ value: 100, label: 'Target', color: 'red' }]
    average: false,          // reference line at the average
    series: {},              // per column: { Profit: { type: 'line', axis: 2, color, name, dash, hidden } }
    toolbar: false,          // true or some of ['type', 'table', 'download', 'fullscreen']
    types: null,             // chart types offered by the toolbar

    // Behaviour
    animate: true,           // false or a duration in ms
    watch: true,             // redraw when the table changes
    onClick: null, onHover: null, onToggle: null, onRender: null,
  };

  /** Neighbouring colours stay apart for colour-blind readers as well. */
  const PALETTES = {
    aurora: ['#6366f1', '#2bb5a8', '#f5a81c', '#e0245e', '#45aaff', '#7c3fcf', '#7ac636', '#bf4b0b', '#22737d', '#d42bb5'],
    ocean: ['#0b78d0', '#4fb3b8', '#1f4e79', '#8ad3a8', '#6f9dfb', '#08817f', '#8fc0fa', '#4246d1', '#5fa9d6', '#066b51'],
    sunset: ['#e5505a', '#fdb572', '#8c2d82', '#f0919f', '#5f45c4', '#d99d10', '#c93a58', '#fb8757', '#9a90fb', '#87420f'],
    forest: ['#2f8562', '#cfc424', '#0b5d70', '#d6951a', '#82c9a4', '#7a540e', '#12858c', '#c6bc55', '#587648', '#dd8b24'],
    candy: ['#f7296a', '#6b4fd0', '#f79a1b', '#26b3aa', '#bb5cf5', '#7fbcff', '#d65f48', '#96c83e', '#aa4486', '#5b7ef6'],
    earth: ['#c0561b', '#f2ab35', '#64796b', '#87402a', '#ccab9c', '#13607a', '#b3a767', '#96502f', '#939c94', '#e5931a'],
    pastel: ['#a3a9fb', '#69d9b0', '#ecb955', '#e58aa9', '#a9d8fb', '#b18be8', '#aed882', '#de977c', '#92c9c6', '#c791c0'],
    safe: ['#0072b2', '#e69f00', '#009e73', '#d55e00', '#56b4e9', '#a14a87', '#8a7a00', '#5e4fa2', '#44aa99', '#882255'],
  };

  /** Each key becomes a CSS variable: bg → --bchart-bg. */
  const THEMES = {
    light: {
      scheme: 'light', bg: '#ffffff', surface: '#ffffff', text: '#172033', muted: '#6a7489', grid: '#eceff5', axis: '#cdd4e0',
      border: '#e6eaf1', hover: 'rgba(30,41,82,.05)', shadow: '0 1px 2px rgba(23,32,51,.04),0 10px 30px -12px rgba(23,32,51,.12)',
      tipBg: 'rgba(23,32,51,.95)', tipText: '#f7f9fd', tipMuted: '#aab4c8', up: '#16a37a', down: '#e5484d',
    },
    dark: {
      scheme: 'dark', bg: '#171e2e', surface: '#171e2e', text: '#eef2fa', muted: '#97a3ba', grid: '#273148', axis: '#43506d',
      border: '#273148', hover: 'rgba(255,255,255,.055)', shadow: '0 1px 2px rgba(0,0,0,.3),0 14px 36px -14px rgba(0,0,0,.6)',
      tipBg: 'rgba(45,56,82,.97)', tipText: '#f7f9fd', tipMuted: '#a9b5cc', up: '#34c796', down: '#ff6b70',
    },
    midnight: {
      base: 'dark', bg: 'linear-gradient(160deg,#1b1642,#0b1030 70%)', surface: '#130f36', text: '#f1efff', muted: '#a49fd0',
      grid: '#2a2560', axis: '#48418c', border: '#2f2968', tipBg: 'rgba(66,57,140,.97)', tipMuted: '#c3bdf0',
      palette: ['#8b7cff', '#22d3c5', '#ffb23e', '#ff5c93', '#53b4ff', '#c084fc', '#a3e635', '#fb7c4a', '#5eead4', '#f472d0'],
    },
    glass: {
      base: 'light', bg: 'rgba(255,255,255,.72)', surface: '#f6f8ff', grid: 'rgba(76,89,130,.14)', axis: 'rgba(76,89,130,.34)',
      border: 'rgba(255,255,255,.85)', blur: 'blur(18px) saturate(1.4)', radius: '22px', shadow: '0 18px 46px -18px rgba(38,48,102,.35)',
    },
    paper: {
      base: 'light', bg: '#fbf7ef', surface: '#fbf7ef', text: '#3a3126', muted: '#85775f', grid: '#ece3d2', axis: '#cdbfa4', border: '#e9dfcb',
      hover: 'rgba(110,84,40,.07)', radius: '6px', shadow: 'none', tipBg: 'rgba(58,49,38,.96)', tipMuted: '#cbbda3', palette: 'earth',
    },
    minimal: { base: 'light', border: 'transparent', shadow: 'none', grid: '#f1f3f7', radius: '0px', padding: '4px' },
  };

  const WORDS = {
    en: {
      empty: 'No data to show', other: 'Other', total: 'Total', average: 'Average', count: 'Count', column: 'Column', value: 'Value',
      up: 'Increase', down: 'Decrease', of: 'of', summary: '{type} chart: {title}. {rows} rows, {columns} columns.',
      type: 'Chart type', table: 'Show the table', chart: 'Show the chart', download: 'Download', fullscreen: 'Full screen',
      png: 'PNG image', svg: 'SVG image', csv: 'CSV file',
      types: {
        bar: 'Bar', hbar: 'Horizontal bar', stacked: 'Stacked bar', hstacked: 'Horizontal stacked', percent: '100% stacked',
        hpercent: 'Horizontal 100%', line: 'Line', smooth: 'Smooth line', step: 'Step line', area: 'Area', stackedArea: 'Stacked area',
        combo: 'Combo', lollipop: 'Lollipop', waterfall: 'Waterfall', pie: 'Pie', donut: 'Donut', semi: 'Half donut', polar: 'Polar area',
        radial: 'Radial bar', gauge: 'Gauge', radar: 'Radar', scatter: 'Scatter', bubble: 'Bubble', heatmap: 'Heatmap', treemap: 'Treemap',
        funnel: 'Funnel', sparkline: 'Sparkline',
      },
    },
    fa: {
      empty: 'داده‌ای برای نمایش وجود ندارد', other: 'سایر', total: 'مجموع', average: 'میانگین', count: 'تعداد', column: 'ستون', value: 'مقدار',
      up: 'افزایش', down: 'کاهش', of: 'از', summary: 'نمودار {type}: {title}. {rows} ردیف و {columns} ستون.',
      type: 'نوع نمودار', table: 'نمایش جدول', chart: 'نمایش نمودار', download: 'دریافت خروجی', fullscreen: 'تمام‌صفحه',
      png: 'تصویر PNG', svg: 'تصویر SVG', csv: 'فایل CSV',
      types: {
        bar: 'ستونی', hbar: 'میله‌ای افقی', stacked: 'ستونی انباشته', hstacked: 'افقی انباشته', percent: 'ستونی ۱۰۰٪',
        hpercent: 'افقی ۱۰۰٪', line: 'خطی', smooth: 'خطی نرم', step: 'پله‌ای', area: 'ناحیه‌ای', stackedArea: 'ناحیه‌ای انباشته',
        combo: 'ترکیبی', lollipop: 'آبنباتی', waterfall: 'آبشاری', pie: 'دایره‌ای', donut: 'حلقه‌ای', semi: 'نیم‌حلقه', polar: 'قطبی',
        radial: 'شعاعی', gauge: 'سنجه', radar: 'راداری', scatter: 'پراکندگی', bubble: 'حبابی', heatmap: 'نقشهٔ حرارتی', treemap: 'نقشهٔ درختی',
        funnel: 'قیفی', sparkline: 'خط روند',
      },
    },
  };

  /**
   * draw  function that draws the chart (section 7)
   * by    what one colour and one legend entry stand for: a column ('series', default) or a row ('row')
   */
  const TYPES = {
    bar: { draw: drawBars, kind: 'bar' },
    hbar: { draw: drawBars, kind: 'bar', horizontal: true },
    stacked: { draw: drawBars, kind: 'bar', stack: 'sum' },
    hstacked: { draw: drawBars, kind: 'bar', stack: 'sum', horizontal: true },
    percent: { draw: drawBars, kind: 'bar', stack: 'percent' },
    hpercent: { draw: drawBars, kind: 'bar', stack: 'percent', horizontal: true },
    line: { draw: drawBars, kind: 'line', curve: 'straight' },
    smooth: { draw: drawBars, kind: 'line', curve: 'smooth' },
    step: { draw: drawBars, kind: 'line', curve: 'step' },
    area: { draw: drawBars, kind: 'area', curve: 'smooth' },
    stackedArea: { draw: drawBars, kind: 'area', curve: 'smooth', stack: 'sum' },
    combo: { draw: drawBars, kind: 'bar', curve: 'smooth', combo: true },
    lollipop: { draw: drawBars, kind: 'lollipop' },
    waterfall: { draw: drawWaterfall, keepTotals: true },
    pie: { draw: drawPie, by: 'row', hole: 0 },
    donut: { draw: drawPie, by: 'row', hole: 0.64 },
    semi: { draw: drawPie, by: 'row', hole: 0.62, half: true },
    polar: { draw: drawPolar, by: 'row' },
    radial: { draw: drawRadial, by: 'row' },
    gauge: { draw: drawGauge, by: 'row' },
    radar: { draw: drawRadar },
    scatter: { draw: drawScatter, numeric: true },
    bubble: { draw: drawScatter, by: 'row', numeric: true, bubble: true },
    heatmap: { draw: drawHeatmap },
    treemap: { draw: drawTreemap, by: 'row' },
    funnel: { draw: drawFunnel, by: 'row' },
    sparkline: { inline: true },
  };

  const ALIASES = {
    column: 'bar', columns: 'bar', verticalbar: 'bar', horizontalbar: 'hbar', barh: 'hbar', stackedbar: 'stacked', stackedcolumn: 'stacked',
    horizontalstacked: 'hstacked', stackedhbar: 'hstacked', stackedpercent: 'percent', stacked100: 'percent', horizontalpercent: 'hpercent',
    spline: 'smooth', curve: 'smooth', smoothline: 'smooth', stepline: 'step', areastacked: 'stackedArea', mixed: 'combo', doughnut: 'donut', ring: 'donut',
    semidonut: 'semi', halfdonut: 'semi', polararea: 'polar', rose: 'polar', radialbar: 'radial', spider: 'radar', heat: 'heatmap', spark: 'sparkline',
  };

  const ICONS = {
    type: 'M5 20V11M12 20V4M19 20v-6',
    table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
    chart: 'M4 4v16h16M8 14l3.5-4 3 2.5L20 7',
    download: 'M12 4v11M8 11.5l4 4 4-4M5 20h14',
    fullscreen: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  };

  /* ══════════════════════════════ 2 · Stylesheet ══════════════════════════════
   * Colours and sizes are CSS variables declared with zero specificity, and every other rule uses
   * a single class. The sheet goes first in <head>, so any rule of yours wins without !important:
   *     .bchart { --bchart-bg: #fffbeb; }        .bchart-title { font-size: 20px; }
   */
  const kebab = s => s.replace(/([A-Z])/g, '-$1').replace(/([a-z])(\d)/g, '$1-$2').toLowerCase();

  function themeVars(theme) {
    const { base, scheme, palette, ...vars } = theme;
    let css = base && THEMES[base] ? themeVars(THEMES[base]) : '';
    if (scheme) css += `color-scheme:${scheme};`;
    for (const k in vars) css += `--bchart-${kebab(k)}:${vars[k]};`;
    paletteColors(palette).forEach((color, i) => { css += `--bchart-color-${i + 1}:${color};`; });
    return css;
  }
  const themeRule = name => `:where(.bchart[data-theme="${name}"]){${themeVars(THEMES[name])}}\n`;

  const buildStylesheet = () => `
:where(.bchart){--bchart-radius:18px;--bchart-padding:20px;--bchart-font-size:12px;--bchart-line:2.5px;--bchart-blur:none;${PALETTES.aurora.map((c, i) => `--bchart-color-${i + 1}:${c};`).join('')}}
${Object.keys(THEMES).map(themeRule).join('')}
:where(.bchart,.bchart *){box-sizing:border-box}
.bchart{position:relative;display:flex;flex-direction:column;gap:14px;width:100%;min-width:0;margin:0;padding:var(--bchart-padding);color:var(--bchart-text);background:var(--bchart-bg);border:1px solid var(--bchart-border);border-radius:var(--bchart-radius);box-shadow:var(--bchart-shadow);-webkit-backdrop-filter:var(--bchart-blur);backdrop-filter:var(--bchart-blur);font-family:var(--bchart-font,inherit);font-size:13px;font-weight:400;line-height:1.5;text-align:start;-webkit-tap-highlight-color:transparent}
.bchart-plain{padding:0;background:none;border:0;border-radius:0;box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}
.bchart-head{display:flex;align-items:flex-start;gap:12px}
.bchart-titles{flex:1;min-width:0}
.bchart-title{margin:0;color:var(--bchart-text);font-size:16px;font-weight:700;line-height:1.55;overflow-wrap:anywhere}
.bchart-subtitle{margin:0;color:var(--bchart-muted);font-size:13px;overflow-wrap:anywhere}
.bchart-tools{display:flex;gap:2px;flex:none}
.bchart-tool{display:grid;place-items:center;width:32px;height:32px;margin:0;padding:0;color:var(--bchart-muted);background:none;border:0;border-radius:9px;box-shadow:none;cursor:pointer;transition:color .15s,background .15s}
.bchart-tool:hover,.bchart-tool[aria-expanded=true],.bchart-tool[aria-pressed=true]{color:var(--bchart-text);background:var(--bchart-hover)}
.bchart-tool svg{display:block;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.bchart-menu{position:absolute;z-index:6;top:calc(var(--bchart-padding) + 38px);inset-inline-end:var(--bchart-padding);display:grid;gap:2px;min-width:160px;max-height:300px;overflow:auto;padding:6px;color:var(--bchart-text);background:var(--bchart-surface);border:1px solid var(--bchart-border);border-radius:14px;box-shadow:0 16px 40px -12px rgba(10,16,34,.35);animation:bchart-pop .14s ease-out}
.bchart-option{display:flex;align-items:center;gap:8px;width:100%;margin:0;padding:7px 10px;color:inherit;background:none;border:0;border-radius:9px;box-shadow:none;font:inherit;text-align:start;cursor:pointer}
.bchart-option:hover,.bchart-option:focus-visible{background:var(--bchart-hover);outline:0}
.bchart-option[aria-checked=true]{color:var(--bchart-color-1);font-weight:700}
.bchart-body{display:flex;flex-direction:column;gap:12px;min-width:0;flex:1 1 auto}
.bchart-body[data-legend=bottom]{flex-direction:column-reverse}
.bchart-body[data-legend=start]{flex-direction:row;align-items:center;gap:20px}
.bchart-body[data-legend=end]{flex-direction:row-reverse;align-items:center;gap:20px}
.bchart-stage{position:relative;flex:1 1 auto;min-width:0;outline:0;touch-action:pan-y;-webkit-user-select:none;user-select:none}
.bchart-body[data-legend=start]>.bchart-stage,.bchart-body[data-legend=end]>.bchart-stage{align-self:stretch}
.bchart-stage:focus-visible{outline:2px solid var(--bchart-color-1);outline-offset:4px;border-radius:8px}
.bchart-svg{display:block;overflow:visible;width:100%}
.bchart-svg text{pointer-events:none;white-space:pre}

.bchart-legend{display:flex;flex-wrap:wrap;gap:2px 4px;margin:0 -8px;min-width:0}
.bchart-body[data-legend=bottom]>.bchart-legend{justify-content:center}
.bchart-body[data-legend=start]>.bchart-legend,.bchart-body[data-legend=end]>.bchart-legend{flex:0 1 auto;flex-direction:column;flex-wrap:nowrap;align-items:stretch;width:max-content;min-width:120px;max-width:44%;max-height:100%;overflow:auto;margin:0}
.bchart-key{display:flex;align-items:center;gap:8px;min-width:0;margin:0;padding:4px 8px;color:var(--bchart-text);background:none;border:0;border-radius:9px;box-shadow:none;font:inherit;font-size:12.5px;line-height:1.5;text-align:start;cursor:pointer;transition:background .15s,opacity .15s}
.bchart-key:hover{background:var(--bchart-hover)}
.bchart-key:focus-visible,.bchart-tool:focus-visible{outline:2px solid var(--bchart-color-1);outline-offset:-1px}
.bchart-key[aria-pressed=false]{opacity:.45}
.bchart-key[aria-pressed=false] .bchart-key-name{text-decoration:line-through}
.bchart-key-static{cursor:default}
.bchart-key-static:hover{background:none}
.bchart-key-name{min-width:0;overflow-wrap:anywhere}
.bchart-key-value{margin-inline-start:auto;padding-inline-start:16px;color:var(--bchart-muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.bchart-dot{flex:none;width:10px;height:10px;border-radius:4px;background:var(--c)}
.bchart-dot-line{width:16px;height:4px;border-radius:2px}
.bchart-dot-dash{width:16px;height:0;border-top:2px dashed var(--c);border-radius:0;background:none}
.bchart-scale{display:flex;align-items:center;gap:10px;margin:0 8px;color:var(--bchart-muted);font-size:12px}
.bchart-scale-bar{width:140px;height:8px;border-radius:4px}

.bchart-tick,.bchart-axis-title{fill:var(--bchart-muted);font-size:var(--bchart-font-size);font-weight:400}
.bchart-value{fill:var(--bchart-text);font-size:var(--bchart-font-size);font-weight:600;paint-order:stroke;stroke:var(--bchart-surface);stroke-width:4px;stroke-linejoin:round}
.bchart-inside{font-size:var(--bchart-font-size);font-weight:600}
.bchart-inside-small{font-size:var(--bchart-font-size);font-weight:400;opacity:.85}
.bchart-center{fill:var(--bchart-text);font-size:26px;font-weight:700}
.bchart-center-note{fill:var(--bchart-muted);font-size:12.5px;font-weight:400}
.bchart-name{fill:var(--bchart-text);font-size:13px;font-weight:500}
.bchart-grid{stroke:var(--bchart-grid);stroke-width:1;fill:none;shape-rendering:crispEdges}
.bchart-web{shape-rendering:auto}
.bchart-axis{stroke:var(--bchart-axis);stroke-width:1;shape-rendering:crispEdges}
.bchart-track{fill:var(--bchart-grid)}
.bchart-band{fill:var(--bchart-hover);opacity:0;transition:opacity .12s}
.bchart-cross{stroke:var(--bchart-axis);stroke-width:1;stroke-dasharray:4 4;opacity:0}
.bchart-band.bchart-on,.bchart-cross.bchart-on{opacity:1}
.bchart-ref{stroke:var(--c);stroke-width:1.5;stroke-dasharray:6 5;fill:none}
.bchart-lead{stroke:var(--c);stroke-width:1.2;fill:none;opacity:.75}
.bchart-link{stroke:var(--bchart-axis);stroke-width:1;stroke-dasharray:3 3}
.bchart-line{fill:none;stroke:var(--c);stroke-width:var(--bchart-line);stroke-linecap:round;stroke-linejoin:round}
.bchart-dash{stroke-dasharray:7 7}
.bchart-stick{stroke:var(--c);stroke-width:3;stroke-linecap:round}
.bchart-point{fill:var(--c);stroke:var(--bchart-surface);stroke-width:2}
.bchart-halo{fill:var(--c);opacity:.2}
.bchart-slice{stroke:var(--bchart-surface);stroke-width:2;transition:transform .2s ease-out,opacity .15s}
.bchart-slice.bchart-on{transform:translate(var(--dx,0),var(--dy,0))}
.bchart-ball{fill-opacity:.62;stroke:var(--c);stroke-width:1.5}
.bchart-web-area{fill-opacity:.16;stroke:var(--c);stroke-width:2.25;stroke-linejoin:round}
.bchart-svg [data-k],.bchart-svg [data-i]{transition:opacity .15s,transform .2s ease-out}
.bchart-focus [data-i]:not(.bchart-on),.bchart-focus [data-k]:not(.bchart-on){opacity:.28}

.bchart-tip{position:absolute;z-index:5;top:0;left:0;max-width:min(280px,calc(100% - 8px));padding:9px 12px;color:var(--bchart-tip-text);background:var(--bchart-tip-bg);border-radius:12px;box-shadow:0 12px 32px -8px rgba(10,16,34,.45);font-size:12.5px;line-height:1.6;white-space:pre-line;pointer-events:none;transition:transform .16s cubic-bezier(.2,.8,.3,1),opacity .12s}
.bchart-tip[hidden]{display:block;opacity:0;visibility:hidden}
.bchart-tip-title{margin-bottom:3px;color:var(--bchart-tip-muted);font-size:12px}
.bchart-tip-row{display:flex;align-items:center;gap:8px}
.bchart-tip-name{min-width:0;overflow-wrap:anywhere}
.bchart-tip-value{margin-inline-start:auto;padding-inline-start:14px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.bchart-tip-note{color:var(--bchart-tip-muted);font-weight:400}

.bchart-empty{display:grid;place-items:center;height:100%;min-height:120px;color:var(--bchart-muted);border:1.5px dashed var(--bchart-grid);border-radius:12px}
.bchart-data{overflow:auto;border:1px solid var(--bchart-grid);border-radius:12px}
.bchart-table{width:100%;margin:0;border-collapse:collapse;color:inherit;background:none;font-size:13px}
.bchart-table th,.bchart-table td{padding:8px 14px;border:0;border-bottom:1px solid var(--bchart-grid);color:inherit;background:none;font-weight:400;text-align:start;white-space:nowrap}
.bchart-table thead th{position:sticky;top:0;color:var(--bchart-muted);background:var(--bchart-surface);font-size:12px}
.bchart-table tbody tr:last-child>*{border-bottom:0}
.bchart-table tbody tr:hover{background:var(--bchart-hover)}
.bchart-table td{font-variant-numeric:tabular-nums}
.bchart-spark-cell{vertical-align:middle}
.bchart-spark{display:inline-block;width:auto;padding:0;background:none;border:0;border-radius:0;box-shadow:none;vertical-align:middle}
.bchart-read{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}
.bchart-source{display:block!important;position:absolute!important;width:1px!important;height:1px!important;min-width:0!important;margin:0!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%)!important;border:0!important}

.bchart-moving .bchart-in{animation:bchart-in .45s ease-out .3s both}
.bchart-waiting .bchart-in{animation-play-state:paused}
.bchart-still *{animation:none!important;transition:none!important}
@keyframes bchart-in{from{opacity:0}}
@keyframes bchart-pop{from{opacity:0;transform:translateY(-6px)}}
.bchart:fullscreen{width:100vw;height:100vh;padding:32px;border:0;border-radius:0;background:var(--bchart-surface);overflow:auto}
@media (prefers-reduced-motion:reduce){.bchart *{animation:none!important;transition:none!important}}
@media print{.bchart{break-inside:avoid;box-shadow:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}.bchart-tools,.bchart-menu,.bchart-tip{display:none}.bchart-svg{width:100%;height:auto}.bchart-stage{height:auto!important}}
`;

  let sheet = '', built = null;
  const stylesheet = () => (built || (built = buildStylesheet()));
  const sheets = [];
  const nonce = typeof document !== 'undefined' && document.currentScript ? document.currentScript.nonce : '';

  /** Puts the stylesheet first in <head> (or in the shadow root the chart lives in). */
  function addStyle(node) {
    const home = node.getRootNode(), place = home.head || (home.host ? home : document.head);
    if (place.querySelector('#bchart-css')) return;      // already there, or replaced by the page author
    const style = document.createElement('style');
    style.id = 'bchart-css';
    if (nonce) style.nonce = nonce;
    style.textContent = stylesheet() + sheet;
    place.insertBefore(style, place.firstChild);
    sheets.push(style);
  }

  function extendStyle(css) {
    sheet += css;
    for (const s of sheets) s.textContent = stylesheet() + sheet;
  }

  /* ══════════════════════════════ 3 · Helpers ══════════════════════════════ */

  const SVG = 'http://www.w3.org/2000/svg', PI = Math.PI;
  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const sum = list => list.reduce((a, b) => a + (b || 0), 0);
  const top = list => list.reduce((a, b) => Math.max(a, b), 0);
  const px = v => Math.round(v * 100) / 100;
  const isObject = v => !!v && Object.getPrototypeOf(v) === Object.prototype;
  const list = v => (Array.isArray(v) ? v : typeof v === 'string' ? v.split(/,(?![^(]*\))/).map(s => s.trim()).filter(Boolean) : v == null ? [] : [v]);

  function merge(...layers) {
    const out = {};
    for (const layer of layers) {
      for (const k in layer) {
        if (layer[k] === undefined) continue;
        out[k] = isObject(layer[k]) && isObject(out[k]) ? merge(out[k], layer[k]) : isObject(layer[k]) ? merge(layer[k]) : layer[k];
      }
    }
    return out;
  }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS(SVG, tag);
    for (const k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }

  function html(tag, className, parent, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }

  // Colours ────────────────────────────────────────────────────────────────

  const colors = new Map();
  let brush;

  /** Any CSS colour → [r, g, b, alpha]. */
  function rgba(color) {
    color = String(color).trim();
    let c = colors.get(color);
    if (c) return c;
    brush = brush || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    brush.fillStyle = '#000';
    brush.fillStyle = color;
    const s = brush.fillStyle, hex = /^#(..)(..)(..)$/.exec(s), fn = /^rgba?\(([^)]+)\)$/.exec(s);
    if (hex) c = [1, 2, 3].map(i => parseInt(hex[i], 16)).concat(1);
    else if (fn) { c = fn[1].split(/[\s,/]+/).map(Number); if (c.length < 4) c[3] = 1; } else {
      brush.canvas.width = brush.canvas.height = 1;      // wide-gamut formats: paint a pixel and read it back
      brush.fillStyle = color;
      brush.fillRect(0, 0, 1, 1);
      c = Array.from(brush.getImageData(0, 0, 1, 1).data);
      c[3] /= 255;
    }
    colors.set(color, c);
    return c;
  }
  const isColor = s => typeof CSS !== 'undefined' && CSS.supports && CSS.supports('color', s);
  const toHex = c => '#' + c.slice(0, 3).map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.slice(0, 3).map((v, i) => v + (b[i] - v) * t);
  const luminance = c => {
    const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  /** Text colour that reads best on a background. */
  const inkOn = c => { const l = luminance(c); return 1.05 / (l + 0.05) >= (l + 0.05) / 0.0605 * 0.72 ? '#ffffff' : '#172033'; };

  /** Palette option → list of colours. One colour alone grows into a set of tints and shades. */
  function paletteColors(p) {
    if (!p) return [];
    if (typeof p === 'string' && PALETTES[p]) return PALETTES[p];
    const given = list(p);
    if (given.length !== 1) return given;
    const base = rgba(given[0]), white = [255, 255, 255], ink = [12, 18, 34];
    return [base, mix(base, white, 0.45), mix(base, ink, 0.38), mix(base, white, 0.68), mix(base, ink, 0.18), mix(base, white, 0.25), mix(base, ink, 0.55), mix(base, white, 0.56)].map(toHex);
  }

  /** First painted background behind an element, or null. */
  function backdrop(el) {
    while (el) {
      const c = rgba(getComputedStyle(el).backgroundColor);
      if (c[3] > 0.5) return c;
      el = el.parentElement || (el.getRootNode() || {}).host;
    }
    return null;
  }
  function isDarkPage(el) {
    const bg = backdrop(el);
    return bg ? luminance(bg) < 0.2 : luminance(rgba(getComputedStyle(el).color)) > 0.5;    // light text ⇒ dark page
  }

  // Text ───────────────────────────────────────────────────────────────────

  const LETTER = /[A-Za-z\u00AA-\u02B8\u0370-\u058F\u0900-\u1FFF\u3040-\uD7FF]|([\u0590-\u065F\u066E-\u06EF\u06FA-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC])/;
  /** True when the first letter belongs to a right-to-left script. */
  const isRtl = s => { const m = LETTER.exec(s); return !!(m && m[1]); };
  const latinDigits = s => s.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, d => d.charCodeAt(0) & 15);
  const tidy = s => s.replace(/\s+/g, ' ').trim();

  const widths = new Map();
  let ruler;
  function textWidth(text, font) {
    const key = font.css + '|' + text;
    let w = widths.get(key);
    if (w === undefined) {
      ruler = ruler || document.createElement('canvas').getContext('2d');
      ruler.font = font.css;
      w = ruler.measureText(text).width + font.spacing * text.length;
      if (widths.size > 8000) widths.clear();
      widths.set(key, w);
    }
    return w;
  }

  /* ══════════════════════════════ 4 · Table → data ══════════════════════════════ */

  const TOTAL_ROW = /^(جمع|مجموع|جمع کل|مجموع کل|کل|سرجمع|totals?|grand total|sub ?total|sum)\s*:?$/i;
  const INDEX_COLUMN = /^(#|№|no\.?|id|code|row|sku|year|phone|ردیف|شماره|کد|شناسه|سال|تلفن|موبایل)$/i;
  const BLANK = /^(?:[-–—−.…]+|n\/?a|null|nan|none|ندارد|نامشخص)?$/i;
  const BEFORE_NUMBER = /^(?:[\p{Sc}~≈±<>≤≥+\-−–▲▼△▽↑↓\s]|US(?=\$)|CA(?=\$)|AU(?=\$)|R(?=\$)|Rs\.?|[A-Z]{3}(?=\s))*$/u;
  const POWERS = {
    k: 1e3, thousand: 1e3, 'هزار': 1e3, M: 1e6, mn: 1e6, mio: 1e6, million: 1e6, 'میلیون': 1e6,
    B: 1e9, bn: 1e9, billion: 1e9, 'میلیارد': 1e9, T: 1e12, tn: 1e12, trillion: 1e12, 'تریلیون': 1e12,
  };

  /**
   * Reads what people write in tables: "1,250.5"  "1 250,5 €"  "۱۲٬۵۰۰ تومان"  "(300)"  "▼ 4%"  "2.5M".
   * Returns { value, prefix, suffix, decimals }, or null when the text is not a number.
   */
  function parseNumber(raw, mark) {
    const comma = mark === ',';
    let t = latinDigits(String(raw))
      .replace(/[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[\u00A0\u2007\u2009\u202F]/g, ' ')
      .replace(/\u066B/g, comma ? ',' : '.')
      .replace(/[\u066C\u060C]/g, comma ? '.' : ',')
      .replace(/(\d)['’](?=\d{3})/g, '$1')
      .trim();
    if (BLANK.test(t)) return null;
    let sign = 1;
    const wrapped = /^\((.*)\)$/.exec(t);
    if (wrapped) { t = wrapped[1].trim(); sign = -1; } else t = t.replace(/\s*\([^()]*\)$/, '');
    if (mark === '/') t = t.replace(/(\d)\/(\d)/, '$1.$2');

    const m = /^(\D*?)(\d[\d.,]*(?: \d{3}(?!\d))*(?:[.,]\d+)?|[.,]\d+)(\D*)$/.exec(t);
    if (!m || !BEFORE_NUMBER.test(m[1]) || m[3].length > 26) return null;
    let digits = m[2].replace(/ /g, '').replace(/[.,]$/, ''), suffix = m[3];
    const commas = digits.split(',').length - 1, dots = digits.split('.').length - 1;
    if (comma) digits = digits.replace(/\./g, '').replace(',', '.');
    else if (mark === '.' || mark === '/') digits = digits.replace(/,/g, '');
    else if (commas && dots) digits = digits.lastIndexOf(',') > digits.lastIndexOf('.') ? digits.replace(/\./g, '').replace(',', '.') : digits.replace(/,/g, '');
    else if (commas) digits = /^\d{1,3}(,\d{2,3})*,\d{3}$/.test(digits) ? digits.replace(/,/g, '') : digits.replace(',', '.');
    else if (dots > 1) digits = /^\d{1,3}(\.\d{3})+$/.test(digits) ? digits.replace(/\./g, '') : 'x';
    const value = Number(digits);
    if (!isFinite(value)) return null;

    if (/[-−–▼▽↓]/.test(m[1])) sign = -sign;
    if (/^\s*[-−–]\s*$/.test(suffix)) { sign = -1; suffix = ''; }       // "12-", as typed in right-to-left text
    return { value: sign * value, prefix: m[1].replace(/[+\-−–▲▼△▽↑↓±~≈<>≤≥]/g, '').trimStart(), suffix, decimals: (digits.split('.')[1] || '').length };
  }

  /** Finds out whether a table writes 12.5 or 12,5. */
  function guessMark(texts) {
    let dot = 0, comma = 0;
    for (const raw of texts) {
      const t = latinDigits(raw);
      if (/\d,\d{1,2}(?![\d.,])/.test(t) || /\d[. \u00A0\u202F]\d{3},\d/.test(t)) comma++;
      if (/\d\.\d{1,2}(?![\d.,])/.test(t) || /\d,\d{3}\.\d/.test(t)) dot++;
    }
    return comma && !dot ? ',' : dot && !comma ? '.' : 'auto';
  }

  /** Rows of a section as a full matrix: merged cells are repeated in every place they cover. */
  function matrix(rows) {
    const out = rows.map(() => []);
    rows.forEach((tr, r) => {
      let c = 0;
      for (const cell of tr.cells) {
        while (out[r][c]) c++;
        const down = Math.min(rows.length, r + (cell.rowSpan || rows.length));
        for (let i = r; i < down; i++) for (let j = 0; j < cell.colSpan; j++) out[i][c + j] = cell;
        c += cell.colSpan;
      }
    });
    return out;
  }

  const isHidden = el => el.hidden || el.style.display === 'none' || el.hasAttribute('data-skip');

  function cellText(cell) {
    if (!cell) return '';
    const field = cell.querySelector('input,select,textarea');
    return tidy(field ? field.value : cell.textContent);
  }

  /** <table> → { title, labelName, rows: [{ label, values }], series: [{ name, … }] } */
  function readTable(table, o, spec, words) {
    const all = Array.from(table.rows);
    let head = all.filter(tr => tr.parentNode === table.tHead);
    let body = all.filter(tr => tr.parentNode !== table.tHead && tr.parentNode !== table.tFoot);
    const looksNumeric = cell => cell && parseNumber(cell.dataset.value != null ? cell.dataset.value : cellText(cell), 'auto');
    if (!head.length && body.length > 1) {
      const first = Array.from(body[0].cells);
      const named = first.every(c => c.tagName === 'TH') || (!first.some(looksNumeric) && Array.from(body[1].cells).some(looksNumeric));
      if (named) head = [body.shift()];
    }

    const headCells = matrix(head);
    const lines = matrix(body)
      .map((cells, i) => ({ tr: body[i], cells }))
      .filter(l => l.cells.length && !isHidden(l.tr) && new Set(l.cells).size > (l.cells.length > 1 ? 1 : 0));   // a cell across the whole row is a heading
    const width = top([...headCells, ...lines.map(l => l.cells)].map(r => r.length));

    const texts = lines.flatMap(l => l.cells.map(cellText));
    const mark = o.decimalMark === 'auto' ? guessMark(texts) : o.decimalMark;
    const read = cell => {
      if (!cell) return null;
      const seen = parseNumber(cellText(cell), mark);
      if (cell.dataset.value == null) return seen;
      const exact = parseNumber(cell.dataset.value, '.');
      return exact && { prefix: '', suffix: '', ...seen, value: exact.value, decimals: exact.decimals, exact: true };
    };

    const cols = [];
    for (let c = 0; c < width; c++) {
      const names = [...new Set(headCells.map(r => r[c]).filter(Boolean))], th = names[names.length - 1];
      const cells = lines.map(l => read(l.cells[c]));
      const filled = lines.filter(l => l.cells[c] && !BLANK.test(cellText(l.cells[c]))).length;
      const found = cells.filter(Boolean).length;
      cols.push({
        index: c, th, cells,
        name: tidy([...new Set(names.map(cellText))].filter(Boolean).join(' – ')),
        numeric: found > 0 && found >= filled * 0.7,
        scope: lines.some(l => l.cells[c] && l.cells[c].tagName === 'TH'),
        skip: !!th && isHidden(th),
      });
    }

    const find = ref => cols.find(c => c.name === String(ref)) || cols[Number(ref)];
    let label;
    if (o.labelColumn !== 'auto') label = o.labelColumn === false ? null : find(o.labelColumn);
    else {
      label = cols.find(c => c.scope && !c.skip)
        || cols.find(c => !c.numeric && !c.skip && cols.some(d => d.numeric && !d.skip && d.index > c.index))
        || cols.find(c => !c.skip);
      if (label && label.numeric && (spec.numeric || cols.filter(c => c.numeric).length === 1) && !label.scope) {
        label = spec.numeric || cols.length === 1 ? null : cols.find(c => !c.numeric) || label;
      }
    }

    let picked;
    if (o.columns !== 'auto' && o.columns != null) picked = list(o.columns).map(find).filter(Boolean);
    else {
      picked = cols.filter(c => c.numeric && !c.skip && c !== label && !(label && !label.numeric && c.index < label.index));
      const useful = picked.filter(c => !INDEX_COLUMN.test(c.name));
      if (useful.length) picked = useful;
    }
    if (o.aggregate === 'count' && !picked.length) picked = [{ index: -1, name: words.count, cells: lines.map(() => ({ value: 1, prefix: '', suffix: '', decimals: 0 })) }];

    const series = picked.map((c, k) => {
      const data = c.th ? c.th.dataset : {}, own = o.series[c.name] || o.series[c.index] || {};
      const units = [...new Set(c.cells.filter(Boolean).map(x => x.suffix.trim()))];
      let suffix = '';
      if (units.length > 1) {                       // "900K" next to "1.2M": bring them to one scale
        const rest = new Set();
        c.cells.forEach(x => {
          if (!x) return;
          const [word, ...more] = x.suffix.trim().split(' '), power = POWERS[word] || POWERS[word.toLowerCase()];
          if (power && !x.exact) { x.value *= power; x.decimals = 0; }
          const unit = power ? more.join(' ') : x.suffix.trim();
          if (unit) rest.add(unit);
        });
        if (rest.size === 1) suffix = ' ' + [...rest][0];
      } else if (units.length) suffix = (c.cells.find(x => x && x.suffix) || { suffix: '' }).suffix.replace(/\s+$/, '');
      return {
        id: k, slot: k, key: 's' + c.index, col: c.index,
        name: own.name || c.name || (picked.length > 1 ? `${words.column} ${c.index + 1}` : ''),
        prefix: (c.cells.find(x => x && x.prefix) || { prefix: '' }).prefix,
        suffix,
        decimals: top(c.cells.map(x => (x ? x.decimals : 0))),
        whole: c.cells.every(x => !x || x.value % 1 === 0),
        type: own.type || (TYPES[data.type] ? data.type : null),
        axis: Number(own.axis || data.axis) === 2 ? 2 : own.axis || data.axis ? 1 : null,
        color: own.color || data.color || null,
        dash: own.dash != null ? own.dash : 'dash' in data,
        hidden: !!own.hidden,
      };
    });

    let rows = lines.map((l, i) => {
      const text = label ? cellText(l.cells[label.index]) : '';
      return {
        label: text || String(i + 1), values: picked.map(c => (c.cells[i] ? c.cells[i].value : null)),
        color: l.tr.dataset.color || null, element: l.tr,
        total: l.tr.hasAttribute('data-total') || TOTAL_ROW.test(text),
      };
    });
    if (rows.some(r => r.values.some(v => v != null))) rows = rows.filter(r => r.values.some(v => v != null) || r.total || spec.kind === 'line' || spec.kind === 'area');

    const caption = table.caption ? tidy(table.caption.textContent) : '';
    return arrange({ title: caption, labelName: label ? label.name : '', rows, series, text: [caption, ...cols.map(c => c.name), ...texts].join(' ') }, o, spec, words);
  }

  /** Applies the data options: totals, filter, aggregate, transpose, sort, limit. */
  function arrange(m, o, spec, words) {
    if (!spec.keepTotals && o.skipTotals && m.rows.some(r => !r.total)) m.rows = m.rows.filter(r => !r.total);
    if (typeof o.filter === 'function') {
      m.rows = m.rows.filter((r, i) => o.filter({ label: r.label, index: i, element: r.element, values: Object.fromEntries(m.series.map(s => [s.name, r.values[s.id]])) }));
    }
    if (o.aggregate) {
      const groups = new Map();
      m.rows.forEach(r => (groups.get(r.label) || groups.set(r.label, []).get(r.label)).push(r));
      const fold = {
        sum, avg: v => sum(v) / v.length, count: v => v.length,
        min: v => Math.min(...v), max: v => Math.max(...v),
      }[o.aggregate] || sum;
      m.rows = [...groups.values()].map(g => ({
        ...g[0], values: m.series.map(s => { const v = g.map(r => r.values[s.id]).filter(x => x != null); return v.length ? fold(v) : null; }),
      }));
      if (o.aggregate === 'avg') m.series.forEach(s => { s.decimals = Math.max(s.decimals, 1); s.whole = false; });
      if (o.aggregate === 'count') m.series.forEach(s => { s.prefix = s.suffix = ''; s.decimals = 0; });
    }
    if (o.transpose) {
      const same = k => (m.series.every(s => s[k] === m.series[0][k]) ? (m.series[0] || {})[k] : '');
      const unit = { prefix: same('prefix'), suffix: same('suffix'), decimals: top(m.series.map(s => s.decimals)), whole: m.series.every(s => s.whole) };
      const { rows, series } = m;
      m.series = rows.map((r, k) => {
        const own = o.series[r.label] || {};
        return { id: k, slot: k, key: 's' + k, col: k, name: own.name || r.label, ...unit, type: own.type || null, axis: own.axis === 2 ? 2 : null, color: own.color || r.color, dash: !!own.dash, hidden: !!own.hidden };
      });
      m.rows = series.map(s => ({ label: s.name, values: rows.map(r => r.values[s.id]), color: s.color, element: null, total: false }));
    }
    const weight = r => sum(r.values);
    if (o.sort) {
      const by = { desc: (a, b) => weight(b) - weight(a), asc: (a, b) => weight(a) - weight(b), label: (a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }) };
      m.rows = m.rows.slice().sort(typeof o.sort === 'function' ? o.sort : by[o.sort] || by.desc);
    }
    if (o.limit > 0 && m.rows.length > o.limit + 1) {
      const keep = new Set(m.rows.slice().sort((a, b) => weight(b) - weight(a)).slice(0, o.limit));
      const rest = m.rows.filter(r => !keep.has(r));
      m.rows = m.rows.filter(r => keep.has(r)).concat({ label: words.other, values: m.series.map(s => sum(rest.map(r => r.values[s.id]))), color: null, element: null, total: false });
    }
    m.rows.forEach((r, i) => { r.index = r.slot = i; r.key = 'r' + i; });
    return m;
  }

  /** The chart type that suits the data, for `type: 'auto'`. */
  function guessType(m) {
    const n = m.rows.length, k = m.series.length;
    if (k === 1) {
      const v = m.rows.map(r => r.values[0]);
      if (n > 1 && n < 7 && v.every(x => x > 0) && /%|٪/.test(m.series[0].suffix) && Math.abs(sum(v) - 100) < 1.5) return 'donut';
      if (n > 14) return 'area';
      return top(m.rows.map(r => r.label.length)) > 16 ? 'hbar' : 'bar';
    }
    return n > 8 ? 'smooth' : 'bar';
  }

  /* ══════════════════════════════ 5 · Spacing ══════════════════════════════
   * Text is measured with the fonts that are really in use, then gets a place of its own;
   * the marks are drawn in what is left. Nothing here guesses a width from a character count.
   */

  const TICK = 'bchart-tick', VALUE = 'bchart-value', GAP = 10;

  function niceStep(raw, stops) {
    const p = 10 ** Math.floor(Math.log10(raw) + 1e-9), f = raw / p;
    return (stops || [1, 2, 2.5, 5, 10]).find(s => f <= s + 1e-9) * p;
  }

  function niceTicks(lo, hi, count, whole, fixed) {
    if (!(hi > lo)) hi = lo + 1;
    let step = fixed > 0 && (hi - lo) / fixed < 60 ? fixed : niceStep((hi - lo) / count);
    if (whole && step % 1) step = step < 1 ? 1 : 5;               // counts have no halves
    const a = Math.floor(lo / step + 1e-9), b = Math.ceil(hi / step - 1e-9);
    return Array.from({ length: b - a + 1 }, (_, i) => +((a + i) * step).toPrecision(12));
  }

  /** Pixels to keep free at both ends of a value axis so that labels standing on the marks fit. */
  function reserve(need, lo, hi, len) {
    let p0 = 0, p1 = 0;
    if (need) {
      for (let k = 0; k < 12; k++) {
        const room = Math.max(10, len - p0 - p1);
        for (const q of need) {
          const at = (q.v - lo) / (hi - lo) * room;
          if (q.side > 0) p1 = Math.max(p1, at + q.size - room); else p0 = Math.max(p0, q.size - at);
        }
      }
    }
    return [Math.min(p0, len * 0.4), Math.min(p1, len * 0.4)];
  }

  /**
   * Chooses how the labels under a chart are written: in one line, wrapped, slanted, upright, or only every n-th.
   * Returns { lines, every, angle, height, reach } — reach is how far slanted text runs towards the start.
   */
  function planNames(c, texts, step, room, how, ordered) {
    const f = c.font(TICK), w = texts.map(t => c.width(t, TICK)), widest = top(w);
    const flat = (lines, every = 1) => {
      const half = lines.map(l => top(l.map(t => c.width(t, TICK))) / 2);
      return { lines, every, angle: 0, height: top(lines.map(l => l.length)) * f.lh, half, back: half };
    };
    const slanted = angle => {
      const rad = angle * PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      const longest = (room - f.size * cos) / (sin || 1);
      const lines = texts.map(t => [c.fit(t, longest, TICK)]), used = lines.map(l => c.width(l[0], TICK));
      const upright = angle >= 80;                               // vertical text: its length becomes the height
      return {
        lines, every: 1, angle, longest,
        height: top(used) * sin + f.size * cos,
        reach: used.map(u => (upright ? f.size * 0.4 : u * cos + f.size * sin * 0.3)),
        back: texts.map(() => (upright ? f.size + 2 : f.size * cos + 3)),
      };
    };
    const thinned = () => {
      const short = texts.map(t => c.fit(t, 120, TICK)), sw = short.map(t => c.width(t, TICK));
      let every = 1;
      const clear = k => { for (let i = k; i < texts.length; i += k) if ((sw[i] + sw[i - k]) / 2 + 12 > step * k) return false; return true; };
      while (every < texts.length && !clear(every)) every++;
      return flat(short.map(t => [t]), every);
    };
    if (typeof how === 'number') return how ? slanted(clamp(Math.abs(how), 15, 90)) : flat(texts.map(t => [c.fit(t, step - 8, TICK)]));
    if (how === 'skip') return thinned();
    if (widest <= step - 8) return flat(texts.map(t => [t]));
    if (how === 'wrap' || step >= 46) {
      const wrapped = texts.map(t => c.wrap(t, step - 8, TICK, 3));
      if (how === 'wrap' || !wrapped.some(x => x.cut)) return flat(wrapped.map(x => x.lines));
    }
    const numbered = texts.filter(t => /[\d\u06F0-\u06F9\u0660-\u0669]/.test(t)).length > texts.length * 0.8;
    if (ordered || numbered) return thinned();                    // a sequence reads well with gaps, names do not
    if (step >= f.size * 1.6) {                                   // slanted names must also clear each other
      for (const angle of [45, 90]) {
        const plan = slanted(angle);
        if (plan.longest >= 36 && top(plan.reach) + top(plan.back) + 6 <= step) return plan;
      }
    }
    return thinned();
  }

  /**
   * Finds the plot area of a chart with axes. Labels need margins, margins change the scale, and the scale
   * changes the labels — so this repeats until nothing moves any more.
   *
   * spec: { x, y, y2, inset, ordered, notes }
   * An axis is { texts, title, cfg } for names, or { lo, hi, format, need, title, cfg } for values.
   */
  function frame(c, W, H, spec) {
    const { mirror } = c, f = c.font(TICK);
    const titleRow = spec.y.title || (spec.y2 && spec.y2.title) ? f.lh + 8 : 0;
    const y0 = titleRow + Math.ceil(f.lh / 2), foot = spec.x.title ? f.lh + 8 : 4;
    let start = 0, end = 4, bottom = f.lh + GAP + foot, x, y, y2;

    const values = (a, len, upright, like) => {
      const cfg = a.cfg || {};
      for (let n = clamp(Math.round(len / (upright ? 52 : 92)), 1, 7); ; n--) {
        let t;
        if (like) {                                               // second axis: same number of steps, zero on the same line
          const below = like.t.filter(v => v < -1e-9).length, above = like.t.length - 1 - below;
          const step = niceStep(Math.max(below ? -a.lo / below : 0, above ? a.hi / above : 0) || 1, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]);
          t = like.t.map((_, i) => +((i - below) * step).toPrecision(12));
        } else if (a.percent) t = niceTicks(a.lo, a.hi, n, false, n >= 4 ? 25 : n >= 2 ? 50 : 100);
        else t = niceTicks(cfg.min != null ? cfg.min : a.lo, cfg.max != null ? cfg.max : a.hi, n, a.whole, cfg.step);
        const lo = cfg.min != null ? cfg.min : t[0], hi = cfg.max != null ? cfg.max : t[t.length - 1];
        t = t.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9);
        const texts = cfg.labels === false ? t.map(() => '') : a.format(t), w = texts.map(s => c.width(s, TICK));
        const [p0, p1] = reserve(a.need, lo, hi, len), unit = (len - p0 - p1) / (hi - lo);
        const roomy = t.every((v, i) => !i || (v - t[i - 1]) * unit >= (upright ? f.lh * 1.2 : (w[i] + w[i - 1]) / 2 + 12));
        if (roomy || n <= 1 || like) return { t, texts, w, lo, hi, p0, unit, size: top(w) };
      }
    };
    const rows = (a, len) => {
      const step = len / a.texts.length, most = clamp(Math.floor(step / f.lh), 1, 3), room = Math.max(56, W * 0.36);
      const lines = (a.cfg || {}).labels === false ? a.texts.map(() => ['']) : a.texts.map(t => c.wrap(t, room, TICK, most).lines);
      return { lines, every: Math.max(1, Math.ceil(f.lh / step)), size: top(lines.flat().map(t => c.width(t, TICK))) };
    };
    const inset = (len, n) => (spec.inset ? Math.min(26, len / (2 * n)) : len / (2 * n));
    const place = (len, n) => { const e = inset(len, n), step = n > 1 ? (len - 2 * e) / (n - 1) : len; return { e, step, at: i => (n > 1 ? e + i * step : len / 2) }; };
    const under = (a, len) => {
      if (!a.texts) {
        const v = values(a, len, false), at = i => v.p0 + (v.t[i] - v.lo) * v.unit;
        return { ...v, height: (a.cfg || {}).labels === false ? 0 : f.lh, before: top(v.w.map((w, i) => w / 2 - at(i))), after: top(v.w.map((w, i) => w / 2 - (len - at(i)))) };
      }
      const n = a.texts.length, p = place(len, n), how = (a.cfg || {}).labels;
      if (how === false) return { lines: a.texts.map(() => ['']), every: 1, angle: 0, height: 0, before: 0, after: 0 };
      const plan = planNames(c, a.texts, p.step, H * 0.36, how, spec.ordered);
      const shown = a.texts.map((_, i) => i).filter(i => i % plan.every === 0);
      const pos = i => (c.mirror ? len - p.at(i) : p.at(i));       // where the name sits, measured from the left edge
      const fwd = i => (plan.angle ? plan.reach[i] : plan.half[i]); // how far it leans past its own tick
      const bwd = i => (plan.angle ? plan.back[i] : plan.half[i]);
      const toStart = c.mirror ? fwd : bwd, toEnd = c.mirror ? bwd : fwd;
      plan.before = top(shown.map(i => toStart(i) - pos(i)));
      plan.after = top(shown.map(i => toEnd(i) - (len - pos(i))));
      return plan;
    };

    const solve = () => {
      const w = Math.max(20, W - start - end), h = Math.max(20, H - y0 - bottom);
      y = spec.y.texts ? rows(spec.y, h) : values(spec.y, h, true);
      y2 = spec.y2 ? values(spec.y2, h, true, y) : null;
      x = under(spec.x, w);
    };
    for (let pass = 0; pass < 8; pass++) {
      solve();
      const side0 = mirror ? x.after : x.before, side1 = mirror ? x.before : x.after;   // which side of the plot each overflow belongs to
      const s = Math.ceil(Math.max(y.size ? y.size + GAP : 0, side0)), b = Math.ceil((x.height ? x.height + GAP : 4) + foot);
      const e = Math.ceil(Math.max(y2 ? y2.size + GAP : 4, side1 + 2, spec.notes ? spec.notes + GAP : 0));
      if (s === start && e === end && b === bottom) break;
      start = pass < 3 ? s : Math.max(start, s);                  // later passes may only grow, so this always settles
      end = pass < 3 ? e : Math.max(end, e);
      bottom = pass < 3 ? b : Math.max(bottom, b);
    }
    solve();

    const x0 = mirror ? end : start, x1 = W - (mirror ? start : end), y1 = H - bottom;
    const F = { W, H, x0, x1, y0, y1, x, y, y2, spec };
    const along = (axis, v) => axis.p0 + (v - axis.lo) * axis.unit;
    const run = spec.x.texts && place(x1 - x0, spec.x.texts.length);
    F.stepX = run ? run.step : 0;
    F.stepY = spec.y.texts ? (y1 - y0) / spec.y.texts.length : 0;
    F.nameX = i => (mirror ? x1 - run.at(i) : x0 + run.at(i));
    F.nameY = i => y0 + (i + 0.5) * F.stepY;
    F.valueX = v => (mirror ? x1 - along(x, v) : x0 + along(x, v));
    F.valueY = (v, second) => y1 - along(second ? y2 : y, v);
    return F;
  }

  /** Draws grid lines, axis labels and axis titles. */
  function drawFrame(c, F) {
    const { spec, x, y, y2, x0, x1, y0, y1, W, H } = F, { o, mirror } = c, f = c.font(TICK);
    const grid = svg('g', null, c.svg), names = svg('g', null, c.svg);
    const line = (cls, ax, ay, bx, by) => svg('line', { class: cls, x1: px(ax), y1: px(ay), x2: px(bx), y2: px(by) }, grid);
    const near = mirror ? x1 + GAP : x0 - GAP, far = mirror ? x0 - GAP : x1 + GAP;
    const inner = mirror ? 'left' : 'right', outer = mirror ? 'right' : 'left';
    const slant = mirror ? 'right' : 'left';                       // the end of the name that stays on its tick
    const full = (el, whole, shown) => { if (whole !== shown) svg('title', null, el).textContent = whole; };

    if (spec.y.texts) {
      spec.y.texts.forEach((t, i) => {
        if (i % y.every) return;
        y.lines[i].forEach((s, k) => full(c.text(s, near, F.nameY(i) + (k - (y.lines[i].length - 1) / 2) * f.lh, TICK, inner, names), t, y.lines[i].join(' ')));
      });
    } else {
      y.t.forEach((v, i) => {
        const at = F.valueY(v);
        if (o.grid) line(Math.abs(v) < 1e-9 ? 'bchart-axis' : 'bchart-grid', x0, at, x1, at);
        if (y.texts[i]) c.text(y.texts[i], near, at, TICK, inner, names);
      });
      if (y2) y2.t.forEach((v, i) => y2.texts[i] && c.text(y2.texts[i], far, F.valueY(v, true), TICK, outer, names));
    }

    const base = y1 + GAP + f.lh / 2 - 1;
    if (spec.x.texts) {
      spec.x.texts.forEach((t, i) => {
        if (i % x.every) return;
        const at = F.nameX(i), lines = x.lines[i];
        if (x.angle) {
          const low = y1 + GAP + x.height;                         // the whole slanted name hangs below the axis
          const el = c.text(lines[0], at, low - f.size * 0.36, TICK, slant, names);
          el.setAttribute('transform', `rotate(${mirror ? x.angle : -x.angle} ${px(at)} ${px(low)})`);
          full(el, t, lines[0]);
        } else lines.forEach((s, k) => full(c.text(s, at, base + k * f.lh, TICK, 'middle', names), t, lines.join(' ')));
      });
    } else {
      x.t.forEach((v, i) => {
        const at = F.valueX(v);
        if (o.grid) line(Math.abs(v) < 1e-9 ? 'bchart-axis' : 'bchart-grid', at, y0 - 4, at, y1);
        if (x.texts[i]) {
          const w = c.width(x.texts[i], TICK);
          const side = at - w / 2 < 2 ? 'left' : at + w / 2 > W - 2 ? 'right' : 'middle';   // edge ticks grow inward
          c.text(x.texts[i], at, base, TICK, side, names);
        }
      });
    }
    const T = 'bchart-axis-title', wide = y2 && spec.y2.title ? W * 0.47 : W;
    if (spec.y.title) c.text(c.fit(spec.y.title, wide, T), mirror ? W : 0, f.lh / 2, T, mirror ? 'right' : 'left', names);
    if (y2 && spec.y2.title) c.text(c.fit(spec.y2.title, wide, T), mirror ? 0 : W, f.lh / 2, T, mirror ? 'left' : 'right', names);
    if (spec.x.title) c.text(c.fit(spec.x.title, x1 - x0, T), (x0 + x1) / 2, H - f.lh / 2, T, 'middle', names);
  }

  /** Remembers what is already drawn, so that labels never land on marks or on each other. */
  class Space {
    constructor() { this.boxes = []; this.lines = []; }
    add(box) { this.boxes.push(box); }
    path(points) { for (let i = 1; i < points.length; i++) this.lines.push([...points[i - 1], ...points[i]]); }
    free([x0, y0, x1, y1], pad = 1) {
      x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
      return !this.boxes.some(b => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) && !this.lines.some(l => crosses(l, x0, y0, x1, y1));
    }
  }

  function crosses([ax, ay, bx, by], x0, y0, x1, y1) {
    const dx = bx - ax, dy = by - ay;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
      if (!p) { if (q < 0) return false; continue; }
      if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p);
      if (t0 > t1) return false;
    }
    return true;
  }

  /** Moves stacked labels apart until each has its own line, without leaving [lo, hi]. */
  function spread(items, lo, hi, gap) {
    items.sort((a, b) => a.y - b.y);
    items.forEach((t, i) => { t.y = Math.max(t.y, i ? items[i - 1].y + gap : lo); });
    for (let i = items.length - 1, limit = hi; i >= 0; i--, limit -= gap) { if (items[i].y > limit) items[i].y = limit; else break; }
  }

  // Shapes ─────────────────────────────────────────────────────────────────

  /** Rectangle with rounded corners on one side: 'top' | 'bottom' | 'left' | 'right' | 'all'. */
  function barPath(x, y, w, h, r, side) {
    const across = side === 'left' || side === 'right';
    r = side ? Math.max(0, Math.min(r, side === 'all' || !across ? w / 2 : w, side === 'all' || across ? h / 2 : h)) : 0;
    const on = (...s) => (side === 'all' || s.includes(side) ? px(r) : 0);
    const tl = on('top', 'left'), tr = on('top', 'right'), br = on('bottom', 'right'), bl = on('bottom', 'left');
    const arc = (q, dx, dy) => (q ? `a${q} ${q} 0 0 1 ${dx} ${dy}` : '');
    x = px(x); y = px(y); w = px(w); h = px(h);
    return `M${x + tl} ${y}h${px(w - tl - tr)}${arc(tr, tr, tr)}v${px(h - tr - br)}${arc(br, -br, br)}h${px(bl + br - w)}${arc(bl, -bl, -bl)}v${px(bl + tl - h)}${arc(tl, tl, -tl)}z`;
  }

  /** Ring segment with rounded corners. Angles in radians, clockwise from 3 o'clock. */
  function arcPath(cx, cy, r0, r1, a0, a1, corner) {
    const at = (r, a) => `${px(cx + r * Math.cos(a))} ${px(cy + r * Math.sin(a))}`;
    const span = a1 - a0;
    if (span <= 1e-4 || r1 <= 0) return '';
    if (span >= 2 * PI - 1e-4) {
      const ring = (r, sweep) => `M${at(r, 0)}A${r} ${r} 0 1 ${sweep} ${at(r, PI)}A${r} ${r} 0 1 ${sweep} ${at(r, 0)}Z`;
      return ring(px(r1), 1) + (r0 > 0 ? ring(px(r0), 0) : '');
    }
    const s = Math.sin(Math.min(span, PI) / 2), big = a => (a > PI ? 1 : 0);
    const c1 = Math.max(0, Math.min(corner, (r1 - r0) / 2, r1 * s / (1 + s) * 0.98)), d1 = Math.asin(c1 / (r1 - c1 || 1)), e1 = (r1 - c1) * Math.cos(d1);
    const outer = `M${at(e1, a0)}A${px(c1)} ${px(c1)} 0 0 1 ${at(r1, a0 + d1)}A${px(r1)} ${px(r1)} 0 ${big(span - 2 * d1)} 1 ${at(r1, a1 - d1)}A${px(c1)} ${px(c1)} 0 0 1 ${at(e1, a1)}`;
    if (r0 <= 0.5) return `${outer}L${px(cx)} ${px(cy)}Z`;
    const c0 = Math.max(0, Math.min(corner, (r1 - r0) / 2, s < 0.999 ? r0 * s / (1 - s) * 0.98 : corner)), d0 = Math.asin(Math.min(1, c0 / (r0 + c0))), e0 = (r0 + c0) * Math.cos(d0);
    return `${outer}L${at(e0, a1)}A${px(c0)} ${px(c0)} 0 0 1 ${at(r0, a1 - d0)}A${px(r0)} ${px(r0)} 0 ${big(span - 2 * d0)} 0 ${at(r0, a0 + d0)}A${px(c0)} ${px(c0)} 0 0 1 ${at(e0, a0)}Z`;
  }

  /** Points of a curve as [c1x, c1y, c2x, c2y, x, y]. It never rises above or drops below the data (monotone cubic). */
  function bezier(p) {
    const n = p.length, d = [], m = [];
    for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1e-6);
    for (let i = 1; i < n - 1; i++) {
      const h0 = p[i][0] - p[i - 1][0], h1 = p[i + 1][0] - p[i][0], w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (w0 + w1) / (w0 / d[i - 1] + w1 / d[i]);
    }
    m[0] = n > 2 ? (3 * d[0] - m[1]) / 2 : d[0];
    m[n - 1] = n > 2 ? (3 * d[n - 2] - m[n - 2]) / 2 : d[0];
    return d.map((_, i) => {
      const h = (p[i + 1][0] - p[i][0]) / 3;
      return [p[i][0] + h, p[i][1] + m[i] * h, p[i + 1][0] - h, p[i + 1][1] - m[i + 1] * h, p[i + 1][0], p[i + 1][1]];
    });
  }

  function curvePath(p, curve, lead = 'M') {
    const at = q => `${px(q[0])} ${px(q[1])}`;
    if (curve === 'smooth' && p.length > 2) return `${lead}${at(p[0])}` + bezier(p).map(b => `C${b.map(px).join(' ')}`).join('');
    return lead + p.map(at).join('L');
  }
  const stairs = p => p.flatMap((q, i) => (i ? [[q[0], p[i - 1][1]], q] : [q]));

  /** The same curve as a chain of short straight pieces, to test labels against. */
  function flatten(p, curve) {
    if (curve !== 'smooth' || p.length < 3) return p;
    const out = [p[0]];
    bezier(p).forEach((b, i) => {
      for (let k = 1; k <= 8; k++) {
        const t = k / 8, u = 1 - t;
        out.push([0, 1].map(j => u ** 3 * p[i][j] + 3 * u * u * t * b[j] + 3 * u * t * t * b[2 + j] + t ** 3 * b[4 + j]));
      }
    });
    return out;
  }

  /* ══════════════════════════════ 6 · Chart ══════════════════════════════ */

  const LIVE = new Set();            // charts on the page, for theme, font and print events
  const OWNERS = new WeakMap();      // table → its charts
  let counter = 0;

  class Chart {
    constructor(table, options) {
      this.table = table;
      this.own = options;
      this.id = `bchart-${++counter}`;
      this.off = new Set();          // legend entries that are switched off
      this.jobs = [];                // running and finished shape animations
      this.handlers = {};
      this.current = -1;             // index under the pointer
      this.prepare();
      if (this.spec.inline) this.host = null; else this.mount();
      this.series().forEach(s => s.hidden && this.off.add(s.key));
      this.render(true);
      this.observe();
    }

    /** Reads options and table. */
    prepare() {
      const o = this.o = merge(BChart.defaults, readAttributes(this.table), this.own);
      this.spec = o.type === 'auto' ? {} : TYPES[typeName(o.type)];
      const near = this.table.isConnected ? this.table : resolve(o.target) || document.documentElement;
      const page = (near.closest('[lang]') || {}).lang || '';
      const arabic = /[\u0600-\u06FF]/.test(this.table.textContent), native = /^(fa|ar|ur|ps|ku|ckb|ug|sd)\b/i;
      this.lang = o.lang !== 'auto' ? o.lang : arabic && !native.test(page) ? 'fa' : page || 'en';
      const words = WORDS[this.lang.slice(0, 2).toLowerCase()] || WORDS.en;
      this.words = merge(words, o.strings);
      this.dir = o.dir !== 'auto' ? o.dir : getComputedStyle(near).direction || 'ltr';

      this.model = readTable(this.table, o, this.spec, this.words);
      this.type = o.type === 'auto' ? guessType(this.model) : typeName(o.type);
      this.spec = TYPES[this.type];
      this.mirror = this.spec.numeric ? o.mirror === true : o.mirror === 'auto' ? this.dir === 'rtl' : !!o.mirror;
      if (this.spec.combo) this.mixTypes();

      const text = this.model.text, nu = { fa: 'arabext', ar: 'arab', en: 'latn' }[o.digits] || (/[\u06F0-\u06F9]/.test(text) ? 'arabext' : /[\u0660-\u0669]/.test(text) ? 'arab' : 'latn');
      try { this.locale = new Intl.NumberFormat(`${this.lang}-u-nu-${nu}`).resolvedOptions().locale; } catch (e) { this.locale = 'en'; }
      this.intl = {};
      this.title = o.title === 'auto' ? this.model.title : o.title || '';
      this.signature = JSON.stringify([this.model.title, this.model.rows.map(r => [r.label, r.values, r.color, r.total]), this.model.series]);
    }

    /** Combo charts: the last column becomes a line, with its own axis when its scale is far from the bars. */
    mixTypes() {
      const s = this.model.series;
      if (s.length < 2 || s.some(q => q.type)) return;
      const last = s[s.length - 1], peak = q => top(this.model.rows.map(r => Math.abs(r.values[q.id] || 0)));
      const ratio = top(s.slice(0, -1).map(peak)) / (peak(last) || 1);
      last.type = 'smooth';
      if (last.axis == null && (ratio > 4 || ratio < 0.25 || last.suffix !== s[0].suffix)) last.axis = 2;
    }

    series() { return this.model.series; }

    /** Creates the elements around the chart. */
    mount() {
      const root = this.root = html('div', 'bchart');
      root.id = this.id;
      this.head = html('div', 'bchart-head', root);
      this.body = html('div', 'bchart-body', root);
      this.legend = html('div', 'bchart-legend', this.body);
      this.stage = html('div', 'bchart-stage', this.body);
      this.svg = svg('svg', { class: 'bchart-svg', role: 'img' }, this.stage);
      this.tip = html('div', 'bchart-tip', root);
      this.tip.hidden = true;
      this.voice = html('div', 'bchart-read', root);
      this.voice.setAttribute('aria-live', 'polite');
      this.stage.tabIndex = 0;
      this.stage.setAttribute('role', 'group');

      const target = resolve(this.o.target);
      if (this.o.target && !target) throw new Error(`BChart: target ${JSON.stringify(this.o.target)} was not found.`);
      if (target) target.appendChild(root); else {
        if (!this.table.parentNode) throw new Error('BChart: the table is not on the page. Add it first, or pass a `target`.');
        this.table.parentNode.insertBefore(root, this.table);
      }
      addStyle(root);
      this.listen();
    }

    /** Redraws everything. Runs after each change of data, options, size, theme or font. */
    render(animated) {
      if (this.gone) return;
      if (this.spec.inline) { drawSparklines(this); return; }
      const { root, o, spec, stage } = this;
      LIVE.add(this);
      this.hover(-1);
      this.closeMenu();
      const hide = o.table === 'hide' || (o.table === 'auto' && !o.target);
      this.table.classList.toggle('bchart-source', hide);

      root.className = `bchart${o.card ? '' : ' bchart-plain'}${o.className ? ' ' + o.className : ''}`;
      root.dir = this.dir;
      root.lang = this.lang;
      root.dataset.type = this.type;
      this.paint();

      const by = o.colorBy === 'row' || (o.colorBy === 'auto' && spec.by === 'row') ? 'row' : 'series';
      this.byRow = by === 'row';
      const keep = (q, on) => !on || !this.off.has(q.key);
      this.view = { rows: this.model.rows.filter(r => keep(r, spec.by === 'row')), series: this.model.series.filter(s => keep(s, spec.by !== 'row')) };
      this.view.series.forEach(s => { s.values = this.view.rows.map(r => r.values[s.id]); });
      const empty = !this.view.rows.length || !this.view.series.length;
      this.refs = this.references();

      this.drawHead();
      this.drawLegend(empty);

      const fill = document.fullscreenElement === root || (typeof o.height === 'string' && o.height !== 'auto');
      root.style.height = fill && document.fullscreenElement !== root ? o.height : '';
      stage.style.minHeight = fill ? '140px' : '';
      stage.style.height = fill ? '0' : `${o.height === 'auto' ? this.autoHeight() : o.height}px`;
      const W = Math.floor(stage.clientWidth), H = Math.floor(stage.clientHeight);
      this.size = [W, H];
      this.filling = fill;
      if (W < 24 || H < 24) return;                    // not visible yet: the resize observer calls again

      // Remember where every shape is now, so the next state can grow out of it.
      cancelAnimationFrame(this.raf);
      this.before = new Map(this.jobs.map(j => [j.key, j.now]));
      this.jobs = [];
      this.fonts = {};
      this.ids = {};
      stage.querySelectorAll('.bchart-empty').forEach(e => e.remove());
      this.svg.replaceChildren();
      this.svg.classList.remove('bchart-focus');
      for (const [k, v] of Object.entries({ height: H, viewBox: `0 0 ${W} ${H}` })) this.svg.setAttribute(k, v);   // width comes from CSS: a px width attribute would pin the min-content of the card and deadlock responsive grids
      this.svg.style.display = empty ? 'none' : '';
      this.defs = svg('defs', null, this.svg);

      const say = this.words.summary.replace('{type}', this.words.types[this.type] || this.type).replace('{title}', this.title || this.view.series.map(s => s.name).join('، '))
        .replace('{rows}', this.count(this.model.rows.length)).replace('{columns}', this.count(this.model.series.length));
      stage.setAttribute('aria-label', say);
      this.svg.setAttribute('aria-label', say);

      this.plot = empty ? null : spec.draw(this, W, H) || null;
      if (!this.plot && !this.svg.querySelector('path,rect,circle,line,text')) {
        this.svg.style.display = 'none';
        html('div', 'bchart-empty', stage, this.words.empty);
      }
      const ms = o.animate === true ? 750 : Number(o.animate) || 0;
      this.play(animated && ms && !matchMedia('(prefers-reduced-motion:reduce)').matches ? ms : 0);
      if (this.asTable) this.drawTable();
      this.emit('render', { chart: this });
    }

    /** Theme, palette and custom variables. */
    paint() {
      const { root, o } = this, inline = root.style;
      const parent = root.parentElement || document.body;
      const theme = o.theme === 'auto' ? (isDarkPage(parent) ? 'dark' : 'light') : o.theme;
      if (!THEMES[theme]) throw new Error(`BChart: unknown theme "${theme}". Available: auto, ${Object.keys(THEMES).join(', ')}.`);
      root.dataset.theme = theme;
      (this.painted || []).forEach(name => inline.removeProperty(name));
      this.painted = [];
      const set = (name, value) => { inline.setProperty(name, value); this.painted.push(name); };
      const palette = paletteColors(o.palette);
      palette.forEach((color, i) => set(`--bchart-color-${i + 1}`, color));
      this.paletteSize = palette.length || paletteColors(THEMES[theme].palette).length || 10;
      if (!o.card) set('--bchart-surface', toHex(backdrop(parent) || (theme === 'light' ? [255, 255, 255] : [17, 24, 39])));
      for (const k in o.vars) set(k.startsWith('--') ? k : `--bchart-${kebab(k)}`, o.vars[k]);
      if (o.vars.bg && !o.vars.surface && isColor(o.vars.bg)) set('--bchart-surface', o.vars.bg);
      if (o.css && !this.ownStyle) this.ownStyle = root.insertBefore(html('style'), root.firstChild);
      if (this.ownStyle) this.ownStyle.textContent = (o.css || '').replace(/&/g, '#' + this.id);
      this.resolved = {};
    }

    autoHeight() {
      const n = this.view.rows.length, bars = this.spec.stack ? 1 : this.view.series.length, wide = this.root.clientWidth >= 480;
      switch (this.type) {
        case 'hbar': case 'hstacked': case 'hpercent': return clamp(n * Math.max(38, bars * 18 + 16) + 48, 160, 1400);
        case 'heatmap': return clamp(n * 40 + 40, 160, 1400);
        case 'funnel': return clamp(n * 58, 180, 900);
        case 'gauge': return Math.ceil(n / clamp(Math.floor(this.root.clientWidth / 190), 1, n)) * 190;
        case 'semi': return wide ? 230 : 200;
        case 'waterfall': case 'lollipop': case 'bar': if (this.flat()) return clamp(n * 38 + 48, 160, 1400);
        // falls through
        default: return wide ? 320 : 280;
      }
    }

    /** True when bars run sideways. */
    flat() { return !!(this.o.horizontal != null ? this.o.horizontal : this.spec.horizontal); }

    /** Reference lines, including the average. */
    references() {
      const { o } = this, out = list(o.lines).map(l => (typeof l === 'object' ? { ...l } : { value: Number(l) }));
      if (o.average && this.view.series.length) {
        const s = this.view.series[0], v = s.values.filter(x => x != null);
        if (v.length) out.push({ value: sum(v) / v.length, label: typeof o.average === 'string' ? o.average : this.words.average });
      }
      return this.spec.draw === drawBars && this.spec.stack !== 'percent' ? out.filter(l => isFinite(l.value)).map(l => ({ label: '', color: 'var(--bchart-down)', ...l })) : [];
    }

    // Numbers and text ─────────────────────────────────────────────────────

    number(v, options) {
      const key = JSON.stringify(options);
      const f = this.intl[key] || (this.intl[key] = new Intl.NumberFormat(this.locale, options));
      return (v < 0 && Math.abs(v) > 1e-9 ? '\u200E\u2212' : '') + f.format(Math.abs(v));
    }
    count(n) { return this.number(n, {}); }
    percent(v) { return v == null ? '' : this.number(v, { style: 'percent', maximumFractionDigits: v < 0.1 ? 1 : v * 100 % 1 < 0.05 ? 0 : 1 }); }

    /** Value → text. mode: 'full' (tooltip, table), 'label' (on the chart), 'short' (tight places). */
    fmt(v, s, mode = 'full') {
      const { o } = this;
      if (v == null || !isFinite(v)) return '–';
      if (typeof o.format === 'function') return String(o.format(v, s ? s.name : '', mode));
      const compact = o.format === 'compact' || (o.format === 'auto' && mode === 'short' && Math.abs(v) >= 1e4);
      const digits = o.decimals !== 'auto' ? o.decimals : v % 1 === 0 ? 0 : clamp(s ? s.decimals : 0, 1, 3);
      const options = isObject(o.format) ? o.format : compact ? { notation: 'compact', maximumFractionDigits: 1 } : { maximumFractionDigits: digits, minimumFractionDigits: o.decimals !== 'auto' ? digits : 0 };
      return this.unit(this.number(v, options), s, mode);
    }

    /** Adds the unit. Long units ("تومان") only appear in full texts; axes name them once in the title. */
    unit(text, s, mode) {
      const { o } = this, before = o.prefix === 'auto' ? (s ? s.prefix : '') : o.prefix || '', after = o.suffix === 'auto' ? (s ? s.suffix : '') : o.suffix || '';
      const show = u => (mode === 'full' || u.trim().length <= 2 ? u : '');
      const sign = /^\u200E?\u2212/.exec(text);
      return (sign ? sign[0] : '') + show(before) + (sign ? text.slice(sign[0].length) : text) + show(after);
    }

    /** Texts for the ticks of a value axis, all with the same precision. */
    ticks(s, cfg = {}) {
      const { o } = this;
      return t => {
        if (typeof cfg.format === 'function') return t.map(v => String(cfg.format(v)));
        if (typeof o.format === 'function') return t.map(v => String(o.format(v, s ? s.name : '', 'axis')));
        const step = t.length > 1 ? Math.abs(t[1] - t[0]) : 1, big = top(t.map(Math.abs));
        const compact = (cfg.format || o.format) === 'compact' || (o.format === 'auto' && big >= 1e5);
        const digits = (String(+step.toPrecision(4)).split('.')[1] || '').length;
        const options = isObject(o.format) ? o.format : compact ? { notation: 'compact', maximumFractionDigits: 2 } : { maximumFractionDigits: digits, minimumFractionDigits: digits };
        return t.map(v => this.unit(this.number(v, options), s, 'axis'));
      };
    }

    /** Title of a value axis: the option, or the column's own name (with its unit when that is a word). */
    axisTitle(cfg, series) {
      if (cfg.title != null) return cfg.title || '';
      const names = [...new Set(series.map(s => s.name))], unit = (this.o.suffix === 'auto' ? (series[0] || {}).suffix || '' : this.o.suffix || '').trim();
      const same = series.every(s => s.suffix === series[0].suffix);
      const word = same && unit.length > 2 && !names[0].includes(unit) ? unit : '';
      if (names.length === 1) return word ? `${names[0]} (${word})` : names[0];
      return word;
    }

    /** What handlers, tooltips and label templates receive for one mark. */
    point(row, s, value, whole) {
      return { label: row.label, series: s.name, value, text: this.fmt(value, s), percent: whole ? value / whole : null, color: toHex(this.rgb(this.byRow ? row : s)), row: row.index, column: s.col, element: row.element };
    }

    /** Label text: the user's function or template, else the given default. */
    tag(p, text) {
      const l = this.o.labels;
      if (typeof l === 'function') { const t = l(p, this); return t == null || t === false ? '' : String(t); }
      if (typeof l === 'string' && l.includes('{')) return l.replace(/\{(\w+)\}/g, (_, k) => (k === 'value' ? p.text : k === 'percent' ? this.percent(p.percent) : k === 'name' ? p.label : p[k] == null ? '' : p[k]));
      return text;
    }

    /** Font of a text class as the page really renders it, whatever CSS is in charge. */
    font(cls) {
      if (!this.fonts[cls]) {
        const probe = svg('text', { class: cls }, this.svg), s = getComputedStyle(probe), size = parseFloat(s.fontSize) || 12;
        this.fonts[cls] = { css: `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, spacing: parseFloat(s.letterSpacing) || 0, size, lh: Math.ceil(size * 1.42) };
        probe.remove();
      }
      return this.fonts[cls];
    }
    width(text, cls) { return textWidth(text, this.font(cls)); }

    /** Shortens a text with … until it fits. */
    fit(text, room, cls) {
      if (this.width(text, cls) <= room) return text;
      let a = 0, b = text.length;
      while (a < b) {
        const m = (a + b + 1) >> 1;
        if (this.width(text.slice(0, m).trimEnd() + '…', cls) <= room) a = m; else b = m - 1;
      }
      return a ? text.slice(0, a).trimEnd() + '…' : '';
    }

    /** Breaks a text at spaces into at most `most` lines. */
    wrap(text, room, cls, most) {
      const lines = [];
      let line = '';
      for (const word of text.split(' ')) {
        const next = line ? `${line} ${word}` : word;
        if (!line || this.width(next, cls) <= room) line = next; else { lines.push(line); line = word; }
      }
      lines.push(line);
      if (lines.length > most) lines.splice(most - 1, lines.length, lines.slice(most - 1).join(' '));
      const fitted = lines.map(l => this.fit(l, room, cls));
      return { lines: fitted, cut: fitted.some((l, i) => l !== lines[i]) };
    }

    /**
     * Writes a text. `side` says which end sits at x — 'left', 'middle' or 'right' on screen, whatever the script —
     * and y is the vertical middle.
     */
    text(text, x, y, cls, side = 'middle', parent = this.svg, attrs) {
      const rtl = isRtl(text), anchor = side === 'middle' ? 'middle' : (side === 'left') === rtl ? 'end' : 'start';
      const el = svg('text', { x: px(x), y: px(y + this.font(cls).size * 0.36), class: cls, 'text-anchor': anchor, direction: rtl ? 'rtl' : 'ltr', ...attrs }, parent);
      el.textContent = text;
      return el;
    }

    // Colours ──────────────────────────────────────────────────────────────

    /** CSS colour of a row or a column. */
    color(q) {
      if (q.color) return q.color;
      const n = this.paletteSize;
      if (q.slot < n) return `var(--bchart-color-${q.slot + 1})`;
      const round = Math.floor(q.slot / n);                        // palette used up: go on with lighter and darker versions
      return toHex(mix(this.rgb({ slot: q.slot % n }), round % 2 ? [255, 255, 255] : [10, 16, 34], Math.min(0.6, 0.28 + 0.12 * round)));
    }
    /** The same colour as numbers. */
    rgb(q) {
      const color = this.color(q), name = /^var\((--[\w-]+)\)$/.exec(color);
      return rgba(name ? this.css(name[1]) : color);
    }
    css(name) {
      if (!(name in this.resolved)) this.resolved[name] = getComputedStyle(this.root).getPropertyValue(name).trim() || '#888';
      return this.resolved[name];
    }
    /** Colour behind the marks. */
    surface() { const c = rgba(this.css('--bchart-surface')); return c[3] < 0.5 ? [255, 255, 255] : c; }

    /** Paint for a filled shape: plain, gradient (strongest at `side`) or pattern. */
    fill(q, side = 'top') {
      const { o } = this;
      if (!o.gradient && !o.patterns) return 'var(--c)';
      const id = `${this.id}-${o.patterns ? 'p' : side}-${q.key || 's'}`;
      if (!this.ids[id]) {
        this.ids[id] = true;
        const style = `--c:${this.color(q)}`;
        if (o.patterns) {
          const k = q.slot % 6, p = svg('pattern', { id, width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${[45, 0, -45, 90, 45, 0][k]})`, style }, this.defs);
          svg('rect', { width: 8, height: 8, fill: 'var(--c)' }, p);
          const ink = { stroke: '#fff', 'stroke-opacity': 0.55, 'stroke-width': 2, fill: 'none' };
          if (k === 1 || k === 4) svg('circle', { cx: 4, cy: 4, r: k === 1 ? 1.6 : 1.1, fill: '#fff', 'fill-opacity': 0.75 }, p);
          else svg('path', { d: k === 5 ? 'M4 0V8M0 4H8' : 'M4 0V8', ...ink }, p);
        } else {
          const [x1, y1, x2, y2] = { top: [0, 0, 0, 1], bottom: [0, 1, 0, 0], left: [0, 0, 1, 0], right: [1, 0, 0, 0] }[side];
          const g = svg('linearGradient', { id, x1, y1, x2, y2, style }, this.defs);
          svg('stop', { offset: 0, 'stop-color': 'var(--c)' }, g);
          svg('stop', { offset: 1, 'stop-color': 'var(--c)', 'stop-opacity': 0.66 }, g);
        }
      }
      return `url(#${id})`;
    }

    /** Group that carries the colour of a row or column. */
    group(q, parent = this.svg) { return svg('g', { class: `bchart-series bchart-series-${q.slot + 1}`, style: `--c:${this.color(q)}`, 'data-k': q.key }, parent); }

    // Animation ────────────────────────────────────────────────────────────

    /**
     * Draws a shape described by numbers. It moves from where the same key was before, or from `from` when it is new;
     * without `from` a new shape simply appears.
     */
    morph(key, to, from, draw, delay = 0, done) {
      const old = this.before.get(key), start = old && old.length === to.length ? old : from || to;
      this.jobs.push({ key, to, start, now: to, draw, delay: old ? 0 : delay, done, fresh: !old });
    }
    isNew(key) { return !this.before.has(key); }

    play(ms) {
      const { jobs, root } = this;
      root.classList.toggle('bchart-moving', !!ms);
      if (!ms) { this.finish(); return; }
      jobs.forEach(j => { j.now = j.start; j.draw(j.start); });
      const run = () => {
        root.classList.remove('bchart-waiting');
        const t0 = performance.now();
        const step = now => {
          let busy = false;
          for (const j of jobs) {
            if (j.p === 1) continue;
            j.p = clamp((now - t0 - j.delay) / ms, 0, 1);
            const e = 1 - (1 - j.p) ** 4;
            j.now = j.p === 1 ? j.to : j.to.map((v, i) => j.start[i] + (v - j.start[i]) * e);
            j.draw(j.now);
            if (j.p === 1) { if (j.done) j.done(); } else busy = true;
          }
          if (busy) this.raf = requestAnimationFrame(step);
        };
        this.raf = requestAnimationFrame(step);
      };
      if (this.seen || typeof IntersectionObserver === 'undefined') { run(); return; }
      root.classList.add('bchart-waiting');                       // first time: start when the chart scrolls into view
      this.eye = this.eye || new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        this.seen = true;
        this.eye.disconnect();
        this.start();
      }, { threshold: 0.15 });
      this.start = run;
      this.eye.observe(root);
    }

    /** Jumps to the end of every animation. */
    finish() {
      cancelAnimationFrame(this.raf);
      if (this.root) this.root.classList.remove('bchart-waiting', 'bchart-moving');
      this.start = () => {};
      this.jobs.forEach(j => { if (j.p === 1) return; j.p = 1; j.now = j.to; j.draw(j.to); if (j.done) j.done(); });
    }

    // Title, legend, toolbar ───────────────────────────────────────────────

    drawHead() {
      const { head, o, title, words } = this;
      head.replaceChildren();
      const box = html('div', 'bchart-titles', head);
      if (title) html('div', 'bchart-title', box, title);
      if (o.subtitle) html('div', 'bchart-subtitle', box, o.subtitle);
      const wanted = o.toolbar === true ? ['type', 'table', 'download', 'fullscreen'] : o.toolbar ? list(o.toolbar) : [];
      if (wanted.length) {
        const bar = html('div', 'bchart-tools', head);
        const add = (icon, label, act) => {
          const b = html('button', 'bchart-tool', bar);
          b.type = 'button';
          b.title = label;
          b.setAttribute('aria-label', label);
          svg('path', { d: ICONS[icon] }, svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, b));
          b.addEventListener('click', () => act(b));
          return b;
        };
        if (wanted.includes('type')) {
          const few = this.model.series.length < 2;
          const types = o.types ? list(o.types).map(typeName) : few ? ['bar', 'hbar', 'line', 'area', 'pie', 'donut', 'treemap'] : ['bar', 'stacked', 'percent', 'hbar', 'line', 'smooth', 'stackedArea', 'radar', 'heatmap'];
          if (!types.includes(this.type)) types.unshift(this.type);
          add('type', words.type, b => this.openMenu(b, types.map(t => ({ name: words.types[t] || t, on: t === this.type, act: () => this.update({ type: t }) }))));
        }
        if (wanted.includes('table')) {
          add(this.asTable ? 'chart' : 'table', this.asTable ? words.chart : words.table, () => { this.showTable(!this.asTable); this.focusTool(words.table, words.chart); });
        }
        if (wanted.includes('download')) {
          add('download', words.download, b => this.openMenu(b, ['png', 'svg', 'csv'].map(k => ({ name: words[k], act: () => this.download(k) }))));
        }
        if (wanted.includes('fullscreen') && document.fullscreenEnabled) {
          add('fullscreen', words.fullscreen, () => (document.fullscreenElement === this.root ? document.exitFullscreen() : this.root.requestFullscreen()));
        }
      }
      head.style.display = title || o.subtitle || wanted.length ? '' : 'none';
    }

    focusTool(...labels) {
      const b = Array.from(this.head.querySelectorAll('.bchart-tool')).find(e => labels.includes(e.title));
      if (b) b.focus();
    }

    openMenu(button, items) {
      const again = this.menu && this.menuFor === button.title;
      this.closeMenu();
      if (again) return;
      const menu = this.menu = html('div', 'bchart-menu', this.root);
      this.menuFor = button.title;
      menu.setAttribute('role', 'menu');
      button.setAttribute('aria-expanded', 'true');
      items.forEach(q => {
        const b = html('button', 'bchart-option', menu, q.name);
        b.type = 'button';
        b.setAttribute('role', q.on == null ? 'menuitem' : 'menuitemradio');
        if (q.on != null) b.setAttribute('aria-checked', q.on);
        b.addEventListener('click', () => { this.closeMenu(); q.act(); this.focusTool(button.title); });
      });
      menu.addEventListener('keydown', e => {
        const all = Array.from(menu.children), i = all.indexOf(document.activeElement);
        const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
        if (e.key === 'Escape') { this.closeMenu(); button.focus(); } else if (to != null) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
      });
      (menu.querySelector('[aria-checked=true]') || menu.firstChild).focus();
    }
    closeMenu() {
      if (!this.menu) return;
      this.menu.remove();
      this.menu = null;
      this.head.querySelectorAll('[aria-expanded]').forEach(b => b.removeAttribute('aria-expanded'));
    }

    /** Where the legend goes: 'top', 'bottom', 'start', 'end' or ''. */
    legendPlace(empty) {
      const { o, spec, dir } = this, width = this.root.clientWidth;
      let place = o.legend === true ? 'auto' : o.legend;
      if (!place || spec.legend === false) return '';
      if (place === 'auto') {
        if (spec.draw === drawPie) place = width >= 460 ? 'end' : 'bottom';
        else if (spec.draw === drawHeatmap) place = 'bottom';
        else if (spec.by === 'row') place = [drawFunnel, drawPolar, drawRadial, drawGauge, drawTreemap].includes(spec.draw) || this.model.rows.length > 12 ? '' : 'top';
        else place = this.model.series.length - (spec.numeric ? 1 : 0) > 1 || spec.draw === drawWaterfall || this.refs.some(r => !this.notesInside(r)) || empty ? 'top' : '';
      }
      if (place === 'left' || place === 'right') place = (place === 'right') === (dir === 'ltr') ? 'end' : 'start';
      return (place === 'start' || place === 'end') && width < 400 ? 'bottom' : place;
    }

    /** Reference lines are named beside the plot when there is room, else in the legend. */
    notesInside() { return !this.flat() && this.root.clientWidth >= 480 && !this.view.series.some(s => s.axis === 2); }

    drawLegend(empty) {
      const { legend, body, spec, words, model } = this, place = this.legendPlace(empty), side = place === 'start' || place === 'end';
      const focused = legend.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      legend.replaceChildren();
      body.dataset.legend = place;
      legend.style.display = place ? '' : 'none';
      if (!place) return;

      const add = (name, color, shape, key, value) => {
        const b = html(key ? 'button' : 'span', `bchart-key${key ? '' : ' bchart-key-static'}`, legend);
        html('span', `bchart-dot${shape ? ' bchart-dot-' + shape : ''}`, b).style.setProperty('--c', color);
        html('span', 'bchart-key-name', b, name);
        if (value) html('span', 'bchart-key-value', b, value);
        if (!key) return;
        b.type = 'button';
        b.dataset.key = key;
        b.setAttribute('aria-pressed', !this.off.has(key));
        b.addEventListener('click', () => this.toggle(key));
        const focus = on => () => { if (!this.off.has(key)) this.spotlight(on ? key : null); };
        b.addEventListener('pointerenter', focus(true));
        b.addEventListener('pointerleave', focus(false));
        if (key === focused) setTimeout(() => b.focus({ preventScroll: true }));
      };

      if (spec.draw === drawHeatmap) { this.drawScale(); return; }
      if (spec.draw === drawWaterfall) {
        add(words.up, 'var(--bchart-up)');
        add(words.down, 'var(--bchart-down)');
        add(words.total, 'var(--bchart-color-1)');
        return;
      }
      if (spec.by === 'row') {
        const s = model.series[0], whole = sum(this.view.rows.map(r => Math.max(0, r.values[0] || 0)));
        model.rows.forEach(r => add(r.label, this.color(r), '', r.key, side && s && !this.off.has(r.key) && !spec.numeric ? this.fmt(r.values[0], s, 'short') : ''));
        void whole;
      } else {
        model.series.slice(spec.numeric && model.series.length > 1 ? 1 : 0).forEach(s => {
          const kind = (s.type && TYPES[s.type] ? TYPES[s.type].kind : spec.kind);
          add(s.name, this.color(s), kind === 'line' ? (s.dash ? 'dash' : 'line') : '', model.series.length > 1 ? s.key : null);
        });
      }
      this.refs.filter(r => !this.notesInside(r)).forEach(r => add(`${r.label ? r.label + ' ' : ''}(${this.fmt(r.value, model.series[0], 'label')})`, r.color, 'dash'));
    }

    /** Colour scale under a heatmap. */
    drawScale() {
      const v = this.view.rows.flatMap(r => this.view.series.map(s => r.values[s.id])).filter(x => x != null);
      if (!v.length) return;
      const [lo, hi, paint] = heatScale(this, v), box = html('div', 'bchart-scale', this.legend), s = this.model.series[0];
      html('span', '', box, this.fmt(lo, s, 'short'));
      const steps = Array.from({ length: 9 }, (_, i) => toHex(paint(lo + (hi - lo) * i / 8)));
      html('span', 'bchart-scale-bar', box).style.background = `linear-gradient(to ${this.dir === 'rtl' ? 'left' : 'right'},${steps.join(',')})`;
      html('span', '', box, this.fmt(hi, s, 'short'));
    }

    /** The data as a plain, readable table inside the card. */
    drawTable() {
      const { model, view } = this, box = this.data || (this.data = html('div', 'bchart-data'));
      this.body.after(box);
      box.replaceChildren();
      const t = html('table', 'bchart-table', box), hr = html('tr', '', html('thead', '', t)), tb = html('tbody', '', t);
      html('th', '', hr, model.labelName);
      view.series.forEach(s => html('th', '', hr, s.name));
      view.rows.forEach(r => {
        const tr = html('tr', '', tb);
        html('th', '', tr, r.label);
        view.series.forEach(s => html('td', '', tr, this.fmt(r.values[s.id], s)));
      });
    }

    // Pointer, keyboard, tooltip ───────────────────────────────────────────

    listen() {
      const { stage, svg: el } = this;
      const find = e => {
        if (!this.plot) return -1;
        const b = el.getBoundingClientRect(), k = this.size[0] / (b.width || 1);
        const mark = e.target.closest ? e.target.closest('[data-i]') : null;
        return this.plot.at((e.clientX - b.left) * k, (e.clientY - b.top) * k, mark);
      };
      stage.addEventListener('pointermove', e => this.hover(find(e)));
      stage.addEventListener('pointerdown', e => this.hover(find(e)));
      stage.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') this.hover(-1); });
      stage.addEventListener('blur', () => this.hover(-1));
      stage.addEventListener('click', e => {
        const i = find(e);
        if (i >= 0) this.emit('click', { ...this.describe(i), event: e });
      });
      stage.addEventListener('keydown', e => {
        if (!this.plot || !this.plot.count) return;
        const n = this.plot.count, on = this.mirror ? -1 : 1, i = this.current;
        const next = { ArrowRight: i + on, ArrowLeft: i - on, ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
        if (next != null) {
          e.preventDefault();
          this.hover(i < 0 && e.key !== 'End' ? 0 : clamp(next, 0, n - 1));
          const d = this.describe(this.current);
          this.voice.textContent = `${d.label}: ${d.points.map(p => `${d.points.length > 1 ? p.series + ' ' : ''}${p.text}`).join('، ')}`;
        } else if (e.key === 'Escape') this.hover(-1);
        else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); this.emit('click', { ...this.describe(i), event: e }); }
      });
    }

    describe(i) {
      const { box, side, title, lines, ...info } = this.plot.info(i);
      return info;
    }

    hover(i) {
      if (i === this.current) return;
      if (this.current >= 0 && this.plot) this.plot.hide(this.current);
      this.current = i;
      if (i < 0 || !this.plot) {
        this.tip.hidden = true;
        this.emit('hover', null);
        return;
      }
      this.plot.show(i);
      this.showTip(this.plot.info(i));
      this.emit('hover', this.describe(i));
    }

    showTip(info) {
      const { tip, o, root, stage } = this;
      if (!o.tooltip) return;
      tip.replaceChildren();
      const { box, side, title, lines, ...data } = info;
      const custom = typeof o.tooltip === 'function' ? o.tooltip(data, this) : undefined;
      if (custom === null || custom === false || custom === '') { tip.hidden = true; return; }
      if (custom instanceof Node) tip.append(custom);
      else if (custom && custom.html != null) tip.innerHTML = custom.html;
      else if (custom !== undefined) tip.textContent = custom;    // plain text, so table content can never inject markup
      else {
        if (title !== false) html('div', 'bchart-tip-title', tip, title || info.label);
        (lines || info.points.map(p => ({ color: p.color, name: p.series, value: p.text, note: p.percent == null ? '' : this.percent(p.percent) }))).forEach(l => {
          const row = html('div', 'bchart-tip-row', tip);
          if (l.color) html('span', 'bchart-dot', row).style.setProperty('--c', l.color);
          html('span', 'bchart-tip-name', row, l.name);
          const v = html('span', 'bchart-tip-value', row, l.value);
          if (l.note) html('span', 'bchart-tip-note', v, `  ${l.note}`);
        });
      }

      const w = tip.offsetWidth, h = tip.offsetHeight, room = root.clientWidth, gap = 12;
      const ox = stage.offsetLeft, oy = stage.offsetTop, x0 = box[0] + ox, y0 = box[1] + oy, x1 = box[2] + ox, y1 = box[3] + oy;
      const right = x1 + gap + w <= room - 4, left = x0 - gap - w >= 4, first = side || (this.dir === 'rtl' ? 'left' : 'right');
      let x, y = clamp((y0 + y1) / 2 - h / 2, 4, root.clientHeight - h - 4);
      if (right && (first === 'right' || !left)) x = x1 + gap;
      else if (left) x = x0 - gap - w;
      else {                                                       // no room at the sides: go above, or below when that is cut off
        x = clamp((x0 + x1) / 2 - w / 2, 4, room - w - 4);
        y = y0 - gap - h > -h * 0.6 ? y0 - gap - h : y1 + gap;
      }
      if (tip.hidden) { tip.style.transition = 'none'; void tip.offsetWidth; }
      tip.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      if (tip.hidden) { void tip.offsetWidth; tip.style.transition = ''; tip.hidden = false; }
    }

    /** Fades every other row or column. */
    spotlight(key) {
      this.svg.classList.toggle('bchart-focus', !!key);
      this.svg.querySelectorAll('[data-k]').forEach(e => e.classList.toggle('bchart-on', !!key && e.dataset.k === key));
      this.svg.querySelectorAll('[data-i]').forEach(e => e.classList.toggle('bchart-on', !!key && (e.dataset.k === key || !!e.closest(`[data-k="${key}"]`))));
    }

    /** Hover behaviour for charts made of separate shapes: [{ el, point, box, side }]. */
    shapes(items) {
      items.forEach((q, i) => q.el.setAttribute('data-i', i));
      const mark = (i, on) => { this.svg.classList.toggle('bchart-focus', on); items[i].el.classList.toggle('bchart-on', on); };
      return {
        count: items.length,
        at: (x, y, el) => (el ? +el.dataset.i : -1),
        show: i => mark(i, true),
        hide: i => mark(i, false),
        info: i => { const q = items[i]; return { index: q.point.row, label: q.point.label, points: [q.point], box: q.box, side: q.side, title: q.title, lines: q.lines }; },
      };
    }

    // Life cycle ───────────────────────────────────────────────────────────

    observe() {
      if (!this.spec.inline && typeof ResizeObserver !== 'undefined') {
        this.resizer = new ResizeObserver(() => {
          if (this.gone || !this.size) return;
          const W = Math.floor(this.stage.clientWidth), H = Math.floor(this.stage.clientHeight), was = this.size;
          if (W !== was[0] || (this.filling && H !== was[1])) {
            const first = was[0] < 24 || !this.jobs.length;
            cancelAnimationFrame(this.wait);
            this.wait = requestAnimationFrame(() => this.render(first));
          }
        });
        this.resizer.observe(this.stage);
        this.resizer.observe(this.root);
      }
      const changed = () => {
        clearTimeout(this.later);
        this.later = setTimeout(() => {
          if (this.gone || !this.o.watch) return;
          const was = this.signature;
          this.prepare();
          if (was !== this.signature) this.render(true);
        }, 40);
      };
      this.watcher = new MutationObserver(changes => { if (this.o.watch && !this.busy && changes.some(m => m.target !== this.table || m.type === 'childList')) changed(); });
      this.watcher.observe(this.table, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['data-value', 'data-color', 'data-type', 'data-axis', 'data-skip', 'data-total', 'hidden', 'style'] });
      this.typing = changed;
      this.table.addEventListener('input', this.typing);
      this.table.addEventListener('change', this.typing);
    }

    /** Applies new options (if any), reads the table again and redraws with a transition. */
    update(options) {
      if (this.gone) return this;
      const wasInline = !!this.spec.inline;
      this.own = merge(this.own, typeof options === 'string' ? { type: options } : options || {});
      this.prepare();
      if (wasInline !== !!this.spec.inline) {                      // between in-cell and full charts the elements differ
        const { own, table } = this;
        this.destroy();
        return create(table, own);
      }
      this.render(true);
      return this;
    }

    /** Switches a column or row on or off, by name, index or key. */
    toggle(ref, on) {
      const items = this.spec.by === 'row' ? this.model.rows : this.model.series;
      const q = items.find(i => i.key === ref) || items.find(i => (i.name || i.label) === ref) || items[ref];
      if (!q) return this;
      const hide = on == null ? !this.off.has(q.key) : !on;
      if (hide) this.off.add(q.key); else this.off.delete(q.key);
      if (items.every(i => this.off.has(i.key))) this.off.clear();  // hiding the last one brings all of them back
      this.render(true);
      this.emit('toggle', { name: q.name || q.label, visible: !this.off.has(q.key) });
      return this;
    }

    /** Shows the data as a table instead of the chart. */
    showTable(on = true) {
      this.asTable = !!on;
      this.body.style.display = on ? 'none' : '';
      if (on) this.drawTable(); else if (this.data) { this.data.remove(); this.data = null; }
      this.drawHead();
      if (!on) this.render(false);
      return this;
    }

    on(name, fn) { (this.handlers[name] = this.handlers[name] || []).push(fn); return this; }
    unbind(name, fn) { this.handlers[name] = (this.handlers[name] || []).filter(f => fn && f !== fn); return this; }
    emit(name, detail) {
      const own = this.o[`on${name[0].toUpperCase()}${name.slice(1)}`];
      if (typeof own === 'function') own.call(this, detail, this);
      (this.handlers[name] || []).forEach(f => f.call(this, detail, this));
      this.table.dispatchEvent(new CustomEvent(`bchart:${name}`, { bubbles: true, detail }));
    }

    /** Removes the chart and gives the table back unchanged. */
    destroy() {
      if (this.gone) return;
      this.gone = true;
      cancelAnimationFrame(this.raf);
      cancelAnimationFrame(this.wait);
      clearTimeout(this.later);
      [this.resizer, this.watcher, this.eye].forEach(w => w && w.disconnect());
      this.table.removeEventListener('input', this.typing);
      this.table.removeEventListener('change', this.typing);
      if (this.root) this.root.remove();
      if (this.cells) this.cells.forEach(c => c.remove());
      this.table.classList.remove('bchart-source');
      LIVE.delete(this);
      const mine = OWNERS.get(this.table);
      if (mine) mine.delete(this);
    }

    /** The data behind the chart, as plain objects. */
    get data_() { return this.model; }
    toData() {
      return { title: this.title, labels: this.model.rows.map(r => r.label), series: this.model.series.map(s => ({ name: s.name, values: this.model.rows.map(r => r.values[s.id]) })) };
    }

    toCSV() { return exportCSV(this); }
    toSVG(options) { return exportSVG(this, options); }
    toPNG(options) { return exportPNG(this, options); }
    download(kind, name) { return save(this, kind, name); }
  }

  /* ══════════════════════════════ 7 · Drawing ══════════════════════════════
   * Each function draws into c.svg and returns how the pointer finds a mark:
   *   { count, at(x, y, element) → index, show(i), hide(i), info(i) → { index, label, points, box } }
   */

  /** Bars, lines, areas and lollipops, alone or mixed, side by side or stacked, upright or sideways. */
  function drawBars(c, W, H) {
    const { o, spec, view, refs } = c, { rows } = view, n = rows.length, share = spec.stack === 'percent';
    const flat = c.flat(), dirX = c.mirror ? -1 : 1, vf = c.font(VALUE), tall = vf.size * 1.12;

    // 1 — what every column looks like, and where each value starts and ends on the scale
    const layers = view.series.map(s => {
      const own = s.type && TYPES[s.type] && TYPES[s.type].draw === drawBars ? TYPES[s.type] : spec;
      const kind = flat && (own.kind === 'line' || own.kind === 'area') ? 'bar' : own.kind;
      return { s, kind, curve: o.curve !== 'auto' ? o.curve : own.curve || spec.curve || 'smooth', second: s.axis === 2 && !flat, from: [], to: [] };
    });
    const solid = layers.filter(l => l.kind === 'bar' || l.kind === 'lollipop'), lines = layers.filter(l => l.kind === 'line' || l.kind === 'area');
    const piles = {}, wholes = rows.map((_, i) => sum(layers.filter(l => l.kind !== 'line').map(l => Math.abs(l.s.values[i] || 0))));
    for (const l of layers) {
      const stacked = spec.stack && l.kind !== 'line';
      l.s.values.forEach((v, i) => {
        if (v == null && !(stacked && l.kind === 'area')) { l.from[i] = l.to[i] = null; return; }
        const x = stacked && share ? (v || 0) / (wholes[i] || 1) * 100 : v || 0;
        if (!stacked) { l.from[i] = 0; l.to[i] = x; return; }
        const pile = piles[`${l.second} ${x < 0}`] = piles[`${l.second} ${x < 0}`] || [];
        l.from[i] = pile[i] || 0;
        l.to[i] = pile[i] = l.from[i] + x;
      });
    }
    const slots = spec.stack ? 1 : Math.max(1, solid.length);
    solid.forEach((l, k) => { l.slot = spec.stack ? 0 : k; });

    // 2 — axes
    const axis = (second, need) => {
      const mine = layers.filter(l => l.second === second);
      if (!mine.length) return null;
      const cfg = second ? o.y2Axis : o.yAxis;
      const v = mine.flatMap(l => (l.kind === 'line' ? l.to : [...l.from, ...l.to])).filter(x => x != null);
      let lo = Math.min(...v), hi = Math.max(...v);
      if (!v.length) { lo = 0; hi = 1; }
      if (mine.some(l => l.kind !== 'line') || lo < hi * 0.6) { lo = Math.min(0, lo); hi = Math.max(0, hi); }     // bars and areas always start at zero
      if (!second) refs.forEach(r => { lo = Math.min(lo, r.value); hi = Math.max(hi, r.value); });
      if (share) { lo = lo < 0 ? -100 : 0; hi = hi > 0 ? 100 : 0; }
      if (lo === hi) hi = lo + 1;
      const unit = share ? { ...mine[0].s, name: '', prefix: '', suffix: '%' } : mine[0].s;
      const format = share && !cfg.format ? t => t.map(x => c.percent(x / 100)) : c.ticks(unit, cfg);
      return { lo, hi, cfg, format, percent: share, whole: mine.every(l => l.s.whole), need, title: share ? cfg.title || '' : c.axisTitle(cfg, mine.map(l => l.s)) };
    };
    const names = { texts: rows.map(r => r.label), title: o.xAxis.title, cfg: o.xAxis };
    const notes = refs.length && c.notesInside() ? refs.map(r => [r.label, c.fmt(r.value, view.series[0], 'label')].filter(Boolean)) : [];
    const lay = need => {
      const first = axis(false, need.filter(q => !q.second)) || axis(true, need), second = layers.some(l => !l.second) ? axis(true, need.filter(q => q.second)) : null;
      if (second && (second.lo < 0) !== (first.lo < 0)) {          // keep both zeros on one line
        if (second.lo < 0) first.lo = -first.hi * Math.min(1, -second.lo / (second.hi || -second.lo));
      }
      return frame(c, W, H, flat ? { x: first, y: names } : { x: names, y: first, y2: second, inset: !solid.length, ordered: !solid.length, notes: top(notes.flat().map(t => c.width(t, VALUE))) });
    };
    const alone = !layers.some(l => !l.second);                    // only the second axis is left: it becomes the first
    const val = (F, v, l) => (flat ? F.valueX(v) : F.valueY(v, l && l.second && !alone));
    const at = (F, i) => (flat ? F.nameY(i) : F.nameX(i));

    // 3 — bar sizes
    const barsOf = F => {
      const step = flat ? F.stepY : F.stepX, gap = slots > 1 ? clamp(step * 0.05, 1, 4) : 0;
      const size = clamp((step * (slots > 1 ? 0.78 : 0.66) - gap * (slots - 1)) / slots, 1, flat ? Math.min(o.barWidth, 28) : o.barWidth);
      const all = size * slots + gap * (slots - 1), order = flat || dirX > 0 ? 1 : -1;
      const mid = (i, slot) => at(F, i) + order * (slot * (size + gap) + size / 2 - all / 2);
      const box = (l, i) => {
        let a = val(F, l.from[i], l), b = val(F, l.to[i], l);
        if (spec.stack && l.from[i] && Math.abs(b - a) > 3) a += Math.sign(b - a) * 1.5;     // hairline between stacked parts
        const m = mid(i, l.slot), lo = Math.min(a, b), len = Math.abs(b - a);
        return flat ? [lo, m - size / 2, len, size] : [m - size / 2, lo, size, len];
      };
      return { size, all, mid, box, step };
    };

    // 4 — values at the end of the bars: full number, then short, then upright; hidden rather than overlapping
    const wish = o.labels, dotR = 6.5, ends = solid.length && wish && wish !== 'inside' && !(share && wish === 'auto');
    const tagsFor = mode => {
      if (mode === 'none') return [];
      const out = [], put = (i, l, value, end) => {
        const p = c.point(rows[i], l.s, value), text = c.tag(p, c.fmt(value, l.s, mode === 'full' ? 'label' : 'short'));
        if (!text) return;
        const w = c.width(text, VALUE), away = 5 + (l.kind === 'lollipop' ? dotR : 0);
        out.push({ i, l, text, w, end, away, second: l.second, v: end, side: end < 0 || (end === 0 && value < 0) ? -1 : 1, turn: mode === 'tall', size: away + (flat || mode === 'tall' ? w : tall) + 2 });
      };
      if (!spec.stack) solid.forEach(l => l.to.forEach((v, i) => v != null && put(i, l, l.s.values[i], v)));
      else if (o.total && !share) {
        rows.forEach((_, i) => ['false', 'true'].forEach(neg => {
          const mine = solid.filter(l => l.to[i] != null && String((l.s.values[i] || 0) < 0) === neg && l.s.values[i]);
          if (mine.length) put(i, mine[mine.length - 1], sum(mine.map(l => l.s.values[i])), mine[mine.length - 1].to[i]);
        }));
      }
      return out;
    };
    const placeTag = (F, B, t) => {
      const m = B.mid(t.i, t.l.slot), e = val(F, t.end, t.l);
      if (flat) { const a = e + dirX * t.side * t.away, b = a + dirX * t.side * t.w; t.box = [Math.min(a, b), m - tall / 2, Math.max(a, b), m + tall / 2]; } else {
        const h = t.turn ? t.w : tall, w = t.turn ? tall : t.w, y = e - t.side * (t.away + h / 2);
        t.box = [m - w / 2, y - h / 2, m + w / 2, y + h / 2];
      }
    };
    let F, B, tags = [], space;
    const modes = !ends ? ['none'] : wish === 'auto' ? ['full', 'short', 'none'] : flat ? ['full', 'short', 'some'] : ['full', 'short', 'tall', 'some'];
    for (const mode of modes) {
      tags = tagsFor(mode);
      if (mode === 'full' && wish === 'auto' && tags.length > 80) continue;
      const lift = lines.length && wish && wish !== 'auto' && wish !== 'inside' ? lines.flatMap(l => l.to.filter(v => v != null).map(v => ({ v, side: 1, size: tall + 11, second: l.second }))) : [];
      F = lay(tags.concat(lift));
      B = barsOf(F);
      space = new Space();
      solid.forEach(l => l.to.forEach((v, i) => { if (v != null) { const b = B.box(l, i); space.add([b[0], b[1], b[0] + b[2], b[1] + b[3]]); } }));
      lines.forEach(l => { l.pts = l.to.map((v, i) => (v == null ? null : [at(F, i), val(F, v, l)])); l.runs = split(l.pts, o.connect); l.runs.forEach(r => space.path(l.curve === 'step' ? stairs(r) : flatten(r, l.curve))); });
      tags.forEach(t => {
        placeTag(F, B, t);
        t.ok = t.box[0] >= -1 && t.box[2] <= W + 1 && space.free(t.box, flat || t.turn ? 0.5 : 1.5);
        if (t.ok) space.add(t.box);
      });
      if (tags.every(t => t.ok)) break;
    }

    // 5 — draw
    drawFrame(c, F);
    const under = svg('g', null, c.svg), stagger = Math.min(26, 420 / n);
    const band = solid.length
      ? svg('rect', { class: 'bchart-band', rx: 8 }, under)
      : svg('line', { class: 'bchart-cross', y1: F.y0 - 4, y2: F.y1 }, under);
    const zero = l => val(F, clamp(0, flat ? F.x.lo : (l.second && !alone ? F.y2 : F.y).lo, flat ? F.x.hi : (l.second && !alone ? F.y2 : F.y).hi), l);

    const last = {};                                                // outermost part of every pile gets the round corners
    if (spec.stack) solid.forEach(l => l.s.values.forEach((v, i) => { if (v) last[`${i} ${v < 0}`] = l; }));
    solid.forEach(l => {
      const g = c.group(l.s);
      l.to.forEach((v, i) => {
        if (v == null) return;
        const row = rows[i], neg = l.s.values[i] < 0, side = flat ? ((dirX > 0) !== neg ? 'right' : 'left') : neg ? 'bottom' : 'top';
        const b = B.box(l, i), z = zero(l), from = flat ? [z, b[1], 0, b[3]] : [b[0], z, b[2], 0], key = `${l.s.key} ${i}`;
        const own = c.byRow || row.color ? { style: `--c:${c.color(row)}` } : {};
        if (l.kind === 'lollipop') {
          const q = svg('g', { ...own }, g), stick = svg('line', { class: 'bchart-stick' }, q), dot = svg('circle', { class: 'bchart-point', r: Math.min(dotR, B.size / 2 + 2) }, q);
          c.morph(key, b, from, r => {
            const mx = flat ? 0 : r[0] + r[2] / 2, my = flat ? r[1] + r[3] / 2 : 0, end = flat ? (side === 'right' ? r[0] + r[2] : r[0]) : neg ? r[1] + r[3] : r[1];
            const set = flat ? { x1: z, x2: end, y1: my, y2: my } : { x1: mx, x2: mx, y1: z, y2: end };
            for (const k in set) stick.setAttribute(k, px(set[k]));
            dot.setAttribute('cx', px(flat ? end : mx));
            dot.setAttribute('cy', px(flat ? my : end));
          }, i * stagger);
          return;
        }
        const round = !spec.stack || last[`${i} ${neg}`] === l ? side : '';
        const p = svg('path', { class: 'bchart-bar', fill: c.fill(c.byRow || row.color ? row : l.s, side), ...own }, g);
        c.morph(key, b, from, r => p.setAttribute('d', barPath(...r, o.radius, round)), i * stagger);
      });
    });

    const reveal = svg('g', null, c.svg), dots = svg('g', null, c.svg), busy = F.stepX < 20 && n > 2;
    const drawLine = l => {
      const g = c.group(l.s, reveal), flatPts = l.pts.filter(Boolean).flat(), shape = q => split(rebuild(l.pts, q), o.connect);
      if (!flatPts.length) return;
      const draw = r => curvePath(l.curve === 'step' ? stairs(r) : r, l.curve);
      if (l.kind === 'area') {
        const under0 = l.from.map((v, i) => (l.to[i] == null ? null : [at(F, i), val(F, spec.stack ? v : clamp(0, F.y.lo, F.y.hi), l)])), low = under0.filter(Boolean).flat();
        const id = `${c.id}-area-${l.s.key}`, grad = svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: Math.min(...l.pts.filter(Boolean).map(q => q[1])), y2: Math.max(...under0.filter(Boolean).map(q => q[1])) + 0.01, style: `--c:${c.color(l.s)}` }, c.defs);
        const strong = spec.stack ? [0.85, 0.6] : view.series.length > 1 ? [0.26, 0.02] : [0.36, 0.02];
        strong.forEach((a, k) => svg('stop', { offset: k, 'stop-color': 'var(--c)', 'stop-opacity': o.gradient ? a : spec.stack ? 0.75 : 0.16 }, grad));
        const area = svg('path', { class: 'bchart-area', fill: `url(#${id})` }, g);
        c.morph(`area ${l.s.key}`, flatPts.concat(low), null, q => {
          const upper = shape(q.slice(0, flatPts.length)), lower = split(rebuild(under0, q.slice(flatPts.length)), o.connect);
          area.setAttribute('d', upper.map((r, k) => {
            const back = (l.curve === 'step' ? stairs(lower[k]) : lower[k]).slice().reverse();
            return `${draw(r)}${curvePath(back, l.curve, 'L')}Z`;
          }).join(''));
        });
      }
      const path = svg('path', { class: `bchart-line${l.s.dash ? ' bchart-dash' : ''}` }, g);
      c.morph(`line ${l.s.key}`, flatPts, null, q => path.setAttribute('d', shape(q).map(draw).join('')));

      const pg = c.group(l.s, dots), show = o.points === 'auto' ? !busy : o.points;
      l.pts.forEach((q, i) => {
        if (!q || !(show || (!l.pts[i - 1] && !l.pts[i + 1] && !o.connect))) return;     // a lone value has no line, so it always gets a dot
        const dot = svg('circle', { class: 'bchart-point bchart-in', r: 4 }, pg);
        c.morph(`dot ${l.s.key} ${i}`, q, null, r => { dot.setAttribute('cx', px(r[0])); dot.setAttribute('cy', px(r[1])); });
      });
    };
    lines.filter(l => l.kind === 'area').reverse().forEach(drawLine);
    lines.filter(l => l.kind === 'line').forEach(drawLine);
    if (lines.length && c.isNew('reveal')) {
      const id = `${c.id}-reveal`, r = svg('rect', { y: -20, height: H + 40 }, svg('clipPath', { id }, c.defs)), edge = c.mirror ? F.x1 + 12 : F.x0 - 12;
      reveal.setAttribute('clip-path', `url(#${id})`);
      c.morph('reveal', [F.x0 - 12, F.x1 + 12], [edge, edge], q => { r.setAttribute('x', px(q[0])); r.setAttribute('width', px(q[1] - q[0])); }, 0, () => reveal.removeAttribute('clip-path'));
    } else if (lines.length) c.morph('reveal', [0], null, () => {});

    // 6 — reference lines, named in the margin
    refs.forEach(r => {
      const v = val(F, r.value), g = svg('g', { style: `--c:${r.color}` }, c.svg);
      svg('line', { class: 'bchart-ref', ...(flat ? { x1: px(v), x2: px(v), y1: F.y0 - 4, y2: F.y1 } : { x1: F.x0, x2: F.x1, y1: px(v), y2: px(v) }) }, g);
      r.y = v;
    });
    if (notes.length) {
      const marks = refs.map((r, i) => ({ r, y: r.y, text: notes[i] })), lh = vf.lh - 1;
      spread(marks, lh * top(notes.map(t => t.length)) / 2, F.y1, lh * top(notes.map(t => t.length)) + 4);
      marks.forEach(m => m.text.forEach((t, k) => c.text(t, c.mirror ? F.x0 - GAP : F.x1 + GAP, m.y + (k - (m.text.length - 1) / 2) * lh, VALUE, c.mirror ? 'right' : 'left', c.svg, { style: `fill:${m.r.color}` })));
    }

    // 7 — values
    const layer = svg('g', { class: 'bchart-in' }, c.svg);
    tags.filter(t => t.ok).forEach(t => {
      const x = (t.box[0] + t.box[2]) / 2, y = (t.box[1] + t.box[3]) / 2, el = c.text(t.text, x, y, VALUE, 'middle', layer);
      if (t.turn) el.setAttribute('transform', `rotate(-90 ${px(x)} ${px(y)})`);
    });
    if (wish === 'inside' || (wish && wish !== 'auto' && spec.stack)) {
      solid.forEach(l => l.to.forEach((v, i) => {
        if (v == null) return;
        const p = c.point(rows[i], l.s, l.s.values[i], spec.stack ? wholes[i] : null), b = B.box(l, i);
        const text = c.tag(p, share ? c.percent(p.percent) : c.fmt(p.value, l.s, 'short')), w = c.width(text, 'bchart-inside');
        if (b[2] >= w + 6 && b[3] >= tall + 3) c.text(text, b[0] + b[2] / 2, b[1] + b[3] / 2, 'bchart-inside', 'middle', layer, { fill: inkOn(c.rgb(c.byRow || rows[i].color ? rows[i] : l.s)) });
      }));
    }
    if (lines.length && wish && wish !== 'auto' && wish !== 'inside') {
      lines.forEach(l => l.pts.forEach(q => q && space.add([q[0] - 4, q[1] - 4, q[0] + 4, q[1] + 4])));
      lines.forEach(l => l.pts.forEach((q, i) => {
        if (!q) return;
        const text = c.tag(c.point(rows[i], l.s, l.s.values[i]), c.fmt(l.s.values[i], l.s, 'short')), w = c.width(text, VALUE);
        for (const [sx, sy] of [[0, -1], [-1, -1], [1, -1], [0, 1], [-1, 1], [1, 1]]) {
          const x = q[0] + sx * (w / 2 + 3), y = q[1] + sy * (tall / 2 + 11), box = [x - w / 2, y - tall * 0.7, x + w / 2, y + tall * 0.7];   // +slack: glyphs sit lower than the box model
          if (box[0] < F.x0 - 2 || box[2] > F.x1 + 2 || box[1] < F.y0 - 6 || box[3] > F.y1 + 4 || !space.free(box)) continue;
          space.add(box);
          c.text(text, x, y, VALUE, 'middle', layer);
          break;
        }
      }));
    }

    // 8 — pointer
    const over = svg('g', { class: 'bchart-over' }, c.svg), half = (solid.length ? Math.max(B.all / 2 + 7, Math.min(B.step / 2, B.all / 2 + 14)) : 6);
    return {
      count: n,
      at(x, y) {
        if (x < F.x0 - 14 || x > F.x1 + 14 || y < F.y0 - 18 || y > F.y1 + 34) return -1;
        let best = -1, d = Infinity;
        for (let i = 0; i < n; i++) { const e = Math.abs(at(F, i) - (flat ? y : x)); if (e < d) { d = e; best = i; } }
        return best;
      },
      show(i) {
        const m = at(F, i);
        band.classList.add('bchart-on');
        const set = !solid.length ? { x1: m, x2: m } : flat ? { x: F.x0, width: F.x1 - F.x0, y: m - half, height: half * 2 } : { x: m - half, width: half * 2, y: F.y0 - 6, height: F.y1 - F.y0 + 6 };
        for (const k in set) band.setAttribute(k, px(set[k]));
        lines.forEach(l => {
          if (!l.pts[i]) return;
          const g = svg('g', { style: `--c:${c.color(l.s)}` }, over);
          svg('circle', { class: 'bchart-halo', cx: px(l.pts[i][0]), cy: px(l.pts[i][1]), r: 10 }, g);
          svg('circle', { class: 'bchart-point', cx: px(l.pts[i][0]), cy: px(l.pts[i][1]), r: 5 }, g);
        });
      },
      hide() { band.classList.remove('bchart-on'); over.replaceChildren(); },
      info(i) {
        const mine = layers.filter(l => l.s.values[i] != null), m = at(F, i);
        const points = mine.map(l => c.point(rows[i], l.s, l.s.values[i], share ? wholes[i] : null));
        const edge = mine.map(l => val(F, l.to[i], l));
        const box = flat ? [Math.min(...edge, F.x1), m - 8, Math.max(...edge, F.x0), m + 8] : [m - half, Math.min(...edge, F.y1), m + half, Math.min(...edge, F.y1) + 40];
        const lines2 = points.map(p => ({ color: p.color, name: p.series || p.label, value: p.text, note: p.percent == null ? '' : c.percent(p.percent) }));
        if (spec.stack && !share && o.total && mine.length > 1) lines2.push({ name: c.words.total, value: c.fmt(sum(points.map(p => p.value)), mine[0].s) });
        return { index: rows[i].index, label: rows[i].label, points, box, lines: lines2 };
      },
    };
  }

  /** Cuts a list of points at the gaps left by empty cells. */
  function split(points, connect) {
    if (connect) return [points.filter(Boolean)];
    const runs = [];
    let run = [];
    points.concat(null).forEach(p => { if (p) run.push(p); else if (run.length) { runs.push(run); run = []; } });
    return runs;
  }
  /** Puts animated numbers back into the pattern of points and gaps. */
  function rebuild(pattern, flat) { let k = 0; return pattern.map(p => (p ? [flat[k++], flat[k++]] : null)); }

  /** Waterfall: every value starts where the previous one ended. */
  function drawWaterfall(c, W, H) {
    const { o, view } = c, s = view.series[0], flat = c.flat(), dirX = c.mirror ? -1 : 1, tall = c.font(VALUE).size * 1.12;
    const rows = view.rows.slice();
    if (o.total && !rows.some(r => r.total)) rows.push({ label: c.words.total, values: [], total: true, index: rows.length, key: 'total', slot: 0, element: null });
    let run = 0;
    const steps = rows.map(r => {
      const v = r.values[s.id];
      if (r.total) { run = v != null ? v : run; return { r, v: run, from: 0, to: run, color: 'var(--bchart-color-1)' }; }
      const from = run;
      run += v || 0;
      return { r, v: v || 0, from, to: run, color: r.color || (v < 0 ? 'var(--bchart-down)' : 'var(--bchart-up)') };
    });
    const label = q => (q.r.total ? '' : q.v > 0 ? '+' : '') + c.fmt(q.v, s, W / steps.length < 70 ? 'short' : 'label');
    const show = o.labels !== false;
    const need = show ? steps.map(q => { q.text = c.tag(c.point(q.r, s, q.v), label(q)); q.w = c.width(q.text, VALUE); return { v: Math.max(q.from, q.to), side: 1, size: (flat ? q.w : tall) + 8 }; }) : [];
    const lo = Math.min(0, ...steps.map(q => q.to)), hi = Math.max(0, ...steps.map(q => q.to));
    const value = { lo, hi: hi === lo ? lo + 1 : hi, cfg: o.yAxis, format: c.ticks(s, o.yAxis), whole: s.whole, need, title: c.axisTitle(o.yAxis, [s]) };
    const names = { texts: rows.map(r => r.label), title: o.xAxis.title, cfg: o.xAxis };
    const F = frame(c, W, H, flat ? { x: value, y: names } : { x: names, y: value });
    drawFrame(c, F);

    const step = flat ? F.stepY : F.stepX, size = Math.min(step * 0.66, flat ? 28 : o.barWidth), val = v => (flat ? F.valueX(v) : F.valueY(v)), at = i => (flat ? F.nameY(i) : F.nameX(i));
    const links = svg('g', { class: 'bchart-in' }, c.svg), space = new Space();
    const items = steps.map((q, i) => {
      const a = val(q.from), b = val(q.to), m = at(i), lo2 = Math.min(a, b), len = Math.max(1.5, Math.abs(a - b));
      const box = flat ? [lo2, m - size / 2, len, size] : [m - size / 2, lo2, size, len];
      if (i < steps.length - 1) {
        const next = at(i + 1);
        svg('line', { class: 'bchart-link', ...(flat ? { x1: px(b), x2: px(b), y1: px(m + size / 2), y2: px(next - size / 2) } : { y1: px(b), y2: px(b), x1: px(m + Math.sign(next - m) * size / 2), x2: px(next - Math.sign(next - m) * size / 2) }) }, links);
      }
      const el = svg('path', { class: 'bchart-bar', style: `--c:${q.color}`, fill: 'var(--c)' }, c.svg);
      c.morph(`fall ${q.r.key}`, box, flat ? [a, box[1], 0, box[3]] : [box[0], a, box[2], 0], r => el.setAttribute('d', barPath(...r, Math.min(o.radius, 5), 'all')), i * 60);
      space.add([box[0], box[1], box[0] + box[2], box[1] + box[3]]);
      q.box = box;
      const color = /^var/.test(q.color) ? c.css(q.color.slice(4, -1)) : q.color;
      return { el, point: { ...c.point(q.r, s, q.v), color }, box: flat ? [box[0], m - 8, box[0] + box[2], m + 8] : [box[0], box[1], box[0] + box[2], box[1] + 30], lines: [{ color, name: q.r.total ? s.name || c.words.total : s.name, value: c.fmt(q.v, s) }].concat(q.r.total ? [] : [{ name: c.words.total, value: c.fmt(q.to, s) }]) };
    });
    if (show) {
      const g = svg('g', { class: 'bchart-in' }, c.svg);
      steps.forEach((q, i) => {
        const [x, y, w, h] = q.box, m = at(i), a = flat ? (dirX > 0 ? x + w + 6 : x - 6) : 0;
        const box = flat ? [dirX > 0 ? a : a - q.w, m - tall / 2, dirX > 0 ? a + q.w : a, m + tall / 2] : [m - q.w / 2, y - 5 - tall, m + q.w / 2, y - 5];
        if (box[0] < 0 || box[2] > W || !space.free(box)) return;
        space.add(box);
        c.text(q.text, (box[0] + box[2]) / 2, (box[1] + box[3]) / 2, VALUE, 'middle', g);
        void h;
      });
    }
    return c.shapes(items);
  }

  /** Pie, donut and half donut. */
  function drawPie(c, W, H) {
    const { o, spec, view } = c, s = view.series[0], half = !!spec.half, span = half ? PI : 2 * PI;
    const rows = view.rows.filter(r => r.values[s.id] > 0), whole = sum(rows.map(r => r.values[s.id]));
    if (!rows.length) return null;
    let a = half ? -PI : -PI / 2;
    const first = a, parts = rows.map(r => { const v = r.values[s.id], a0 = a; a += v / whole * span; return { r, point: c.point(r, s, v, whole), a0, a1: a, mid: (a0 + a) / 2 }; });

    // Values stand outside, joined by a line. The circle takes what they leave; if that is too little, the legend carries them.
    const f = c.font(VALUE), lh = f.lh, inside = o.labels === 'inside', LEAD = 26;
    let tags = o.labels && !inside ? parts.map(q => ({ q, mid: q.mid, text: c.tag(q.point, c.percent(q.point.percent)) })).filter(t => t.text && (o.labels !== 'auto' || t.q.point.percent >= 0.015)) : [];
    tags.forEach(t => { t.text = c.fit(t.text, W * 0.3, VALUE); t.w = c.width(t.text, VALUE); });
    const most = half ? Math.min(W / 2 - 4, H - 10) : Math.min(W, H) / 2 - 6;
    let R = most;
    if (tags.length) {
      const wide = top(tags.map(t => t.w));
      R = half ? Math.min(W / 2 - wide - LEAD, H - lh - 22) : Math.min(W / 2 - wide - LEAD, H / 2 - lh - 6);
      if (R < Math.min(56, most * 0.5)) { tags = []; R = most; }
    }
    const cx = W / 2, cy = half ? H - (tags.length ? lh / 2 + 2 : 4) : H / 2, hole = R * clamp(o.hole === 'auto' ? spec.hole : Number(o.hole) || 0, 0, 0.92);

    const items = parts.map(q => {
      const g = c.group(q.r), el = svg('path', { class: 'bchart-slice', fill: c.fill(q.r, 'top'), style: `--dx:${px(Math.cos(q.mid) * 6)}px;--dy:${px(Math.sin(q.mid) * 6)}px` }, g);
      c.morph(`slice ${q.r.key}`, [q.a0, q.a1, hole, R], [first, first, hole, R], v => el.setAttribute('d', arcPath(cx, cy, v[2], v[3], v[0], v[1], hole ? o.radius : Math.min(o.radius, 4))));
      const x = cx + Math.cos(q.mid) * R, y = cy + Math.sin(q.mid) * R;
      return { el, point: q.point, box: [x - 2, y - 2, x + 2, y + 2], side: Math.cos(q.mid) >= 0 ? 'right' : 'left', title: false, lines: [{ color: q.point.color, name: q.r.label, value: q.point.text, note: c.percent(q.point.percent) }] };
    });

    const g = svg('g', { class: 'bchart-in' }, c.svg);
    [1, -1].forEach(side => {
      const col = tags.filter(t => (Math.cos(t.mid) >= 0 ? 1 : -1) === side), lo = lh / 2, hi = half ? cy : H - lh / 2;
      while (col.length > 1 && (col.length - 1) * lh > hi - lo) col.splice(col.indexOf(col.reduce((p, q) => (q.q.point.value < p.q.point.value ? q : p))), 1);
      col.forEach(t => { t.y = cy + (R + 15) * Math.sin(t.mid); });
      spread(col, lo, hi, lh);
      col.forEach(t => {
        const dy = Math.max(0, Math.abs(t.y - cy) - f.size * 0.6), ring = R + 13, dx = dy < ring ? Math.sqrt(ring * ring - dy * dy) : 0;
        const x = cx + side * (Math.max(dx, Math.abs(Math.cos(t.mid)) * ring) + 9), at = r => `${px(cx + r * Math.cos(t.mid))} ${px(cy + r * Math.sin(t.mid))}`;
        svg('path', { class: 'bchart-lead', style: `--c:${c.color(t.q.r)}`, d: `M${at(R + 3)}L${at(R + 9)}L${px(x - side * 4)} ${px(t.y)}` }, g);
        c.text(t.text, x, t.y, VALUE, side > 0 ? 'left' : 'right', g);
      });
    });
    if (inside) {
      parts.forEach(q => {
        const text = c.tag(q.point, c.percent(q.point.percent)), w = c.width(text, 'bchart-inside'), r = hole ? (hole + R) / 2 : R * 0.66, thick = hole ? R - hole : R * 0.6;
        if (w + 6 > thick * 1.1 || 2 * r * Math.sin(Math.min(q.a1 - q.a0, PI) / 2) < Math.max(w * 0.8, f.size) + 6) return;
        c.text(text, cx + r * Math.cos(q.mid), cy + r * Math.sin(q.mid), 'bchart-inside', 'middle', g, { fill: inkOn(c.rgb(q.r)) });
      });
    }
    if (hole > R * 0.4 && o.center !== false) {
      const info = { total: whole, text: c.fmt(whole, s), points: parts.map(q => q.point) };
      const custom = typeof o.center === 'function' ? o.center(info, c) : o.center !== 'auto' ? o.center : null;
      if (custom != null) centerText(c, cx, half ? cy - hole * 0.3 : cy, hole, [String(custom)], '', g);
      else if (o.total) centerText(c, cx, half ? cy - hole * 0.3 : cy, hole, [c.fmt(whole, s, 'label'), c.fmt(whole, s, 'short')], c.words.total, g);
    }
    return c.shapes(items);
  }

  /** Big number with a small note, shrunk to fit inside a circle of radius r. */
  function centerText(c, cx, cy, r, texts, note, parent) {
    const cls = 'bchart-center', nc = 'bchart-center-note', size = c.font(cls).size, room = 2 * r * 0.8;
    const text = texts.find(t => c.width(t, cls) <= room) || texts[texts.length - 1];
    const scale = Math.min(1, room / c.width(text, cls), r * 0.62 / size);
    if (size * scale < 11) return;
    const both = note && r > 36 && c.width(note, nc) <= room * 0.9, lift = both ? c.font(nc).lh / 2 + 1 : 0, own = scale < 1 ? { style: `font-size:${px(size * scale)}px` } : {};
    const el = c.text(text, cx, cy - lift, cls, 'middle', parent, own);
    if (scale < 1) el.setAttribute('y', px(cy - lift + size * scale * 0.36));
    if (both) c.text(note, cx, cy + size * scale / 2 + 5, nc, 'middle', parent);
  }

  /** Names standing around a circle: returns the radius they leave and draws them on request. */
  function ringNames(c, texts, angles, W, H) {
    const f = c.font(TICK), room = clamp(W * 0.24, 50, 130), gap = 9;
    const lines = texts.map(t => c.wrap(t, room, TICK, 2).lines), w = lines.map(l => top(l.map(t => c.width(t, TICK))));
    const side = a => (Math.cos(a) > 0.2 ? 1 : Math.cos(a) < -0.2 ? -1 : 0);
    let R = Math.min(W, H) / 2 - 4;
    angles.forEach((a, i) => {
      const cos = Math.abs(Math.cos(a)), sin = Math.abs(Math.sin(a)), h = lines[i].length * f.lh;
      if (side(a)) R = Math.min(R, (W / 2 - w[i] - 2) / cos - gap);
      if (sin > 0.05) R = Math.min(R, (H / 2 - h * (1 + sin) / 2) / sin - gap);
    });
    return {
      R: Math.max(R, 24),
      draw(cx, cy, r) {
        angles.forEach((a, i) => {
          const h = lines[i].length * f.lh, x = cx + (r + gap) * Math.cos(a), y = cy + (r + gap) * Math.sin(a) + Math.sin(a) * h / 2;
          lines[i].forEach((t, k) => {
            const el = c.text(t, x, y + (k - (lines[i].length - 1) / 2) * f.lh, TICK, side(a) > 0 ? 'left' : side(a) < 0 ? 'right' : 'middle');
            if (lines[i].join(' ') !== texts[i]) svg('title', null, el).textContent = texts[i];
          });
        });
      },
    };
  }

  /** Radar: one axis per row, one shape per column. */
  function drawRadar(c, W, H) {
    const { o, view } = c, { rows, series } = view, n = rows.length;
    if (n < 3) return drawBars(c, W, H);                            // needs three axes
    const turn = c.mirror ? -1 : 1, angles = rows.map((_, i) => -PI / 2 + turn * i * 2 * PI / n), names = ringNames(c, rows.map(r => r.label), angles, W, H);
    const all = series.flatMap(s => s.values).filter(v => v != null), t = niceTicks(Math.min(0, ...all), o.yAxis.max != null ? o.yAxis.max : Math.max(...all, 0), 4, series.every(s => s.whole), o.yAxis.step);
    const lo = t[0], hi = t[t.length - 1], cx = W / 2, cy = H / 2, R = names.R, at = (v, i) => { const r = (clamp(v, lo, hi) - lo) / (hi - lo) * R; return [cx + r * Math.cos(angles[i]), cy + r * Math.sin(angles[i])]; };
    const poly = p => `M${p.map(q => `${px(q[0])} ${px(q[1])}`).join('L')}Z`;
    if (o.grid) {
      t.slice(1).forEach(v => svg('path', { class: 'bchart-grid bchart-web', d: poly(rows.map((_, i) => at(v, i))) }, c.svg));
      rows.forEach((_, i) => svg('line', { class: 'bchart-grid bchart-web', x1: cx, y1: cy, x2: px(at(hi, i)[0]), y2: px(at(hi, i)[1]) }, c.svg));
    }
    names.draw(cx, cy, R);
    const spots = series.map(s => {
      const g = c.group(s), pts = s.values.map((v, i) => at(v == null ? lo : v, i)), area = svg('path', { class: 'bchart-web-area', fill: 'var(--c)' }, g);
      c.morph(`web ${s.key}`, pts.flat(), pts.flatMap(() => [cx, cy]), q => area.setAttribute('d', poly(rebuild(pts, q))));
      if (o.points && n <= 16) {
        pts.forEach((p, i) => {
          const dot = svg('circle', { class: 'bchart-point', r: 3.5 }, g);
          c.morph(`web ${s.key} ${i}`, p, [cx, cy], q => { dot.setAttribute('cx', px(q[0])); dot.setAttribute('cy', px(q[1])); });
        });
      }
      return pts;
    });
    const over = svg('g', null, c.svg);
    return {
      count: n,
      at(x, y) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > R + 24 || d < 4) return -1;
        const a = Math.atan2(y - cy, x - cx);
        return angles.reduce((best, b, i) => (Math.cos(a - b) > Math.cos(a - angles[best]) ? i : best), 0);
      },
      show(i) {
        svg('line', { class: 'bchart-cross bchart-on', x1: cx, y1: cy, x2: px(at(hi, i)[0]), y2: px(at(hi, i)[1]) }, over);
        series.forEach((s, k) => s.values[i] != null && svg('circle', { class: 'bchart-point', style: `--c:${c.color(s)}`, cx: px(spots[k][i][0]), cy: px(spots[k][i][1]), r: 5.5 }, over));
      },
      hide() { over.replaceChildren(); },
      info(i) {
        const [x, y] = at(hi, i), right = Math.cos(angles[i]) >= 0;
        return { index: rows[i].index, label: rows[i].label, points: series.filter(s => s.values[i] != null).map(s => c.point(rows[i], s, s.values[i])), box: [x - 3, y - 3, x + 3, y + 3], side: right ? 'right' : 'left' };
      },
    };
  }

  /** Polar area: equal angles, the area of each sector shows its value. */
  function drawPolar(c, W, H) {
    const { o, view } = c, s = view.series[0], rows = view.rows.filter(r => r.values[s.id] > 0), n = rows.length;
    if (!n) return null;
    const step = 2 * PI / n, mid = i => -PI / 2 + (c.mirror ? -1 : 1) * i * step, whole = sum(rows.map(r => r.values[s.id])), hi = Math.max(...rows.map(r => r.values[s.id]));
    const names = ringNames(c, rows.map(r => (o.labels && o.labels !== 'auto' ? c.tag(c.point(r, s, r.values[s.id], whole), `${r.label} ${c.fmt(r.values[s.id], s, 'short')}`) : r.label)), rows.map((_, i) => mid(i)), W, H);
    const cx = W / 2, cy = H / 2, R = names.R;
    if (o.grid) [0.25, 0.5, 0.75, 1].forEach(k => svg('circle', { class: 'bchart-grid bchart-web', cx, cy, r: px(R * k) }, c.svg));
    names.draw(cx, cy, R);
    return c.shapes(rows.map((r, i) => {
      const v = r.values[s.id], len = Math.max(3, Math.sqrt(v / hi) * R), a = mid(i), g = c.group(r), el = svg('path', { class: 'bchart-slice', fill: c.fill(r, 'top') }, g);
      c.morph(`sector ${r.key}`, [a - step / 2, a + step / 2, len], [a - step / 2, a + step / 2, 0], q => el.setAttribute('d', arcPath(cx, cy, 0, q[2], q[0], q[1], Math.min(o.radius, 5))), i * 50);
      const x = cx + len * Math.cos(a), y = cy + len * Math.sin(a), p = c.point(r, s, v, whole);
      return { el, point: p, box: [x - 2, y - 2, x + 2, y + 2], side: Math.cos(a) >= 0 ? 'right' : 'left', title: false, lines: [{ color: p.color, name: r.label, value: p.text, note: c.percent(p.percent) }] };
    }));
  }

  /** Full scale for gauges and radial bars: the option, 100 for percentages, else the next round number. */
  function fullScale(c, s, values) {
    if (c.o.max !== 'auto') return Number(c.o.max) || 1;
    const hi = Math.max(...values, 0);
    return /[%٪]/.test(s.suffix) && hi <= 100 ? 100 : niceTicks(0, hi || 1, 4, s.whole).pop();
  }

  /** Radial bars: concentric arcs. They cover three quarters, the names use the free quarter. */
  function drawRadial(c, W, H) {
    const { o, view } = c, s = view.series[0], rows = view.rows.filter(r => r.values[s.id] != null), n = rows.length;
    if (!n) return null;
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 4, f = c.font('bchart-name'), hi = fullScale(c, s, rows.map(r => r.values[s.id]));
    const ring = Math.min((R - R * 0.26) / n, 30), thick = Math.max(3, Math.min(ring * 0.62, 18)), turn = c.mirror ? -1 : 1, first = -PI / 2, span = 1.5 * PI, named = ring >= f.size * 1.15;
    const arc = (r, a) => (turn > 0 ? arcPath(cx, cy, r - thick, r, first, first + a, thick / 2) : arcPath(cx, cy, r - thick, r, first - a, first, thick / 2));
    return c.shapes(rows.map((r, i) => {
      const out = R - i * ring, v = r.values[s.id], g = c.group(r), a = clamp(v / hi, 0, 1) * span;
      svg('path', { class: 'bchart-track', d: arc(out, span) }, g);
      const el = svg('path', { class: 'bchart-arc', fill: 'var(--c)' }, g);
      c.morph(`arc ${r.key}`, [a], [0], q => el.setAttribute('d', arc(out, q[0])), i * 70);
      if (named) {
        const y = cy - out + thick / 2, x = cx - turn * 10, value = o.labels === false ? '' : c.fmt(v, s, 'short'), vw = value ? c.width(value, VALUE) + 10 : 0, side = turn > 0 ? 'right' : 'left';
        if (value) c.text(value, x, y, VALUE, side, g);
        const name = c.fit(r.label, W / 2 - 14 - vw, 'bchart-name'), t = name && c.text(name, x - turn * vw, y, 'bchart-name', side, g);
        if (t && name !== r.label) svg('title', null, t).textContent = r.label;
      }
      const end = first + turn * a, p = c.point(r, s, v), ex = cx + (out - thick / 2) * Math.cos(end), ey = cy + (out - thick / 2) * Math.sin(end);
      return { el: g, point: p, box: [ex - thick, ey - thick, ex + thick, ey + thick], title: false, lines: [{ color: p.color, name: r.label, value: p.text, note: c.percent(v / hi) }] };
    }));
  }

  /** Gauges: one per row, as many beside each other as fit. */
  function drawGauge(c, W, H) {
    const { o, view } = c, s = view.series[0], rows = view.rows.filter(r => r.values[s.id] != null), n = rows.length;
    if (!n) return null;
    const f = c.font('bchart-name');
    let cols = 1, best = -1;                                     // the arrangement that gives the gauges the most room
    for (let c0 = 1; c0 <= n; c0++) {
      const room = Math.min(W / c0 / 2 - 10, (H / Math.ceil(n / c0) - f.lh - 22) / 1.5, 120);
      if (room > best) { best = room; cols = c0; }
    }
    const lines = Math.ceil(n / cols), cw = W / cols, ch = H / lines;
    const hi = fullScale(c, s, rows.map(r => r.values[s.id])), R = Math.max(24, best), thick = clamp(R * 0.2, 7, 18), a0 = 5 * PI / 6, span = 4 * PI / 3;
    const used = 1.5 * R + 8 + f.lh;
    return c.shapes(rows.map((r, i) => {
      const line = Math.floor(i / cols), inLine = line === lines - 1 ? n - line * cols : cols, k = i % cols, slot = W / inLine;
      const cx = slot * ((c.mirror ? inLine - 1 - k : k) + 0.5), cy = ch * line + (ch - used) / 2 + R, v = r.values[s.id];
      const zone = list(o.zones).find(z => v <= z.to), q = zone ? { ...r, color: zone.color } : r, g = c.group(q);
      svg('path', { class: 'bchart-track', d: arcPath(cx, cy, R - thick, R, a0, a0 + span, thick / 2) }, g);
      const el = svg('path', { class: 'bchart-arc', fill: 'var(--c)' }, g), a = clamp(v / hi, 0, 1) * span;
      c.morph(`gauge ${r.key}`, [a], [0], t => el.setAttribute('d', arcPath(cx, cy, R - thick, R, a0, a0 + t[0], thick / 2)), i * 80);
      if (o.labels !== false) centerText(c, cx, cy, R - thick, [c.tag(c.point(r, s, v, hi), c.fmt(v, s, 'label')), c.fmt(v, s, 'short')], '', g);
      const name = c.fit(r.label, slot - 12, 'bchart-name');
      c.text(name, cx, cy + R * 0.5 + 8 + f.lh / 2, 'bchart-name', 'middle', g);
      const p = c.point(r, s, v, hi);
      return { el: g, point: p, box: [cx - 6, cy - R, cx + 6, cy - R + 20], title: false, lines: [{ color: toHex(c.rgb(q)), name: r.label, value: p.text, note: `${c.words.of} ${c.fmt(hi, s)}` }] };
    }));
  }

  /** Scatter (x, y, y …) and bubble (x, y, size). */
  function drawScatter(c, W, H) {
    const { o, spec, view, model } = c, all = model.series;
    if (!all.length) return null;
    const single = all.length === 1, sx = single ? null : all[0], ys = spec.bubble ? [all[1] || all[0]] : single ? all : view.series.filter(s => s !== sx), size = spec.bubble ? all[2] : null;
    const X = (r, i) => (sx ? r.values[sx.id] : i + 1);
    const spots = [];
    ys.forEach(s => view.rows.forEach((r, i) => { const x = X(r, i), y = r.values[s.id]; if (x != null && y != null) spots.push({ r, s, x, y, v: size ? Math.max(0, r.values[size.id] || 0) : 0 }); }));
    if (!spots.length) return null;
    const most = Math.max(...spots.map(p => p.v), 1e-9), big = clamp(Math.min(W, H) * 0.12, 12, 44);
    spots.forEach(p => { p.rad = size ? Math.max(4, Math.sqrt(p.v / most) * big) : 5.5; });
    const range = (key, cfg, s) => {
      const v = spots.map(p => p[key]), lo = Math.min(...v), hi = Math.max(...v);
      return { lo: lo >= 0 && lo < hi * 0.35 ? 0 : lo, hi: hi === lo ? lo + 1 : hi, cfg, format: c.ticks(s, cfg), whole: false, need: spots.flatMap(p => [{ v: p[key], side: 1, size: p.rad + 4 }, { v: p[key], side: -1, size: p.rad + 4 }]) };
    };
    const F = frame(c, W, H, { x: { ...range('x', o.xAxis, sx), title: o.xAxis.title != null ? o.xAxis.title : sx ? sx.name : '' }, y: { ...range('y', o.yAxis, ys[0]), title: c.axisTitle(o.yAxis, ys) } });
    drawFrame(c, F);
    spots.sort((a, b) => b.rad - a.rad);                            // small ones stay on top
    const space = new Space(), groups = {}, tall = c.font(VALUE).size * 1.12;
    const items = spots.map((p, i) => {
      const q = spec.by === 'row' ? p.r : p.r.color ? p.r : p.s, g = groups[q.key] = groups[q.key] || c.group(q);
      p.cx = F.valueX(p.x);
      p.cy = F.valueY(p.y);
      const el = svg('circle', { class: size ? 'bchart-ball' : 'bchart-point', fill: 'var(--c)', cx: px(p.cx), cy: px(p.cy) }, g);
      c.morph(`spot ${p.r.key} ${p.s.key}`, [p.cx, p.cy, p.rad], [p.cx, p.cy, 0], v => { ['cx', 'cy', 'r'].forEach((k, j) => el.setAttribute(k, px(v[j]))); }, Math.min(i * 30, 500));
      space.add([p.cx - p.rad, p.cy - p.rad, p.cx + p.rad, p.cy + p.rad]);
      const point = c.point(p.r, p.s, p.y), color = toHex(c.rgb(q));
      point.x = p.x; point.y = p.y; point.color = color;
      if (size) point.size = p.v;
      const lines = [{ name: sx ? sx.name : '', value: c.fmt(p.x, sx) }, { name: p.s.name, value: point.text }].concat(size ? [{ name: size.name, value: c.fmt(p.v, size) }] : []).filter(l => l.name);
      lines[0].color = color;
      return { el, point, box: [p.cx - p.rad, p.cy - p.rad, p.cx + p.rad, p.cy + p.rad], lines };
    });
    if (o.labels === true || typeof o.labels === 'function' || (o.labels === 'auto' && size && spots.length <= 14) || /\{/.test(o.labels)) {
      const g = svg('g', { class: 'bchart-in' }, c.svg);
      spots.forEach((p, i) => {
        const text = c.tag(items[i].point, p.r.label), w = c.width(text, VALUE);
        const inner = c.width(text, 'bchart-inside');
        if (size && inner + 8 <= p.rad * 2 * 0.94) {                // wide enough to hold its own name — unless a smaller bubble covers it
          const box = [p.cx - inner / 2, p.cy - tall / 2, p.cx + inner / 2, p.cy + tall / 2];
          const covered = spots.some(q => q !== p && Math.hypot(Math.max(box[0] - q.cx, 0, q.cx - box[2]), Math.max(box[1] - q.cy, 0, q.cy - box[3])) < q.rad + 1);
          if (!covered) { c.text(text, p.cx, p.cy, 'bchart-inside', 'middle', g, { fill: 'var(--bchart-text)' }); return; }
        }
        const ways = [[0, -1], [1, -0.55], [-1, -0.55], [-1, 0], [1, 0], [0, 1], [-1, 0.55], [1, 0.55]];
        for (const [dx, dy] of ways) {                            // up, the diagonals, the sides, down — first place that is free
          const x = p.cx + dx * (p.rad + 6 + w / 2), y = p.cy + dy * (p.rad + 5 + tall / 2), box = [x - w / 2, y - tall / 2, x + w / 2, y + tall / 2];
          if (box[0] < F.x0 - 2 || box[2] > F.x1 + 2 || box[1] < F.y0 - 6 || box[3] > F.y1 - 2 || !space.free(box, 0.5)) continue;
          space.add(box);
          c.text(text, x, y, VALUE, 'middle', g);
          break;
        }
      });
    }
    const plot = c.shapes(items);
    plot.at = (x, y, el) => {
      if (el) return +el.dataset.i;
      let best = -1, d = 26;                                        // small dots are hard to hit, so accept near misses
      spots.forEach((p, i) => { const e = Math.hypot(p.cx - x, p.cy - y) - p.rad; if (e < d) { d = e; best = i; } });
      return best;
    };
    return plot;
  }

  /** [lowest, highest, value → rgb] for heatmaps. Values on both sides of zero get two colours. */
  function heatScale(c, values) {
    const lo = Math.min(...values), hi = Math.max(...values), ground = c.surface(), warm = c.rgb({ slot: 0 }), cold = rgba(c.css('--bchart-down')), both = lo < 0 && hi > 0, far = Math.max(-lo, hi) || 1;
    return [lo, hi, v => (both ? mix(ground, v < 0 ? cold : warm, 0.08 + 0.92 * Math.abs(v) / far) : mix(ground, warm, 0.1 + 0.9 * (hi > lo ? (v - lo) / (hi - lo) : 1)))];
  }

  /** Heatmap: the table itself, with colours. */
  function drawHeatmap(c, W, H) {
    const { o, view } = c, { rows, series } = view, values = rows.flatMap(r => series.map(s => r.values[s.id])).filter(v => v != null);
    if (!values.length) return null;
    const F = frame(c, W, H, { x: { texts: series.map(s => s.name), title: o.xAxis.title, cfg: o.xAxis }, y: { texts: rows.map(r => r.label), title: o.yAxis.title, cfg: o.yAxis } });
    drawFrame(c, F);
    const paint = heatScale(c, values)[2], gap = Math.min(4, F.stepX * 0.08, F.stepY * 0.12), w = F.stepX - gap, h = F.stepY - gap, cls = 'bchart-inside', tall = c.font(cls).size * 1.12;
    const write = mode => rows.map(r => series.map(s => (r.values[s.id] == null ? '' : c.tag(c.point(r, s, r.values[s.id]), c.fmt(r.values[s.id], s, mode)))));
    const fits = t => t.flat().every(x => c.width(x, cls) + 6 <= w);
    let texts = o.labels === false || h < tall + 3 ? null : write('label');
    if (texts && !fits(texts)) { texts = write('short'); if (!fits(texts)) texts = null; }
    const g = svg('g', null, c.svg), over = svg('g', { class: 'bchart-in' }, c.svg), items = [];
    rows.forEach((r, i) => series.forEach((s, k) => {
      const v = r.values[s.id], x = F.nameX(k) - w / 2, y = F.nameY(i) - h / 2;
      if (v == null) { svg('rect', { class: 'bchart-track', x: px(x), y: px(y), width: px(w), height: px(h), rx: Math.min(o.radius, h / 3), 'fill-opacity': 0.5 }, g); return; }
      const color = paint(v), el = svg('rect', { class: 'bchart-cell bchart-in', x: px(x), y: px(y), width: px(w), height: px(h), rx: Math.min(o.radius, h / 3), fill: toHex(color), 'data-k': s.key, style: `animation-delay:${Math.min(i + k, 20) * 22}ms` }, g);
      if (texts) c.text(texts[i][k], x + w / 2, y + h / 2, cls, 'middle', over, { fill: inkOn(color) });
      items.push({ el, point: { ...c.point(r, s, v), color: toHex(color) }, box: [x, y, x + w, y + h] });
    }));
    return c.shapes(items);
  }

  /** Treemap: rectangles close to squares, sized by value. */
  function drawTreemap(c, W, H) {
    const { o, view } = c, s = view.series[0], rows = view.rows.filter(r => r.values[s.id] > 0).sort((a, b) => b.values[s.id] - a.values[s.id]);
    if (!rows.length) return null;
    const whole = sum(rows.map(r => r.values[s.id])), unit = W * H / whole, boxes = [];
    let x = 0, y = 0, w = W, h = H, rest = rows.slice();
    while (rest.length) {                                           // fill the shorter side as long as the shapes get squarer
      const side = Math.min(w, h), line = [];
      let area = 0, best = Infinity;
      while (rest.length) {
        const next = [...line, rest[0]], sumArea = area + rest[0].values[s.id] * unit;
        const worst = Math.max(...next.map(r => { const a = r.values[s.id] * unit; return Math.max(side * side * a / sumArea ** 2, sumArea ** 2 / (side * side * a)); }));
        if (line.length && worst > best) break;
        line.push(rest.shift());
        area = sumArea;
        best = worst;
      }
      const thick = area / side;
      let p = w >= h ? y : x;
      line.forEach(r => { const len = r.values[s.id] * unit / thick; boxes.push(w >= h ? [r, x, p, thick, len] : [r, p, y, len, thick]); p += len; });
      if (w >= h) { x += thick; w -= thick; } else { y += thick; h -= thick; }
    }
    const A = 'bchart-inside', B = 'bchart-inside-small', f = c.font(A), pad = 10;
    return c.shapes(boxes.map(([r, bx, by, bw, bh], i) => {
      if (c.mirror) bx = W - bx - bw;
      const g = c.group(r), v = r.values[s.id], p = c.point(r, s, v, whole), box = [bx + 1.5, by + 1.5, Math.max(1, bw - 3), Math.max(1, bh - 3)], el = svg('path', { class: 'bchart-tile', fill: o.patterns ? c.fill(r) : 'var(--c)' }, g);
      c.morph(`tile ${r.key}`, box, [box[0] + box[2] / 2, box[1] + box[3] / 2, 0, 0], q => el.setAttribute('d', barPath(...q, o.radius, 'all')), i * 35);
      if (o.labels !== false) {
        const fill = inkOn(c.rgb(r)), side = c.mirror ? 'right' : 'left', tx = c.mirror ? box[0] + box[2] - pad : box[0] + pad, room = box[2] - 2 * pad, t = svg('g', { class: 'bchart-in' }, g);
        const name = c.wrap(r.label, room, A, box[3] > 3 * f.lh + 2 * pad ? 2 : 1), value = c.tag(p, c.fmt(v, s, 'label')), short = c.width(value, B) <= room ? value : c.fmt(v, s, 'short');
        if (!name.cut && box[3] >= name.lines.length * f.lh + pad) {
          const both = box[3] >= (name.lines.length + 1) * f.lh + pad * 1.6 && c.width(short, B) <= room, y0 = both || box[3] > 2 * f.lh + pad ? box[1] + pad + f.lh / 2 - 2 : box[1] + box[3] / 2;
          name.lines.forEach((l, k) => c.text(l, tx, y0 + k * f.lh, A, side, t, { fill }));
          if (both) c.text(short, tx, y0 + name.lines.length * f.lh + 1, B, side, t, { fill });
        }
      }
      return { el: g, point: p, box: [box[0] + box[2] / 2 - 4, box[1] + box[3] / 2 - 4, box[0] + box[2] / 2 + 4, box[1] + box[3] / 2 + 4], title: false, lines: [{ color: p.color, name: r.label, value: p.text, note: c.percent(p.percent) }] };
    }));
  }

  /** Funnel: names on one side, numbers on the other, shapes in between. */
  function drawFunnel(c, W, H) {
    const { o, view } = c, s = view.series[0], rows = view.rows.filter(r => r.values[s.id] > 0), n = rows.length;
    if (!n) return null;
    const N = 'bchart-name', f = c.font(N), step = H / n, high = Math.min(step * 0.66, 46), hi = Math.max(...rows.map(r => r.values[s.id])), start = rows[0].values[s.id];
    const points = rows.map(r => c.point(r, s, r.values[s.id], start)), room = W * 0.3;
    const names = rows.map(r => c.wrap(r.label, room, N, step >= 2 * f.lh ? 2 : 1).lines), numbers = points.map(p => c.fit(c.tag(p, c.fmt(p.value, s, 'label')), W * 0.24, VALUE)), shares = points.map(p => c.percent(p.percent));
    const two = step >= c.font(VALUE).lh * 2 && o.labels !== false, nameW = top(names.flat().map(t => c.width(t, N))), numW = o.labels === false ? 0 : top([...numbers.map(t => c.width(t, VALUE)), ...(two ? shares.map(t => c.width(t, TICK)) : [])]);
    const left = (c.mirror ? numW : nameW) + 18, right = W - (c.mirror ? nameW : numW) - 18, cx = (left + right) / 2, wide = Math.max(20, right - left), size = r => Math.max(6, r.values[s.id] / hi * wide);
    const links = svg('g', { class: 'bchart-in' }, c.svg);
    return c.shapes(rows.map((r, i) => {
      const y = step * (i + 0.5), w = size(r), g = c.group(r), box = [cx - w / 2, y - high / 2, w, high];
      if (i < n - 1) {
        const w2 = size(rows[i + 1]), y2 = y + step - high / 2;
        svg('path', { style: `--c:${c.color(r)}`, fill: 'var(--c)', 'fill-opacity': 0.14, d: `M${px(cx - w / 2 + 4)} ${px(y + high / 2)}L${px(cx + w / 2 - 4)} ${px(y + high / 2)}L${px(cx + w2 / 2 - 4)} ${px(y2)}L${px(cx - w2 / 2 + 4)} ${px(y2)}Z` }, links);
      }
      const el = svg('path', { class: 'bchart-bar', fill: c.fill(r, 'top') }, g);
      c.morph(`stage ${r.key}`, box, [cx, box[1], 0, high], q => el.setAttribute('d', barPath(...q, Math.max(o.radius, 8), 'all')), i * 70);
      names[i].forEach((t, k) => { const e = c.text(t, c.mirror ? W : 0, y + (k - (names[i].length - 1) / 2) * f.lh, N, c.mirror ? 'right' : 'left', g); if (names[i].join(' ') !== r.label) svg('title', null, e).textContent = r.label; });
      if (o.labels !== false) {
        const x = c.mirror ? 0 : W, side = c.mirror ? 'left' : 'right';
        c.text(numbers[i], x, two ? y - c.font(VALUE).lh / 2 : y, VALUE, side, g);
        if (two) c.text(shares[i], x, y + c.font(TICK).lh / 2, TICK, side, g);
      }
      return { el: g, point: points[i], box: [cx - 4, y - high / 2, cx + 4, y + high / 2], title: false, lines: [{ color: points[i].color, name: r.label, value: points[i].text, note: shares[i] }] };
    }));
  }

  /** Sparklines: a small chart at the end of every row of the table itself. */
  function drawSparklines(c) {
    const { o, model, table } = c;
    c.busy = true;
    (c.cells || []).forEach(q => q.remove());
    c.cells = [];
    c.paletteSize = 10;
    const kind = o.spark || 'area', W = o.sparkWidth || 110, H = Number(o.height) || 30, head = table.tHead && table.tHead.rows[table.tHead.rows.length - 1];
    if (head) {
      const th = html('th', 'bchart-spark-cell', head, typeof o.title === 'string' && o.title !== 'auto' ? o.title : c.words.types.sparkline);
      th.setAttribute('data-skip', '');
      c.cells.push(th);
    }
    model.rows.forEach(r => {
      if (!r.element) return;
      const td = html('td', 'bchart-spark-cell', r.element), box = html('span', 'bchart bchart-spark', td), v = r.values.filter(x => x != null);
      td.setAttribute('data-skip', '');
      c.cells.push(td);
      if (c.cells.length === (head ? 2 : 1)) { addStyle(box); }
      box.dataset.theme = o.theme === 'auto' ? (isDarkPage(td) ? 'dark' : 'light') : o.theme;
      paletteColors(o.palette).forEach((color, i) => box.style.setProperty(`--bchart-color-${i + 1}`, color));
      for (const k in o.vars) box.style.setProperty(`--bchart-${kebab(k)}`, o.vars[k]);
      if (v.length < 1) return;
      const say = r.values.map((x, i) => `${model.series[i].name} ${c.fmt(x, model.series[i])}`).join('، ');
      const el = svg('svg', { class: 'bchart-svg', width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': say, style: `--c:${r.color || 'var(--bchart-color-1)'}` }, box);
      svg('title', null, el).textContent = say;
      const lo = Math.min(...v, kind === 'bar' ? 0 : Infinity), hi = Math.max(...v, kind === 'bar' ? 0 : -Infinity), n = r.values.length, y = x => H - 4 - (hi > lo ? (x - lo) / (hi - lo) : 0.5) * (H - 8);
      const X = i => { const t = kind === 'bar' ? (i + 0.5) / n * W : 4 + (n > 1 ? i / (n - 1) : 0.5) * (W - 8); return c.mirror ? W - t : t; };
      if (kind === 'bar') {
        const w = Math.min(14, W / n * 0.68);
        r.values.forEach((x, i) => { if (x != null) svg('path', { fill: x < 0 ? 'var(--bchart-down)' : 'var(--c)', 'fill-opacity': i === n - 1 ? 1 : 0.5, d: barPath(X(i) - w / 2, Math.min(y(x), y(0)), w, Math.max(1, Math.abs(y(x) - y(0))), 2, x < 0 ? 'bottom' : 'top') }, el); });
        return;
      }
      const pts = r.values.map((x, i) => (x == null ? null : [X(i), y(x)])).filter(Boolean), d = curvePath(pts, 'smooth');
      if (kind === 'area') svg('path', { fill: 'var(--c)', 'fill-opacity': 0.14, d: `${d}L${px(pts[pts.length - 1][0])} ${H}L${px(pts[0][0])} ${H}Z` }, el);
      svg('path', { class: 'bchart-line', style: 'stroke-width:2px', d }, el);
      svg('circle', { cx: px(pts[pts.length - 1][0]), cy: px(pts[pts.length - 1][1]), r: 3, fill: 'var(--c)' }, el);
    });
    if (c.watcher) c.watcher.takeRecords();
    c.busy = false;
    LIVE.add(c);
  }

  /* ══════════════════════════════ 8 · Export ══════════════════════════════ */

  const LOOK = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'paint-order', 'stop-color', 'stop-opacity', 'shape-rendering'];

  /** @font-face rules in use, with the files embedded: an image cannot load fonts by itself. */
  async function fontFaces(families, text) {
    const rules = [];
    for (const s of document.styleSheets) {
      try { for (const r of s.cssRules) if (r.type === 5) rules.push([r, s.href || document.baseURI]); } catch (e) { /* a sheet from another site may not be read */ }
    }
    const codes = Array.from(new Set(text), ch => ch.codePointAt(0));
    const inRange = range => !range || range.split(',').some(p => {
      const [a, b] = p.trim().slice(2).split('-').map(x => x), lo = parseInt(a.replace(/\?/g, '0'), 16), hi = parseInt((b || a).replace(/\?/g, 'F'), 16);
      return codes.some(k => k >= lo && k <= hi);
    });
    const out = await Promise.all(rules.map(async ([r, base]) => {
      const family = r.style.getPropertyValue('font-family').replace(/["']/g, '').trim(), src = /url\(["']?([^"')]+)["']?\)/.exec(r.style.getPropertyValue('src'));
      if (!src || !families.includes(family.toLowerCase()) || !inRange(r.style.getPropertyValue('unicode-range'))) return '';
      try {
        const file = await (await fetch(new URL(src[1], base))).blob();
        const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(file); });
        return r.cssText.replace(/src:[^;]+;/, `src:url(${data});`);
      } catch (e) { return ''; }
    }));
    return out.join('');
  }

  /** The whole card — title, legend and chart — as one standalone SVG. */
  async function exportSVG(c, { background } = {}) {
    if (c.spec.inline) throw new Error('BChart: sparklines live inside the table and cannot be exported.');
    c.finish();
    c.hover(-1);
    const { root } = c;
    root.classList.add('bchart-still');
    const box = root.getBoundingClientRect(), W = Math.ceil(box.width), H = Math.ceil(box.height);
    const out = svg('svg', { xmlns: SVG, width: W, height: H, viewBox: `0 0 ${W} ${H}` }), style = svg('style', null, out), used = new Set();
    let text = '';
    const copyLook = (from, to) => {
      const s = getComputedStyle(from);
      if (s.display === 'none' || s.visibility === 'hidden') { to.setAttribute('display', 'none'); return; }
      for (const k of LOOK) { const v = s.getPropertyValue(k); if (v) to.setAttribute(k, v.replace(/url\("?[^"#)]*(#[^")]+)"?\)/, 'url($1)')); }
      s.fontFamily.split(',').forEach(n => used.add(n.replace(/["']/g, '').trim().toLowerCase()));
      to.removeAttribute('class');
      to.removeAttribute('style');
    };
    const surface = getComputedStyle(root), own = rgba(surface.backgroundColor), ground = background || (own[3] > 0.02 ? surface.backgroundColor : c.o.card ? c.css('--bchart-surface') : '');
    if (ground && ground !== 'transparent') svg('rect', { width: W, height: H, rx: parseFloat(surface.borderTopLeftRadius) || 0, fill: ground }, out);

    // HTML parts: written again as SVG text at the very place they have on screen
    root.querySelectorAll('.bchart-title,.bchart-subtitle,.bchart-key-name,.bchart-key-value,.bchart-scale>span').forEach(e => {
      const s = getComputedStyle(e), walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), node = walker.nextNode();
      if (!node || !e.getClientRects().length) return;
      const range = document.createRange(), rtl = isRtl(node.data), size = parseFloat(s.fontSize), lines = [];
      for (let i = 0; i < node.length; i++) {                       // group the characters by the line they are on
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect(), lastLine = lines[lines.length - 1];
        if (!r.width && !r.height) continue;
        if (lastLine && Math.abs(lastLine.y - r.top) < size * 0.6) { lastLine.t += node.data[i]; lastLine.a = Math.min(lastLine.a, r.left); lastLine.b = Math.max(lastLine.b, r.right); } else lines.push({ t: node.data[i], y: r.top, h: r.height, a: r.left, b: r.right });
      }
      lines.forEach(l => {
        const t = svg('text', { x: px((rtl ? l.b : l.a) - box.left), y: px(l.y - box.top + l.h / 2 + size * 0.36), direction: rtl ? 'rtl' : 'ltr', 'text-anchor': 'start' }, out);
        copyLook(e, t);
        t.setAttribute('fill', s.color);
        t.setAttribute('stroke', 'none');
        t.textContent = l.t.trim();
        text += l.t;
      });
      if (e.closest('[aria-pressed=false]')) Array.from(out.children).slice(-lines.length).forEach(t => t.setAttribute('opacity', 0.45));
    });
    root.querySelectorAll('.bchart-legend .bchart-dot,.bchart-scale-bar').forEach(e => {
      const r = e.getBoundingClientRect(), s = getComputedStyle(e), dash = e.classList.contains('bchart-dot-dash');
      if (!r.width) return;
      if (dash) { svg('path', { d: `M${px(r.left - box.left)} ${px(r.top - box.top + r.height / 2)}h${px(r.width)}`, stroke: s.borderTopColor, 'stroke-width': 2, 'stroke-dasharray': '4 3' }, out); return; }
      let fill = s.backgroundColor;
      const stops = /linear-gradient\(to (left|right),(.*)\)/.exec(e.style.background || '');
      if (e.classList.contains('bchart-scale-bar') && stops) {
        const g = svg('linearGradient', { id: `${c.id}-scale`, x1: stops[1] === 'left' ? 1 : 0, x2: stops[1] === 'left' ? 0 : 1 }, svg('defs', null, out)), all = stops[2].match(/#\w+|rgb\([^)]*\)/g);
        all.forEach((k, i) => svg('stop', { offset: i / (all.length - 1), 'stop-color': k }, g));
        fill = `url(#${c.id}-scale)`;
      }
      svg('rect', { x: px(r.left - box.left), y: px(r.top - box.top), width: px(r.width), height: px(r.height), rx: Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2), fill, opacity: e.closest('[aria-pressed=false]') ? 0.45 : 1 }, out);
    });

    if (getComputedStyle(c.svg).display !== 'none' && c.svg.getClientRects().length) {
      const copy = c.svg.cloneNode(true), at = c.svg.getBoundingClientRect();
      const live = c.svg.querySelectorAll('*'), dead = copy.querySelectorAll('*');
      live.forEach((e, i) => { if (!/^(title|defs|clipPath|linearGradient|pattern)$/.test(e.tagName)) copyLook(e, dead[i]); });
      copy.setAttribute('x', px(at.left - box.left));
      copy.setAttribute('y', px(at.top - box.top));
      ['class', 'style', 'role', 'aria-label'].forEach(k => copy.removeAttribute(k));
      copy.setAttribute('overflow', 'visible');
      copy.querySelectorAll('[data-i],[data-k]').forEach(e => { e.removeAttribute('data-i'); e.removeAttribute('data-k'); });
      copy.querySelectorAll('.bchart-over').forEach(e => e.remove());
      out.appendChild(copy);
      text += c.svg.textContent;
    }
    root.classList.remove('bchart-still');
    style.textContent = await fontFaces([...used], text);
    if (!style.textContent) style.remove();
    return new XMLSerializer().serializeToString(out);
  }

  async function exportPNG(c, { scale = 2, background } = {}) {
    const code = await exportSVG(c, { background }), size = /width="(\d+)" height="(\d+)"/.exec(code), img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code);
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = size[1] * scale;
    canvas.height = size[2] * scale;
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise(done => canvas.toBlob(done, 'image/png'));
  }

  function exportCSV(c) {
    const { model } = c, q = v => { const s = v == null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return [[model.labelName, ...model.series.map(s => s.name)], ...model.rows.map(r => [r.label, ...r.values])].map(l => l.map(q).join(',')).join('\r\n');
  }

  async function save(c, kind = 'png', name) {
    const file = kind === 'csv' ? new Blob(['\uFEFF' + exportCSV(c)], { type: 'text/csv;charset=utf-8' })      // the mark lets Excel read Persian text
      : kind === 'svg' ? new Blob([await exportSVG(c)], { type: 'image/svg+xml' }) : await exportPNG(c);
    const a = html('a'), url = URL.createObjectURL(file);
    a.href = url;
    a.download = `${name || c.title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'chart'}.${kind}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* ══════════════════════════════ 9 · Public API ══════════════════════════════ */

  function typeName(name) {
    const key = String(name).toLowerCase().replace(/[^a-z0-9]/g, '');
    const found = TYPES[name] ? name : ALIASES[key] || Object.keys(TYPES).find(t => t.toLowerCase() === key);
    if (!found) throw new Error(`BChart: unknown chart type "${name}". Available: ${Object.keys(TYPES).join(', ')}.`);
    return found;
  }

  function resolve(ref) {
    if (!ref) return null;
    if (typeof ref === 'string') return document.querySelector(ref);
    return ref.nodeType ? ref : ref[0] && ref[0].nodeType ? ref[0] : null;
  }

  function resolveTable(ref) {
    const el = resolve(ref), table = el && (el.tagName === 'TABLE' ? el : el.querySelector('table'));
    if (!table) throw new Error(`BChart: no <table> found for ${typeof ref === 'string' ? `"${ref}"` : 'the given element'}. Is it already on the page?`);
    return table;
  }

  /** data-bchart="bar" data-bchart-legend="bottom" data-bchart-y-axis='{"max":100}' → options */
  function readAttributes(table) {
    const out = {};
    for (const { name, value } of Array.from(table.attributes)) {
      if (name === 'data-bchart') { if (value) out.type = value; continue; }
      if (!name.startsWith('data-bchart-')) continue;
      const key = name.slice(12).replace(/-(\w)/g, (_, ch) => ch.toUpperCase());
      let v = value;
      if (v === '' || v === 'true') v = true;
      else if (v === 'false') v = false;
      else if (/^[[{]/.test(v)) { try { v = JSON.parse(v); } catch (e) { throw new Error(`BChart: ${name} is not valid JSON: ${value}`); } }
      else if (/^"(.*)"$|^'(.*)'$/.test(v)) v = v.slice(1, -1);        // '"متن"' is simply متن
      else if (/^-?\d+(\.\d+)?$/.test(v)) v = Number(v);
      if (key === 'options') Object.assign(out, v); else out[key] = v;
    }
    return out;
  }

  function create(table, options) {
    const mine = OWNERS.get(table) || OWNERS.set(table, new Set()).get(table), target = resolve(options.target);
    for (const c of mine) if (resolve(c.o.target) === target) c.destroy();       // calling again replaces the chart
    const chart = new Chart(table, options);
    mine.add(chart);
    return chart;
  }

  /**
   * BChart('#table')                         type and look from data-bchart… attributes, or automatic
   * BChart('#table', 'line')
   * BChart('#table', { type: 'line', … })    see DEFAULTS
   */
  function BChart(table, options) {
    return create(resolveTable(table), typeof options === 'string' ? { type: options } : { ...(options || {}) });
  }
  BChart.prototype = Chart.prototype;

  Object.assign(BChart, {
    version: VERSION,
    defaults: DEFAULTS,
    types: TYPES,
    palettes: PALETTES,
    themes: THEMES,
    words: WORDS,

    /** One chart for every table that matches. */
    all: (selector, options) => Array.from(document.querySelectorAll(selector), t => BChart(t, options)),
    /** Draws every <table data-bchart> that has no chart yet. Runs by itself when the page is ready. */
    auto: (root = document) => Array.from(root.querySelectorAll('table[data-bchart]')).filter(t => !BChart.get(t)).map(t => {
      try { return BChart(t); } catch (e) { console.error(e, t); return null; }
    }).filter(Boolean),
    /** The chart drawn from a table. */
    get: ref => { const t = resolve(ref), mine = t && OWNERS.get(t); return mine ? [...mine][0] : undefined; },
    /** Reads a table without drawing: { title, labels, series }. */
    read(ref, options) {
      const o = merge(BChart.defaults, options), m = readTable(resolveTable(ref), o, {}, WORDS.en);
      return { title: m.title, labels: m.rows.map(r => r.label), series: m.series.map(s => ({ name: s.name, values: m.rows.map(r => r.values[s.id]) })) };
    },
    /** BChart.theme('brand', { base: 'dark', bg: '#101820', palette: ['#fee715', …] }) */
    theme(name, vars) { THEMES[name] = vars; extendStyle(themeRule(name)); return BChart; },
    /** BChart.palette('brand', ['#0d9488', '#f59e0b', …]) */
    palette(name, list) { PALETTES[name] = list; return BChart; },
    /** Adds a chart type: { by: 'row', draw(chart, width, height) { … } }. */
    register(name, type) { TYPES[name] = type; if (type.name) WORDS.en.types[name] = type.name; return BChart; },
    /** Adds your own rules after the built-in ones. */
    addCSS(css) { extendStyle(`\n${css}\n`); return BChart; },
    parseNumber: (text, mark = 'auto') => { const n = parseNumber(text, mark); return n && n.value; },
  });
  /** The complete stylesheet, to read or to copy. */
  Object.defineProperty(BChart, 'css', { get: () => stylesheet() + sheet });

  if (typeof document !== 'undefined') {
    const redraw = test => LIVE.forEach(c => {
      if (c.root && !c.root.isConnected) LIVE.delete(c);           // removed from the page without destroy()
      else if (test(c)) c.render(false);
    });

    // Follow the page when it switches between light and dark
    const themeChanged = () => redraw(c => {
      if (c.o.theme !== 'auto' && c.o.card) return false;
      return !c.root || c.o.theme !== 'auto' || c.root.dataset.theme !== (isDarkPage(c.root.parentElement || document.body) ? 'dark' : 'light');
    });
    const soon = () => { themeChanged(); setTimeout(themeChanged, 420); };                       // again after a colour transition
    if (typeof matchMedia !== 'undefined') { const q = matchMedia('(prefers-color-scheme:dark)'); if (q.addEventListener) q.addEventListener('change', soon); }
    const page = new MutationObserver(() => LIVE.size && soon()), watched = { attributes: true, attributeFilter: ['class', 'style', 'data-theme', 'data-bs-theme', 'data-mode', 'data-color-scheme'] };

    // Text widths change when a web font arrives
    const fontsReady = () => { widths.clear(); redraw(() => true); };
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => LIVE.size && fontsReady());

    addEventListener('beforeprint', () => LIVE.forEach(c => c.finish()));
    document.addEventListener('fullscreenchange', () => LIVE.forEach(c => c.root && (c.root === document.fullscreenElement || c.filling) && c.render(false)));
    document.addEventListener('pointerdown', e => LIVE.forEach(c => {
      if (!c.root) return;
      if (c.menu && !c.menu.contains(e.target) && !e.target.closest('[aria-expanded]')) c.closeMenu();
      if (c.current >= 0 && !c.stage.contains(e.target)) c.hover(-1);
    }), true);

    const start = () => {
      page.observe(document.documentElement, watched);
      page.observe(document.body, watched);
      BChart.auto();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }

  return BChart;
});
