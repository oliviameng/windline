const get = id => document.getElementById(id)
const map = get('map')
const ctx = map.getContext('2d')
const base = document.createElement('canvas')
const towers = document.createElement('canvas')
const upper = towers.getContext('2d')
const lower = base.getContext('2d')
const time = get('time'), angle = get('angle')
const reports = cityData.reports
time.max = reports.length-1
time.value = reports.length-1
let width,height,scale,cos,sin,tilt,rise
let yaw,pitch,zoom,panX,panY
let tracks=[], moving=!matchMedia('(prefers-reduced-motion: reduce)').matches
let clock=0, last=0, dirty=true
const blocks = cityData.buildings.map(({id,rings,height})=>{
  const outer = rings[0]
  const x = outer.reduce((sum,p)=>sum+p[0],0)/outer.length
  const y = outer.reduce((sum,p)=>sum+p[1],0)/outer.length
  return {id,rings,height,x,y}
})

function project(x,y,z=0) {
  return [width*.54+panX+scale*(x*cos-y*sin),
          height*.51+panY+scale*((x*sin+y*cos)*tilt-z*rise)]
}

function drawCity() {
  scale = Math.max(width/785,height/535)*zoom
  cos = Math.cos(yaw)
  sin = Math.sin(yaw)
  tilt = Math.sin(pitch)
  rise = Math.cos(pitch)
  get('arrow').style.transform = 'rotate('+yaw+'rad)'
  get('view').textContent = pitch===Math.PI/2 ? 'Tilt view' : 'Top view'
  upper.clearRect(0,0,width,height)
  lower.fillStyle='#081821'
  lower.fillRect(0,0,width,height)
  const depth = b=>b.x*sin+b.y*cos
  blocks.sort((a,b)=>depth(a)-depth(b))
  lower.lineWidth=upper.lineWidth=.65
  for (const block of blocks) {
    if (block.id===pyramidId) {
      drawPyramid(upper)
      continue
    }
    const ground = block.height>=10 ? upper : lower
    const roof = new Path2D()
    const h = block.height*rise*scale
    for (const ring of block.rings) {
      let previous
      for (const [x,y] of ring) {
        const [px,py] = project(x,y)
        if (!previous) roof.moveTo(px,py-h)
        else {
          roof.lineTo(px,py-h)
          const [ax,ay] = previous
          const light = Math.round(11*(py-ay)/Math.max(.01,Math.hypot(px-ax,py-ay)))
          ground.fillStyle='rgb('+(30+light)+','+(43+light)+','+(53+light)+')'
          ground.beginPath()
          ground.moveTo(ax,ay)
          ground.lineTo(px,py)
          ground.lineTo(px,py-h)
          ground.lineTo(ax,ay-h)
          ground.closePath()
          ground.fill()
          ground.strokeStyle='#18242c77'
          ground.stroke()
        }
        previous=[px,py]
      }
      roof.closePath()
    }
    const shade=Math.round(32+Math.min(19,block.height*.16))
    ground.fillStyle='rgb('+shade+','+(shade+13)+','+(shade+22)+')'
    ground.fill(roof,'evenodd')
    ground.strokeStyle='#93b2bd70'
    ground.stroke(roof)
  }
  annotate(upper)
  dirty=true
}

function frame(t) {
  requestAnimationFrame(frame)
  if (!dirty && (!moving || t-last<30)) return
  if (moving) clock+=Math.min(60,t-last)/1000
  last=t
  dirty=false
  ctx.drawImage(base,0,0,width,height)
  ctx.lineCap='round'
  // All tracks advance on the same scaled model clock.
  for (const {points,elapsed,phase} of tracks) {
    const [sx,sy]=project(points[0][0],points[0][1],10)
    const pad=60*scale
    if (sx < -pad || sx>width+pad || sy < -pad || sy>height+pad) continue
    const at=(phase*elapsed+clock*13)%elapsed
    let end=0
    while (end+1<points.length && points[end+1][3]<=at) end++
    const speed=points[end][2]
    if (!end) continue
    const start=Math.max(0,end-24)
    const [x,y]=project(points[end][0],points[end][1],10)
    ctx.strokeStyle=speed>1.6?'#b2ffff':speed>.6?'#36ebf5':'#369bb5'
    ctx.lineWidth=Math.min(3,1+scale*.48)
    ctx.globalAlpha=.94*Math.min(1,(points.length-end)/8)
    ctx.beginPath()
    for (let j=start;j<=end;j+=2) ctx.lineTo(...project(points[j][0],points[j][1],10))
    ctx.lineTo(x,y)
    ctx.stroke()
    if (phase<.12 && end>5) {
      const [ax,ay]=project(points[end-4][0],points[end-4][1],10)
      const a=Math.atan2(y-ay,x-ax)
      ctx.beginPath()
      for (const side of [-.5,.5]) {
        ctx.moveTo(x,y)
        ctx.lineTo(x-6*Math.cos(a+side),y-6*Math.sin(a+side))
      }
      ctx.stroke()
    }
  }
  ctx.globalAlpha=1
  ctx.drawImage(towers,0,0,width,height)
}

function direction(custom) {
  const d=Number(angle.value)
  get('deg').textContent=get('bearing').textContent=d+'°'
  get('mode').textContent=custom?'Manual direction':'Direction from SFO'
  get('restore').disabled=!custom
  get('restore').textContent=custom?'Use SFO direction':'Following SFO direction'
  tracks=paths(d)
  dirty=true
}
function selectReport() {
  const r=reports[time.value]
  get('stamp').textContent=r.observedAt.slice(8,10)+' Dec 2026 '+r.observedAt.slice(11,16)+' UTC'
  get('values').innerHTML=r.windSpeedMps.toFixed(1)+' m/s · '+r.windFromDegTrue+'° · <span>Gust '+
    (r.gustMps===null?'—':r.gustMps.toFixed(1)+' m/s')+'</span>'
  get('detail').textContent='Observed '+r.observedAt+' · retrieved '+r.fetchedAt
  get('raw').textContent=r.native.rawOb
  get('link').href=r.sourceUrl
  angle.value=r.windFromDegTrue%360
  direction(false)
}
function resetCamera() {
  yaw=-.18
  pitch=1.07
  zoom=1.25
  panX=innerWidth*.04
  panY=-innerHeight*.08
}
function resize() {
  width=innerWidth
  height=innerHeight
  const ratio=Math.min(devicePixelRatio,2)
  for (const surface of [map,base,towers]) {
    surface.width=width*ratio
    surface.height=height*ratio
    surface.getContext('2d').scale(ratio,ratio)
  }
  drawCity()
}
function changeZoom(factor) {
  zoom=Math.min(4,Math.max(1,zoom*factor))
  drawCity()
}
let arrival
function approach() {
  const start=performance.now()
  function move(t) {
    const remaining=Math.pow(1-Math.min(1,(t-start)/1450),3)
    pitch=1.07+.48*remaining
    zoom=1.25-.25*remaining
    yaw=-.18+.18*remaining
    drawCity()
    if (remaining>0) arrival=requestAnimationFrame(move)
  }
  arrival=requestAnimationFrame(move)
}
function toggleFocus() {
  const focused=document.querySelector('main').classList.toggle('focus')
  get('focusView').textContent=focused?'Exit focus':'Focus'
  get('focusView').setAttribute('aria-pressed',focused)
  drawCity()
}
get('focusView').onclick=toggleFocus
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && document.querySelector('.focus')) toggleFocus()
})
for (const event of ['pointerdown','wheel','keydown']) {
  window.addEventListener(event,()=>cancelAnimationFrame(arrival),{capture:true})
}
let drag
map.onpointerdown=e=>{
  map.setPointerCapture(e.pointerId)
  drag=e
}
map.onpointermove=e=>{
  if (!drag) return
  const dx=e.clientX-drag.clientX, dy=e.clientY-drag.clientY
  if (e.shiftKey) {
    panX+=dx
    panY+=dy
  } else {
    yaw+=dx*.006
    pitch=Math.max(.55,Math.min(Math.PI/2,pitch+dy*.005))
  }
  drag=e
  drawCity()
}
map.onlostpointercapture=()=>drag=null
map.onwheel=e=>changeZoom(Math.exp(-e.deltaY*.001))
get('plus').onclick=()=>changeZoom(1.25)
get('minus').onclick=()=>changeZoom(.8)
get('north').onclick=()=>{yaw=0;drawCity()}
get('view').onclick=()=>{pitch=pitch===Math.PI/2?1.16:Math.PI/2;drawCity()}
get('locator').onclick=()=>{resetCamera();drawCity()}
get('home').onclick=()=>{resetCamera();drawCity();selectReport()}
get('about').onclick=()=>get('info').showModal()
get('close').onclick=()=>get('info').close()
time.oninput=selectReport
angle.oninput=()=>direction(true)
get('restore').onclick=selectReport
function updatePlay() {
  get('play').textContent=moving?'Ⅱ':'▶'
  get('play').setAttribute('aria-label',moving?'Pause motion':'Play motion')
}
get('play').onclick=()=>{moving=!moving;updatePlay()}
window.onresize=resize
resetCamera()
resize()
selectReport()
updatePlay()
if (moving) approach()
requestAnimationFrame(frame)
