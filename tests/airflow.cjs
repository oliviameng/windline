// Compare the 3D solver with the exact potential flow over a hemisphere.
const assert=require('node:assert/strict')
const {solvePotential,horizontal,fitLines,heightMap}=require('../app/solve.cjs')
const n=96,R=12,levels=Array(48).fill(1),middle=(n-1)/2
const solid=new Uint8Array(n*n*levels.length)
const at=(x,y,k)=>[x-middle,y-middle,k+.5]
for(let k=0,i=0;k<levels.length;k++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++)
  solid[i]=Math.hypot(...at(x,y,k))<R?1:0
const {phi,residual}=solvePotential({nx:n,ny:n,levels,h:1,solid,axis:'x'})
assert.ok(residual<=1e-6)
let squared=0,count=0
for(const k of [2,8,14,20]){
  const field=horizontal(phi,solid,n,n,k*n*n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const [a,b,c]=at(x,y,k),r=Math.hypot(a,b,c)
    if(r<R+2||r>2.5*R)continue
    const g=R**3/(2*r**3),j=2*(y*n+x)
    squared+=(field[j]-(1+g*(1-3*a*a/r/r)))**2+(field[j+1]+3*g*a*b/r/r)**2
    count++
  }
}
const error=Math.sqrt(squared/count)
assert.ok(error<.04,'hemisphere error '+error)
// An empty domain must return the uniform input.
const empty=new Uint8Array(20*20*6),plain=solvePotential({nx:20,ny:20,levels:Array(6).fill(4),h:8,solid:empty,axis:'y'})
const uniform=horizontal(plain.phi,empty,20,20,0)
for(let y=1;y<19;y++)for(let x=1;x<19;x++){
  assert.ok(Math.abs(uniform[2*(y*20+x)])<1e-9)
  assert.ok(Math.abs(uniform[2*(y*20+x)+1]-1)<1e-9)
}
const psi=fitLines(plain.phi,empty,20,0)
assert.ok(Math.abs(psi[5*20+6]-psi[5*20+5]+1)<1e-5)
const heights=heightMap(8,8,[0,0],[{height:30,rings:[[[-8,-8],[8,-8],[8,8],[-8,8]]]}])
assert.equal(heights.filter(v=>v===30).length,4)
console.log('Hemisphere error '+(100*error).toFixed(1)+'% of inflow. Uniform flow and heights passed')
