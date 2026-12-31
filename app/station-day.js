const stationNames={'9414290':'SF shore','9414750':'Alameda','9414311':'Pier 1',KSFO:'SFO'}
function hourlyRows(rows){
  const last=new Map()
  for(const r of rows){
    if(!r.raw||r.raw.startsWith('METAR'))last.set(Math.floor(r.t/60),r)
  }
  return [...last.values()]
}

// Match each routine airport report to an observation already available at
// Pier 1. Keep actual observation times and reject gaps above one interval.
function pierAirportPairs(stations){
  const pier=stations.find(station=>station.meta.id==='9414311')
  const airport=stations.find(station=>station.meta.id==='KSFO')
  return hourlyRows(airport.rows).map(sfo=>{
    const candidate=pier.rows.findLast(row=>row.t<=sfo.t)
    return {sfo,pier:candidate&&sfo.t-candidate.t<=6?candidate:null}
  })
}
