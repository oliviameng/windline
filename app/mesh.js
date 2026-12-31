// World axes: east, south, up. The shader receives facade coordinates in metres.
function cityMesh(regional=false) {
  const vertices = []
  function vertex(p,u,v,light,type) {
    vertices.push(...p,u,v,light,type)
  }
  function wall(a,b,c,d,type,light) {
    const length = Math.hypot(b[0]-a[0],b[1]-a[1])
    const width = Math.max(1,Math.round(length/3))
    vertex(a,0,0,light,type)
    vertex(b,width,0,light,type)
    vertex(c,width,c[2],light,type)
    vertex(a,0,0,light,type)
    vertex(c,width,c[2],light,type)
    vertex(d,0,d[2],light,type)
  }
  function cross(a,b,c) {
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
  }
  function roof(outline,height) {
    const corners=outline.slice()
    let i=0, misses=0
    while(corners.length>2 && misses<corners.length) {
      const n=corners.length
      i%=n
      const a=corners[(i+n-1)%n], b=corners[i], c=corners[(i+1)%n]
      const area=cross(a,b,c)
      if (area<0 || (area>0 && corners.some(p=>p!==a && p!==b && p!==c &&
          cross(a,b,p)>=0 && cross(b,c,p)>=0 && cross(c,a,p)>=0))) {
        i++
        misses++
        continue
      }
      if(area>0) for(const p of [a,b,c]) vertex([...p,height],...p,1,0)
      corners.splice(i,1)
      misses=0
    }
  }
  function extrude(outline,height,type,taper=1,base=0) {
    const points=outline.slice()
    if (points.reduce((sum,a,i)=>sum+cross([0,0],a,points[(i+1)%points.length]),0)<0) points.reverse()
    const top=points.map(([x,y])=>[-37.6+(x+37.6)*taper,91.3+(y-91.3)*taper])
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length
      const [x,y]=points[i], [a,b]=points[j]
      const length=Math.hypot(a-x,b-y)
      if(!length) continue
      const light=((b-y)*.78+(a-x)*.62)/length
      wall([x,y,base],[a,b,base],[...top[j],height],[...top[i],height],type,light)
    }
    roof(top,height)
  }
  for (const {id,rings,height} of cityData.buildings) {
    if(id==='201006.0000687') {
      extrude([[-68.7,69],[-15.5,60.2],[-6.6,114.5],[-60,122.4]],260,4,.006)
      for(const sign of [-1,1]) {
        const x=-37.6+sign*12, y=91.3-sign*2
        extrude([[x-3,y-5],[x+3,y-5],[x+3,y+5],[x-3,y+5]],166,5)
      }
    } else {
      const outline=rings[0].slice(0,-1)
      const style=1+Number(id.slice(-3))%3
      extrude(outline,height,style)
    }
  }
  for(const [x,y] of [[-650,-650],[650,-650],[650,650],[-650,-650],[650,650],[-650,650]]) {
    vertex([x,y,0],x,y,0,-1)
  }
  // Blender trim is a visual layer only, excluded from the flow mask.
  for (const [material,i,j,k,l] of detail.faces) {
    const a=detail.vertices[i], b=detail.vertices[j], c=detail.vertices[k]
    const u=b.map((n,index)=>n-a[index]), v=c.map((n,index)=>n-a[index])
    const nx=u[1]*v[2]-u[2]*v[1], ny=u[2]*v[0]-u[0]*v[2], nz=u[0]*v[1]-u[1]*v[0]
    const light=(nx*.78-ny*.62+nz)/Math.max(.001,Math.hypot(nx,ny,nz))
    for (const idx of [i,j,k,i,k,l]) vertex(detail.vertices[idx],0,0,light,6+material)
  }
  if(regional){
    crossing(vertex)
    for(const [x,y] of [[-17000,-17000],[17000,-17000],[17000,17000],[-17000,-17000],[17000,17000],[-17000,17000]]){
      vertex([x,y,-.4],0,0,0,-2)
    }
    for(const [height,outline] of skyline.buildings){
      if(outline.length<3)continue
      // Match the archived main hotel and market hall by their roof outline.
      const ferry=height===15.2&&outline.some(([x,y])=>x===746.4&&y===-46.3)
      const fairmont=height===35.4&&outline.some(([x,y])=>x===-671.2&&y===352.8)
      extrude(outline,height,ferry||fairmont?12:1+Math.round(height)%3)
    }
    // Ferry Building clock tower. Simplified massing on the mapped market hall.
    // Approximate 73 m summit from the Port's 240 ft clock tower reference.
    function towerPoint(along,across){
      return [747+.59*along+.807*across,33+.807*along-.59*across]
    }
    function towerSection(width,bottom,top,style=12,taper=1){
      const d=width/2
      extrude([[-d,-d],[-d,d],[d,d],[d,-d]].map(p=>towerPoint(...p)),top,style,taper,bottom)
    }
    towerSection(15,15.2,28)
    towerSection(11,28,60)
    towerSection(12,60,63)
    towerSection(10,63,73,12,.06)
    for(const side of [-1,1]){
      const center=[...towerPoint(0,side*5.54),54]
      function faceAt(a,r,z=54){
        return [...towerPoint(Math.cos(a)*r,side*5.54),z+Math.sin(a)*r]
      }
      for(let i=0;i<24;i++){
        const angle=Math.PI*i/12
        for(const point of [center,faceAt(angle,2.8),faceAt(angle+Math.PI/12,2.8)])
          vertex(point,0,0,.75,13)
      }
      for(const [angle,length] of [[1.57,1.9],[-.62,1.3]]){
        const hand=[center,faceAt(angle-.09,length),faceAt(angle+.09,length)]
        for(const [x,y,z] of hand)vertex([x+side*.06,y-side*.04,z],0,0,1,14)
      }
    }
  }
  return new Float32Array(vertices)
}

function streetTexture() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=2048
  const g=canvas.getContext('2d')
  g.translate(1024,1024)
  g.scale(2,2)
  g.fillStyle='#24323a'
  g.fillRect(-512,-512,1024,1024)
  for (const [width,color,dash] of [[16,'#667078',[]],[12,'#202b34',[]],[.28,'#91918a',[3,4]]]) {
    g.lineWidth=width
    g.strokeStyle=color
    g.setLineDash(dash)
    g.beginPath()
    for(const line of streetLines) {
      g.moveTo(...line[0])
      for(const p of line.slice(1)) g.lineTo(...p)
    }
    g.stroke()
  }
  return canvas
}
