// DataSF street segment endpoints, rounded to local metres, east/south.
const streets = [
  ['Washington St',59,31,164,14],
  ['Montgomery St',-101,-46,-85,52],
  ['Columbus Ave',-259,-101,-151,-7],
  ['Clay St',-70,148,76,129],
  ['Sansome St',27,-167,44,-70],
  ['Jackson St',44,-70,147,-86],
  ['Battery St',164,14,178,110],
  ['Pacific Ave',-117,-144,27,-167],
  ['Montgomery St',-70,148,-53,246],
  ['Washington St',-230,75,-85,52],
  ['Sansome St',76,129,91,223],
  ['Clay St',76,129,178,110]
]
const pyramidId = '201006.0000687'
const summit = [-37.6,91.3,260]
function drawPyramid(g) {
  // Stylized silhouette, based on the four footprint corners and 853 ft apex.
  const corners = [[-68.7,69],[-15.5,60.2],[-6.6,114.5],[-60,122.4]]
  const faces = corners.map(([x,y],i)=>{
    const [a,b] = corners[(i+1)%4]
    return {x,y,a,b,depth:(x+a)*sin+(y+b)*cos}
  })
  const [tx,ty] = project(...summit)
  for (const {x,y,a,b} of faces.sort((a,b)=>a.depth-b.depth)) {
    const [px,py] = project(x,y)
    const [qx,qy] = project(a,b)
    const light = (qy-py)/Math.hypot(qx-px,qy-py)
    const shade = Math.round(129+light*65)
    const gradient = g.createLinearGradient(tx,ty,px,py)
    gradient.addColorStop(0,'#e8e7d9')
    gradient.addColorStop(1,'rgb('+shade+','+(shade+10)+','+(shade+13)+')')
    g.fillStyle=gradient
    g.beginPath()
    g.moveTo(px,py)
    g.lineTo(qx,qy)
    g.lineTo(tx,ty)
    g.closePath()
    g.fill()
    g.strokeStyle='#15242e88'
    g.lineWidth=.8
    for(let column=1;column<12;column++) {
      g.beginPath()
      g.moveTo(px+(qx-px)*column/12,py+(qy-py)*column/12)
      g.lineTo(tx,ty)
      g.strokeStyle='#18232e33'
      g.stroke()
    }
    g.strokeStyle='#15242e88'
    for(let floor=1;floor<48;floor++){
      const t=floor/60
      g.beginPath()
      g.moveTo(px+(tx-px)*t,py+(ty-py)*t)
      g.lineTo(qx+(tx-qx)*t,qy+(ty-qy)*t)
      g.stroke()
    }
  }
}

function annotate(g) {
  const boxes = [...document.querySelectorAll('aside,nav,section,#locator,#tip')]
    .map(el=>el.getBoundingClientRect())
  function fits(x,y,w,h) {
    const left=x-w/2, right=x+w/2, top=y-h/2, bottom=y+h/2
    if (left<8 || right>width-8 || top<72 || bottom>height-8) return false
    if (boxes.some(b=>left<b.right && right>b.left && top<b.bottom && bottom>b.top)) return false
    boxes.push({left,right,top,bottom})
    return true
  }
  g.save()
  g.textAlign='center'
  g.textBaseline='middle'
  const [x,y] = project(...summit)
  if (x>0 && x<width && y>64 && y<height) {
    g.font='600 13px system-ui'
    for (const [dx,dy] of [[110,-26],[110,26],[-110,-26],[0,-42],[0,40]]) {
      if (!fits(x+dx,y+dy,188,36)) continue
      g.strokeStyle='#f5d9a1'
      g.beginPath()
      g.moveTo(x,y)
      g.lineTo(x+dx,y+dy)
      g.stroke()
      g.fillStyle='#0c161df5'
      g.fillRect(x+dx-90,y+dy-14,180,28)
      g.fillStyle='#ffe2a8'
      g.fillText('Transamerica Pyramid',x+dx,y+dy)
      g.beginPath()
      g.arc(x,y,3,0,2*Math.PI)
      g.fill()
      break
    }
  }
  const shown = new Set()
  g.font='600 12px system-ui'
  g.lineWidth=4
  g.lineJoin='round'
  g.strokeStyle='#07121dfa'
  g.fillStyle='#f1f4ef'
  for (const [name,x1,y1,x2,y2] of streets) {
    if (shown.has(name)) continue
    const [a,b]=project(x1,y1)
    const [c,d]=project(x2,y2)
    const cx=(a+c)/2, cy=(b+d)/2
    const rotation=Math.atan2(d-b,c-a)
    const length=g.measureText(name).width
    if (!fits(cx,cy,Math.abs(Math.cos(rotation))*length+36,Math.abs(Math.sin(rotation))*length+32)) continue
    shown.add(name)
    g.save()
    g.translate(cx,cy)
    g.rotate(rotation+(a>c?Math.PI:0))
    g.strokeText(name,0,0)
    g.fillText(name,0,0)
    g.restore()
  }
  g.restore()
}
