const el=id=>document.getElementById(id)
const mph=v=>v==null?'—':Math.round(v/.44704)
const time=t=>(Math.floor(t/60)%12||12)+':'+String(t%60).padStart(2,'0')+(t>=720?' PM':' AM')
const utc=t=>new Date(Date.UTC(2026,11,29,8,t)).toISOString()
const cyan='#75f3e8',gold='#ffbd76'
const base=new Image(),map=el('bay'),series=el('series'),scrub=el('scrub')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
let timeline,current,report,highest,fastest,interval,scale,ox,oy,hits=[],phase=0
function project(lon,lat){
  return [((Number(lon)+180)/360*4096-653)*1024,
    ((1-Math.asinh(Math.tan(Number(lat)*Math.PI/180))/Math.PI)*2048-1582)*1024]
}
function context(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,devicePixelRatio)
  if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){
    canvas.width=Math.round(w*r)
    canvas.height=Math.round(h*r)
  }
  const c=canvas.getContext('2d')
  c.setTransform(r,0,0,r,0,0)
  c.clearRect(0,0,w,h)
  return c
}
function fit(){
  scale=Math.min(map.clientWidth/3710,map.clientHeight/4020)
  ox=map.clientWidth/2-2560*scale
  oy=map.clientHeight/2-2010*scale
  draw()
}
function draw(){
  if(!el("theater").hidden)return
  const c=context(map),w=map.clientWidth,h=map.clientHeight
  const compact=h<400||w<430
  if(base.naturalWidth)c.drawImage(base,ox,oy,scale*5120,scale*4096)
  const screen=(lon,lat)=>project(lon,lat).map((v,i)=>v*scale+(i?oy:ox))
  function label(text,x,y,color,size,align='center'){
    c.font='600 '+size+'px system-ui'
    c.lineJoin='round'
    c.textAlign=align
    c.lineWidth=4
    c.strokeStyle='#0a1b26'
    c.strokeText(text,x,y)
    c.fillStyle=color
    c.fillText(text,x,y)
  }
  c.beginPath()
  for(const span of spans){
    span.forEach(([a,b],i)=>c[i?'lineTo':'moveTo'](ox+a*scale,oy+b*scale))
  }
  c.lineCap='round'
  c.strokeStyle='#081723'
  c.lineWidth=5
  c.stroke()
  c.strokeStyle=gold
  c.lineWidth=2.4
  c.stroke()
  const [bx,by]=screen(-122.373,37.801)
  label('Bay Bridge',bx-16,by-(compact?24:34),gold,compact?10:13)
  if(scale>Math.min(w/3710,h/4020)*1.5){
    label('San Francisco',ox+2470*scale,oy+1040*scale+15,'#dfebee',compact?11:14)
    label('Oakland →',ox+3360*scale,oy+505*scale-8,'#dfebee',compact?11:14)
    label('Yerba Buena Island',ox+2850*scale+8,oy+740*scale+10,'#bad1dd',compact?9:12,'left')
  }
  label('OAKLAND',...screen(-122.261,37.803),'#dfebee',compact?9:12)
  label('SAN FRANCISCO',...screen(-122.442,37.745),'#dfebee',compact?9:12)
  if(!compact)label('S A N   F R A N C I S C O   B A Y',...screen(-122.332,37.71),'#86a9bd',10)
  hits=[]
  stations.forEach((station,i)=>{
    const r=station===current?report:station.rows.findLast(row=>row.t<=report.t && report.t-row.t<=60)
    const [x,y]=screen(station.meta.lon,station.meta.lat)
    if(x<0||y<0||x>w||y>h)return
    const right=(i!==0&&x<w-75)||x<75,tx=x+(right?12:-12),ty=y+(station.meta.id==='9414311'?-14:i===1?20:3)
    const align=right?'left':'right'
    const name=stationNames[station.meta.id]
    hits.push({x,y,left:right?x-9:tx-110,top:ty-16,station})
    const ink=r?.event?gold:cyan
    c.save()
    c.translate(x,y)
    if(r){
      c.rotate(r.d*Math.PI/180)
      const len=r.s*Math.min(6.5,h/95)
      c.strokeStyle=ink
      c.lineWidth=2+r.s*.24
      c.lineCap='round'
      c.shadowBlur=12
      c.shadowColor=ink
      c.beginPath()
      c.moveTo(0,0)
      c.lineTo(0,len)
      c.stroke()
      c.strokeStyle='#ffffff'
      c.lineWidth=2
      c.setLineDash([3,12])
      c.lineDashOffset=-phase*r.s*3
      c.stroke()
      c.setLineDash([])
      c.fillStyle=ink
      c.beginPath()
      c.moveTo(-6,len-1)
      c.lineTo(0,len+8)
      c.lineTo(6,len-1)
      c.fill()
    }
    c.restore()
    c.fillStyle='#08141d'
    c.strokeStyle=station===current?gold:'#ecffff'
    c.lineWidth=2
    c.beginPath()
    c.arc(x,y,station===current?6:4,0,Math.PI*2)
    c.fill()
    c.stroke()
    label(name,tx,ty,station===current?gold:'#efffff',compact?11:14,align)
    label(r?mph(r.s)+(r.event?' peak':' mph'):'No report',tx,ty+(compact?13:19),ink,compact?12:16,align)
    if(r)label(time(r.t),tx,ty+(compact?25:35),'#c9dce6',compact?9:11,align)
  })
  label('↑ N',15,23,'#d0e5eb',11,'left')
  if(!base.naturalWidth)label('Map unavailable',w/2,h/2,gold,14)
}
function chart(){
  if(!el('theater').hidden)return
  const c=context(series),w=series.clientWidth,h=series.clientHeight
  const x=t=>30+(w-30)*t/1440,y=v=>h-3-(h-14)*v/65
  c.textAlign='left'
  c.font='10px ui-monospace,monospace'
  for(const v of [0,20,40,60]){
    c.fillStyle='#98b6c3'
    c.fillText(v,2,y(v)+2)
    c.fillStyle='#304651'
    c.fillRect(30,y(v),w-30,1)
  }
  for(const r of current.rows){
    const width=Math.min(12,(w-30)/current.rows.length*.68)
    const level=y(r.s/.44704)
    c.fillStyle=r===report?'#e4ffff':'#3eb6be'
    c.fillRect(x(r.t)-width/2,level,width,h-level-3)
    if(r.g!==null){
      c.fillStyle=gold
      c.beginPath()
      c.arc(x(r.t),y(r.g/.44704),current.rows.length>80?1.35:2.5,0,Math.PI*2)
      c.fill()
    }
  }
  c.fillStyle='#ffffff'
  c.fillRect(x(report.t),0,1,h)
  c.save()
  c.translate(x(highest.t),y(highest.speed/.44704))
  c.rotate(Math.PI/4)
  c.fillStyle=gold
  c.fillRect(-4,-4,8,8)
  c.restore()
  c.fillStyle=gold
  c.textAlign='right'
  c.fillText('◆ '+time(highest.t),x(highest.t)-9,y(highest.speed/.44704)+2)
}
let resumeAt=null,guidedFrame=null
function stop(finished=false){
  resumeAt=null
  clearInterval(interval)
  interval=null
  guidedFrame=null
  window.dispatchEvent(new CustomEvent('daystop',{detail:finished===true}))
  el('run').textContent='▶ Play day'
}
function select(r){
  report=r
  scrub.value=r.t
  scrub.setAttribute('aria-valuetext',time(r.t))
  el('clock').textContent=time(r.t)
  el('reading').querySelector('small').textContent=r.event?'peak wind':'sustained'
  el('speed').style.color=r.event?gold:cyan
  el('speed').textContent=mph(r.s)
  el('gust').textContent=mph(r.g)
  el('from').textContent=r.d+'°'
  const wx={'-RA':'Light rain','RA':'Rain','+RA':'Heavy rain','BR':'Mist'}
  el('weather').textContent=r.event?'Peak recorded in the '+time(highest.row.t)+' SFO report':current.meta.id==='KSFO'?
    [r.temp==null?null:Math.round(r.temp*1.8+32)+'°F',r.vis==null?null:r.vis+' mi visibility',
    ...(r.wx||'').split(' ').filter(Boolean).map(v=>wx[v]||v)].filter(Boolean).join(' · '):
    'NOAA waterfront station · '+current.rows.length+' reports'
  el('record').textContent=current.meta.name+' · '+utc(r.t)+' · retrieved '+current.source.fetchedAt
  el('raw').textContent=r.raw||r.s+' m/s from '+r.d+'° · gust '+(r.g??'—')+' m/s · flags '+r.qc
  draw()
  chart()
  window.dispatchEvent(new Event("observation"))
}
function switchTo(station,t){
  stop()
  current=station
  stations.forEach(s=>s.tab.setAttribute('aria-pressed',s===station))
  const rows=station.rows
  fastest=rows.reduce((a,b)=>a.s>=b.s?a:b)
  const airport=station.meta.id==='KSFO'
  highest=rows.map(r=>({row:r,...(airport?r.pk:{t:r.t,speed:r.g})}))
    .filter(p=>p.speed!=null).reduce((a,b)=>a.speed>=b.speed?a:b)
  const peaks=el('peaks')
  peaks.replaceChildren()
  function flag(title,speed,minute,row){
    const button=document.createElement('button')
    button.innerHTML=title+'<b>'+mph(speed)+' mph</b>'+time(minute)
    button.onclick=()=>{stop();select(row)}
    peaks.append(button)
  }
  const moment=airport?{t:highest.t,s:highest.speed,d:highest.direction,event:true,raw:highest.row.raw}:highest.row
  timeline=airport?[...rows,moment].sort((a,b)=>a.t-b.t):rows
  flag(airport?'◆ Peak wind':'◆ Highest gust',highest.speed,highest.t,moment)
  flag('Max sustained',fastest.s,fastest.t,fastest)
  scrub.max=1440
  select(t==null?highest.row:nearest(t))
}
function nearest(t){
  return timeline.reduce((a,b)=>Math.abs(a.t-t)<=Math.abs(b.t-t)?a:b)
}
stations.forEach(s=>{
  const tab=document.createElement('button')
  tab.textContent=s.meta.id==='KSFO'?'SFO airport':stationNames[s.meta.id]
  tab.onclick=()=>switchTo(s,report.t)
  el('tabs').append(tab)
  s.tab=tab
  const p=document.createElement('p'),a=document.createElement('a')
  a.href=s.source.sourceUrl
  a.textContent=s.meta.name+' · '+s.meta.id
  p.append(a,' · '+s.rows.length+' reports, '+time(s.rows[0].t)+' – '+time(s.rows.at(-1).t)+' PST · retrieved '+s.source.fetchedAt)
  el('sources').append(p)
})
function guidedRows(rows,timeline){
  const peak=timeline.find(row=>row.event)
  return [...hourlyRows(rows),...(peak?[peak]:[])].sort((a,b)=>a.t-b.t)
}
function playGuidedDay(){
  const rows=guidedRows(current.rows,timeline)
  // Treat the separately timed peak as a short, clearly labeled pause in
  // the replay. Preserve the order and time of every archived observation.
  function show(index){
    if(index===rows.length){stop(true);return}
    const row=rows[index]
    const duration=row.event?3600:index===rows.length-1?2200:1450
    const hour=index===0?0:row.t/60
    const until=rows[index+1]?.t/60||24
    guidedFrame={hour,until,started:performance.now(),duration}
    interval=setTimeout(()=>show(index+1),duration)
    select(row)
  }
  show(0)
  el('run').textContent='Ⅱ Pause'
}
function playDay(){
  const flight=!el('theater').hidden
  const frames=flight?hourlyRows(current.rows):timeline
  if(interval){
    stop()
    resumeAt=report
    el('run').textContent='▶ Resume'
    return
  }
  let index=resumeAt?Math.max(0,frames.indexOf(resumeAt)):0
  resumeAt=null
  select(frames[index])
  interval=setInterval(()=>{
    if(index===frames.length-1)return stop(true)
    select(frames[++index])
  },flight?1500:Math.max(100,Math.round(20000/current.rows.length)))
  el('run').textContent='Ⅱ Pause'
}
el('run').onclick=playDay
scrub.oninput=()=>{stop();select(nearest(Number(scrub.value)))}
scrub.onkeydown=e=>{
  const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1}[e.key]
  if(!step)return
  e.preventDefault()
  stop()
  select(timeline[timeline.indexOf(report)+step]||report)
}
el('about').onclick=()=>{stop();el('info').showModal()}
el('close').onclick=()=>el('info').close()
let drag
map.onpointerdown=e=>{
  map.setPointerCapture(e.pointerId)
  drag={x:e.offsetX,y:e.offsetY,ox,oy}
}
map.onpointermove=e=>{
  if(!drag)return
  ox=drag.ox+e.offsetX-drag.x
  oy=drag.oy+e.offsetY-drag.y
  draw()
}
map.onpointerup=e=>{
  if(drag&&Math.hypot(e.offsetX-drag.x,e.offsetY-drag.y)<5){
    const hit=hits.find(h=>e.offsetX>=h.left&&e.offsetX<h.left+120&&e.offsetY>=h.top&&e.offsetY<h.top+56)
    if(hit)switchTo(hit.station,report.t)
  }
  drag=null
}
map.onlostpointercapture=()=>drag=null
function zoom(f,x=map.clientWidth/2,y=map.clientHeight/2){
  const next=Math.max(Math.min(map.clientWidth/3710,map.clientHeight/4020),Math.min(1.8,scale*f))
  ox=x+(ox-x)*next/scale
  oy=y+(oy-y)*next/scale
  scale=next
  draw()
}
el('plus').onclick=()=>zoom(1.5)
el('minus').onclick=()=>zoom(1/1.5)
el('reset').onclick=fit
el('bridge').onclick=()=>{
  scale=Math.min(map.clientWidth/1350,map.clientHeight/1100)
  ox=map.clientWidth/2-2890*scale
  oy=map.clientHeight/2-775*scale
  draw()
}
map.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.002),e.offsetX,e.offsetY)}
window.onresize=()=>{fit();chart()}
base.onload=fit
base.src='bay.webp'
switchTo(stations.find(station=>station.meta.id==='KSFO'))
fit()
let last=0
function animate(t){
  if(t-last>45){phase=t/1000;last=t;draw()}
  requestAnimationFrame(animate)
}
if(!reduce)requestAnimationFrame(animate)
