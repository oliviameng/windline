;(()=>{
  const get=id=>document.getElementById(id)
  const canvas=get('comparison'),views=get('views'),slider=get('hour')
  const play=get('play'),hold=get('hold'),status=get('status')
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
  if(!gl){status.textContent='This comparison requires WebGL 2.';return}

  const pairs=pierAirportPairs(stations)
  const period=1200
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  let scene,mode=null,start=0,hour=17,route=.78,frame=null
  const travel=[0,0],details=[get('pier-detail'),get('sfo-detail')]
  const pst=minute=>{
    const h=Math.floor(minute/60)
    return (h%12||12)+':'+String(minute%60).padStart(2,'0')+(h<12?' AM':' PM')
  }
  const direction=degrees=>['N','NE','E','SE','S','SW','W','NW'][Math.round(degrees/45)%8]

  function showHour(index){
    hour=index
    slider.value=index
    const {pier,sfo}=pairs[index]
    get('hour-label').textContent=pst(sfo.t)+' PST'
    slider.setAttribute('aria-valuetext',pst(sfo.t)+' Pacific time')
    for(const [i,row] of [pier,sfo].entries()){
      details[i].replaceChildren()
      if(!row){
        details[i].textContent='No reading within six minutes'
        continue
      }
      const speed=document.createElement('strong')
      speed.textContent=Math.round(row.s/.44704)+' mph'
      details[i].append(speed,' · From '+direction(row.d)+' '+row.d+'° · '+pst(row.t)+' PST')
    }
  }

  function draw(delta=0){
    const w=canvas.width,h=canvas.height
    const stacked=matchMedia('(max-width:720px)').matches
    const rectangles=stacked?[[0,h/2,w,h/2],[0,0,w,h/2]]:[[0,0,w/2,h],[w/2,0,w/2,h]]
    const {pier,sfo}=pairs[hour]
    const camera=dayFlightCamera(6.65+2.15*route)
    // A shared light level makes speed and bearing the only visual change.
    const night=clamp((Math.abs(sfo.t-720)-285)/95,0,1)
    for(const [i,row] of [pier,sfo].entries()){
      if(!row){
        gl.enable(gl.SCISSOR_TEST)
        gl.scissor(...rectangles[i])
        gl.clearColor(.07,.15,.19,1)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.disable(gl.SCISSOR_TEST)
        continue
      }
      travel[i]+=row.s*delta
      scene.render(camera,travel[i],row.s,night,row.d,0,1,rectangles[i])
    }
  }

  function stop(){
    mode=null
    cancelAnimationFrame(frame)
    play.textContent='▶ Fly the day'
    hold.textContent='Fly this hour'
  }

  function begin(next){
    if(mode===next){stop();return}
    stop()
    mode=next
    play.textContent=mode==='day'?'Ⅱ Pause day':'▶ Fly the day'
    hold.textContent=mode==='hour'?'Ⅱ Pause flight':'Fly this hour'
    start=performance.now()
    let last=start
    const length=mode==='day'?pairs.length*period:6500
    function advance(now){
      if(now-last<32){frame=requestAnimationFrame(advance);return}
      const elapsed=clamp(now-start,0,length)
      route=reduce?.78:elapsed/length
      if(mode==='day'){
        const index=Math.min(pairs.length-1,Math.floor(elapsed/period))
        if(index!==hour)showHour(index)
      }
      draw(reduce?0:Math.min(.1,(now-last)/1000))
      last=now
      if(elapsed===length)stop()
      else frame=requestAnimationFrame(advance)
    }
    if(next==='day')showHour(0)
    frame=requestAnimationFrame(advance)
  }

  function resize(){
    const scale=Math.min(1.25,devicePixelRatio)
    canvas.width=2*Math.max(1,Math.round(views.clientWidth*scale/2))
    canvas.height=2*Math.max(1,Math.round(views.clientHeight*scale/2))
    if(scene)draw()
  }
  new ResizeObserver(resize).observe(views)
  play.onclick=()=>begin('day')
  hold.onclick=()=>begin('hour')
  slider.oninput=()=>{stop();showHour(Number(slider.value));draw()}

  function linkedHour(){
    const state=readView(),value=state.has('hour')?Number(state.get('hour')):NaN
    return Number.isInteger(value)&&value>=0&&value<pairs.length?value:hour
  }
  get('share').onclick=()=>{stop();shareView(get('share'),{hour},'Windline station comparison')}

  const atlas=new Image()
  atlas.src='bay.webp'
  atlas.decode().then(()=>{
    scene=createScene(gl,atlas)
    resize()
    showHour(linkedHour())
    draw()
    play.disabled=hold.disabled=slider.disabled=get('share').disabled=false
    window.addEventListener('hashchange',()=>{stop();showHour(linkedHour());draw()})
    status.textContent=''
  }).catch(error=>{
    console.error(error)
    status.textContent='The 3D comparison could not load.'
  })
})()
