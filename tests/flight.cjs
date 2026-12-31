// Segment-triangle intersections against the actual render mesh.
// The camera stays above 10 m, so skip triangles entirely below that slice.
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const files=['route','data','detail','skyline','spans','mesh','crossing']
const src=files.map(name=>fs.readFileSync(path.join(__dirname,'../app/'+name+'.js'),'utf8')).join('\n')
const {flightCamera,dayFlightCamera,mesh}=Function(src+'\nreturn {flightCamera,dayFlightCamera,mesh:cityMesh(true)}')()
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
for(const [name,view,steps] of [['Bridge route',flightCamera,5000],['Day tour',u=>dayFlightCamera(24*u),15000]]){
  const eyes=Array.from({length:steps+1},(_,i)=>view(i/steps).eye)
  assert(eyes.every(p=>p.every(Number.isFinite)&&p[2]>10))
  assert(eyes.slice(1).every((p,i)=>Math.hypot(...sub(p,eyes[i]))<2))
  const bins=new Map()
  const cell=(x,y,z)=>[x,y,z].map(i=>Math.floor(i/20)).join('/')
  eyes.forEach((p,i)=>{
    const id=cell(...p)
    if(!bins.has(id))bins.set(id,[])
    bins.get(id).push(i)
  })
  const hits=new Set()
  for(let k=0;k<mesh.length;k+=21){
    const [a,b,c]=[0,7,14].map(o=>Array.from(mesh.slice(k+o,k+o+3)))
    const lo=a.map((v,i)=>Math.floor((Math.min(v,b[i],c[i])-2)/20))
    const hi=a.map((v,i)=>Math.floor((Math.max(v,b[i],c[i])+2)/20))
    if(hi[2]<0||Math.max(a[2],b[2],c[2])<10)continue
    for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){
      const indices=bins.get([x,y,z].join('/'))
      if(!indices)continue
      const e=sub(b,a),f=sub(c,a)
      for(const i of indices){
        if(i===steps)continue
        const d=sub(eyes[i+1],eyes[i]),p=cross(d,f),det=dot(e,p)
        if(Math.abs(det)<1e-9)continue
        const s=sub(eyes[i],a),u=dot(s,p)/det
        if(u<0||u>1)continue
        const q=cross(s,e),v=dot(d,q)/det,t=dot(f,q)/det
        if(v>=0&&v+u<=1&&t>=0&&t<=1)hits.add(i/steps)
      }
    }
  }
  console.log(name,steps,'camera segments,',mesh.length/21,'triangles, intersections at',Array.from(hits))
  assert.equal(hits.size,0)
}
