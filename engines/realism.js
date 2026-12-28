// Solstice. All geometry, materials and light are generated locally. Time is
// absolute so a backward seek, a still and an encoded frame use the same pose.
import * as T from 'three'
import {layers} from './realism-layers.js'
import {environment,gradeShader} from './visual/environment.js'

const tau = Math.PI * 2
const sun = new T.Vector3(-.171, .162, -1).normalize()
const clamp = x => Math.max(0, Math.min(1, x))
const uniform = value => ({value})
function randomSource() {
  let seed = 35673
  return () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296
}

// Tileable value noise feeds board-formed concrete, the pool and the hills.
function noiseField(random) {
  const field = Float32Array.from({length:256*256},random)
  const sample = (x,y) => field[(x&255) + ((y&255)<<8)]
  return (x,y) => {
    const i=Math.floor(x), j=Math.floor(y)
    let u=x-i, v=y-j
    u*=u*(3-2*u); v*=v*(3-2*v)
    return (1-v)*((1-u)*sample(i,j)+u*sample(i+1,j))
      +v*((1-u)*sample(i,j+1)+u*sample(i+1,j+1))
  }
}

function stoneMaps(noise,random) {
  const n=512, base=new Uint8Array(n*n*4), normals=new Uint8Array(n*n*4)
  const relief=new Float32Array(n*n)
  for (let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=x+y*n, pores=random(), seam=(x%256)<2||(y%128)<2
    const r=Math.hypot((x+32)%128-64,(y+32)%128-64)
    const m=noise(x*.031,y*.016)*.42+noise(x*.14,y*.19)*.25+noise(x*.56,y*.027)*.17+pores*.16
    const p=pores<.035 ? .25 : 0
    const value=clamp(.55+m*.56-(seam ? .26 : 0)-(r<3 ? .55 : 0)-p)
    relief[i]=m*.25-p*.44-(seam ? .31 : 0)-(r<3 ? .6 : 0)
    base.set([255*value,251*value,243*value,255],i*4)
  }
  const h=(x,y)=>relief[(x&511)+((y&511)<<9)]
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const dx=h(x-1,y)-h(x+1,y),dy=h(x,y-1)-h(x,y+1)
    const k=127/Math.hypot(dx,dy,.43)
    normals.set([128+dx*k,128+dy*k,128+.43*k,255],4*(x+y*n))
  }
  function texture(data) {
    const map=new T.DataTexture(data,n,n)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.generateMipmaps=true
    map.minFilter=T.LinearMipmapLinearFilter
    map.magFilter=T.LinearFilter
    map.needsUpdate=true
    return map
  }
  const color=texture(base)
  color.colorSpace=T.SRGBColorSpace
  return {color,normal:texture(normals)}
}

const vertex=`
  varying vec3 point;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    point=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`

function sky(atmosphere) {
  return new T.Mesh(new T.SphereGeometry(180,32,18),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{atmosphere,source:uniform(sun)},vertexShader:vertex,
    fragmentShader:`
      varying vec3 point;
      uniform vec3 source;
      uniform bool atmosphere;
      float hash(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
      }
      void main(){
        vec3 ray=normalize(point-cameraPosition);
        float up=max(ray.y,0.),d=length(ray-source);
        vec3 color=mix(vec3(.82,.85,.85),vec3(.16,.36,.58),smoothstep(0.,.51,up));
        if(atmosphere) {
          float air=exp(-up*12.);
          color=mix(vec3(.035,.145,.287),vec3(1.22,.78,.46),air);
          vec2 p=vec2(ray.x*8.,up*31.);
          float vapour=.52*noise(p)+.29*noise(2.31*p)+.14*noise(5.41*p)+.05*noise(12.41*p);
          color+=smoothstep(.52,.78,vapour)*smoothstep(0.,.16,up)*vec3(.76,.32,.1);
          color+=vec3(1.2,.49,.12)*(.28*exp(-d*4.)+.54*exp(-d*8.)+1.93*exp(-d*31.));
        }
        color+=vec3(10.,6.8,3.4)*(1.-smoothstep(.013,.015,d));
        gl_FragColor=vec4(color,1.);
      }`
  }))
}

function terrain(scene,noise) {
  const ridges=[]
  for(let i=0;i<4;i++){
    const extent=85+i*23, depth=14+i*3, distance=20+i*18
    const geometry=new T.PlaneGeometry(extent*2,depth,172,14)
    geometry.rotateX(-Math.PI/2)
    const p=geometry.attributes.position
    const heights=new Float32Array(p.count)
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),z=p.getZ(k)
      const slope=Math.pow(Math.max(0,1-Math.abs(z*2/depth)),.62)
      const field=(x*.095+i*7.2), offset=z*.13
      const ridge=.5+noise(field,offset)*.78+.37*noise(field*2.8,offset*3)+.23*noise(field*8,offset*6)
      const height=(1.26+i*1.84)*(.41+1.25*Math.min(1,Math.abs(x+2)/(distance*.48)))
      heights[k]=-.38+height*ridge*slope
      p.setY(k,-.38)
    }
    geometry.computeVertexNormals()
    const mat=new T.MeshLambertMaterial({color:[0x123239,0x234757,0x315370,0x516382][i]})
    const mesh=new T.Mesh(geometry,mat)
    mesh.position.z=-distance
    scene.add(mesh)
    ridges.push({geometry,p,heights})
  }
  return enabled=>{
    for(const {p,geometry,heights} of ridges){
      for(let k=0;k<p.count;k++)p.setY(k,enabled?heights[k]:-.38)
      p.needsUpdate=true
      geometry.computeVertexNormals()
      geometry.computeBoundingSphere()
    }
  }
}

function pavilion(scene,maps,random) {
  const stone=new T.MeshStandardMaterial({color:0xefe4cf,map:maps.color,roughness:.82})
  const dark=new T.MeshStandardMaterial({color:0x5a5649,map:maps.color,roughness:.85})
  const bronze=new T.MeshStandardMaterial({color:0xc78b59,roughness:.35,metalness:.74})
  const timber=new T.MeshStandardMaterial({color:0x985436,roughness:.61})
  const metal=new T.MeshStandardMaterial({color:0x232626,metalness:.78,roughness:.28})
  const glow=new T.MeshBasicMaterial({color:new T.Color(4.3,1.49,.4)})
  const leaves=new T.MeshStandardMaterial({color:0x3d583e,roughness:.95})
  const materials=[stone,dark,bronze,timber,metal,leaves]
  const lambert=materials.map(mat=>new T.MeshLambertMaterial({color:mat.color,map:mat.map}))
  const shapes=[],instanced=new T.Group()
  scene.add(instanced)
  function mesh(obj,mat,parent=scene) {
    obj.castShadow=mat!==glow
    obj.receiveShadow=true
    parent.add(obj)
    const index=materials.indexOf(mat)
    if(index>=0)shapes.push({obj,mat,flat:lambert[index]})
    return obj
  }
  function box(mat,x,y,z,w,h,d) {
    const geometry=new T.BoxGeometry(w,h,d)
    if(mat.map){
      const {normal,uv}=geometry.attributes
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(normal.getX(i)?d:w)/4.8,uv.getY(i)*(normal.getY(i)?d:h)/4.8)
    }
    const obj=mesh(new T.Mesh(geometry,mat),mat)
    obj.position.set(x,y,z)
    return obj
  }
  function repeat(mat,geometry,n,place) {
    const obj=mesh(new T.InstancedMesh(geometry,mat,n),mat,instanced)
    for(let i=0;i<n;i++){
      const point=new T.Object3D()
      place(point,i)
      point.updateMatrix()
      obj.setMatrixAt(i,point.matrix)
    }
    return obj
  }
  // Floating plinth, recessed shadow joint and cantilever roof.
  box(dark,-.44,.10,0,13.6,.23,6.8)
  box(stone,-.44,.37,0,14.15,.32,7.26)
  box(glow,-.44,.218,3.43,13.6,.027,.05)
  box(stone,3.05,4.58,-.42,6.2,.51,6.67)
  box(metal,2.99,4.31,-.42,6.02,.088,6.48)
  box(timber,2.98,4.24,-.42,5.94,.07,6.21)
  box(glow,2.98,4.19,2.63,5.93,.032,.024)
  box(stone,.22,2.38,-.4,.42,3.7,5.22)
  box(stone,5.32,2.38,-2.2,.44,3.7,1.45)
  box(metal,4.94,2.38,1.72,.17,3.75,.17)
  // Deep circular opening through board-formed concrete.
  const wall=new T.Shape()
  wall.moveTo(-2.88,-2.73);wall.lineTo(2.88,-2.73);wall.lineTo(2.88,2.73)
  wall.lineTo(-2.88,2.73);wall.closePath()
  const oculus=new T.Path()
  oculus.absarc(0,0,2.08,0,tau,true)
  wall.holes.push(oculus)
  const portal=new T.ExtrudeGeometry(wall,{depth:.81,curveSegments:68,bevelSegments:2,bevelThickness:.023,bevelSize:.023})
  const uv=portal.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+.36)/4.8,(uv.getY(i)+.2)/4.8)
  mesh(new T.Mesh(portal,stone),stone).position.set(-2.81,3.27,2.28)
  const rim=mesh(new T.Mesh(new T.TorusGeometry(2.046,.026,8,112),bronze),bronze)
  rim.position.set(-2.81,3.27,2.4)
  // A low timber bench and dark tapered bronze fins.
  box(timber,2.52,1.04,.7,3.22,.16,.8)
  for(const x of [1.24,3.8])box(metal,x,.75,.7,.07,.54,.68)
  repeat(bronze,new T.BoxGeometry(.068,3.68,.38),23,(m,i)=>{
    m.position.set(.61+i*.202,2.37,-1.58)
    m.rotation.y=-.37
  })
  repeat(timber,new T.BoxGeometry(.18,3.68,.055),17,(m,i)=>m.position.set(5.02,2.37,1.87-i*.214))
  repeat(timber,new T.BoxGeometry(.076,.065,5.93),26,(m,i)=>m.position.set(.12+i*.23,4.18,-.38))
  for(let i=0;i<4;i++)box(stone,-2.8,.39-i*.112,3.85+i*.53,5.35,.145,.56)
  for(let i=0;i<5;i++)box(dark,-2.81,.016,6.75+i*1.6,3.68,.088,1.35)
  // A pair of windswept cypresses on the edge of the terrace.
  for(const [x,z,h] of [[-6.93,2.55,7.56],[-6.43,2.03,5.63],[5.82,-2.74,6.3]]){
    instanced.add(box(timber,x,1.04,z,.114,1.5,.12))
    repeat(leaves,new T.IcosahedronGeometry(1,0),135,(m,i)=>{
      const a=i*2.39996,u=i/135,r=(.13+.27*Math.sin(u*3.05+.16))*(h/5)
      m.position.set(x+.74*r*Math.cos(a),1.28+(h-1)*u,z+.74*r*Math.sin(a))
      m.scale.set(r*(.43+.35*random()),.22+random()*.32,r*.66)
      m.rotation.set(random()*.72,random()*3,random()*.69)
    })
  }
  // Uneven shoreline stones establish the scale of the pool.
  repeat(dark,new T.DodecahedronGeometry(1,0),110,(m,i)=>{
    const x=(i%2?1:-1)*(7.3+random()*12),z=random()*15-9
    m.position.set(x,-.12,z)
    m.scale.set(.3+random()*1.67,.16+random()*.72,.37+random()*1.22)
    m.rotation.set(random()*.4,random()*6,random()*.25)
  })
  return options=>{
    instanced.visible=options.instancing
    for(const {obj,mat,flat} of shapes)obj.material=options.pbr?mat:flat
    for(const mat of [stone,dark,lambert[0],lambert[1]]){
      mat.normalMap=options.normalMap?maps.normal:null
      mat.normalScale.set(1.25,1.25)
      mat.needsUpdate=true
    }
  }
}

function dust(random,clock,height) {
  const n=720,positions=new Float32Array(n*3)
  for(let i=0;i<n;i++)positions.set([random()*22-10,random()*7.5+.4,random()*20-6],3*i)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3))
  const material=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{clock,height:uniform(height)},
    vertexShader:`
      uniform float clock,height;
      varying float gain;
      void main(){
        float t=clock+position.x*14.1+position.z*2.;
        vec3 p=position+vec3(.65*cos(t),.42*sin(t),.44*sin(2.*t));
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp(height*.071/(-q.z),1.1,7.);
        gain=(.16+.47*pow(.5+.5*cos(3.*t),3.))*smoothstep(-6.,5.,position.x);
      }`,
    fragmentShader:`
      varying float gain;
      void main(){
        float radius=length(gl_PointCoord-.5);
        gl_FragColor=vec4(2.5,1.18,.36,gain*(1.-smoothstep(.03,.5,radius)));
      }`
  })
  return new T.Points(geometry,material)
}

function pool(reflection,size,clock,random) {
  const waves=new T.DataTexture(Uint8Array.from({length:256*256},()=>random()*255),256,256,T.RedFormat)
  waves.wrapS=waves.wrapT=T.RepeatWrapping
  waves.minFilter=T.LinearMipmapLinearFilter
  waves.magFilter=T.LinearFilter
  waves.generateMipmaps=true
  waves.needsUpdate=true
  const material=new T.ShaderMaterial({
    uniforms:{clock,waves:uniform(waves),reflection:uniform(reflection.texture),size:uniform(size),source:uniform(sun)},
    vertexShader:vertex,
    fragmentShader:`
      varying vec3 point;
      uniform vec3 source;
      uniform float clock;
      uniform sampler2D reflection,waves;
      uniform vec2 size;
      void main(){
        vec2 uv=gl_FragCoord.xy/size;
        vec3 view=normalize(cameraPosition-point);
        vec2 p=point.xz*vec2(.008,.033);
        vec2 phase=vec2(sin(clock),cos(clock));
        float a=texture2D(waves,p+phase*.005).r-.5;
        float b=texture2D(waves,p*2.1-phase.yx*.008).r-.5;
        float c=texture2D(waves,p*.41-phase*.004).r-.5;
        vec2 ripples=vec2(b+a*.45,a+b*.65+c*.5);
        vec2 delta=ripples*vec2(.013,.059)*smoothstep(.0,.32,view.y);
        vec3 mirror=texture2D(reflection,vec2(1.-uv.x,uv.y)+delta).rgb;
        float f=.24+.66*pow(1.-view.y,3.);
        vec3 water=mix(vec3(.017,.088,.107)*(.84+c*.32),mirror,f);
        vec3 n=normalize(vec3(ripples.x*.041,1.,ripples.y*.18));
        vec3 halfRay=normalize(view+source);
        float spec=pow(max(0.,dot(n,halfRay)),1750.);
        water+=vec3(2.9,1.38,.32)*spec*smoothstep(.16,.87,max(mirror.r,mirror.g));
        gl_FragColor=vec4(water,1.);
      }`
  })
  const obj=new T.Mesh(new T.PlaneGeometry(285,240),material)
  obj.rotation.x=-Math.PI/2
  return obj
}

function finishing(frame,size) {
  const material=new T.ShaderMaterial({
    uniforms:{
      image:uniform(frame.texture),zMap:uniform(frame.depthTexture),stepPx:uniform(new T.Vector2(1/size.x,1/size.y)),
      ao:uniform(true),bloom:uniform(true),grade:uniform(true)
    },
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image,zMap;
      uniform vec2 stepPx;
      uniform bool ao,bloom,grade;
      ${gradeShader}
      float distanceAt(vec2 p) {
        return 24./(240.-texture2D(zMap,p).r*239.9);
      }
      // Opposing depth samples suppress planar gradients. Fade discontinuities
      // spanning distant surfaces, which are not in contact with one another.
      float occlusion(float dz) {
        return smoothstep(.028,.21,dz)*(1.-smoothstep(.25,1.8,dz));
      }
      void main(){
        vec3 rgb=texture2D(image,v).rgb;
        float z=distanceAt(v);
        vec3 halo=vec3(0.);
        float shadow=0.;
        vec2 axis=vec2(.962,.272);
        for(int i=0;i<8;i++){
          float t=(float(i)+1.)/8.;
          if(ao&&z<46.){
            vec2 off=stepPx*axis*clamp((.002+.018*t)/stepPx.y*22./z,1.,21.);
            float a=distanceAt(v+off),b=distanceAt(v-off);
            shadow+=occlusion(z-min(a,b))*smoothstep(.02,.32,2.*z-a-b);
          }
          if(bloom){
            vec2 offset=axis*stepPx*(.005+.056*t*t)/stepPx.y;
            halo+=max(vec3(0.),textureLod(image,v+offset,1.2+2.6*t).rgb-.85)*(1.-.56*t);
          }
          axis=mat2(-.737,.676,-.676,-.737)*axis;
        }
        rgb*=1.-shadow*.087;
        rgb+=halo*.136;
        if(grade){
          rgb=gradeColor(rgb,v);
        }else rgb=rgb/(1.+rgb);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`
  })
  return new T.Mesh(new T.PlaneGeometry(2,2),material)
}

export function createRealism(canvas) {
  const renderer=new T.WebGLRenderer({canvas,preserveDrawingBuffer:true})
  if(!renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float')){
    renderer.dispose()
    throw Error('This scene requires WebGL 2 with floating-point colour buffers.')
  }
  renderer.setSize(canvas.width,canvas.height,false)
  const {width,height}=canvas,size=new T.Vector2(width,height)
  const aspect=width/height
  const scene=new T.Scene(),post=new T.Scene()
  const camera=new T.PerspectiveCamera(aspect<1?45:31,aspect,.1,240)
  const mirror=camera.clone(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const clock=uniform(0),atmosphere=uniform(true)
  const random=randomSource(),noise=noiseField(random),maps=stoneMaps(noise,random)
  const displace=terrain(scene,noise)
  const configure=pavilion(scene,maps,random)
  const skyDome=sky(atmosphere)
  skyDome.renderOrder=100
  const fog=new T.FogExp2(0xd5c5ad,.0093)
  const light=new T.DirectionalLight(0xffcf88,7.85)
  light.position.copy(sun).multiplyScalar(36)
  light.castShadow=true
  Object.assign(light.shadow.camera,{left:-11,right:11,bottom:-9,top:9,near:.2,far:65})
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.mapSize.set(1024,1024)
  light.shadow.bias=-.00019
  light.shadow.normalBias=.013
  const bounce=new T.DirectionalLight(0xffbe77,1.42)
  bounce.position.set(9,3,1.1)
  const fill=new T.HemisphereLight(0xb1d4fe,0x9b7660,.46)
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const pollen=dust(random,clock,height)
  const frame=new T.WebGLRenderTarget(width,height,{
    type:T.HalfFloatType,samples:width*height<=2073600?2:0,depthTexture:new T.DepthTexture(width,height),
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  })
  const reflection=new T.WebGLRenderTarget(Math.ceil(width*.68),Math.ceil(height*.68),{type:T.HalfFloatType})
  const water=pool(reflection,size,clock,random)
  const finish=finishing(frame,size)
  scene.add(light,light.target,bounce,fill,skyDome,pollen,water)
  post.add(finish)
  const target=new T.Vector3()
  let previous={},hdr,disposed=false
  const keys=layers.map(([key])=>key)
  return {
    render(time,options={}) {
      if(disposed||!Number.isFinite(time))throw Error('Invalid scene or time.')
      if(renderer.getContext().isContextLost())throw Error('Lost the WebGL context. Reduce the output dimensions and retry.')
      const settings=Object.fromEntries(keys.map(k=>[k,options[k]!==false]))
      const changed=(...names)=>names.some(key=>settings[key]!==previous[key])
      if(changed('displacement'))displace(settings.displacement)
      if(changed('instancing','normalMap','pbr'))configure(settings)
      if(changed('hdri')){
        if(settings.hdri)hdr??=environment(renderer,sun)
        scene.environment=settings.hdri?hdr.texture:null
        scene.environmentIntensity=.39
      }
      if(changed('shadowMap','instancing','hdri')){
        renderer.shadowMap.enabled=settings.shadowMap
        renderer.shadowMap.needsUpdate=true
      }
      atmosphere.value=settings.atmosphere
      scene.fog=settings.atmosphere?fog:null
      const {ao,bloom,grade}=finish.material.uniforms
      ao.value=settings.ambientOcclusion
      bloom.value=settings.bloom
      grade.value=settings.grading
      previous=settings
      const phase=clock.value=(time%8)*tau/8
      const distance=Math.max(1,16/(aspect*2*Math.tan(camera.fov*Math.PI/360)*22))
      const side=aspect<.8?5.68+1.68*Math.cos(phase):6.32+2.25*Math.cos(phase)
      camera.position.set(side*distance,3.19+.51*Math.sin(phase),(21.43+1.38*Math.sin(phase))*distance)
      target.set(-.44,2.66,0)
      camera.lookAt(target)
      skyDome.position.copy(camera.position)
      mirror.position.copy(camera.position)
      mirror.position.y*=-1
      mirror.up.set(0,-1,0)
      mirror.lookAt(target.x,-target.y,target.z)
      water.visible=pollen.visible=false
      renderer.setRenderTarget(reflection)
      renderer.render(scene,mirror)
      water.visible=true
      pollen.visible=settings.particles
      renderer.setRenderTarget(frame)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      renderer.render(post,screen)
    },
    dispose(){
      if(disposed)return
      disposed=true
      for(const root of [scene,post])root.traverse(obj=>{
        if(obj.isInstancedMesh)obj.dispose()
        obj.geometry?.dispose()
        obj.material?.dispose()
      })
      water.material.uniforms.waves.value.dispose()
      maps.color.dispose()
      maps.normal.dispose()
      light.shadow.dispose()
      reflection.dispose()
      frame.dispose()
      hdr?.dispose()
      renderer.dispose()
    }
  }
}
