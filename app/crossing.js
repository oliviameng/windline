// Display model only. Western I-80 alignment from the OSM bridge layer.
// Two 704 m main spans. Side spans, truss, cable profiles, deck heights,
// anchor locations and tower detail are approximate, not a survey.
function crossing(vertex){
  const [a,b]=spans[0]
  function local([x,y]){
    const lon=(653+x/1024)/4096*360-180
    const lat=Math.atan(Math.sinh(Math.PI*(1-2*(1582+y/1024)/4096)))*180/Math.PI
    return [(lon+122.40235)*88070,(37.796-lat)*111000]
  }
  const [x,y]=local(a),[u,v]=local(b)
  const length=Math.hypot(u-x,v-y),dx=(u-x)/length,dy=(v-y)/length
  function point(t,w,z){return [x+t*dx-w*dy,y+t*dy+w*dx,z]}
  function beam(start,end,r,material=8){
    const d=end.map((n,i)=>n-start[i])
    const len=Math.hypot(...d)
    if(!len)return
    const [l,m,n]=d.map(i=>i/len),h=Math.hypot(l,m)
    const right=h?[-m/h,l/h,0]:[1,0,0]
    const up=h?[-l*n/h,-m*n/h,h]:[0,1,0]
    const corners=[start,end].flatMap(p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([s,t])=>
      point(...p.map((value,i)=>value+r*(right[i]*s+up[i]*t)))))
    for(let k=0;k<4;k++){
      const j=(k+1)%4
      for(const i of [k,j,j+4,k,j+4,k+4])vertex(corners[i],0,0,[1,.5,-.4,.1][k],material)
    }
  }
  for(const z of [57,66]) for(const i of [0,1,2,0,2,3]){
    const t=[0,length,length,0][i],w=[-13,-13,13,13][i]
    vertex(point(t,w,z),w,t,1,9)
  }
  for(const w of [-13,13]){
    for(const z of [57,66,67])beam([0,w,z],[length,w,z],.55)
    for(let t=0;t<length-12;t+=12){
      beam([t,w,57],[t+6,w,66],.48)
      beam([t+6,w,66],[t+12,w,57],.48)
    }
    for(let t=0;t<length;t+=24)beam([t,w,67],[t,w,68],.72,10)
  }
  const mid=length/2
  for(const start of [mid-1412,mid]){
    const cable=s=>s<354?67+76*(s/354)**2:s>1058?67+76*((1412-s)/354)**2:76+67*((s-706)/352)**2
    for(const w of [-13,13]){
      for(let s=0;s<1412;s+=8){
        const next=Math.min(1412,s+8)
        beam([start+s,w,cable(s)],[start+next,w,cable(next)],.73)
        if(s%16===0)beam([start+s,w,66],[start+s,w,cable(s)],.23)
      }
    }
    for(const t of [start+354,start+1058]){
      for(const w of [-13,13]){
        beam([t,w,0],[t,w,144],2.4)
        beam([t,w,144],[t,w,146],1,10)
      }
      for(const z of [10,32,54,85,104,123,142]){
        beam([t,-13,z],[t,13,z],1.55)
        if(z===54||z===142)continue
        for(const w of [-13,13])beam([t,w,z],[t,-w,z+19],.84)
      }
    }
  }
  for(const t of [mid-1412,mid,mid+1412]){
    beam([t,0,-14],[t,0,67],14,11)
    for(const w of [-12,12])beam([t,w,65],[t,w,87],3,11)
  }
}
