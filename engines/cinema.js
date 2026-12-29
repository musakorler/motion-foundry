import {reliefMaps,repeatedMesh,displaceSurface} from './cinema-surface.js';
import {actorDriver} from './actors.js';
import {optics} from './optics.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {ballistic,sample,spherePosition} from './kinematics.js';

const rad=Math.PI/180,zero=[0,0,0];
const shapes={
 box:()=>new RoundedBoxGeometry(1,1,1,2,.045),ring:()=>new T.TorusGeometry(.464,.036,12,96),
 ball:()=>new T.SphereGeometry(.5,48,32),tube:d=>new T.CylinderGeometry(.5,.5,1,d?96:48,d?32:1),
 cone:()=>new T.ConeGeometry(.5,1,48),gem:()=>new T.IcosahedronGeometry(.5,0)
};
function atmosphere(scene,e){
 const material=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{zenith:{value:new T.Color(e.sky)},horizon:{value:new T.Color(e.horizon)},
   sunlight:{value:new T.Color(e.sun)},lightDir:{value:new T.Vector3(...e.sunPosition).normalize()}},
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform vec3 zenith,horizon,sunlight,lightDir; varying vec3 d;
  void main(){
   vec3 n=normalize(d); float h=abs(n.y);float f=max(dot(n,lightDir),0.);
   vec3 sky=mix(horizon,zenith,1.-exp(-h*4.5));
   sky+=sunlight*(pow(f,22.)*.48+pow(f,260.)*.75+smoothstep(.9996,.99985,f)*4.);
   if(n.y<0.) sky*=.38+.62*exp(-h*22.);
   gl_FragColor=vec4(sky,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 const sky=new T.Mesh(new T.SphereGeometry(40000,32,24),material);
 scene.add(sky);
 return sky;
}

function plume(scene,event,rand){
 const {position,velocity,gravity,drag,life,count,spread}=event;
 const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:event.color}),count);
 dust.frustumCulled=false;
 const seed=Array.from({length:count},()=>({v:velocity.map(x=>x+(rand()-.5)*spread),size:.003+.019*rand(),life:life*(.36+.64*rand())}));
 const matrix=new T.Matrix4();
 scene.add(dust);
 return t=>{
  const dt=t-event.at;
  dust.visible=dt>=0&&dt<life;
  if(!dust.visible)return;
  let i=0;
  for(const k of seed){
   if(dt>=k.life)continue;
   const r=k.size*(1-dt/k.life);
   matrix.makeScale(r,r,r).setPosition(...position.map((x,j)=>ballistic(x,k.v[j],gravity[j],drag,dt)));
   dust.setMatrixAt(i++,matrix);
  }
  dust.count=i;
  dust.instanceMatrix.needsUpdate=true;
 };
}
export async function createCinema(canvas,{film,models}){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:false});
 renderer.setSize(canvas.width,canvas.height,false);
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{throw Error('Shader failed: '+gl.getShaderInfoLog(vertex)+' '+gl.getShaderInfoLog(fragment))};
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 const e=film.environment,scene=new T.Scene(),camera=new T.PerspectiveCamera(45,canvas.width/canvas.height,.015,100000);
 const finish=optics(renderer,camera,canvas.width,canvas.height,e);
 const sky=atmosphere(scene,e),pmrem=new T.PMREMGenerator(renderer);
 const room=new RoomEnvironment();
 scene.environment=pmrem.fromScene(room,.04).texture;
 scene.environmentIntensity=.62;
 room.dispose();pmrem.dispose();
 scene.fog=new T.FogExp2(e.horizon,e.fog);
 const key=new T.DirectionalLight(e.sun,3.5);
 key.castShadow=true;
 Object.assign(key.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:75});
 key.shadow.camera.updateProjectionMatrix();
 key.shadow.mapSize.setScalar(e.shadowSize??1024);key.shadow.normalBias=.007;
 scene.add(key,key.target,new T.HemisphereLight(e.horizon,e.sky,1.2));
 const rim=new T.DirectionalLight(0xa2cfff,1.75);
 rim.position.set(-5,3,-8);scene.add(rim);
 const objects=new Map(),loader=new GLTFLoader(new T.LoadingManager().setURLModifier(url=>{if(url.startsWith('blob:'))return url;throw Error('External model references disabled.')}));
 const animations=[],textures=new Map();
 let lamps=0;
 for(const p of film.parts){
  let object,lamp;
  if(p.shape==='group')object=new T.Group();
  else if(p.shape==='glb'){
   const data=Uint8Array.from(atob(models[p.id]),c=>c.charCodeAt(0));
   const model=await loader.parseAsync(data.buffer,'');
   object=new T.Group();object.add(model.scene);
   if(p.actor){
    const apply=actorDriver(model,p.actor,film.fps);
    animations.push(t=>apply(Math.round(t*film.fps)));
   }else if(model.animations.length){
    const mixer=new T.AnimationMixer(model.scene);
    mixer.clipAction(model.animations[0]).play();animations.push(t=>mixer.setTime(t));
   }
  }else{
   const color=p.color??'#dddddd';
   const m=new T.MeshStandardMaterial({color,metalness:p.metal??.5,roughness:p.roughness??.32,emissive:color,emissiveIntensity:0});
   const geometry=shapes[p.shape](p.relief?.depth);
   if(p.relief){
    const key=JSON.stringify(p.relief);
    if(!textures.has(key))textures.set(key,reliefMaps(p.relief));
    const {normalMap,normalScale,displacementMap}=textures.get(key);
    if(normalMap)m.setValues({normalMap,normalScale});
    if(displacementMap)displaceSurface(geometry,p.shape,displacementMap,p.relief.depth);
   }
   object=p.instances?repeatedMesh(geometry,m,p.instances):new T.Mesh(geometry,m);
   if(!p.instances&&p.keys.some(k=>k.glow>0)&&lamps++<4){lamp=new T.PointLight(color,0,6);object.add(lamp)}
  }
  object.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  object.scale.set(...(p.size??[1,1,1]));
  objects.set(p.id,{object,lamp,body:p.body,keys:p.keys.map(k=>({...k,emission:[k.glow??0]}))});
  (p.parent?objects.get(p.parent).object:scene).add(object);
 }
 let seed=e.seed;
 const particles=film.particles.map(b=>plume(scene,b,()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)));
 const aim=new T.Vector3(),offset=new T.Vector3(...e.sunPosition).normalize().multiplyScalar(28);
 for(const s of film.shots)for(const c of s.camera){c.bank=[c.roll??0];c.focus=[c.focusDistance??0]}
 const framing=film.shots.map((s,i)=>({index:i+1,frames:0,anchors:[...new Set([s.subject,...(s.watch??[])])].map(id=>({id,outside:0,nearEdge:0}))}));
 const point=new T.Vector3();
 return {framing,draw(t){
  const shot=film.shots.find(s=>s.end>t)??film.shots.at(-1);
  for(const {object,lamp,keys,body} of objects.values()){
   object.position.fromArray(body?spherePosition(keys[0].position,object.scale.y/2,body,t):sample(keys,t,'position',zero));
   const [x,y,z]=sample(keys,t,'rotation',zero);
   object.rotation.set(x*rad,y*rad,z*rad,'YXZ');
   if(object.isMesh){
    const glow=sample(keys,t,'emission',[0])[0];
    object.material.emissiveIntensity=glow;
    if(lamp)lamp.intensity=glow*.52;
   }
  }
  for(const apply of animations)apply(t);
  for(const fn of particles)fn(t);
  objects.get(shot.subject).object.getWorldPosition(aim);
  aim.add(new T.Vector3(...sample(shot.camera,t,'target',zero)));
  key.target.position.copy(aim);key.position.copy(aim).add(offset);
  camera.position.fromArray(sample(shot.camera,t,'position',zero));
  if(camera.position.distanceTo(aim)<.02)throw Error('Camera crosses its subject at '+t.toFixed(3)+' s.');
  camera.lookAt(aim);camera.rotateZ(rad*sample(shot.camera,t,'bank',[0])[0]);
  camera.fov=2*Math.atan(18/(camera.aspect*shot.lens))/rad;camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  camera.updateMatrixWorld(true);
  const stats=framing[film.shots.indexOf(shot)];
  stats.frames++;
  for(const anchor of stats.anchors){
   objects.get(anchor.id).object.getWorldPosition(point);point.project(camera);
   const edge=Math.max(Math.abs(point.x),Math.abs(point.y));
   if(!(edge<=1&&point.z>=-1&&point.z<=1)){
    anchor.outside++;
    anchor.firstOutsideFrame??=Math.round(t*film.fps);
   }else if(edge>.9)anchor.nearEdge++;
  }
  // A focus mark is a plane perpendicular to the optical axis.
  let focus=sample(shot.camera,t,'focus',[0])[0];
  if(shot.focusSubject){
   objects.get(shot.focusSubject).object.getWorldPosition(point);
   focus=-point.applyMatrix4(camera.matrixWorldInverse).z;
   if(focus<.02)throw Error('Focus subject behind lens at '+t.toFixed(3)+' s.');
  }
  finish(scene,focus||camera.position.distanceTo(aim),shot.lens,shot.fStop??4,t);
 }};
}
