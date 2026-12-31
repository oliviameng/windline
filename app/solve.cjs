// Precompute steady 3D potential flow around extruded building footprints.
// Run from the repository root: node app/solve.cjs
// Writes app/airflow.js, the horizontal slice centered 10 m above flat ground.
//
// Finite volumes for div(grad(phi))=0. Solid faces and the ground carry no flux.
// Lateral boundary cells hold the uniform-flow potential. The top is a slip lid.
const fs=require('node:fs'),path=require('node:path')

// Preconditioned conjugate gradients on an SPD system given as a stencil.
function solvePotential({nx,ny,levels,h,solid,axis,tolerance=1e-6,limit=6000}){
  const nz=levels.length,layer=nx*ny,total=layer*nz
  const phi=new Float64Array(total),r=new Float64Array(total),p=new Float64Array(total),q=new Float64Array(total)
  const inverse=new Float64Array(total),free=new Uint8Array(total)
  const lateral=levels.map(dz=>dz),up=levels.map((dz,k)=>k<nz-1?h*h*2/(dz+levels[k+1]):0)
  const active=[]
  for(let k=0,i=0;k<nz;k++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++,i++){
    phi[i]=axis==='x'?x:y
    free[i]=!solid[i]&&x&&y&&x<nx-1&&y<ny-1?1:0
    if(free[i])active.push(i)
  }
  // Conductances into each open neighbor. Closed faces are zero.
  const n=active.length,cells=Int32Array.from(active),c=new Float32Array(n*6)
  for(let a=0;a<n;a++){
    const i=cells[a],k=Math.floor(i/layer),o=6*a
    if(!solid[i-1])c[o]=lateral[k]
    if(!solid[i+1])c[o+1]=lateral[k]
    if(!solid[i-nx])c[o+2]=lateral[k]
    if(!solid[i+nx])c[o+3]=lateral[k]
    if(k&&!solid[i-layer])c[o+4]=up[k-1]
    if(k<nz-1&&!solid[i+layer])c[o+5]=up[k]
    const sum=c[o]+c[o+1]+c[o+2]+c[o+3]+c[o+4]+c[o+5]
    inverse[i]=sum?1/sum:0
  }
  function apply(v,out){
    for(let a=0,o=0;a<n;a++,o+=6){
      const i=cells[a],e=v[i]
      let s=c[o]*(e-v[i-1])+c[o+1]*(e-v[i+1])+c[o+2]*(e-v[i-nx])+c[o+3]*(e-v[i+nx])
      if(c[o+4])s+=c[o+4]*(e-v[i-layer])
      if(c[o+5])s+=c[o+5]*(e-v[i+layer])
      out[i]=s
    }
  }
  apply(phi,q)
  let rho=0,start=0
  for(let a=0;a<n;a++){const i=cells[a];r[i]=-q[i];p[i]=r[i]*inverse[i];rho+=r[i]*p[i]}
  start=rho
  let iterations=0
  while(iterations<limit&&rho>start*tolerance*tolerance){
    apply(p,q)
    let d=0
    for(let a=0;a<n;a++){const i=cells[a];d+=p[i]*q[i]}
    const alpha=rho/d
    let next=0
    for(let a=0;a<n;a++){
      const i=cells[a]
      phi[i]+=alpha*p[i]
      r[i]-=alpha*q[i]
      next+=r[i]*r[i]*inverse[i]
    }
    const beta=next/rho
    rho=next
    for(let a=0;a<n;a++){const i=cells[a];p[i]=r[i]*inverse[i]+beta*p[i]}
    iterations++
  }
  return {phi,iterations,residual:start?Math.sqrt(rho/start):0}
}

// Cell-centered horizontal velocity. Closed faces carry zero velocity.
function horizontal(phi,solid,nx,ny,offset){
  const out=new Float64Array(nx*ny*2)
  for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
    const j=y*nx+x,i=offset+j
    if(solid[i])continue
    const face=(m,s)=>solid[m]?0:s*(phi[m]-phi[i])
    out[2*j]=(face(i+1,1)+face(i-1,-1))/2
    out[2*j+1]=(face(i+nx,1)+face(i-nx,-1))/2
  }
  return out
}

// A 3D slice exchanges air vertically, so it has no exact 2D streamfunction.
// Fit the closest one, by least squares over cell faces, for drawn lines only.
function fitLines(phi,solid,n,offset){
  const psi=new Float64Array(n*n),r=new Float64Array(n*n),p=new Float64Array(n*n),q=new Float64Array(n*n)
  const fx=new Float64Array(n*n),fy=new Float64Array(n*n)
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
    const j=y*n+x,i=offset+j
    if(!solid[i]&&!solid[i+1])fx[j]=phi[i+1]-phi[i]
    if(!solid[i]&&!solid[i+n])fy[j]=phi[i+n]-phi[i]
  }
  // psi[j]-psi[j-n]=fx[j] and psi[j]-psi[j-1]=-fy[j]
  for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
    const j=y*n+x
    if(y){r[j]+=fx[j];r[j-n]-=fx[j]}
    if(x){r[j]-=fy[j];r[j-1]+=fy[j]}
  }
  r[0]=0
  function apply(v,out){
    out.fill(0)
    for(let y=0;y<n-1;y++)for(let x=0;x<n-1;x++){
      const j=y*n+x
      if(y){const d=v[j]-v[j-n];out[j]+=d;out[j-n]-=d}
      if(x){const d=v[j]-v[j-1];out[j]+=d;out[j-1]-=d}
    }
    out[0]=0
  }
  p.set(r)
  let rho=r.reduce((s,v)=>s+v*v,0)
  const start=rho
  for(let k=0;k<5000&&rho>start*1e-14;k++){
    apply(p,q)
    let d=0
    for(let i=0;i<p.length;i++)d+=p[i]*q[i]
    const alpha=rho/d
    let next=0
    for(let i=0;i<p.length;i++){psi[i]+=alpha*p[i];r[i]-=alpha*q[i];next+=r[i]*r[i]}
    const beta=next/rho
    rho=next
    for(let i=0;i<p.length;i++)p[i]=r[i]+beta*p[i]
  }
  return psi
}

// Height reached by at least half of each cell, from 4 x 4 samples per cell.
function heightMap(n,h,[east,south],buildings){
  const m=n*4,fine=new Float32Array(m*m)
  for(const {height,rings} of buildings){
    const shape=rings.map(ring=>ring.map(([x,y])=>[((x-east)/h+n/2)*4,((y-south)/h+n/2)*4]))
    const ys=shape.flat().map(point=>point[1])
    for(let row=Math.max(0,Math.floor(Math.min(...ys)));row<=Math.min(m-1,Math.max(...ys));row++){
      const cut=[],level=row+.5
      for(const ring of shape)ring.forEach((a,i)=>{
        const b=ring[(i+1)%ring.length]
        if((a[1]>level)!==(b[1]>level))cut.push(a[0]+(level-a[1])*(b[0]-a[0])/(b[1]-a[1]))
      })
      cut.sort((a,b)=>a-b)
      for(let i=0;i+1<cut.length;i+=2)
        for(let x=Math.max(0,Math.ceil(cut[i]-.5));x<Math.min(m,cut[i+1]-.5);x++)
          fine[row*m+x]=Math.max(fine[row*m+x],height)
    }
  }
  const out=new Float32Array(n*n),sample=new Float32Array(16)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    for(let j=0;j<16;j++)sample[j]=fine[(4*y+(j>>2))*m+4*x+(j&3)]
    out[y*n+x]=sample.sort()[8]
  }
  return out
}

module.exports={solvePotential,horizontal,fitLines,heightMap}

if(require.main===module){
  const read=name=>fs.readFileSync(path.join(__dirname,name+'.js'),'utf8')
  const city=Function(read('data')+';return cityData')(),skyline=Function(read('skyline')+';return skyline')()
  const buildings=[...city.buildings.filter(b=>b.height>=10),
    ...skyline.buildings.map(([height,outline])=>({height,rings:[outline]}))]
  const n=282,h=8,origin=[-100,155]
  const levels=[...Array(10).fill(4),...Array(23).fill(8)]
  while(levels.reduce((a,b)=>a+b)<700)levels.push(levels.at(-1)*1.25)
  const heights=heightMap(n,h,origin,buildings)
  const solid=new Uint8Array(n*n*levels.length)
  let bottom=0
  levels.forEach((dz,k)=>{
    const middle=bottom+dz/2
    for(let j=0;j<n*n;j++)solid[k*n*n+j]=heights[j]>middle?1:0
    bottom+=dz
  })
  const slice=2*n*n,field=[],lines=[],report=[]
  for(const axis of ['x','y']){
    const {phi,iterations,residual}=solvePotential({nx:n,ny:n,levels,h,solid,axis})
    report.push({axis,iterations,residual})
    field.push(horizontal(phi,solid,n,n,slice))
    lines.push(fitLines(phi,solid,n,slice))
  }
  const scale=1/2048,lineScale=1/160,values=new Int16Array(n*n*6)
  const pack=(value,unit)=>{
    const v=Math.round(value/unit)
    if(Math.abs(v)>32767)throw Error('Value exceeds the packed range')
    return v
  }
  for(let j=0;j<n*n;j++){
    for(let c=0;c<4;c++)values[c*n*n+j]=pack(field[c>>1][2*j+(c&1)],scale)
    for(let c=0;c<2;c++)values[(4+c)*n*n+j]=pack(lines[c][j]-lines[c][(n>>1)*n+(n>>1)],lineScale)
  }
  const mask=Array.from({length:n*n},(_,j)=>solid[slice+j]?0:1)
  const bits=Buffer.alloc(Math.ceil(n*n/8))
  mask.forEach((open,j)=>{if(open)bits[j>>3]|=1<<(j&7)})
  const meta={method:'steady 3D potential flow, finite volume',cell:h,size:n,origin,sliceM:10,
    levels:levels.length,topM:Math.round(bottom),buildings:buildings.length,solver:report,scale,lineScale}
  fs.writeFileSync(path.join(__dirname,'airflow.js'),
    '// Generated by app/solve.cjs. Modeled, not measured.\nconst airflow='+JSON.stringify({...meta,
      open:bits.toString('base64'),values:Buffer.from(values.buffer).toString('base64')})+'\n')
  console.log(JSON.stringify(meta))
}
