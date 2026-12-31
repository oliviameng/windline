;(()=>{
  const canvas=el('flight'),slider=el('path'),button=el('fly')
  const theater=el('theater'),loading=el('scene-loading'),viewButton=el('view')
  function fallBackToBayMap(){
    theater.hidden=true
    theater.setAttribute('aria-busy','false')
    document.body.classList.remove('flying')
    viewButton.textContent='3D unavailable'
    viewButton.disabled=true
    fit()
    chart()
  }
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
  if(!gl){fallBackToBayMap();return}
  let scene,u=.565,playing=false,yaw=0,pitch=0,drag,last=0,travel=0,dirty=true,tour=false
  let previous=report,transition=0
  let focus=null,zoom=1,move=null,lastView=null,lastZoom=1,dayHour=null
  const backToRoute=el('overview')
  const zoomOut=el('zoom-out'),zoomIn=el('zoom-in')
  const landmarks=flightLandmarks.map(landmark=>{
    const pin=document.createElement('span')
    pin.hidden=true
    pin.textContent=landmark.name
    el('landmarks').append(pin)
    const shortcut=document.createElement('button')
    shortcut.textContent=landmark.short
    shortcut.setAttribute('aria-pressed','false')
    shortcut.onclick=()=>{
      endTour()
      move=!reduce&&lastView?{camera:lastView,zoom:lastZoom,start:performance.now()}:null
      playing=false
      dayHour=null
      focus=landmark
      yaw=pitch=0
      zoom=1
      label()
    }
    el('stops').append(shortcut)
    return {landmark,pin,shortcut}
  })
  function adjustZoom(factor){
    zoom=clamp(zoom*factor,1,3)
    zoomOut.disabled=zoom<=1
    zoomIn.disabled=zoom>=3
    dirty=true
  }
  zoomOut.onclick=()=>adjustZoom(1/1.4)
  zoomIn.onclick=()=>adjustZoom(1.4)
  backToRoute.onclick=()=>seek(u)
  function placeLandmarks(camera,lens){
    const width=canvas.clientWidth,height=canvas.clientHeight
    const bounds=canvas.getBoundingClientRect()
    const occupied=[el('title').getBoundingClientRect(),el('pilot').getBoundingClientRect()]
    function project(position,halfWidth){
      const delta=position.map((value,i)=>value-camera.eye[i])
      const dot=axis=>axis.reduce((sum,value,i)=>sum+value*delta[i],0)
      const depth=dot(camera.forward)
      if(depth<35||depth>1650)return null
      const x=width/2+.775*height*lens*dot(camera.right)/depth
      const y=height/2-.775*height*lens*dot(camera.up)/depth
      if(x<halfWidth||x>width-halfWidth||y<45||y>height-52)return null
      const box={left:bounds.left+x-halfWidth,right:bounds.left+x+halfWidth,
        top:bounds.top+y-37,bottom:bounds.top+y}
      if(occupied.some(rect=>box.right>rect.left&&box.left<rect.right&&
        box.bottom>rect.top&&box.top<rect.bottom))return null
      return {x,y,box}
    }
    function place(pin,point){
      pin.hidden=!point
      if(!point)return
      pin.style.left=point.x.toFixed(1)+'px'
      pin.style.top=point.y.toFixed(1)+'px'
      occupied.push(point.box)
    }
    for(const {pin,landmark} of landmarks){
      const overview=focus?.id==='overview'
      if((focus&&!overview)||landmark.id==='overview'||landmark.id==='montgomery'||
        (landmark.id==='nob'&&!overview)){pin.hidden=true;continue}
      const position=landmark.id==='pyramid'?[-37.6,91.3,207]:landmark.target
      place(pin,project(position,95))
    }
  }
  function cameraDuringMove(destination,t){
    if(!move)return destination
    const progress=clamp((t-move.start)/2700,0,1)
    if(progress===1){move=null;return destination}
    const source=move.camera
    const ease=f=>f*f*(3-2*f)
    const blend=ease(progress)
    const cross=ease(clamp((progress-.24)/.52,0,1))
    const eye=source.eye.map((value,i)=>value+(destination.eye[i]-value)*cross)
    const ceiling=Math.max(390,source.eye[2],destination.eye[2])
    const startHeight=source.eye[2],endHeight=destination.eye[2]
    if(progress<.24)eye[2]=startHeight+(ceiling-startHeight)*ease(progress/.24)
    else if(progress>.76)eye[2]=ceiling+(endHeight-ceiling)*ease((progress-.76)/.24)
    else eye[2]=ceiling
    const angle=camera=>Math.atan2(camera.forward[0],-camera.forward[1])
    const start=angle(source),delta=angle(destination)-start
    const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
    return orientedCamera(eye,start+turn*blend,
      -Math.asin(source.forward[2])*(1-blend)-Math.asin(destination.forward[2])*blend)
  }
  function label(){
    slider.value=Math.round(u*1000)
    const text=dayHour!=null?dayFlightPlace(dayHour):focus?focus.name:u===.565&&!playing?'San Francisco':u<.34?'Bay Bridge':u<.63?'Financial District':'Montgomery Street'
    if(el('place').textContent!==text)el('place').textContent=text
    el('landmark-context').hidden=!focus
    el('landmark-context').textContent=focus?.context||''
    el('title').classList.toggle('is-landmark-title',!!focus||dayHour!=null)
    el('pilot').classList.toggle('is-guided',tour)
    el('pilot').classList.toggle('is-landmark',!!focus)
    backToRoute.hidden=!focus
    for(const {landmark,shortcut} of landmarks)
      shortcut.setAttribute('aria-pressed',String(focus===landmark))
    adjustZoom(1)
    const overCity=dayHour!=null?dayHour>=4:!!focus||u>=.4
    const model=tour?'Higher ridges show faster modeled wind':!overCity?'Drag to look · Scroll or pinch to zoom':'Higher ridges show faster modeled wind · Drag or zoom to explore'
    if(el('model').textContent!==model)el('model').textContent=model
    el('pilot').classList.toggle('terrain',overCity)
    const btn=playing?'Ⅱ Pause flight':u>=1?'↻ Fly again':'▶ Fly route'
    const action=tour?'Ⅱ Stop tour':'▶ Fly the day'
    if(el('tour').textContent!==action)el('tour').textContent=action
    if(button.hidden!==tour)button.hidden=tour
    if(button.textContent!==btn)button.textContent=btn
    dirty=true
  }
  let target=report
  function weather(){
    previous=target
    target=report
    transition=interval&&!reduce?performance.now():0
    const name=stationNames[current.meta.id]
    windSource.value=current.meta.id
    const compass=['N','NE','E','SE','S','SW','W','NW']
    const source=compass[Math.round(report.d/45)%8]
    el('instrument').innerHTML='<b>'+mph(report.s)+' mph</b>'+name+(report.event?' peak':'')+' · from '+source+' '+report.d+'°'+(report.g==null?'':' · gust '+mph(report.g))
    el('conditions').textContent=el('weather').textContent
    el('title').classList.toggle('peak-report',!!report.event)
    el('compare').textContent=report.event?'◆ Recorded peak · '+time(report.t)+' PST':'◆ '+(highest.row.pk?'Peak wind ':'Max gust ')+mph(highest.speed)+' mph · '+time(highest.t)
    dirty=true
  }
  const windSource=el('wind-source').querySelector('select')
  for(const [id,place] of [['KSFO','SFO airport'],['9414311','Pier 1, downtown waterfront'],['9414290','San Francisco shore'],['9414750','Alameda']])
    windSource.add(new Option(place,id))
  windSource.value=current.meta.id
  windSource.onchange=()=>{
    endTour()
    switchTo(stations.find(station=>station.meta.id===windSource.value),report.t)
  }
  el('compare').onclick=()=>el('peaks').firstElementChild.click()
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.5)
    canvas.width=Math.round(canvas.clientWidth*ratio)
    canvas.height=Math.round(canvas.clientHeight*ratio)
    dirty=true
  }
  let frame
  function render(t){
    if(el('theater').hidden)return
    frame=requestAnimationFrame(render)
    const dt=Math.min(.1,(t-last)/1000)
    if(dt<.025&&!dirty)return
    last=t
    if(tour&&guidedFrame){
      const {hour,until,started,duration}=guidedFrame
      dayHour=hour+(until-hour)*clamp((t-started)/duration,0,1)
      if(el('place').textContent!==dayFlightPlace(dayHour))label()
    }else if(playing){
      u=Math.min(1,u+dt/34)
      if(u===1)playing=false
      label()
    }
    if(!dirty&&reduce&&!playing)return
    const f=transition?clamp((t-transition)/900,0,1):1
    const blend=f*f*(3-2*f)
    const dx=previous.s*Math.sin(previous.d*Math.PI/180)*(1-blend)+report.s*Math.sin(report.d*Math.PI/180)*blend
    const dy=previous.s*Math.cos(previous.d*Math.PI/180)*(1-blend)+report.s*Math.cos(report.d*Math.PI/180)*blend
    const speed=Math.hypot(dx,dy),bearing=Math.atan2(dx,dy)*180/Math.PI
    if(!reduce||playing)travel+=speed*dt
    const night=clamp((Math.abs(report.t-720)-285)/95,0,1)
    const destination=dayHour!=null?dayFlightCamera(dayHour,yaw,pitch):
      focus?landmarkCamera(focus,yaw,pitch):flightCamera(u,yaw,pitch)
    const camera=cameraDuringMove(destination,t)
    const overviewScale=focus?.id==='overview'?Math.min(1,canvas.clientWidth/canvas.clientHeight*.84):1
    const focal=zoom*overviewScale
    const interpolation=move?clamp((t-move.start)/2700,0,1):1
    const lens=move?move.zoom+(focal-move.zoom)*interpolation:focal
    const reference=dayHour!=null?clamp((4-dayHour)/1.3,0,1):focus?0:clamp((.52-u)/.13,0,1)
    scene.render(camera,travel,speed,night,bearing,reference,lens)
    placeLandmarks(camera,lens)
    lastView=camera
    lastZoom=lens
    dirty=false
  }
  window.addEventListener('daystop',event=>{
    if(tour&&event.detail)dayHour=24
    if(tour){tour=playing=false;label()}
    transition=0
    dirty=true
  })
  function endTour(){
    if(tour){tour=playing=false;stop();label()}
  }
  el('tour').onclick=()=>{
    if(tour){endTour();return}
    stop()
    focus=move=null
    dayHour=0
    tour=playing=true
    pitch=yaw=0
    zoom=1
    playGuidedDay()
    label()
  }
  function showFlight(opening){
    theater.hidden=!opening
    document.body.classList.toggle('flying',opening)
    viewButton.textContent=opening?'Bay map':'3D map'
    cancelAnimationFrame(frame)
    if(opening){
      resize()
      weather()
      label()
      frame=requestAnimationFrame(render)
    }else{
      playing=false
      fit()
      chart()
    }
  }
  function toggle(){
    endTour()
    stop()
    showFlight(theater.hidden)
  }
  function seek(t){
    endTour()
    focus=move=dayHour=null
    u=clamp(t,0,1)
    playing=false
    pitch=yaw=0
    zoom=1
    label()
  }
  slider.oninput=()=>seek(slider.value/1000)
  button.onclick=()=>{
    if(tour){endTour();return}
    if(u===1||dayHour!=null)seek(0)
    playing=!playing
    label()
  }
  function resetView(){pitch=yaw=0;zoom=1;adjustZoom(1)}
  el('look').onclick=resetView
  document.querySelectorAll('[data-u]').forEach(b=>b.onclick=()=>seek(Number(b.dataset.u)/1000))
  canvas.onwheel=e=>{
    e.preventDefault()
    const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1)
    adjustZoom(Math.exp(-pixels*.002))
  }
  canvas.onkeydown=e=>{
    switch(e.key){
      case 'ArrowLeft': yaw-=.09;break
      case 'ArrowRight': yaw+=.09;break
      case 'ArrowUp': pitch-=.07;break
      case 'ArrowDown': pitch+=.07;break
      case '+': case '=': adjustZoom(1.4);break
      case '-': adjustZoom(1/1.4);break
      case 'Home': resetView();break
      default:return
    }
    e.preventDefault()
    dirty=true
  }
  const fingers=new Map()
  function gap(){
    const [a,b]=fingers.values()
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
  }
  canvas.onpointerdown=e=>{
    fingers.set(e.pointerId,e)
    drag={x:e.clientX,y:e.clientY,yaw,pitch}
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag||!fingers.has(e.pointerId))return
    const distance=fingers.size===2?gap():0
    fingers.set(e.pointerId,e)
    if(distance){
      adjustZoom(gap()/distance)
      return
    }
    yaw=drag.yaw+(drag.x-e.clientX)*.005
    pitch=drag.pitch+(drag.y-e.clientY)*.004
    dirty=true
  }
  canvas.onlostpointercapture=e=>{
    fingers.delete(e.pointerId)
    const first=fingers.values().next().value
    drag=first?{x:first.clientX,y:first.clientY,yaw,pitch}:null
  }
  window.addEventListener('observation',weather)
  window.addEventListener('resize',resize)
  el('about').addEventListener('click',()=>{endTour();playing=false;label()})
  viewButton.onclick=toggle
  function openLinkedView(){
    const state=readView()
    const station=stations.find(s=>s.meta.id===state.get('station'))||current
    const minute=state.has('t')?Number(state.get('t')):NaN
    if(minute>=0&&minute<=1440)switchTo(station,minute)
    else if(station!==current)switchTo(station)
    const view=state.get('view')
    if(!view)return
    if(view==='bay'){if(!theater.hidden)toggle();return}
    if(theater.hidden)toggle()
    const linked=landmarks.find(({landmark})=>landmark.id===view)
    const position=state.has('at')?Number(state.get('at')):NaN
    if(linked)linked.shortcut.click()
    else if(view==='route'&&position>=0&&position<=1000)seek(position/1000)
    else if(view==='day'&&position>=0&&position<=24){seek(u);dayHour=position;label()}
  }
  el('share').onclick=()=>{
    const state={station:current.meta.id,t:report.t}
    if(theater.hidden)state.view='bay'
    else if(focus)state.view=focus.id
    else if(dayHour!=null){state.view='day';state.at=dayHour.toFixed(2)}
    else{state.view='route';state.at=Math.round(u*1000)}
    endTour()
    stop()
    shareView(el('share'),state,'Windline · San Francisco storm replay')
  }
  base.decode().then(()=>{
    scene=createScene(gl,base)
    showFlight(true)
    loading.hidden=true
    theater.setAttribute('aria-busy','false')
    viewButton.disabled=false
    openLinkedView()
    window.addEventListener('hashchange',openLinkedView)
    el('share').disabled=false
  }).catch(error=>{
    console.error(error)
    fallBackToBayMap()
  })
})()
