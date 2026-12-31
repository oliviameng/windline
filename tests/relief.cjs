const assert=require('node:assert/strict')
const read=name=>require('node:fs').readFileSync(__dirname+'/../app/'+name+'.js','utf8')
const reliefGrid=new Function(read('relief')+';return reliefGrid')()
const n=16,m=2*(n-6)+1
const mask=new Uint8Array(n*n).fill(1)
const basis=Float32Array.from({length:n*n*4},(_,i)=>+(i%4===0||i%4===3))
const {data,indices}=reliefGrid(n,4,mask,basis,[Float32Array.from(mask,(_,i)=>Math.floor(i/n)),Float32Array.from(mask,(_,i)=>-(i%n))])
assert.ok(data.every(Number.isFinite))
assert.equal(indices.length,6*(m-1)**2)
assert.ok(indices.every(i=>i<m*m))
for(let i=0;i<data.length;i+=9){
  assert.ok(Math.abs(data[i+2]-1)<1e-5)
  if(i>=9*m)assert.ok(Math.abs(data[i+6]-data[i+6-9*m]-2)<1e-4)
  if(i/9%m)assert.ok(Math.abs(data[i+7]-data[i+7-9]+2)<1e-4)
}
const bay=read('bay')
const {hourly,guidedRows,pairs}=new Function(read('day')+'\n'+read('station-day')+'\n'+bay.slice(bay.indexOf('function guidedRows'),bay.indexOf('function playGuidedDay'))+';return {hourly:stations.map(s=>hourlyRows(s.rows)),guidedRows,pairs:pierAirportPairs(stations)}')()
for(const rows of hourly){
  assert.equal(rows.length,24)
  rows.forEach((r,i)=>assert.equal(Math.floor(r.t/60),i))
}
const sfo=pairs.map(pair=>pair.sfo)
assert.ok(pairs.every(({sfo,pier})=>sfo.t-pier.t===2))
assert.equal(Math.round(pairs[17].pier.s/.44704),23)
assert.ok(sfo.every(r=>r.t%60===56&&r.raw.startsWith('METAR')))
assert.deepEqual([4,17,19].map(h=>Math.round(sfo[h].s/.44704)),[7,35,6])
console.log('Uniform flow and 24 hourly frames at each station passed')
const peak={t:17*60+45,s:52*.514444,event:true}
const guided=guidedRows(sfo,[...sfo,peak])
assert.equal(guided.length,25)
assert.equal(guided[17],peak)
assert.equal(guided[18].t,17*60+56)
