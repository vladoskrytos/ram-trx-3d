import * as T from './three.module.min.js'
const $=s=>document.querySelector(s),clamp=T.MathUtils.clamp
async function unpack(url){
 const res=await fetch(url)
 if(!res.ok)throw Error(res.status)
 return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}
export async function start(reduce){
 const assets=Promise.all([unpack('./trx.bin'),unpack('./ao.bin')])
 const host=$('#stage'),scene=new T.Scene(),cam=new T.PerspectiveCamera(25,1,.25,110)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.95
 renderer.autoClear=false;host.append(renderer.domElement)
 const rig=new T.Group(),truck=new T.Group();rig.add(truck);scene.add(rig)
 const env=new T.Scene()
 env.background=new T.Color(0x282834)
 function panel(x,y,z,w,h,c,p,rot=0){
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(p),side:T.DoubleSide}))
  plane.position.set(x,y,z);plane.lookAt(0,0,0);plane.rotateZ(rot);env.add(plane)
 }
 panel(-4,5,0,2,11,0xeef6ff,5,.2);panel(4,4,0,1.3,10,0xffffff,3,-.22)
 panel(0,4,-6,10,.75,0xfff4da,4);panel(0,1,6,14,2.6,0xffac54,6)
 panel(6,1,0,12,1.1,0xffd6a0,1.7);panel(-6,1,0,14,1.4,0xffbf85,1.5)
 panel(-2,1.8,-5,5,.32,0xffffff,3)
 panel(0,-5,0,20,20,0x231d18,1)
 const pm=new T.PMREMGenerator(renderer)
 scene.environment=pm.fromScene(env,.035).texture;pm.dispose()
 scene.add(new T.HemisphereLight(0xe4eeff,0x51423b,.55))
 function sun(x,y,z,color,p){const light=new T.DirectionalLight(color,p);light.position.set(x,y,z);scene.add(light)}
 sun(-4,6,2,0xfff8ee,1.5);sun(4,3,-5,0xffc279,2.9);sun(3,3,4,0xe7f1ff,.55)
 const [bytes,occlusion]=await assets
 let offset=0,aoOff=0
 function take(Type,n){let len=n*Type.BYTES_PER_ELEMENT;let arr=new Type(bytes.slice(offset,offset+len));offset+=len;return arr}
 const paint=new T.MeshPhysicalMaterial({color:0x24262a,roughness:.22,metalness:.65,clearcoat:.76,clearcoatRoughness:.09,side:T.DoubleSide})
 const steel=[0x47494e,.81,.27],trim=[0x131417,.32,.4],tire=[0x17181b,.04,.81],chrome=[0x80848b,.9,.21],red=[0x880407,.35,.23],amber=[0xe96108,.4,.28],lamp=[0xe3ebff,.42,.17]
 const mats={1:steel,2:[0x191a1c,.28,.53],3:steel,4:tire,5:chrome,6:red,7:trim,10:chrome,12:steel,14:trim,15:steel,16:[0x070b11,.44,.1],17:lamp,18:trim,19:amber,20:lamp,21:trim,22:amber,24:chrome,26:lamp,27:amber,28:amber,31:steel,32:lamp,33:lamp,35:steel}
 const lights=[]
 while(offset<bytes.byteLength){
  const [id,num,count]=take(Uint32Array,3),g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(take(Int16Array,num*3),x=>x/10000),3))
  g.setAttribute('normal',new T.BufferAttribute(take(Int8Array,num*3),3,true))
  const ao=new Uint8Array(occlusion,aoOff,num);aoOff+=num
  g.setAttribute('shade',new T.BufferAttribute(ao,1,true))
  g.setIndex(new T.BufferAttribute(take(Uint32Array,count),1))
  const [color,metalness,roughness]=mats[id]||trim
  const mat=id===8?paint:new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float shade; varying float vShade;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvShade=shade;')
   shader.fragmentShader='varying float vShade;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight*=mix(0.11,1.0,vShade*vShade);\n#include <opaque_fragment>')
  }
  if(mats[id]===lamp||mats[id]===amber){mat.emissive.set(color);lights.push([mat,id===20?5:1.8])}
  if(id===6)mat.color.set(0x540706)
  if(id===16){mat.transparent=true;mat.opacity=.7;mat.envMapIntensity=.27;mat.depthWrite=false}
  if([2,4,7,15,31,1].includes(id))mat.envMapIntensity=.32
  if(id===8){mat.polygonOffset=true;mat.polygonOffsetFactor=-1;mat.polygonOffsetUnits=-2}
  truck.add(new T.Mesh(g,mat))
 }
 const flares=[];const leds=new T.Group();truck.add(leds)
 function strip(points,r,color){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const mesh=new T.Mesh(new T.TubeGeometry(path,22,r,6,false),new T.MeshBasicMaterial({color,toneMapped:false}))
  leds.add(mesh)
 }
 function gradient(stops){
  const tex=document.createElement('canvas');tex.width=tex.height=256
  const ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(128,128,0,128,128,128)
  for(const [pos,c] of stops)grad.addColorStop(pos,c)
  ctx.fillStyle=grad;ctx.fillRect(0,0,256,256)
  return new T.CanvasTexture(tex)
 }
 const glow=gradient([[0,'#fff'],[.15,'#ffffff99'],[.4,'#ffffff33'],[1,'#fff0']])
 function flare(x,y,z,w,h,color,opacity){
  let sp=new T.Sprite(new T.SpriteMaterial({map:glow,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}))
  flares.push({sp,x,opacity});sp.position.set(x,y,z);sp.scale.set(w,h,1);leds.add(sp)
 }
 for(const sign of [-1,1]){
  const line=(pts,r,c)=>strip(pts.map(([x,y,z])=>[x*sign,y,z]),r,c)
  line([[.646,.107,-2.746],[.73,.115,-2.691],[.8,.118,-2.645],[.88,.116,-2.58],[.94,.105,-2.503]],.012,0xf4faff)
  line([[.684,-.083,-2.721],[.758,-.082,-2.672],[.84,-.081,-2.616],[.88,-.069,-2.57],[.90,-.046,-2.547]],.009,0xe2efff)
  line([[.923,.086,-2.51],[.966,.072,-2.43],[.984,.06,-2.383]],.009,0xff8737)
  line([[.753,-.264,-2.662],[.819,-.263,-2.609],[.893,-.263,-2.539]],.009,0xf7fbff)
  line([[.807,.205,2.817],[.862,.205,2.802],[.918,.190,2.791],[.926,.108,2.778],[.924,-.074,2.779],[.899,-.105,2.792],[.812,-.105,2.817]],.013,0xff2420)
  line([[.817,.170,2.815],[.870,.17,2.803],[.896,.154,2.797]],.007,0xff5643)
  flare(.797*sign,.028,-2.66,.54,.24,0xb5d6ff,.53)
  flare(.798*sign,.018,-2.651,.145,.115,0xffffff,1)
  flare(.86*sign,.111,-2.618,.57,.045,0xc6eaff,.38)
 }
 const shadow=gradient([[0,'#000'],[.48,'#000f'],[.76,'#0008'],[1,'#0000']])
 const shade=new T.Group();rig.add(shade)
 function contact(x,z,w,h){const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:shadow,transparent:true,opacity:.86,depthWrite:false}));plane.rotation.x=-Math.PI/2;plane.position.set(x,-1.092,z);shade.add(plane)}
 contact(0,0,3.6,7.5);contact(0,0,2.95,6.3);for(let x of [-1,1])for(let z of [-1.95,1.66])contact(x,z,1.18,1.72)
 const mirror=new T.WebGLRenderTarget(512,256,{depthBuffer:true})
 const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const floor=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{reflection:{value:mirror.texture},pixel:{value:new T.Vector2()}},
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`varying vec2 st;uniform sampler2D reflection;uniform vec2 pixel;
 void main(){
 vec2 d=pixel*(.4+smoothstep(.0,.35,.39-st.y)*2.65);
 vec4 c=texture2D(reflection,st)*.28;
 for(int i=0;i<8;i++){float a=float(i)*.785398;c+=.09*texture2D(reflection,st+vec2(cos(a),sin(a))*d);}
 if(c.a<.001)discard;
 gl_FragColor=vec4(c.rgb/c.a,c.a*mix(.62,.84,step(pixel.x,pixel.y))*smoothstep(.005,.32,st.y));
 #include <colorspace_fragment>
 }`})
 quadScene.add(new T.Mesh(new T.PlaneGeometry(2,2),floor))
 let yaw=0,pitch=0,zoom=1,progress=0,frame=0,enabled=true
 let displayedYaw=0,displayedPitch=0,lastRotationFrame
 const views=[[-.60,.076,11.85,.554,.499],[.075,.13,9.65,.616,.49],[1.46,.095,12.3,.575,.56],[2.94,.165,10.65,.603,.497]]
 function render(now){
  frame=0
  const dt=lastRotationFrame===undefined?1/60:Math.min(.05,(now-lastRotationFrame)/1000)
  displayedYaw=reduce?yaw:T.MathUtils.damp(displayedYaw,yaw,30,dt)
  displayedPitch=reduce?pitch:T.MathUtils.damp(displayedPitch,pitch,30,dt)
  const rotating=Math.abs(yaw-displayedYaw)>.001||Math.abs(pitch-displayedPitch)>.001
  lastRotationFrame=rotating?now:undefined
  if(rotating)draw()
  else{displayedYaw=yaw;displayedPitch=pitch}
  const wide=cam.aspect>1.1,full=document.documentElement.classList.contains('expanded')
  let k=Math.min(2,Math.floor(progress)),u=progress-k
  const [angle,tilt,d,x,y]=views[k].map((n,i)=>T.MathUtils.lerp(n,views[k+1][i],u))
  const elevation=clamp(tilt+displayedPitch,.015,1.12)
  let dist=Math.max(full?10.3:d,(wide?(full?15.3:17):15.6)/cam.aspect)/zoom
  const rotation=angle+displayedYaw
  if(!wide)dist*=.957-.315*Math.abs(Math.cos(rotation))**4
  if(wide&&!full)dist=Math.max(dist,(9.6+2.25*Math.abs(Math.sin(rotation)))/zoom)
  const manual=clamp(Math.abs(displayedYaw)*1.75+Math.abs(displayedPitch)*2,0,1)
  const focusX=T.MathUtils.lerp(x,.525,manual)
  cam.position.set(0,dist*Math.sin(elevation),dist*Math.cos(elevation));cam.lookAt(0,0,0)
  cam.updateProjectionMatrix()
  cam.projectionMatrix.elements[8]=2*(.5-(full?.5:wide?focusX:.5))
  cam.projectionMatrix.elements[9]=2*((full?.49:wide?y:.545)-.5)
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  rig.rotation.y=Math.PI+rotation
  for(const {sp,x,opacity} of flares){const visibility=clamp((Math.cos(rotation)+Math.sign(x)*Math.sin(rotation)*.93-.3)*2.3,0,1);sp.material.opacity=opacity*visibility}
  shade.visible=false;truck.scale.y=-1;truck.position.y=-2.18
  renderer.setRenderTarget(mirror);renderer.clear();renderer.render(scene,cam)
  shade.visible=true;truck.scale.y=1;truck.position.y=0
  renderer.setRenderTarget(null);renderer.clear();renderer.render(quadScene,quadCam);renderer.render(scene,cam)
 }
 function draw(){if(!frame)frame=requestAnimationFrame(render)}
 function resize(){
  const w=host.clientWidth,h=host.clientHeight
  cam.aspect=w/h
  renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.15),2,2450/w));renderer.setSize(w,h,false)
  mirror.setSize(Math.round(w*.68),Math.round(h*.68));floor.uniforms.pixel.value.set(1/mirror.width,1/mirror.height)
  draw()
 }
 function lamps(on){
  enabled=on;leds.visible=on
  for(const [m,v] of lights)m.emissiveIntensity=on?v:0
  $('#lights').setAttribute('aria-pressed',on);draw()
 }
 $('#lights').onclick=()=>lamps(!enabled);lamps(true)
 new ResizeObserver(resize).observe(host);resize()
 addEventListener('viewmode',draw)
 const colors={'Графит':'#24262a','Белый':'#ebe9df','Красный':'#ac1007','Синий':'#16416f','Оранжевый':'#e9570b'}
 for(const [key,value] of Object.entries(colors)){
  const b=document.createElement('button');b.title=key;b.setAttribute('aria-label',key);b.style.setProperty('--color',value);b.setAttribute('aria-pressed',key==='Графит')
  b.onclick=()=>{paint.color.set(value);for(const c of $('#colors').children)c.setAttribute('aria-pressed',c===b);draw()}
  $('#colors').append(b)
 }
 function magnify(n){zoom=clamp(zoom*n,.78,1.95);draw()}
 $('#plus').onclick=()=>magnify(1.17);$('#minus').onclick=()=>magnify(1/1.17)
 $('#reset').onclick=()=>{yaw=pitch=0;zoom=1;draw()}
 let drag
 host.onpointerdown=e=>{if(e.button!==0)return;host.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]}
 host.onlostpointercapture=()=>drag=null
 host.onpointermove=e=>{if(!drag)return;yaw=drag[2]+(e.clientX-drag[0])*6/host.clientWidth;pitch=clamp(drag[3]+(e.clientY-drag[1])*.004,-.16,1);draw()}
 host.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','='].includes(e.key))return;e.preventDefault()
 if(e.key.includes('Arrow')){yaw+=e.key==='ArrowRight'?.16:e.key==='ArrowLeft'?-.16:0;pitch=clamp(pitch+(e.key==='ArrowUp'?.08:e.key==='ArrowDown'?-.08:0),-.16,1);draw()}else magnify(e.key==='-'?1/1.17:1.17)}
 $('#load').remove()
 return {scroll(t){const dt=Math.abs(t-progress);if(dt>0&&!drag){const fade=Math.max(0,1-6*dt);yaw*=fade;pitch*=fade;zoom=1+(zoom-1)*fade}progress=t;draw()}}
}
