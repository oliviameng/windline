const get=id=>document.getElementById(id)
const map=get('map')
const gl=map.getContext('webgl2',{alpha:false,antialias:true})
if (!gl) get('error').hidden=false
else {
  try { start(createScene(gl)) }
  catch (error) { get('error').hidden=false; console.error(error) }
}

function start(scene) {
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const presets={
    blocks:{x:-79,y:44,z:12,yaw:-.033,pitch:1.08,distance:390},
    sky:{x:-84,y:52,z:93,yaw:2.83,pitch:.29,distance:380},
    street:{x:-84,y:52,z:13,yaw:2.98,pitch:.11,distance:110},
    above:{x:-64,y:55,z:0,yaw:0,pitch:1.567,distance:435}
  }
  const camera={...presets.blocks}
  let flight=null, tween=null, moving=!reduced, dirty=true, clock=0, last=0
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
  function axes() {
    const {x,y,z,yaw,pitch,distance}=camera
    const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
    const forward=[s*a,-c*a,-b]
    const eye=[x,y,z].map((v,i)=>v-distance*forward[i])
    return {forward,eye,right:[c,s,0],up:[s*b,-c*b,a]}
  }
  function stop() {
    flight=tween=null
    get('fly').textContent='▷  Fly along Montgomery'
    document.querySelectorAll('#presets button').forEach(b=>b.classList.remove('active'))
    dirty=true
  }
  function go(id) {
    stop()
    get(id).classList.add('active')
    tween={from:{...camera},to:presets[id],start:performance.now()}
  }
  function animate(t) {
    if(tween) {
      const u=reduced?1:clamp((t-tween.start)/850,0,1)
      const {from,to}=tween
      for(const key of Object.keys(camera)) {
        let delta=to[key]-from[key]
        if(key==='yaw') delta=Math.atan2(Math.sin(delta),Math.cos(delta))
        camera[key]=from[key]+delta*u*u*(3-2*u)
      }
      if(u===1) tween=null
    }
    if(flight!==null) {
      const u=clamp((t-flight)/18000,0,1)
      const y=-315+488*u
      const z=17+100*(1-u)**3
      const dx=.16, dy=Math.sqrt(1-dx*dx)
      camera.pitch=.03+.34*(1-u)**3
      camera.yaw=Math.PI-Math.asin(dx)
      camera.distance=48
      camera.x=-85+(y-52)*dx/dy+48*dx*Math.cos(camera.pitch)
      camera.y=y+48*dy*Math.cos(camera.pitch)
      camera.z=z-48*Math.sin(camera.pitch)
      if(u===1) stop()
    }
  }
  function frame(t) {
    requestAnimationFrame(frame)
    if (!dirty && ((!moving && !tween && flight===null) || t-last<30)) return
    animate(t)
    if (moving) clock+=Math.min(100,t-last)*selected.windSpeedMps/1000
    last=t
    dirty=false
    get('compass').style.transform='rotate('+(-camera.yaw)+'rad)'
    scene.render(axes(),clock,selected.windSpeedMps)
  }
  function resize() {
    const ratio=Math.min(devicePixelRatio,1.6)
    map.width=Math.round(innerWidth*ratio)
    map.height=Math.round(innerHeight*ratio)
    dirty=true
  }
  function rotate(dx,dy) {
    stop()
    camera.yaw+=dx
    camera.pitch=clamp(camera.pitch+dy,.035,1.567)
  }
  function zoom(factor) {
    stop()
    camera.distance=clamp(camera.distance*factor,22,530)
    camera.z=Math.max(camera.z,6-camera.distance*Math.sin(camera.pitch))
  }
  function pan(dx,dy) {
    stop()
    const c=Math.cos(camera.yaw),s=Math.sin(camera.yaw)
    camera.x=clamp(camera.x+dx*c-dy*s,-300,300)
    camera.y=clamp(camera.y+dx*s+dy*c,-300,300)
  }
  const pointers=new Map()
  function separation() {
    const [a,b]=pointers.values()
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  }
  map.onpointerdown=e=>{
    map.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
  }
  map.onpointermove=e=>{
    const prev=pointers.get(e.pointerId)
    if(!prev) return
    const pinch=pointers.size===2?separation():0
    pointers.set(e.pointerId,e)
    const dx=e.clientX-prev.clientX, dy=e.clientY-prev.clientY
    if(pinch) zoom(pinch/Math.max(1,separation()))
    else if(e.shiftKey || e.buttons===2) pan(-dx*camera.distance/innerHeight,-dy*camera.distance/innerHeight)
    else rotate(dx*.005,dy*.004)
  }
  map.onlostpointercapture=e=>pointers.delete(e.pointerId)
  map.oncontextmenu=e=>e.preventDefault()
  map.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001))}
  get('left').onclick=()=>rotate(-Math.PI/8,0)
  get('right').onclick=()=>rotate(Math.PI/8,0)
  get('plus').onclick=()=>zoom(.8)
  get('minus').onclick=()=>zoom(1.25)
  for(const id of Object.keys(presets)) get(id).onclick=()=>go(id)
  get('home').onclick=()=>go('blocks')
  get('fly').onclick=()=>{
    if(flight!==null) return stop()
    stop()
    flight=performance.now()
    get('fly').textContent='Ⅱ  Stop flight'
  }
  function focus() {
    const active=document.querySelector('main').classList.toggle('focus')
    get('focusView').textContent=active?'Exit focus':'Focus'
  }
  get('focusView').onclick=focus
  get('about').onclick=()=>get('info').showModal()
  get('close').onclick=()=>get('info').close()
  window.addEventListener('keydown',e=>{
    if(get('info').open || e.target.tagName==='INPUT') return
    if(e.key==='Escape') {
      if(document.querySelector('.focus')) focus()
      if(flight!==null) stop()
    }
    const keys={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}
    if(Object.hasOwn(keys,e.key)) {e.preventDefault();pan(...keys[e.key])}
  })
  function playLabel() {
    get('play').textContent=moving?'Ⅱ':'▶'
    get('play').setAttribute('aria-label',moving?'Pause wind':'Play wind')
  }
  get('play').onclick=()=>{moving=!moving;playLabel()}
  const time=get('time'), angle=get('angle')
  const all=stormWeek.reports.filter(r=>r.windSpeedMps!==null)
  const reports=all.filter(r=>r.windFromDegTrue!==null && r.windSpeedMps>0)
  const speeds=all.map(r=>r.windSpeedMps).sort((a,b)=>a-b)
  const mid=Math.floor(speeds.length/2)
  const median=(speeds[mid]+speeds[Math.floor((speeds.length-1)/2)])/2
  const peak=reports.reduce((a,b)=>a.windSpeedMps>b.windSpeedMps?a:b)
  const earlier=reports.findLast(r=>r.observedAt<peak.observedAt &&
    r.windFromDegTrue===peak.windFromDegTrue && r.windSpeedMps<peak.windSpeedMps)
  const latest=reports.at(-1)
  const mph=mps=>Math.round(mps/.44704)
  const date=(stamp,withTime=false)=>new Date(stamp).toLocaleString('en-US',{
    timeZone:'America/Los_Angeles',month:'short',day:'numeric',
    ...(withTime?{hour:'numeric',minute:'2-digit',timeZoneName:'short'}:{})
  })
  const minute=r=>Date.parse(r.observedAt)/60000
  time.min=minute(all[0])
  time.max=minute(all.at(-1))
  const range=time.max-time.min
  let selected=peak
  get('coverage').textContent=all.length+' SFO reports from '+date(all[0].observedAt,true)+' to '+
    date(all.at(-1).observedAt,true)+'. Median sustained speed '+mph(median)+
    ' mph across reports, including special observations. This is a snapshot, with no automatic updates or historical rarity estimate.'
  get('dates').textContent=date(all[0].observedAt)+' — '+date(all.at(-1).observedAt)+
    ' · '+all.at(-1).observedAt.slice(0,4)+' · '+all.length+' SFO reports'
  get('earlier').hidden=!earlier
  if (earlier) get('earlier').textContent='Earlier · '+mph(earlier.windSpeedMps)
  get('peak').textContent='Week peak · '+mph(peak.windSpeedMps)
  get('latest').textContent='Last · '+mph(latest.windSpeedMps)
  const chart=get('chart')
  chart.width=1200
  chart.height=116
  const g=chart.getContext('2d')
  const maxSpeed=Math.max(...all.map(r=>r.gustMps??r.windSpeedMps))
  for (const r of all) {
    const x=4+(minute(r)-time.min)/range*1192
    g.fillStyle='#62dfe7'
    g.fillRect(x-1.8,114,3.6,-106*r.windSpeedMps/maxSpeed)
    if(r.gustMps!==null) {
      g.fillStyle='#ffae68'
      g.fillRect(x-2.5,110-106*r.gustMps/maxSpeed,5,6)
    }
  }
  function direction(custom) {
    const d=Number(angle.value)
    get('deg').textContent=d+'°'
    get('mode').textContent=custom?'Manual bearing · SFO speed':'SFO input'
    get('restore').disabled=!custom
    get('restore').textContent=custom?'Restore SFO bearing':'Following SFO'
    scene.setWind(d)
    dirty=true
  }
  function selectReport(r) {
    selected=r
    time.value=minute(r)
    time.setAttribute('aria-valuetext',date(r.observedAt,true)+', '+mph(r.windSpeedMps)+' mph')
    get('stamp').textContent=date(r.observedAt,true)
    get('values').innerHTML='<b>'+mph(r.windSpeedMps)+' mph</b> <span>Gust '+
      (r.gustMps===null?'—':mph(r.gustMps)+' mph')+'</span>'
    get('comparison').textContent=median>0?(r.windSpeedMps/median).toFixed(1)+'× the week’s median of '+mph(median)+' mph':''
    for (const [key,value] of Object.entries({earlier,peak,latest})) {
      get(key).setAttribute('aria-pressed',r===value)
    }
    get('detail').textContent='Observed '+r.observedAt+' · retrieved '+stormWeek.fetchedAt
    get('raw').textContent=r.native.rawOb
    get('link').href=stormWeek.sourceUrl
    angle.value=r.windFromDegTrue%360
    direction(false)
  }
  get('peak').onclick=()=>selectReport(peak)
  get('earlier').onclick=()=>selectReport(earlier)
  get('latest').onclick=()=>selectReport(latest)
  time.oninput=()=>{
    const target=Number(time.value)
    const closest=reports.reduce((a,b)=>Math.abs(minute(a)-target)<Math.abs(minute(b)-target)?a:b)
    if(closest!==selected) selectReport(closest)
    else time.value=minute(selected)
  }
  time.onkeydown=e=>{
    const step={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1}[e.key]
    if(!step) return
    e.preventDefault()
    selectReport(reports[clamp(reports.indexOf(selected)+step,0,reports.length-1)])
  }
  angle.oninput=()=>direction(true)
  get('restore').onclick=()=>selectReport(selected)
  window.onresize=resize
  resize()
  selectReport(peak)
  playLabel()
  go('blocks')
  requestAnimationFrame(frame)
}
