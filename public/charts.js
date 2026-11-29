'use strict';

(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;else root.TeslaCharts=api;
})(globalThis,function(){
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function nearestIndex(points,value) {
    if(!points.length)return -1;
    let lo=0,hi=points.length-1;
    while(lo<hi){const mid=Math.floor((lo+hi)/2);if(points[mid].x<value)lo=mid+1;else hi=mid;}
    return lo>0&&Math.abs(points[lo-1].x-value)<=Math.abs(points[lo].x-value)?lo-1:lo;
  }
  function clean(input,options,now){
    let missing=false;
    let points=input.filter(p=>Number.isFinite(p.x)).sort((a,b)=>a.x-b.x).flatMap(p=>{if(!Number.isFinite(p.y)){missing=true;return [];}const point={...p,breakBefore:!!p.breakBefore||missing};missing=false;return [point];});
    if(options.windowHours){
      const xMax=options.xMax??now,xMin=options.xMin??(xMax-options.windowHours*3600000);
      points=points.filter(p=>p.x>=xMin&&p.x<=xMax);
    }
    return points;
  }
  function layout(input,options={},now=Date.now()) {
    const points=clean(input,options,now);
    const W=440,H=180,L=39,R=13,T=13,B=30;
    const xMax=options.xMax??(options.windowHours?now:points.at(-1)?.x);
    const xMin=options.xMin??(options.windowHours?xMax-options.windowHours*3600000:points[0]?.x);
    const lowest=points.length?Math.min(...points.map(p=>p.y)):0,highest=points.length?Math.max(...points.map(p=>p.y)):1;
    const padding=Math.max(1,(highest-lowest)*.05);
    const min=options.min??Math.floor(lowest-padding);
    const max=Math.max(min+1,options.max??Math.ceil(highest+padding));
    const inset=options.bar?10:0;
    const left=L+inset,right=W-R-inset;
    const x=value=>xMin===xMax?(left+right)/2:left+(value-xMin)/Math.max(1,xMax-xMin)*(right-left);
    const y=value=>H-B-(value-min)/(max-min)*(H-T-B);
    const coords=points.map(p=>({x:x(p.x),y:y(p.y)}));
    return {points,coords,W,H,L,R,T,B,min,max,xMin,xMax,x,y,left,right};
  }
  function seriesLayout(input,options={},now=Date.now()){
    const list=(input.series||[]).map((series,index)=>({
      key:series.key||`s${index}`,
      label:series.label||series.key||`Series ${index+1}`,
      style:series.style||'line',
      axis:series.axis||'left',
      color:series.color??index,
      points:clean(series.points||[],options,now)
    })).filter(series=>series.points.length);
    const W=440,H=200,L=41,R=options.rightAxis?42:15,T=14,B=32;
    const allX=list.flatMap(series=>series.points.map(p=>p.x));
    const xMin=options.xMin??(allX.length?Math.min(...allX):0),xMax=options.xMax??(allX.length?Math.max(...allX):1);
    const range=(axis,minKey,maxKey)=>{
      const values=list.filter(series=>series.axis===axis).flatMap(series=>series.points.map(p=>p.y));
      if(!values.length)return null;
      const low=options[minKey]??Math.min(0,Math.floor(Math.min(...values)*1.05));
      const high=options[maxKey]??Math.max(1,Math.ceil(Math.max(...values)*1.05));
      return {min:low,max:high===low?low+1:high};
    };
    const left=range('left','min','max')||{min:0,max:1};
    const right=range('right','rightMin','rightMax');
    const leftX=L,rightX=W-R;
    const x=value=>xMin===xMax?(leftX+rightX)/2:leftX+(value-xMin)/Math.max(1,xMax-xMin)*(rightX-leftX);
    const scale=(value,axis)=>{const s=axis==='right'?right:left;return H-B-(value-s.min)/(s.max-s.min)*(H-T-B);};
    const stacked=(options.stacked?list.filter(series=>series.style==='bar'):[]);
    const sums=new Map();
    for(const series of stacked){
      const bounds=series.axis==='right'?right:left;
      for(const point of series.points){
        const key=[series.axis,point.x,Math.sign(point.y)].join('/');
        const base=sums.get(key)||0;
        point.stackBase=base;
        const end=base+point.y;
        sums.set(key,end);
        bounds.min=Math.min(bounds.min,Math.floor(end));
        bounds.max=Math.max(bounds.max,Math.ceil(end));
      }
    }
    for(const series of list)series.coords=series.points.map(p=>({x:x(p.x),y:scale(p.y,series.axis)}));
    return {list,W,H,L,R,T,B,xMin,xMax,x,y:scale,left,right,stacked:stacked.length>0,barWidth:Math.min(20,Math.max(5,(rightX-leftX)/Math.max(2,(options.buckets||list[0]?.points.length||1)*1.8)))};
  }
  function render(host,input,options,format) {
    if(!host||host.contains(document.activeElement)||host.dataset.dragging==='true')return;
    if(Array.isArray(input))return renderSingle(host,input,options,format);
    return renderSeries(host,input,options,format);
  }
  function renderSingle(host,input,options,format){
    const plot=layout(input,options),{points:pts,coords,W,H,L,R,T,B,min,max,xMin,xMax,x}=plot;
    if(!pts.length){host.innerHTML='<div class="chart-empty">No readings for this period yet.</div>';return;}
    const {number:n}=format;
    const readings=options.inspectAll?input.filter(point=>Number.isFinite(point.x)).sort((a,b)=>a.x-b.x):pts;
    const positions=options.inspectAll?readings.map(point=>({x:x(point.x),y:Number.isFinite(point.y)?plot.y(point.y):null})):coords;
    const previous=(options.inspectAll||host.dataset.chartPinned==='true')&&host.dataset.chartKey===(options.selectionKey||options.label)?Number(host.dataset.chartTime):NaN;
    let selected=Number.isFinite(previous)?nearestIndex(readings,previous):readings.length-1;
    host.dataset.chartKey=options.selectionKey||options.label;
    const line=coords.map((p,i)=>i===0||pts[i].breakBefore||(options.gap&&pts[i].x-pts[i-1].x>options.gap)?`M${p.x},${p.y}`:options.step?`H${p.x}V${p.y}`:`L${p.x},${p.y}`).join(' ');
    const bands=(options.events||[]).filter(e=>e.start<xMax&&(e.end??xMax)>xMin).map(e=>`<rect class="chart-event ${e.type}" x="${x(Math.max(xMin,e.start))}" y="${T}" width="${Math.max(2,x(Math.min(xMax,e.end??xMax))-x(Math.max(xMin,e.start)))}" height="${H-T-B}"><title>${esc(e.type==='drive'?'Driving':'Charging')}</title></rect>`).join('');
    const zero=min<0&&max>0?`<line class="chart-zero" x1="${L}" x2="${W-R}" y1="${plot.y(0)}" y2="${plot.y(0)}"/>`:'';
    const grid=[0,.5,1].map(f=>{const yy=T+f*(H-T-B);return `<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text class="chart-axis" x="${L-8}" y="${yy+4}" text-anchor="end">${n(max-f*(max-min))}</text>`;}).join('');
    const ticks=xMin===xMax?[xMin]:[xMin,(xMin+xMax)/2,xMax];
    const axis=ticks.map((v,i)=>`<text class="chart-axis" x="${x(v)}" y="${H-5}" text-anchor="${ticks.length===1?'middle':i===0?'start':i===ticks.length-1?'end':'middle'}">${esc(options.xLabel(v))}</text>`).join('');
    const barWidth=Math.min(18,Math.max(4,(W-L-R)/(coords.length*1.8)));
    const shape=options.bar?coords.map(p=>`<rect class="chart-bar" x="${p.x-barWidth/2}" y="${p.y}" width="${barWidth}" height="${Math.max(0,H-B-p.y)}" rx="2"/>`).join(''):`<path class="chart-line" d="${line}"/>${(pts.length<30?coords:[]).map(p=>`<circle class="chart-point" cx="${p.x}" cy="${p.y}" r="${pts.length===1?4:2}"/>`).join('')}`;
    host.innerHTML=`<div class="chart-readout"><output><strong></strong><span></span></output></div><svg class="touch-chart ${options.bar?'bar-chart':''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(options.label)} (${esc(options.unit)})"><title>${esc(options.label)}</title>${bands}${grid}${zero}${shape}${axis}<g class="chart-marker" aria-hidden="true"><line y1="${T}" y2="${H-B}"/><circle r="5"/></g></svg><div class="chart-inspector"><input class="chart-slider" type="range" min="0" max="${readings.length-1}" value="${selected}" aria-label="${esc(options.label)}"><span class="chart-hint">${esc(format.inspect)}</span></div>`;
    const svg=host.querySelector('svg'),slider=host.querySelector('input'),output=host.querySelector('output');
    const crosshair=host.querySelector('.chart-marker line'),dot=host.querySelector('.chart-marker circle'),bars=host.querySelectorAll('.chart-bar');
    function inspect(index) {
      selected=Math.max(0,Math.min(readings.length-1,index));
      const point=readings[selected],coord=positions[selected];
      host.dataset.chartTime=String(point.x);slider.value=String(selected);slider.setAttribute('aria-valuetext',point.label);
      output.querySelector('strong').textContent=options.formatValue?options.formatValue(point.y):`${n(point.y,options.digits??(options.unit==='%'?0:1))}${options.unit==='%'?'':' '}${options.unit}`;
      output.querySelector('span').textContent=point.caption||point.label.split(' · ')[0];
      crosshair.setAttribute('x1',coord.x);crosshair.setAttribute('x2',coord.x);
      dot.setAttribute('cx',coord.x);dot.setAttribute('cy',coord.y??0);dot.style.display=coord.y==null?'none':'';
      bars.forEach((bar,i)=>bar.classList.toggle('selected',i===selected));
      options.onInspect?.(point);
    }
    function inspectPointer(event) {
      host.dataset.chartPinned='true';
      const matrix=svg.getScreenCTM();if(!matrix)return;
      const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;
      const local=point.matrixTransform(matrix.inverse());
      inspect(nearestIndex(positions,local.x));
    }
    let pointer=null;
    svg.addEventListener('pointerdown',event=>{
      if(!event.isPrimary||event.button!==0)return;
      pointer=event.pointerId;host.dataset.dragging='true';svg.setPointerCapture(pointer);inspectPointer(event);
    });
    svg.addEventListener('pointermove',event=>{if(event.pointerId===pointer||event.pointerType==='mouse'&&pointer===null)inspectPointer(event);});
    const release=event=>{if(event.pointerId!==pointer)return;pointer=null;delete host.dataset.dragging;};
    svg.addEventListener('pointerup',release);svg.addEventListener('pointercancel',release);svg.addEventListener('lostpointercapture',release);
    slider.addEventListener('input',()=>{host.dataset.chartPinned='true';inspect(Number(slider.value));});
    inspect(selected);
  }
  function renderSeries(host,input,options,format){
    const plot=seriesLayout(input,options);
    const {list,W,H,L,R,T,B,left,right,xMin,xMax,x}=plot;
    if(!list.length){host.innerHTML='<div class="chart-empty">No readings for this period yet.</div>';return;}
    const {number:n}=format;
    const primary=list[0];
    const previous=host.dataset.chartPinned==='true'&&host.dataset.chartKey===(options.selectionKey||options.label)?Number(host.dataset.chartTime):NaN;
    let selected=Number.isFinite(previous)?nearestIndex(primary.points,previous):primary.points.length-1;
    host.dataset.chartKey=options.selectionKey||options.label;
    const grid=[0,.5,1].map(f=>{const yy=T+f*(H-T-B);const value=left.max-f*(left.max-left.min);return `<line class="chart-grid" x1="${L}" x2="${W-R}" y1="${yy}" y2="${yy}"/><text class="chart-axis" x="${L-8}" y="${yy+4}" text-anchor="end">${n(value)}</text>${right?`<text class="chart-axis right" x="${W-R+8}" y="${yy+4}" text-anchor="start">${n(right.max-f*(right.max-right.min))}</text>`:''}`;}).join('');
    const ticks=xMin===xMax?[xMin]:[xMin,(xMin+xMax)/2,xMax];
    const axis=ticks.map((v,i)=>`<text class="chart-axis" x="${x(v)}" y="${H-5}" text-anchor="${ticks.length===1?'middle':i===0?'start':i===ticks.length-1?'end':'middle'}">${esc(options.xLabel(v))}</text>`).join('');
    let shapes='',legend='';

    for(const series of list){
      const colorClass=`chart-series-${Number(series.color)%4}`;
      if(series.style==='scatter'){
        shapes+=series.coords.map((coord,i)=>`<circle class="chart-scatter ${colorClass}" cx="${coord.x}" cy="${coord.y}" r="${series.points[i].r||3.5}"><title>${esc(series.points[i].label||'')}</title></circle>`).join('');
      } else if(series.style==='bar'){
        shapes+=series.coords.map((coord,i)=>{
          const point=series.points[i];
          const base=point.stackBase??0;
          const start=plot.y(base,series.axis);
          const end=plot.y(base+point.y,series.axis);
          const height=Math.abs(end-start);
          const yTop=Math.min(start,end);
          return `<rect class="chart-bar ${colorClass}" x="${coord.x-plot.barWidth/2}" y="${yTop}" width="${plot.barWidth}" height="${height}" rx="2"><title>${esc(series.points[i].label||'')}</title></rect>`;
        }).join('');
      } else {
        const line=series.coords.map((coord,i)=>i===0||series.points[i].breakBefore?`M${coord.x},${coord.y}`:options.step?`H${coord.x}V${coord.y}`:`L${coord.x},${coord.y}`).join(' ');
        shapes+=`<path class="chart-line ${colorClass}" d="${line}"/>`;
        shapes+=series.coords.filter((_,i)=>series.coords.length===1||series.points[i].breakBefore||series.points[i+1]?.breakBefore).map(coord=>`<circle class="chart-scatter ${colorClass}" cx="${coord.x}" cy="${coord.y}" r="3"/>`).join('');
      }
      legend+=`<span class="chart-legend-item"><i class="chart-swatch ${colorClass}"></i>${esc(series.label)}<b data-legend="${esc(series.key)}"></b></span>`;
    }
    const rightLabels=right?'<text class="chart-axis right axis-title" x="'+(W-R+8)+'" y="'+(T-4)+'" text-anchor="start">'+esc(options.rightUnit||'')+'</text>':'';
    host.innerHTML=`<div class="chart-readout"><output><strong></strong><span></span></output></div><svg class="touch-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(options.label)}"><title>${esc(options.label)}</title>${grid}${shapes}${axis}${rightLabels}<g class="chart-marker" aria-hidden="true"><line y1="${T}" y2="${H-B}"/></g></svg><div class="chart-legend">${legend}</div><div class="chart-inspector"><input class="chart-slider" type="range" min="0" max="${primary.points.length-1}" value="${selected}" aria-label="${esc(options.label)}"><span class="chart-hint">${esc(options.hint||format.inspect)}</span></div>`;
    const svg=host.querySelector('svg'),slider=host.querySelector('input'),output=host.querySelector('output');
    const crosshair=host.querySelector('.chart-marker line');

    function inspect(index){
      selected=Math.max(0,Math.min(primary.points.length-1,index));
      const anchor=primary.points[selected];
      host.dataset.chartTime=String(anchor.x);slider.value=String(selected);slider.setAttribute('aria-valuetext',anchor.label);
      output.querySelector('strong').textContent=options.formatValue?options.formatValue(anchor.y):`${n(anchor.y,options.digits??1)}${options.unit?' '+options.unit:''}`;
      output.querySelector('span').textContent=anchor.caption||anchor.label.split(' · ')[0];
      crosshair.setAttribute('x1',primary.coords[selected].x);crosshair.setAttribute('x2',primary.coords[selected].x);
      for(const series of list){
        const at=nearestIndex(series.points,anchor.x);
        const target=host.querySelector(`[data-legend="${series.key}"]`);
        if(target)target.textContent=at<0||series.points[at].x!==anchor.x?'—':`${n(series.points[at].y,options.digits??1)} ${series.axis==='right'?options.rightUnit:options.unit}`;
      }
      options.onInspect?.(anchor);
    }
    function inspectPointer(event){
      host.dataset.chartPinned='true';
      const matrix=svg.getScreenCTM();if(!matrix)return;
      const point=svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;
      const local=point.matrixTransform(matrix.inverse());
      inspect(nearestIndex(primary.coords,local.x));
    }
    let pointer=null;
    svg.addEventListener('pointerdown',event=>{if(!event.isPrimary||event.button!==0)return;pointer=event.pointerId;host.dataset.dragging='true';svg.setPointerCapture(pointer);inspectPointer(event);});
    svg.addEventListener('pointermove',event=>{if(event.pointerId===pointer||event.pointerType==='mouse'&&pointer===null)inspectPointer(event);});
    const release=event=>{if(event.pointerId!==pointer)return;pointer=null;delete host.dataset.dragging;};
    svg.addEventListener('pointerup',release);svg.addEventListener('pointercancel',release);svg.addEventListener('lostpointercapture',release);
    slider.addEventListener('input',()=>{host.dataset.chartPinned='true';inspect(Number(slider.value));});
    inspect(selected);
  }
  return {nearestIndex,layout,seriesLayout,render};
});
