// Compare the city airflow on 8 m and 12 m grids, for wind along the north-south axis.
// Run from the repository root: node docs/grid-check.cjs
const R=__dirname+'/../app/',fs=require('fs'),{solvePotential,horizontal,heightMap}=require(R+'solve.cjs'),rd=f=>fs.readFileSync(R+f+'.js','utf8')
const city=Function(rd('data')+';return cityData')(),sky=Function(rd('skyline')+';return skyline')()
const bs=[...city.buildings.filter(b=>b.height>=10),...sky.buildings.map(([height,o])=>({height,rings:[o]}))]
const lv=[...Array(10).fill(4),...Array(23).fill(8)];while(lv.reduce((a,b)=>a+b)<700)lv.push(lv.at(-1)*1.25)
function run(n,h){const H=heightMap(n,h,[-100,155],bs),s=new Uint8Array(n*n*lv.length);let z=0;lv.forEach((d,k)=>{for(let j=0;j<n*n;j++)s[k*n*n+j]=H[j]>z+d/2?1:0;z+=d})
 const {phi}=solvePotential({nx:n,ny:n,levels:lv,h,solid:s,axis:'y'}),f=horizontal(phi,s,n,n,2*n*n);return{n,h,f,open:j=>!s[2*n*n+j]}}
const out=[run(282,8),run(188,12)].map(g=>{const v=[];for(let y=0;y<g.n;y++)for(let x=0;x<g.n;x++){const X=(x-g.n/2+.5)*g.h,Y=(y-g.n/2+.5)*g.h,j=y*g.n+x;if(Math.max(Math.abs(X),Math.abs(Y))<800&&g.open(j))v.push(Math.hypot(g.f[2*j],g.f[2*j+1]))}
 v.sort((a,b)=>a-b);const q=p=>v[Math.floor(p*(v.length-1))].toFixed(2);console.log('grid',g.h,'m median',q(.5),'p90',q(.9),'p99',q(.99),'max',q(1));return g})
const [a,b]=out,d=[];for(let y=0;y<b.n;y++)for(let x=0;x<b.n;x++){const X=(x-b.n/2+.5)*12,Y=(y-b.n/2+.5)*12,j=y*b.n+x;if(Math.max(Math.abs(X),Math.abs(Y))>=800||!b.open(j))continue
 const i=Math.floor(X/8+141),k=Math.floor(Y/8+141),m=k*282+i;if(!a.open(m))continue;d.push(Math.abs(Math.hypot(a.f[2*m],a.f[2*m+1])-Math.hypot(b.f[2*j],b.f[2*j+1])))}
d.sort((p,q)=>p-q);console.log('point difference, share of input: median',d[d.length>>1].toFixed(3),'p90',d[Math.floor(d.length*.9)].toFixed(3))
