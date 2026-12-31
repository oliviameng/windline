function createScene(gl,atlas=null) {
  function program(vertex, fragment) {
    const result=gl.createProgram()
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type)
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source)
      gl.compileShader(shader)
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(result,shader)
    }
    gl.linkProgram(result)
    if(!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result))
    return result
  }
  const cameraCode=`
    uniform vec3 eye, right, up, forward;
    uniform vec2 lens;
    vec4 project(vec3 p){
      vec3 delta=p-eye;
      float z=dot(delta,forward);
      return vec4(vec2(dot(delta,right),dot(delta,up))*lens,z*1.000065-1.0,z);
    }
  `
  const sky=program(`
    out vec2 screen;
    void main(){
      screen=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(screen,.99999,1.);
    }`,`
    in vec2 screen;
    uniform vec3 forward, up;
    uniform float night, focalLength;
    float noise(vec2 v){
      vec2 i=floor(v), f=fract(v);
      f=f*f*(3.-2.*f);
      vec4 k=fract(sin(dot(i,vec2(43.3,71.6))+vec4(0.,43.3,71.6,114.9))*4375.3);
      return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
    }
    out vec4 color;
    void main(){
      float altitude=forward.z+up.z*screen.y/focalLength;
      float blend=smoothstep(0.,.34,altitude);
      vec3 c=mix(vec3(.54,.63,.68),vec3(.11,.19,.26),blend);
      c+=vec3(.24,.17,.09)*smoothstep(.15,1.,screen.x)*(1.-blend)*smoothstep(0.,.135,altitude);
      vec2 q=vec2(screen.x*3.,altitude*24.);
      float clouds=.6*noise(q)+.3*noise(q*2.5)+.1*noise(q*6.);
      c=mix(c,mix(vec3(.27,.39,.49),vec3(.018,.043,.083),blend),night);
      c+=smoothstep(.0,.21,altitude)*(.49-clouds)*.16;
      c+=vec3(.3,.13,.053)*night*exp(-abs(altitude)*15.);
      color=vec4(c,1.);
    }`)
  const city=program(cameraCode+`
    layout(location=0) in vec3 pos;
    layout(location=1) in vec4 surface;
    uniform bool shadows;
    out vec4 mat;
    out vec3 world,uvz;
    void main(){
      world=pos;
      mat=surface;
      vec3 sun=vec3((pos.xy-pos.z*vec2(1.02,-.81))/760.,.8-pos.z/180.);
      uvz=.5+.5*sun;
      gl_Position=shadows?vec4(sun,1.):project(pos);
    }`,`
    in vec4 mat;
    in vec3 world,uvz;
    uniform sampler2D roads,atlas;
    uniform float night,travel;
    uniform bool wide;
    uniform highp sampler2DShadow depthMap;
    uniform bool shadows;
    uniform vec3 eye;
    out vec4 color;
    void main(){
      if (shadows){ color=vec4(1);return; }
      float lit=texture(depthMap,uvz-vec3(0,0,.0018));
      if(wide && max(abs(world.x),abs(world.y))>435.) lit=.72;
      float h=world.z;
      vec3 c;
      if(mat.w< -1.5){
        vec2 uv=(vec2(2389.26,907.25)+world.xy/7.55)/vec2(5120.,4096.);
        vec3 land=texture(atlas,uv).rgb;
        float sea=1.-smoothstep(.058,.138,land.r);
        vec2 bayPos=world.xy-vec2(1104.,999.);
        float axis=dot(bayPos,vec2(.647,-.762));
        float crossTrack=abs(dot(bayPos,vec2(.762,.647)));
        sea=max(sea,smoothstep(230.,320.,axis)*(1.-smoothstep(2880.,3050.,axis))*(1.-smoothstep(45.,110.,crossTrack)));
        float wave=sin(world.y*.75+3.*sin(world.x*.28+world.y*.57+travel*.05)+sin(world.x*.433-world.y*.32));
        float sparkle=pow(max(0.,wave),5.)*max(0.,sin(world.x*.054+world.y*.79));
        vec3 water=mix(vec3(.11,.23,.29),vec3(.024,.089,.131),night);
        water+=vec3(.14,.21,.24)*sparkle*(1.-smoothstep(150.,1700.,distance(eye,world)));
        water+=.014*sin(world.y*.24+3.*sin(world.x*.032+world.y*.21)+travel*.03);
        water+=.025*wave+.029*max(0.,sin(world.y*.07)*cos(world.x*.13));
        c=mix(land*(1.35-night*.56),water,sea);
      } else if(mat.w>=8. && mat.w<=11.) {
        c=vec3(.69,.78,.82)*(.78+mat.z*.34)*(1.-.33*night);
        if(mat.w==9.)c=vec3(.07,.103,.14)+vec3(.7,.6,.4)*step(.95,fract(mat.x/4.8))*step(.55,fract(mat.y/12.));
        if(mat.w==10.)c=vec3(1.8,1.1,.53);
        if(mat.w==11.)c*=.58;
      } else if(mat.w<-.5) {
        c=texture(roads,world.xy/1024.+.5).rgb*(.57+.6*lit);
        c*=1.-night*.34;
        float reflection=sin(world.x*.68+sin(world.y*17.+world.x*4.)*.4);
        c+=night*vec3(.038,.064,.089)*smoothstep(.55,1.,reflection);
      } else if(mat.w<.5) {
        vec2 tile=fract(world.xy/6.);
        float grain=step(.035,min(tile.x,tile.y));
        float panel=step(.15,tile.x)*step(.3,tile.y)*step(.54,tile.x)*step(tile.y,.67);
        c=vec3(.30,.35,.38)*(.91+.09*grain-.14*panel)+vec3(.32,.265,.20)*lit;
      } else {
        float sunlight=max(0.,mat.z)*lit;
        float tone=.24+.13*mat.z+.095*smoothstep(0.,85.,h);
        vec3 stone=vec3(.86,.97,1.08)*tone+vec3(.52,.43,.32)*sunlight;
        vec2 uv=vec2(mat.x,mat.y/3.8);
        if(mat.w==4.) {
          uv.x*=1.8;
          stone+=.31;
        }
        vec2 f=fract(uv);
        vec2 aa=max(fwidth(uv),vec2(.002));
        vec2 edge=abs(f-.5);
        vec2 halfSize=mat.w==1.?vec2(.44,.38):vec2(.33,.32);
        if(mat.w==3.) halfSize=vec2(.47,.44);
        if(mat.w==4.) halfSize=vec2(.34,.18);
        vec2 coverage=1.-smoothstep(halfSize-aa*.5,halfSize+aa*.5,edge);
        float window=coverage.x*coverage.y;
        vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
        vec3 reflected=reflect(normalize(world-eye),normal);
        float room=fract(sin(dot(floor(uv),vec2(31.4,15.6))+dot(floor(world.xy/30.),vec2(5.3,2.2)))*533.4);
        vec3 glass=vec3(.064,.11,.15)+vec3(.13,.14,.16)*smoothstep(0.,105.,h)+room*.045+sunlight*.13;
        if(mat.w==5. || (mat.w==4. && h>200.)) window=0.;
        float trim=1.-smoothstep(.009,.009+aa.x,abs(f.x-.5));
        float blinds=1.-.22*step(.55,fract(uv.y*18.))*(1.-smoothstep(.008,.05,aa.y));
        float glint=smoothstep(-.18,.4,reflected.z);
        glass+=vec3(.07,.14,.19)*glint*(1.-night*.4);
        glass+=vec3(.98,.60,.29)*smoothstep(.73,.89,room)*night*blinds;
        glass=mix(glass,vec3(.09,.115,.14),trim*(1.-smoothstep(.01,.1,aa.x)));
        stone*=.85+.15*smoothstep(.035,.068,f.y);
        glass+=vec3(.09,.16,.22)*smoothstep(.1,.8,h/130.);
        stone*=1.-.56*night;
        c=mix(stone,glass,window);
        if(mat.w>5. && mat.w<8.) c=stone*(mat.w==6.?1.23:.55);
        if(mat.w==12.) c=mix(stone*vec3(1.33,1.21,.99),glass,.75*window);
        if(mat.w==13.) c=vec3(1.,.91,.72)*(.55+.45*mat.z);
        if(mat.w==14.) c=vec3(.10,.11,.13);
        c*=.66+.34*smoothstep(0.,32.,h);
      }
      float fog=smoothstep(275.,820.,distance(eye,world));
      vec3 haze=vec3(.54,.63,.68);
      if(wide){
        float d=distance(eye,world);
        float closeUp=1.-smoothstep(420.,990.,max(abs(eye.x),abs(eye.y)));
        c=mix(c,c*vec3(.54,.73,.91)+vec3(.012,.036,.056),closeUp*.86);
        haze=mix(haze,vec3(.35,.414,.48),night);
        haze=mix(haze,vec3(.1,.23,.33),closeUp*.75);
        c=mix(c,haze,1.-exp(-d*.00031));
      } else c=mix(c,haze,max(fog*.96,smoothstep(418.,458.,max(abs(world.x),abs(world.y)))));
      color=vec4(c,1.);
    }`)
  const wind=program(cameraCode+`
    layout(location=0) in vec4 ends;
    layout(location=1) in vec4 flow;
    uniform vec2 pixels;
    uniform float travel, inflow;
    out vec3 tint;
    out float side,alpha;
    void main(){
      vec4 a=project(vec3(ends.xy,10.)), b=project(vec3(ends.zw,10.));
      float t=float(gl_VertexID/2);
      side=float(gl_VertexID%2)*2.-1.;
      vec4 p=mix(a,b,t);
      vec2 delta=(b.xy/max(.1,b.w)-a.xy/max(.1,a.w))*pixels;
      vec2 normal=vec2(-delta.y,delta.x)/max(.001,length(delta));
      float pulse=fract(flow.x-travel/flow.y);
      float head=pow(pulse,5.);
      float strength=smoothstep(0.,18.,inflow*flow.z);
      float size=clamp(395./max(1.,p.w),1.65,5.)*(.62+.95*strength);
      p.xy+=side*normal*size*p.w/pixels;
      gl_Position=p;
      vec3 cold=mix(vec3(.075,.42,.62),vec3(.08,.98,1.),strength);
      tint=mix(cold,vec3(1.,.48,.12),smoothstep(14.,23.,inflow*flow.z))+head*.32;
      float grazing=clamp(abs(eye.z-10.)/max(p.w,1.)*8.,.13,1.);
      alpha=grazing*(.14+.86*head)*(.46+.54*strength)*flow.w*(1.-smoothstep(380.,650.,p.w));
    }`,`
    in vec3 tint;
    in float side,alpha;
    out vec4 color;
    void main(){color=vec4(tint,alpha*(1.-abs(side)*.72));}
  `)
  // A uniform vector reference around the camera, separate from district paths.
  const air=program(cameraCode+`
    uniform float travel,inflow,fade;
    uniform vec2 direction,pixels;
    out vec4 ink;
    float hash(float n){
      uint v=uint(n)*747796405u+2891336453u;
      uint bits=((v>>((v>>28u)+4u))^v)*277803737u;
      return float((bits>>22u)^bits)/4294967296.;
    }
    void main(){
      float id=float(gl_InstanceID);
      float span=id<1300.?210.:900.;
      vec3 seed=vec3(hash(id+1.),hash(id+3131.),hash(id+6771.));
      vec3 offset=mod(seed*span+vec3(direction*travel,0.)-eye+span*.5,span)-span*.5;
      float strength=clamp(inflow/23.,0.,1.);
      float f=float(gl_VertexID/2);
      vec3 tail=eye+offset;
      vec4 a=project(tail),b=project(tail+vec3(direction,0.)*inflow*(.46+span*.0012));
      vec4 p=mix(a,b,f);
      vec2 stepPx=(b.xy/max(b.w,.1)-a.xy/max(a.w,.1))*pixels;
      vec2 side=vec2(-stepPx.y,stepPx.x)/max(.001,length(stepPx));
      p.xy+=side*(float(gl_VertexID%2)*2.-1.)*(1.+strength*2.)*p.w/pixels;
      gl_Position=p;
      float opacity=(1.-smoothstep(.28,.49,length(offset)/span))*smoothstep(4.,22.,a.w);
      ink=vec4(mix(vec3(.24,.94,1.),vec3(1.,.61,.24),smoothstep(17.,27.,inflow)),fade*opacity*(.25+strength*.75)*f);
    }`,`
    in vec4 ink;
    out vec4 color;
    void main(){color=ink;}`)
  function geometry(stride,fields,divisor) {
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    let offset=0
    fields.forEach((n,i)=>{
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride*4,offset*4)
      gl.vertexAttribDivisor(i,divisor)
      offset+=n
    })
    return {vao,buffer}
  }
  const relief=atlas?createRelief(gl,program,geometry,cameraCode):null
  const buildings=geometry(7,[3,4],0)
  const vertices=cityMesh(!!atlas)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  const trails=geometry(8,[4,4],1)
  let count=0
  function setWind(bearing) {
    const tracks=paths(bearing)
    const data=new Float32Array(tracks.length*18*8)
    let index=0
    for(const {points,phase,elapsed} of tracks){
      for(let i=3;i<points.length;i+=3) {
        const [x,y]=points[i-3], [a,b,speed,time]=points[i]
        data.set([x,y,a,b,phase+time/elapsed,elapsed,speed,Math.min(1,i/6,(points.length-i)/6)],index)
        index+=8
      }
    }
    count=index/8
    gl.bindBuffer(gl.ARRAY_BUFFER,trails.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,index),gl.DYNAMIC_DRAW)
  }
  const uniform=(p,key)=>gl.getUniformLocation(p,key)
  gl.enable(gl.DEPTH_TEST)
  gl.useProgram(city)
  gl.bindVertexArray(buildings.vao)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,streetTexture())
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(uniform(city,'depthMap'),1)
  gl.activeTexture(gl.TEXTURE1)
  const shadow=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,shadow)
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,2048,2048)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shadow,0)
  gl.bindTexture(gl.TEXTURE_2D,null)
  gl.drawBuffers([gl.NONE])
  gl.viewport(0,0,2048,2048)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.uniform1i(uniform(city,'shadows'),1)
  gl.drawArrays(gl.TRIANGLES,0,vertices.length/7)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.bindTexture(gl.TEXTURE_2D,shadow)
  gl.uniform1i(uniform(city,'shadows'),0)
  if(atlas){
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    const tile=document.createElement('canvas')
    tile.width=4096
    tile.height=3276
    tile.getContext('2d').drawImage(atlas,0,0,tile.width,tile.height)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,tile)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform1i(uniform(city,'atlas'),2)
    gl.uniform1i(uniform(city,'wide'),1)
  }
  function render(camera,travel,inflow,night=0,bearing=0,reference=0,zoom=1,viewport=null) {
    const [x,y,w,h]=viewport||[0,0,gl.canvas.width,gl.canvas.height]
    gl.viewport(x,y,w,h)
    if(viewport){
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(x,y,w,h)
    }
    gl.clearColor(.45,.55,.60,1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.useProgram(sky)
    gl.uniform1f(uniform(sky,'night'),night)
    gl.uniform1f(uniform(sky,'focalLength'),1.55*zoom)
    gl.bindVertexArray(null)
    gl.uniform3fv(uniform(sky,'up'),camera.up)
    gl.uniform3fv(uniform(sky,'forward'),camera.forward)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const layers=[city]
    if(relief && camera.eye[0]<1600)layers.push(relief.shader)
    if(!relief||count)layers.push(wind)
    if(reference>0)layers.push(air)
    for(const shader of layers){
      gl.useProgram(shader)
      for(const key of ['eye','right','up','forward']) gl.uniform3fv(uniform(shader,key),camera[key])
      gl.uniform2f(uniform(shader,'lens'),1.55*zoom*h/w,1.55*zoom)
      if(shader===relief?.shader){
        relief.draw(inflow,bearing,travel)
      }else if(shader===city) {
        gl.uniform1f(uniform(city,'night'),night)
        gl.uniform1f(uniform(city,'travel'),travel)
        gl.bindVertexArray(buildings.vao)
        gl.drawArrays(gl.TRIANGLES,0,vertices.length/7)
      } else {
        if(shader===air){
          gl.bindVertexArray(null)
          gl.uniform1f(uniform(air,'fade'),reference)
          gl.uniform2f(uniform(air,'direction'),-Math.sin(bearing*Math.PI/180),Math.cos(bearing*Math.PI/180))
        }else gl.bindVertexArray(trails.vao)
        gl.uniform2f(uniform(shader,'pixels'),w,h)
        gl.uniform1f(uniform(shader,'travel'),travel)
        gl.uniform1f(uniform(shader,'inflow'),inflow)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE)
        gl.depthMask(false)
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,shader===air?4000:count)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
      }
    }
    if(viewport)gl.disable(gl.SCISSOR_TEST)
  }
  return {setWind,render,hotspots:relief?.hotspots}
}
