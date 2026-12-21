/* BChart — dependency-free, self-contained SVG charts. MIT License. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BChart = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const PREFIX = 'bchart-';
  const themes = { aurora:['#635bff','#16a085','#f39c12','#e84393','#3498db','#e74c3c'], ocean:['#1261a0','#1d91c0','#41b6c4','#7fcdbb','#c7e9b4','#225ea8'], sunset:['#e4572e','#f3a712','#d1495b','#8f3985','#f18805','#6c4ab6'], forest:['#176b52','#42a66c','#98c379','#c7d36f','#3e7c59','#245c4b'], mono:['#27364b','#44566c','#647891','#8394a8','#a8b4c2','#c5ced8'] };
  const palette = themes.aurora;
  const css = `
    .bchart-root{font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;color:#182033;position:relative;width:100%;min-width:0}
    .bchart-svg{display:block;width:100%;height:auto;overflow:visible;font-family:Tahoma,"Segoe UI",sans-serif;direction:rtl}.bchart-axis{letter-spacing:0;unicode-bidi:plaintext}
    .bchart-grid{stroke:#e9edf4;stroke-width:1}.bchart-axis{fill:#788196;font-size:11px}
    .bchart-line{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
    .bchart-dot{stroke:#fff;stroke-width:2}.bchart-bar{rx:5;transition:opacity .15s}.bchart-bar:hover,.bchart-slice:hover{opacity:.78}
    .bchart-legend{display:flex;flex-wrap:wrap;gap:10px 18px;margin:12px 4px 0;color:#566075;font-size:12px}
    .bchart-legend-item{display:inline-flex;align-items:center;gap:7px}.bchart-swatch{width:10px;height:10px;border-radius:3px;display:inline-block}
    .bchart-tooltip{position:absolute;z-index:2;pointer-events:none;background:#172033;color:white;padding:7px 10px;border-radius:7px;font-size:12px;box-shadow:0 5px 20px #17203330;transform:translate(-50%,-115%);white-space:nowrap}
    .bchart-empty{padding:34px;text-align:center;color:#788196;border:1px dashed #d8deea;border-radius:12px}
  `;
  function addStyles() {
    if (typeof document === 'undefined' || document.getElementById('bchart-style-v1')) return;
    const s = document.createElement('style'); s.id = 'bchart-style-v1'; s.textContent = css; document.head.appendChild(s);
  }
  function el(tag, attrs, text) { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attrs || {}).forEach(k => n.setAttribute(k, attrs[k])); if (text != null) n.textContent = text; return n; }
  function safeNum(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
  function normalize(input, options) {
    if (typeof input === 'string') {
      const source = input.trim();
      if (typeof document !== 'undefined' && (source.startsWith('<table') || source.startsWith('#') || source.startsWith('.'))) {
        const table = source.startsWith('<') ? new DOMParser().parseFromString(source, 'text/html').querySelector('table') : document.querySelector(source);
        if (table) input = table;
      }
      if (typeof input === 'string') try { input = JSON.parse(source); }
      catch (_) {
        const lines = source.split(/\\r?\\n/).filter(Boolean).map(line => line.split(/[;,\\t]/).map(x => x.trim().replace(/^['\"]|['\"]$/g, '')));
        if (lines.length < 2) throw new Error('ورودی باید JSON یا CSV معتبر باشد.');
        const headers = lines.shift(); input = lines.map(row => Object.fromEntries(headers.map((h, i) => [h, row[i]])));
      }
    }
    if (typeof Element !== 'undefined' && input instanceof Element && input.matches('table')) {
      const rows = Array.from(input.querySelectorAll('tr')).map(tr => Array.from(tr.querySelectorAll('th,td')).map(td => td.textContent.trim())).filter(r => r.length);
      if (rows.length > 1) { const headers = rows.shift(); input = rows.map(row => Object.fromEntries(headers.map((h,i) => [h, row[i]]))); }
    }
    if (input && !Array.isArray(input) && Array.isArray(input.labels) && Array.isArray(input.datasets)) {
      return { labels: input.labels.map(String), series: input.datasets.map(s => ({ name: s.name || s.label || 'Series', values: (s.data || []).map(safeNum) })) };
    }
    if (input && !Array.isArray(input) && typeof input === 'object') {
      const keys = Object.keys(input), first = input[keys[0]];
      if (Array.isArray(first)) return { labels: (input[options.labelKey] || first.map((_, i) => String(i + 1))).map(String), series: keys.filter(k => k !== options.labelKey).map(k => ({ name: k, values: input[k].map(safeNum) })) };
      throw new Error('داده باید آرایهٔ رکوردها، آرایهٔ جفتی، CSV یا قالب labels/datasets باشد.');
    }
    if (!Array.isArray(input)) throw new Error('data باید آرایه باشد.');
    if (!input.length) return { labels: [], series: [] };
    if (input[0] && typeof input[0] === 'object' && !Array.isArray(input[0])) {
      const labelKey = options.labelKey || Object.keys(input[0]).find(k => typeof input[0][k] === 'string') || Object.keys(input[0])[0];
      const valueKeys = options.valueKeys || Object.keys(input[0]).filter(k => k !== labelKey && input.some(row => row[k] !== '' && row[k] != null && Number.isFinite(Number(row[k]))));
      return { labels: input.map(r => String(r[labelKey] ?? '')), series: valueKeys.map(k => ({ name: options.seriesLabels && options.seriesLabels[k] || k, values: input.map(r => safeNum(r[k])) })) };
    }
    if (Array.isArray(input[0])) return { labels: input.map((r, i) => String(r[0] ?? i)), series: [{ name: options.seriesName || 'مقدار', values: input.map(r => safeNum(r[1])) }] };
    return { labels: input.map((_, i) => String(i + 1)), series: [{ name: options.seriesName || 'مقدار', values: input.map(safeNum) }] };
  }
  function chart(container, data, opts) {
    if (typeof container === 'string') container = document.querySelector(container);
    if (!container) throw new Error('عنصر مقصد چارت پیدا نشد.');
    opts = Object.assign({ type: 'bar', height: 300, colors: null, theme: 'aurora', multiColor: false, showLegend: true, labelKey: null, valueKeys: null, seriesName: 'مقدار', formatValue: v => String(v) }, opts || {});
    const model = normalize(data, opts), type = String(opts.type).toLowerCase();
    const colors = opts.colors || themes[opts.theme] || themes.aurora;
    if (!['bar','horizontalbar','stackedbar','line','area','pie','doughnut','scatter','radar'].includes(type)) throw new Error('نوع چارت پشتیبانی نمی‌شود: ' + type);
    addStyles(); container.innerHTML = ''; container.classList.add('bchart-root');
    if (!model.labels.length || !model.series.length) { container.innerHTML = '<div class="bchart-empty">داده‌ای برای نمایش وجود ندارد</div>'; return { destroy: () => { container.innerHTML = ''; } }; }
    const width = Math.max(320, Math.round(container.getBoundingClientRect().width || opts.width || 640)), height = Number(opts.height) || 300;
    const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'bchart-svg', role: 'img', 'aria-label': opts.title || 'نمودار' }); container.appendChild(svg);
    const tip = document.createElement('div'); tip.className = 'bchart-tooltip'; tip.hidden = true; container.appendChild(tip);
    const showTip = (node, name, label, value, event) => { node.addEventListener('pointerenter', e => { tip.textContent = `${name} · ${label}: ${opts.formatValue(value)}`; tip.hidden = false; }); node.addEventListener('pointermove', e => { const r = container.getBoundingClientRect(); tip.style.left = `${e.clientX-r.left}px`; tip.style.top = `${e.clientY-r.top}px`; }); node.addEventListener('pointerleave', () => { tip.hidden = true; }); };
    if (type === 'pie' || type === 'doughnut') {
      const vals = model.series[0].values.map(v => Math.max(0,v)), total = vals.reduce((a,b)=>a+b,0) || 1, cx=width/2, cy=height/2, radius=Math.min(width,height)*.36; let angle=-Math.PI/2;
      vals.forEach((v,i)=>{ const next=angle+v/total*Math.PI*2, x1=cx+radius*Math.cos(angle), y1=cy+radius*Math.sin(angle), x2=cx+radius*Math.cos(next), y2=cy+radius*Math.sin(next), large=next-angle>Math.PI?1:0;
        if (v) { const path=el('path',{d:`M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`,fill:colors[i%colors.length],class:'bchart-slice'}); svg.appendChild(path); showTip(path, model.series[0].name, model.labels[i], v); }
        angle=next;
      });
      if(type==='doughnut') svg.appendChild(el('circle',{cx,cy,r:radius*.57,fill:'white'}));
    } else if (type === 'radar') {
      const cx=width/2, cy=height/2, radius=Math.min(width,height)*.36;
      for(let ring=1;ring<=4;ring++){const r=radius*ring/4; svg.appendChild(el('circle',{cx,cy,r,fill:'none',stroke:'#e9edf4'}));}
      model.labels.forEach((label,i)=>{const a=-Math.PI/2+i*2*Math.PI/model.labels.length, xx=cx+radius*Math.cos(a), yy=cy+radius*Math.sin(a);svg.appendChild(el('line',{x1:cx,y1:cy,x2:xx,y2:yy,class:'bchart-grid'}));svg.appendChild(el('text',{x:cx+(radius+18)*Math.cos(a),y:cy+(radius+18)*Math.sin(a),'text-anchor':'middle',class:'bchart-axis'},label));});
      model.series.forEach((s,si)=>{const max=Math.max(1,...s.values), pts=s.values.map((v,i)=>{const a=-Math.PI/2+i*2*Math.PI/model.labels.length,r=radius*v/max;return `${cx+r*Math.cos(a)},${cy+r*Math.sin(a)}`}).join(' ');svg.appendChild(el('polygon',{points:pts,fill:colors[si%colors.length],opacity:.16,stroke:colors[si%colors.length],'stroke-width':2}));});
    } else {
      const horizontal=type==='horizontalbar', longest=Math.max(0,...model.labels.map(label=>String(label).length)), labelWidth=horizontal?Math.min(Math.round(width*.38),Math.max(105,longest*7+18)):48;
      const pad={l:labelWidth,r:20,t:18,b:horizontal?32:(model.labels.length>5?58:40)}, pw=width-pad.l-pad.r, ph=height-pad.t-pad.b;
      const all=model.series.flatMap(s=>s.values), stackedMax=type==='stackedbar'?Math.max(...model.labels.map((_,i)=>model.series.reduce((sum,ser)=>sum+ser.values[i],0))):0, min=Math.min(0,...all), max=Math.max(1,...all,stackedMax), span=max-min||1;
      for(let i=0;i<=4;i++){if(horizontal){const gx=pad.l+pw*i/4,val=Math.max(...all)*i/4;svg.appendChild(el('line',{x1:gx,y1:pad.t,x2:gx,y2:pad.t+ph,class:'bchart-grid'}));svg.appendChild(el('text',{x:gx,y:height-8,'text-anchor':'middle',class:'bchart-axis'},opts.formatValue(val)));}else{const gy=pad.t+ph*i/4,val=max-span*i/4;svg.appendChild(el('line',{x1:pad.l,y1:gy,x2:width-pad.r,y2:gy,class:'bchart-grid'}));svg.appendChild(el('text',{x:pad.l-8,y:gy+4,'text-anchor':'end',class:'bchart-axis'},opts.formatValue(val)));}}
      const x=i=>pad.l+(model.labels.length===1?pw/2:i*pw/(model.labels.length-1)), y=v=>pad.t+(max-v)*ph/span;
      const baseline=y(Math.max(0,min));
      model.series.forEach((s,si)=>{
        if(type==='horizontalbar') { const row=ph/model.labels.length; s.values.forEach((v,i)=>{const bw=pw*(Math.abs(v)/Math.max(1,...all.map(Math.abs))), rect=el('rect',{x:pad.l,y:pad.t+i*row+si*row/model.series.length,width:Math.max(2,bw),height:Math.max(4,row*.68/model.series.length),fill:opts.multiColor?colors[i%colors.length]:colors[si%colors.length],class:'bchart-bar'});svg.appendChild(rect);if(si===0){const label=el('text',{x:8,y:pad.t+(i+.55)*row+4,'text-anchor':'start',direction:'ltr','unicode-bidi':'plaintext',class:'bchart-axis'},model.labels[i]);const maxChars=Math.max(8,Math.floor((pad.l-20)/7));if(String(model.labels[i]).length>maxChars){label.textContent=String(model.labels[i]).slice(0,maxChars-1)+'…';const title=el('title',{},model.labels[i]);label.appendChild(title);}svg.appendChild(label);}showTip(rect,s.name,model.labels[i],v);}); }
        else if(type==='bar' || type==='stackedbar') { const group= pw/model.labels.length, bw=Math.max(3,group*.72/(type==='stackedbar'?1:model.series.length)); s.values.forEach((v,i)=>{const bx=pad.l+i*group+(type==='stackedbar'?(group-bw)/2:(group-bw*model.series.length)/2+si*bw), stackBase=type==='stackedbar'?model.series.slice(0,si).reduce((a,ser)=>a+ser.values[i],0):0, by=y(v+stackBase), rect=el('rect',{x:bx,y:Math.min(by,y(stackBase)),width:bw-2,height:Math.max(1,Math.abs(y(stackBase)-by)),fill:opts.multiColor&&type==='bar'?colors[i%colors.length]:colors[si%colors.length],class:'bchart-bar'});svg.appendChild(rect);showTip(rect,s.name,model.labels[i],v);}); }
        else { const points=s.values.map((v,i)=>`${x(i)},${y(v)}`).join(' '); if(type==='area') svg.appendChild(el('polygon',{points:`${x(0)},${baseline} ${points} ${x(s.values.length-1)},${baseline}`,fill:colors[si%colors.length],opacity:.14})); svg.appendChild(el('polyline',{points,class:'bchart-line',stroke:colors[si%colors.length]})); s.values.forEach((v,i)=>{const dot=el('circle',{cx:x(i),cy:y(v),r:type==='scatter'?5:4,fill:colors[si%colors.length],class:'bchart-dot'});svg.appendChild(dot);showTip(dot,s.name,model.labels[i],v);}); }
      });
      if(!horizontal){const step=Math.max(1,Math.ceil(model.labels.length/6));model.labels.forEach((label,i)=>{if(i%step===0||i===model.labels.length-1){const tx=x(i),ty=height-(model.labels.length>5?20:12),attrs={x:tx,y:ty,'text-anchor':model.labels.length>5?'start':'middle',class:'bchart-axis'};if(model.labels.length>5)attrs.transform=`rotate(-28 ${tx} ${ty})`;svg.appendChild(el('text',attrs,label));}});}
    }
    if(opts.showLegend && (model.series.length>1 || type==='pie' || type==='doughnut')){const legend=document.createElement('div');legend.className='bchart-legend';const entries=(type==='pie'||type==='doughnut')?model.labels.map((name,i)=>({name,color:colors[i%colors.length]})):model.series.map((s,i)=>({name:s.name,color:colors[i%colors.length]}));entries.forEach(entry=>{const item=document.createElement('span');item.className='bchart-legend-item';const sw=document.createElement('i');sw.className='bchart-swatch';sw.style.background=entry.color;item.append(sw,document.createTextNode(entry.name));legend.appendChild(item);});container.appendChild(legend);}
    return { destroy(){container.innerHTML='';container.classList.remove('bchart-root');}, update(nextData){chart(container,nextData,opts);} };
  }
  return { render: chart, version: '1.3.0' };
});
