// Display anchors in the city's east/south/up coordinate system.
const flightLandmarks = [
  {id:'overview', name:'City wind overview', short:'City overview',
    context:'Nob Hill · Financial District · Waterfront', target:[-40,174,0], eye:[-80,1040,1140]},
  // SF Survey, The Embarcadero. The tower is a simplified visual model.
  {id:'ferry', name:'Ferry Building Marketplace', short:'Ferry Building',
    context:'The Embarcadero', target:[747,33,49], eye:[477,237,148]},
  {id:'pyramid', name:'Transamerica Pyramid', short:'Transamerica',
    context:'Montgomery Street · Financial District', target:[-37.6,91.3,151], eye:[-235,354,250]},
  {id:'montgomery', name:'Montgomery Street', short:'Montgomery St',
    context:'Financial District', target:[-88,31,9], stop:.81},
  // Accor, Fairmont San Francisco, 950 Mason Street.
  {id:'fairmont', name:'Fairmont San Francisco', short:'Fairmont',
    context:'California & Mason · Nob Hill', target:[-719,380,34], eye:[-901,642,159]},
  {id:'nob', name:'Nob Hill', short:'Nob Hill',
    context:'Huntington Park · California & Taylor', target:[-861,418,6], eye:[-925,704,237]}
]

function landmarkCamera(landmark,yaw,pitch){
  const eye=landmark.eye||flightCamera(landmark.stop).eye
  const [east,south,up]=landmark.target.map((value,i)=>value-eye[i])
  return orientedCamera(eye,Math.atan2(east,-south)+yaw,
    Math.atan2(-up,Math.hypot(east,south))+pitch)
}
