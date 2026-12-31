// Local coordinates in metres, east and south positive.
const size = 220, step = 4, half = size / 2
function rasterizeFlowFootprints(gridSize, spacing, [east,south], footprints){
  const mask=document.createElement('canvas')
  mask.width=mask.height=gridSize
  const raster=mask.getContext('2d')
  raster.translate(gridSize/2-east/spacing,gridSize/2-south/spacing)
  raster.scale(1/spacing,1/spacing)
  for(const rings of footprints){
    raster.beginPath()
    for(const ring of rings){
      raster.moveTo(...ring[0])
      for(const point of ring)raster.lineTo(...point)
      raster.closePath()
    }
    raster.fill('evenodd')
  }
  const pixels=raster.getImageData(0,0,gridSize,gridSize).data
  return Uint8Array.from({length:gridSize*gridSize},(_,i)=>pixels[4*i+3]<128)
}
const districtFootprints=cityData.buildings.filter(building=>building.height>=10).map(building=>building.rings)
let openCell,basis

// Linear Laplace equation: solve east and south once, then superpose.
// Fixed outer potential, zero normal flux on solid faces.
function solve(size,openCell) {
  const east = new Float64Array(size*size)
  const south = new Float64Array(size*size)
  const cells = []
  const neighbors = []
  for (let i=0; i<east.length; i++) {
    const x = i % size, y = Math.floor(i / size)
    east[i] = x
    south[i] = y
    if (!openCell[i] || !x || !y || x===size-1 || y===size-1) continue
    const around = [i-1,i+1,i-size,i+size].filter(j => openCell[j])
    if (!around.length) continue
    cells.push(i)
    neighbors.push(around.length,...around)
  }
  let residual = Infinity
  for (let pass=0; pass<3500 && residual>0.0005; pass++) {
    residual = 0
    let cursor = 0
    for (const i of cells) {
      const n = neighbors[cursor++]
      let a=0, b=0
      for (let j=0; j<n; j++) {
        const k = neighbors[cursor++]
        a += east[k]
        b += south[k]
      }
      const dx = a/n-east[i], dy = b/n-south[i]
      residual = Math.max(residual,Math.abs(dx),Math.abs(dy))
      east[i] += 1.88*dx
      south[i] += 1.88*dy
    }
  }
  function gradient(field,i,stride) {
    const left = openCell[i-stride] ? field[i-stride] : field[i]
    const right = openCell[i+stride] ? field[i+stride] : field[i]
    return (right-left)/2
  }
  const basis = new Float32Array(size*size*4)
  for (const i of cells) {
    basis.set([gradient(east,i,1),gradient(east,i,size),
               gradient(south,i,1),gradient(south,i,size)],4*i)
  }
  return {basis,residual,potentials:[east,south]}
}
// Only the two district pages need this 2D field, so solve it on first use.
function prepareDistrict(){
  if(basis)return
  openCell=rasterizeFlowFootprints(size,step,[0,0],districtFootprints)
  basis=solve(size,openCell).basis
}
function cell(x,y) {
  if (Math.max(Math.abs(x),Math.abs(y)) >= (half-1)*step) return -1
  return Math.floor(x/step+half)+size*Math.floor(y/step+half)
}

function paths(degrees) {
  prepareDistrict()
  const angle = degrees*Math.PI/180
  const u = -Math.sin(angle), v = Math.cos(angle)
  const tracks = []
  // Deterministic seeding. Each step spans at most one quarter cell.
  for (let i=0; i<openCell.length; i+=3) {
    if (!openCell[i]) continue
    let x = (i%size-half+.5)*step, y = (Math.floor(i/size)-half+.5)*step
    const points = []
    let elapsed = 0
    for (let j=0; j<55; j++) {
      const k = cell(x,y)
      if (k<0 || !openCell[k]) break
      const dx = basis[4*k]*u+basis[4*k+2]*v
      const dy = basis[4*k+1]*u+basis[4*k+3]*v
      const speed = Math.hypot(dx,dy)
      if (speed < .025) break
      points.push([x,y,speed,elapsed])
      const dt = Math.min(.9,1/speed)
      elapsed += dt
      x += dx*dt
      y += dy*dt
    }
    if (points.length>5) tracks.push({points,elapsed,phase:(i*.618034)%1})
  }
  return tracks
}
