// Route fraction, east/south/up metres, yaw and downward pitch (radians).
// Distance along the route slows as the camera enters the street canyon.
const keys=[
  [0,2165,-63,133,-2.09,.136],
  [.085,2002,-1,101,-2.36,.09],
  [.14,1901,63,79,-2.435,.04],
  [.19,1810,169,76,-2.435,.022],
  [.22,1749,241,78,-2.435,.025],
  [.26,1658,345,115,-2.31,.08],
  [.35,1300,660,157,-1.87,.14],
  [.432,800,734,268,-1.06,.30],
  [.506,190,575,304,-.39,.55],
  [.565,-186,342,266,.28,.53],
  [.625,-71,310,175,-.09,.65],
  [.68,-52.1,256,105,-.16,.52],
  [.75,-65.8,172,78,-.16,.40],
  [.84,-87.72,35,68,-.159,.36],
  [.94,-118.6,-158,72,-.159,.4],
  [1,-138.6,-283,99,-.159,.58]
]
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function flightCamera(t,yaw=0,pitch=0){
  let i=0
  while(i<keys.length-2&&keys[i+1][0]<t)i++
  const a=keys[Math.max(0,i-1)],b=keys[i],c=keys[i+1],d=keys[Math.min(i+2,keys.length-1)]
  const f=(t-b[0])/(c[0]-b[0]),g=1-f
  const [x,y,z,az,tilt]=[1,2,3,4,5].map(j=>
    b[j]*g*g*(1+2*f)+c[j]*f*f*(1+2*g)+.5*f*g*(g*(c[j]-a[j])-f*(d[j]-b[j])))
  const bank=-.095*Math.exp(-(((t-.404)/.10)**2))
  return orientedCamera([x,y,z],az+yaw,tilt+pitch,bank)
}
function orientedCamera(eye,h,pitch,bank=0){
  const p=clamp(pitch,-1.4,1.45)
  const s=Math.sin(h),k=Math.cos(h),l=Math.sin(p),m=Math.cos(p)
  const r=Math.cos(bank),q=Math.sin(bank)
  return {eye,forward:[s*m,-k*m,-l],
    right:[k*r+s*l*q,s*r-k*l*q,m*q],up:[s*l*r-k*q,-k*l*r-s*q,m*r]}
}

// Hours in the guided replay. Camera positions stay above the relief
// crests and use the roof-level approach to connect distant landmarks.
const dayFlightKeys=[
  [4,1300,660,157,-1.87,.14],
  [6,1060,284,179,-.97,.42],
  [8.5,680,240,187,.28,.57],
  [11,411,364,265,-.34,.57],
  [13,120,385,305,-.48,.54],
  [16,-160,341,272,.32,.52],
  [18,-186,342,266,.28,.53],
  [19,-71,310,175,-.09,.65],
  [20.5,-83,65,74,-.16,.37],
  [21.4,-83,65,365,-.40,.66],
  [22.6,-697,555,360,-.65,.76],
  [24,-901,642,159,.607,.36]
]
function dayFlightCamera(hour,yaw=0,pitch=0){
  if(hour<=4)return flightCamera(.35*clamp(hour/4,0,1),yaw,pitch)
  const index=dayFlightKeys.findIndex(key=>key[0]>=hour)
  const [a,b]=index<0?dayFlightKeys.slice(-2):dayFlightKeys.slice(index-1,index+1)
  const t=clamp((hour-a[0])/(b[0]-a[0]),0,1),f=t*t*(3-2*t)
  const [x,y,z,heading,tilt]=b.slice(1).map((value,i)=>a[i+1]+f*(value-a[i+1]))
  return orientedCamera([x,y,z],heading+yaw,tilt+pitch)
}
function dayFlightPlace(hour){
  if(hour<4.8)return 'Bay Bridge'
  if(hour<9.8)return 'Ferry Building Marketplace'
  if(hour<18.65)return 'Transamerica Pyramid'
  if(hour<21.4)return 'Montgomery Street'
  return 'Fairmont San Francisco'
}
