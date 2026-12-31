// Build the display surface once. The wind vectors are linear combinations
// of the same two Laplace solutions used by the district tracers.
function reliefGrid(n,spacing,mask,fields,potentials){
  // Integrate flux across cell faces to obtain streamfunction at corners.
  // An impermeable face transports zero flow. Its endpoints share a value.
  function stream(p){
    const psi=new Float32Array(n*n)
    for(let y=1;y<n-1;y++){
      const left=y*n
      psi[left]=psi[left-n]+(mask[left]&&mask[left+1]?p[left+1]-p[left]:0)
      for(let x=1;x<n-1;x++){
        const j=left+x
        psi[j]=psi[j-1]-(mask[j]&&mask[j+n]?p[j+n]-p[j]:0)
      }
    }
    return psi
  }
  const east=stream(potentials[0]),south=stream(potentials[1])
  // Smooth only the display geometry with a separable cubic B-spline.
  // Zeros inside the obstacle taper the surface down to the walls.
  const stride=9,m=2*(n-6)+1
  const data=new Float32Array(m*m*stride),indices=[]
  const weights=[[1/6,4/6,1/6,0],[1/48,23/48,23/48,1/48]]
  for(let y=0;y<m;y++)for(let x=0;x<m;x++){
    const k=y*m+x,i=k*stride
    data[i]=(x/2+3.5-n/2)*spacing
    data[i+1]=(y/2+3.5-n/2)*spacing
    const corner=(2+(y>>1))*n+2+(x>>1)
    for(let b=0;b<4;b++)for(let a=0;a<4;a++){
      const j=corner+b*n+a,w=weights[y%2][b]*weights[x%2][a]
      if(!w)continue
      for(let c=0;c<4;c++)data[i+2+c]+=w*fields[4*j+c]
      data[i+6]+=w*(east[j]+east[j-1]+east[j-n]+east[j-n-1])*spacing/4
      data[i+7]+=w*(south[j]+south[j-1]+south[j-n]+south[j-n-1])*spacing/4
      data[i+8]+=w*mask[j]
    }
    if(x&&y&&Math.max(data[i+8],data[i-stride+8],data[i-m*stride+8],data[i-(m+1)*stride+8])>.03)
      indices.push(k-m-1,k-m,k,k-m-1,k,k-1)
  }
  // Round narrow crests. Only include open neighbors in the average.
  const tmp=data.slice()
  for(const delta of [stride,stride*m]){
    const src=delta===stride?data:tmp,dst=delta===stride?tmp:data
    for(let y=2;y<m-2;y++)for(let x=2;x<m-2;x++){
      const i=(y*m+x)*stride
      if(!data[i+8])continue
      const a=src[i-2*delta+8],b=4*src[i-delta+8],c=6*src[i+8]
      const d=4*src[i+delta+8],e=src[i+2*delta+8]
      for(let j=i+2;j<i+6;j++)
        dst[j]=(a*src[j-2*delta]+b*src[j-delta]+c*src[j]+d*src[j+delta]+e*src[j+2*delta])/(a+b+c+d+e)
    }
  }
  return {data,indices:new Uint32Array(indices)}
}

function createRelief(gl,program,geometry,cameraCode){
  const shader=program(cameraCode+`
    layout(location=0) in vec2 xy;
    layout(location=1) in vec4 basis;
    layout(location=2) in vec2 stream;
    layout(location=3) in float coverage;
    uniform vec2 inputWind;
    uniform vec2 unitWind, patchOrigin, patchEdge;
    
    out vec3 pos;
    out vec2 flow;
    out float speed,psi,edge;
    void main(){
      vec2 v=basis.xy*inputWind.x+basis.zw*inputWind.y;
      flow=basis.xy*unitWind.x+basis.zw*unitWind.y;
      speed=length(v);
      psi=dot(stream,unitWind);
      float distanceToCenter=max(abs(xy.x),abs(xy.y));
      edge=smoothstep(.04,.35,coverage)*(1.-smoothstep(patchEdge.x,patchEdge.y,distanceToCenter));
      float z=1.+edge*(speed<20.?speed*2.35:47.+16.*(1.-exp(-(speed-20.)*.147)));
      pos=vec3(xy+patchOrigin,z);
      gl_Position=project(pos);
    }`,`
    in vec3 pos;
    in vec2 flow;
    uniform float travel;
    uniform vec2 inputWind;
    float glint(float phase){
      vec2 p=pos.xy-flow*8.*phase;
      float pulse=.5+.5*sin(.87*p.x+.47*p.y+sin(p.y*.5))*cos(.73*p.y-.49*p.x);
      return pulse*pulse*pulse;
    }
    in float speed,psi,edge;
    uniform vec3 eye;
    out vec4 color;
    float thread(float v){
      float w=max(.015,fwidth(v));
      float d=abs(fract(v+.5)-.5);
      return (1.-smoothstep(.01,.045+.6*w,d))*(1.-smoothstep(.27,.96,w));
    }
    void main(){
      float d=distance(pos,eye);
      vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
      float rim=pow(1.-abs(dot(normal,normalize(eye-pos))),2.);
      vec3 ink=mix(vec3(.013,.103,.25),vec3(.0,.38,.58),smoothstep(1.,9.,speed));
      ink=mix(ink,vec3(.0,.94,.83),smoothstep(7.,17.,speed));
      ink=mix(ink,vec3(.5,1.,.68),smoothstep(17.,21.,speed));
      ink=mix(ink,vec3(1.,.43,.035),smoothstep(20.,26.,speed));
      float lines=thread(psi/3.2)*.62+thread(psi/1.6)*.22+thread(psi/9.6)*.29;
      float light=.83+.15*dot(normal,normalize(vec3(-.5,.4,.7)))+.24*rim;
      vec3 shine=mix(vec3(.29,.93,1.),vec3(1.,.87,.39),smoothstep(17.,23.,speed));
      float phase=fract(travel/8.);
      float pulse=mix(glint(phase),glint(fract(phase+.5)),.5+.5*cos(6.283185*phase));
      lines=lines*(.78+1.8*pulse)+.21*pulse;
      vec3 rgb=ink*light+shine*lines*(.32+.54*smoothstep(0.,14.,speed));
      float alpha=(.69+.17*smoothstep(3.,18.,speed)+lines*.24)*edge;
      float aerialView=smoothstep(360.,800.,eye.z);
      alpha*=smoothstep(2.,23.,d)*(1.-smoothstep(
        mix(650.,1500.,aerialView),mix(1350.,2500.,aerialView),d));
      // In open areas keep the background visible. Wake and channel
      // patterns stand out where the modeled speed differs from the inflow.
      {
        float relativeChange=abs(speed-length(inputWind))/max(1.,length(inputWind));
        alpha*=.48+.52*smoothstep(.025,.28,relativeChange);
      }
      if(alpha<.025)discard;
      color=vec4(rgb,alpha);
    }`)
  // One connected domain covers the western waterfront, downtown and Nob Hill.
  // Use the same 8 m grid throughout so the field has no seams between views.
  const origin=[-100,155],gridSize=282,spacing=8
  const footprints=skyline.buildings.map(([,outline])=>[outline])
  const mask=rasterizeFlowFootprints(gridSize,spacing,origin,[...districtFootprints,...footprints])
  const fields=solve(gridSize,mask)
  const {data,indices}=reliefGrid(gridSize,spacing,mask,fields.basis,fields.potentials)
  const mesh=geometry(9,[2,4,2,1],0)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  const outer=gridSize*spacing/2-24, inner=outer-210
  // Sample at 12 m intervals in the most built-up portion for a single
  // on-screen marker. Exclude solids and the outer display taper.
  const samples=[]
  const side=2*(gridSize-6)+1
  for(let row=0;row<side;row+=3)for(let col=0;col<side;col+=3){
    const i=(row*side+col)*9
    if(data[i+8]>=.55 && Math.max(Math.abs(data[i]),Math.abs(data[i+1]))<inner)samples.push(i)
  }
  function hotspots(speed,degrees,project){
    const angle=degrees*Math.PI/180
    const x=-Math.sin(angle)*speed,y=Math.cos(angle)*speed
    let best=null,bestSpeed=23
    for(const i of samples){
      const vx=data[i+2]*x+data[i+4]*y,vy=data[i+3]*x+data[i+5]*y
      const squared=vx*vx+vy*vy
      if(squared<=bestSpeed*bestSpeed)continue
      const value=Math.sqrt(squared)
      const height=1+47+16*(1-Math.exp(-(value-20)*.147))
      const point=project([data[i]+origin[0],data[i+1]+origin[1],height+3])
      if(!point)continue
      bestSpeed=value
      best=point
    }
    return best
  }
  return {shader,hotspots,draw(speed,degrees,travel){
    gl.uniform2fv(gl.getUniformLocation(shader,'patchOrigin'),origin)
    gl.uniform2f(gl.getUniformLocation(shader,'patchEdge'),inner,outer)
    gl.uniform1f(gl.getUniformLocation(shader,'travel'),travel)
    const angle=degrees*Math.PI/180,x=-Math.sin(angle),y=Math.cos(angle)
    gl.uniform2f(gl.getUniformLocation(shader,'inputWind'),speed*x,speed*y)
    gl.uniform2f(gl.getUniformLocation(shader,'unitWind'),x,y)
    gl.bindVertexArray(mesh.vao)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0)
    gl.disable(gl.BLEND)
  }}
}
