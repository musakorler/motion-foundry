// Two illustrative architectural models. Y is up. Dimensions are in local
// model units and are never presented as a project survey or simulation.
import * as T from 'three'

const tau = 2*Math.PI
const polar = (radius,angle) => [radius*Math.cos(angle),radius*Math.sin(angle)]

// Batch static parts by primitive. Colour and transform are per instance so
// editing the camera, wind or sun never rebuilds a floor, frame or leaf.
function kit(scene){
  const batches = new Map()
  const pose = new T.Object3D()
  function part(shape){
    const parts = []
    batches.set(shape,parts)
    return (color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
      pose.position.set(x,y,z)
      pose.rotation.set(rx,ry,rz)
      pose.scale.set(w,h,d)
      pose.updateMatrix()
      parts.push([pose.matrix.clone(),new T.Color(color)])
    }
  }
  const box = part(new T.BoxGeometry())
  const round = part(new T.CylinderGeometry(.5,.5,1,16))
  const leaf = part(new T.IcosahedronGeometry(.5,1))
  function finish(){
    for (const [geometry,parts] of batches){
      if (!parts.length) { geometry.dispose(); continue }
      const mesh = new T.InstancedMesh(geometry,new T.MeshPhongMaterial({
        specular:0x191d1d,shininess:26
      }),parts.length)
      parts.forEach(([matrix,color],i)=>{
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,color)
      })
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
    }
  }
  return {box,round,leaf,finish}
}

function stage(width,daylight){
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-width/2,width/2,.425*width,-.425*width,.1,70)
  function view(angle,elevation,targetY,zoom,pose){
    if (pose) angle += pose.orbit
    camera.position.setFromSphericalCoords(21,Math.PI/2-elevation,angle)
    camera.position.y += targetY
    camera.lookAt(0,targetY,0)
    camera.zoom = pose ? pose.zoom : zoom
    if (pose) {
      // Truck the actual orthographic camera in local axes, after fixing
      // its orientation. Every seek rebuilds its position from scratch.
      camera.translateX(pose.x * width / camera.zoom)
      camera.translateY(-pose.y * width * .85 / camera.zoom)
    }
    camera.updateProjectionMatrix()
  }
  const sun = new T.DirectionalLight(daylight ? 0xffdf99 : 0xfff2da,daylight ? 4.7 : 2.7)
  sun.castShadow = true
  Object.assign(sun.shadow.camera,{left:-5,right:5,top:5,bottom:-5,near:.2,far:38})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.normalBias = .011
  sun.shadow.bias = -.00023
  sun.shadow.radius = 2
  const fill = new T.DirectionalLight(0xd8ecff,daylight ? .62 : 1.12)
  fill.position.set(-3,4,7)
  scene.add(sun,sun.target,fill,new T.HemisphereLight(0xe7efff,0xffe8d6,daylight ? 1.38 : 1.7))
  return {scene,camera,sun,view}
}

export function office(){
  const {scene,camera,sun,view} = stage(9.68,true)
  const {box,round,leaf,finish} = kit(scene)
  const frame = 0x344957, plaster = 0xf6f3e9, wood = 0xb57646
  // Cutaway floor, timber acoustic fins and a six-bay window.
  box(0x75818a,0,-.155,0,6.82,.27,5.35)
  box(plaster,0,-.09,0,6.86,.11,5.38)
  for (let i=0;i<16;i++) for (let j=0;j<13;j++)
    box([0xc5bdaf,0xc6c0b4,0xc9c2b6][(i+2*j)%3],(i-7.5)*.425,-.021,(j-6)*.41,.417,.042,.403)
  box(plaster,-3.3,1.5,0,.2,3,5.33)
  box(0xd7d4ca,-3.31,3.025,0,.24,.05,5.34)
  box(0x938578,-3.17,.07,0,.07,.14,5.33)
  for(let i=0;i<19;i++) box(i%2?wood:0xcb9360,-3.14,1.63,.14+i*.13,.105,2.73,.064)
  box(frame,0,1.51,-2.58,6.72,.055,.13)
  box(frame,0,2.99,-2.58,6.8,.19,.2)
  box(frame,0,.135,-2.58,6.8,.27,.22)
  for(let i=0;i<=6;i++) box(frame,-3.24+1.08*i,1.51,-2.58,.083,2.95,.16)
  box(plaster,.03,3.1,-2.57,6.83,.065,.31)
  // The cut roof casts a real moving shadow. It is invisible to the viewer,
  // while the window panes are visible and transmit the directional light.
  const roof = new T.Mesh(new T.BoxGeometry(6.8,.09,5.22),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  roof.position.set(0,3.12,.12)
  roof.castShadow = true
  // The right wall is also cut away. Keep it in the shadow pass so that
  // low sun cannot leak in through the entire open side of the illustration.
  const wall = new T.Mesh(new T.BoxGeometry(.07,3.15,5.26),roof.material)
  wall.position.set(3.35,1.56,.04)
  wall.castShadow = true
  scene.add(roof,wall)
  const glass = new T.Mesh(new T.PlaneGeometry(6.5,2.77),new T.MeshBasicMaterial({
    color:0xc5e0e6
  }))
  glass.position.set(0,1.61,-2.61)
  scene.add(glass)

  // Matching workstations, low task lights and swivel chairs.
  function desk(x){
    const z = -.26
    box(wood,x,.745,z,1.96,.08,.93)
    box(0xffe5c0,x,.791,z,1.97,.018,.94)
    for(const dx of [-.84,.84]){
      for(const dz of [-.34,.34]) box(frame,x+dx,.36,z+dz,.05,.72,.05)
      box(frame,x+dx,.045,z,.05,.05,.72)
    }
    // Open laptop, keyboard and sketchbook.
    box(0x536579,x,.816,z,.7,.028,.45)
    box(0x1a3442,x,.835,z,.6,.01,.25)
    box(0x17313b,x,1.05,z-.27,.7,.455,.032,-.18)
    box(0x69afbb,x,1.055,z-.249,.65,.395,.012,-.18)
    box(0xeb743e,x+.62,.823,z+.06,.32,.04,.43,0,-.22)
    box(plaster,x+.62,.851,z+.06,.31,.025,.42,0,-.22)
    round(plaster,x-.55,.89,z+.11,.172,.18,.172)
    round(0x593b2d,x-.55,.982,z+.11,.135,.008,.135)
    round(frame,x-.72,1.12,z-.31,.028,.64,.028)
    round(frame,x-.72,.817,z-.31,.25,.034,.25)
    box(frame,x-.55,1.44,z-.31,.37,.041,.05)
    round(0xd3733b,x-.38,1.401,z-.31,.195,.11,.195)
    const chair = 0x17746f
    const front = z+.95
    round(frame,x,.24,front,.07,.38,.07)
    for (let i=0;i<5;i++){
      const a = i*tau/5
      const [dx,dz] = polar(.16,a)
      box(frame,x+dx,.082,front+dz,.35,.044,.048,0,-a)
      round(frame,x+dx*2,.04,front+dz*2,.08,.08,.08)
    }
    box(chair,x,.476,front,.63,.123,.59)
    box(frame,x,.669,front+.278,.088,.49,.04,-.14)
    box(chair,x,.91,front+.3,.65,.46,.1,.13)
  }
  desk(-1.06)
  desk(1.24)
  // Side storage and a broad-leaf plant at the cut edge.
  box(wood,-2.83,.4,-1.15,.68,.8,2.28)
  for(let i=0;i<4;i++){
    box(0xe7d5b8,-2.48,.394,-2+i*.56,.045,.71,.55)
    round(frame,-2.45,.57,-1.84+i*.56,.05,.05,.05)
  }
  for(let i=0;i<4;i++)box([plaster,0x435b64,wood,0xf8ce7e][i],-2.8,.838+i*.082,-.96,.41,.08,.57,0,.15*i)
  const x=-2.46,z=1.8
  round(0xc47046,x,.3,z,.688,.6,.688)
  round(0x653e30,x,.606,z,.637,.024,.637)
  for(let i=0;i<24;i++){
    const a=i*2.4, h=1.09+.42*Math.cos(i*3.26)
    const r=.34-.15*Math.cos(i*3.26)
    const [dx,dz]=polar(r,a)
    const len=Math.hypot(r,h-.54)
    const tilt=Math.atan2(r,h-.54)
    round(0x365448,x+dx*.5,(h+.54)/2,z+dz*.5,.018,len,.018,0,-a,-tilt)
    leaf([0x286b4c,0x659448,0x458663][i%3],x+dx,h,z+dz,.145,.65,.27,0,-a,-tilt-.43)
  }
  finish()
  function seek({sun:angle,progress,strength,entry,view:pose}){
    // The same arc parameter as the flat diagram drives the light and all
    // mullion, desk and foliage shadows. The steeper rays stop near the sill.
    const travel = pose ? 0 : (progress-.5)*strength
    view(.65-.58*travel,.506+.113*travel,1.83,1+.055*travel-.062*(1-entry)*strength,pose)
    sun.position.set(8*(angle-.22),9.8-5*angle,-3.2-10*angle)
  }
  return {scene,camera,seek}
}

// Parallel banks turn around the two façades while a third bank clears the
// roof. Advance a highlight along each fixed tube using its arc-length UV.
// Depth testing hides the far bank even when the camera changes direction.
function streamlines(scene){
  const trails = []
  const pulse = {value:0}, highlight = {value:new T.Color()}
  const smooth = t=>t*t*(3-2*t)
  const clamp = t=>Math.max(0,Math.min(1,t))
  function strand(points,speed,offset,color,radius){
    const curve = new T.CatmullRomCurve3(points)
    const pipe = new T.TubeGeometry(curve,96,radius,6,false)
    const material = new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{pulse,highlight,offset:{value:offset},speed:{value:speed},tint:{value:new T.Color(color)}},
      vertexShader:`
        varying float u;
        void main(){
          u=uv.x;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying float u;
        uniform float pulse,speed,offset;
        uniform vec3 tint,highlight;
        void main(){
          float fade=smoothstep(.0,.09,min(u,1.-u));
          float phase=fract(2.*u-pulse*speed+offset);
          float path=smoothstep(.57,.99,phase);
          float head=smoothstep(.955,.985,phase);
          vec3 rgb=mix(tint,highlight,path);
          gl_FragColor=vec4(mix(rgb,vec3(1.),.86*head),(.39+.61*path)*fade);
          #include <colorspace_fragment>
        }`
    })
    scene.add(new T.Mesh(pipe,material))
    if (radius>.018) trails.push({curve,speed,offset})
  }
  for (let i=0;i<5;i++) for (const side of [-1,1]) for (let j=0;j<3;j++){
    const y=.83+i*1.06, z=.18+j*.411
    const line=[]
    for(let k=0;k<=64;k++){
      const x=10.28*(k/64-.5)
      const wrap=smooth(clamp((4.22-Math.abs(x))/3.08))
      const wake=smooth(clamp((x-1.35)/3.55))
      const wobble=Math.sin(2.7*x+i*.76+j*.32)
      line.push(new T.Vector3(x,y+wrap*(.075*i-.13)+wake*.1*wobble,
        side*(z+wrap*(1.09-.133*j)+.28*wake*wobble)))
    }
    strand(line,.85+.064*i-.087*j,.397*i+.157*j+.3*side,
      side<0 ? 0x3985ad : j===0 ? 0x00718e : 0x0397af, j===0 ? .023 : .014)
  }
  for(let j=-1;j<=1;j++){
    const line=[]
    for(let k=0;k<=64;k++){
      const x=10.28*(k/64-.5)
      const lift=smooth(clamp((4.35-Math.abs(x))/3.52))
      line.push(new T.Vector3(x,5.47+1.1*lift,.34*j))
    }
    strand(line,1.09+j*.04,.23*j,0x2b8ebf,.015)
  }
  const markers = new T.InstancedMesh(new T.SphereGeometry(1,10,8),
    new T.MeshBasicMaterial({color:0x00516d}),2*trails.length)
  markers.frustumCulled = false
  scene.add(markers)
  const pose = new T.Object3D()
  return ({t,seed,accent})=>{
    pulse.value=t*.91+seed
    highlight.value.set(0x04d3d3).lerp(new T.Color(accent),.42)
    trails.forEach(({curve,speed,offset},i)=>{
      for(let n=0;n<2;n++){
        // The shader paints two pulses per curve. Match the moving tips
        // even when seeking backwards through a wrap at the far end.
        const phase=(pulse.value*speed-offset+n)*.5
        const u=phase-Math.floor(phase)
        curve.getPointAt(u,pose.position)
        pose.scale.setScalar(.052*clamp(Math.min(u,1-u)*11))
        pose.updateMatrix()
        markers.setMatrixAt(i*2+n,pose.matrix)
      }
    })
    markers.instanceMatrix.needsUpdate=true
  }
}

export function tower(){
  const {scene,camera,sun,view} = stage(10.93,false)
  const {box,round,leaf,finish} = kit(scene)
  const slate=0x254558, metal=0xbdd2d6
  box(0x839da3,0,-.093,0,5.06,.15,4.62)
  for(let i=0;i<11;i++) for(let j=0;j<10;j++)
    box((i+j)%4===0?0xe1e6de:0xd1dcd8,(i-5)*.46,-.016,(j-4.5)*.46,.448,.04,.448)
  box(0xa4b8ba,0,.03,0,2.92,.065,2.58)
  box(slate,0,.328,0,2.08,.58,1.7)
  for (let i=-2;i<=2;i++){
    for(const side of [-1,1]){
      box(metal,i*.565,.323,side*.966,.078,.577,.083)
      box(metal,side*1.125,.323,i*.48,.078,.577,.083)
    }
  }
  box(0xb47540,0,.45,1.185,1.28,.065,.5)
  box(0x618091,0,.248,.875,.85,.408,.045)
  for (let i=-1;i<=1;i++) box(metal,i*.395,.248,.905,.024,.408,.019)
  // Recessed glazing behind projecting floor edges and vertical mullions.
  const floors=16, pitch=.316, top=.61+floors*pitch
  box(slate,0,(top+.61)/2,0,2.21,top-.61,1.87)
  for(let i=0;i<floors;i++){
    const y=.61+pitch*i
    box(i%4===0 ? 0xeff0df:metal,0,y,0,2.4,i%4===0?.08:.044,2.051)
    for (let j=0;j<8;j++){
      const tone=[0x487d8c,0x6495a0,0x558993,0x4e8396][(i*i+3*j+i*j)%4]
      box(tone,(j-3.5)*.278,y+.17,.944,.261,.235,.018)
      box((i+2*j)%7===0?0xd89757:0xb57440,-1.119,y+.17,(j-3.5)*.235,.022,.235,.213)
    }
  }
  for(let j=-4;j<=4;j++){
    box(metal,j*.28,(top+.6)/2,.986,.026,top-.58,.075)
    box(0xf4cc8a,-1.151,(top+.6)/2,j*.236,.068,top-.58,.032)
  }
  box(0xf1f0e4,0,top,0,2.46,.13,2.11)
  box(0x78949a,0,top+.065,0,2.18,.05,1.84)
  box(metal,0,top+.183,0,1.33,.23,1.06)
  for(let i=-3;i<=3;i++) box(slate,i*.153,top+.31,0,.083,.027,.82)
  // Two small perimeter groves keep the scale clear below the airflow.
  for (const side of [-1,1]){
    box(0x99ad91,side*1.938,.092,-.32,.59,.16,2.98)
    for(let i=0;i<5;i++){
      const z=-1.46+i*.575, x=side*(1.94+.04*Math.sin(i*2)), h=.51+.07*Math.cos(i*5)
      round(0x715e4a,x,h/2,z,.045,h,.045)
      leaf(i%2?0x72986b:0x498976,x,h,z,.432,.52,.412)
    }
  }
  finish()
  sun.position.set(-6,10,3)
  sun.target.position.set(0,2,0)
  const flow = streamlines(scene)
  function seek(s){
    const move=s.view ? 0 : (s.progress-.5)*s.strength
    view(-.55+.91*move,.433-.245*move,2.65,1.022+.035*move-.085*(1-s.entry)*s.strength,s.view)
    flow(s)
  }
  return {scene,camera,seek}
}
