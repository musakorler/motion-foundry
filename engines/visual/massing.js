import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';

// The metric envelope comes from the outline. Bands are illustrative only.
// CAD XY -> glTF X,-Z. No source position, handles or drawing labels are exported.
export function structure({points,floors,floorHeight:h}){
 const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
 const unit=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,steps:1});
 unit.rotateX(-Math.PI/2);
 const building=new T.Group();
 building.name='Massing';
 const materials=['#f7f2e7','#41646a','#28474f','#dc643b'].map(color=>new T.MeshStandardMaterial({color,roughness:.76}));
 const level=new T.Group();
 function band(base,thickness,index){
  const mesh=new T.Mesh(unit,materials[index]);
  mesh.position.y=h*base;mesh.scale.y=h*thickness;
  level.add(mesh);
 }
 band(0,.075,2);band(.075,.70,1);band(.775,.07,2);band(.845,.155,0);
 for(let i=0;i<floors;i++){
  const floor=level.clone();
  floor.name='Level '+(i+1);
  if(i===floors-1)floor.children[2].material=materials[3];
  floor.position.y=i*h;
  building.add(floor);
 }
 return building;
}
function dispose(group){
 const objects=new Set();
 group.traverse(o=>{if(o.geometry)objects.add(o.geometry);if(o.material)objects.add(o.material)});
 for(const item of objects)item.dispose();
}
export async function exportGLB(model){
 const group=structure(model);
 try{return await new GLTFExporter().parseAsync(group,{binary:true})}
 finally{dispose(group)}
}
export function createMassing(canvas,model){
 const {points,floors,floorHeight:h}=model;
 const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
 renderer.setSize(canvas.width,canvas.height,false);
 const scene=new T.Scene(),camera=new T.OrthographicCamera();
 scene.background=new T.Color('#eeede7');
 const building=structure(model);
 scene.add(building);
 const height=h*floors,radius=Math.max(...points.map(([x,y])=>Math.hypot(x,y)));
 const span=Math.max(height,radius*2),aspect=canvas.width/canvas.height;
 const sun=new T.DirectionalLight(0xfff8eb,2.05);
 sun.position.set(-4,7,3);
 scene.add(sun,new T.HemisphereLight(0xf4ffff,0xe1d5c2,1.74));
 const grid=new T.GridHelper(span*4,80,0x899d9c,0x9baaa5);
 grid.material.transparent=true;grid.material.opacity=.24;
 grid.position.y=-span*.001;
 scene.add(grid);
 // A contact wash with concentric, constant-opacity layers under the footprint.
 const shadow=new T.Mesh(new T.ShapeGeometry(new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))),
  new T.MeshBasicMaterial({color:0x2f4541,transparent:true,opacity:.055,depthWrite:false}));
 shadow.rotation.x=-Math.PI/2;
 for(let i=0;i<9;i++){
  const shade=shadow.clone();
  shade.position.set(span*i*.004,-span*.0004,-span*i*.002);
  shade.scale.setScalar(1+.006*i);
  scene.add(shade);
 }
 // Explicit floor outlines make concave corners legible during separation.
 const outline=new T.BufferGeometry().setFromPoints(points.map(([x,y])=>new T.Vector3(x,h+.0001,-y)));
 const line=new T.LineBasicMaterial({color:'#566c6c',transparent:true,opacity:.72});
 for(const floor of building.children)floor.add(new T.LineLoop(outline,line));
 // The corner fins appear in the illustration only, never in the measured GLB.
 const segments=[];
 for(let i=0;i<points.length;i++){
  const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length],length=Math.hypot(bx-ax,by-ay);
  const count=Math.min(44,Math.max(1,Math.round(length/(h*.48))));
  for(let j=0;j<count;j++){
   const x=ax+(bx-ax)*j/count+(by-ay)/length*span*.0003;
   const z=-ay-(by-ay)*j/count+(bx-ax)/length*span*.0003;
   segments.push(x,h*.075,z,x,h*.78,z);
  }
 }
 const fins=new T.BufferGeometry();
 fins.setAttribute('position',new T.Float32BufferAttribute(segments,3));
 const finMat=new T.LineBasicMaterial({color:'#d7ece6',transparent:true,opacity:.6});
 for(const floor of building.children)floor.add(new T.LineSegments(fins,finMat));
 function draw(time){
  const a=time*Math.PI/3;
  const split=(1-Math.cos(a))*.5;
  const step=h*(1+split*.39);
  const top=step*(floors-1)+h;
  building.children.forEach((floor,i)=>floor.position.y=i*step);
  const angle=2.44+.74*Math.sin(a-.4),pitch=.56+.19*Math.cos(a);
  const size=1.29*Math.max(2*radius/aspect,top*Math.cos(pitch)+radius*2*Math.sin(pitch));
  Object.assign(camera,{left:-size*aspect*.5,right:size*aspect*.5,top:size*.5,bottom:-size*.5,near:.001,far:span*10});
  camera.position.setFromSphericalCoords(span*4,Math.PI/2-pitch,angle);
  camera.position.y+=top/2;
  camera.lookAt(0,top/2,0);
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 return {draw,dispose(){dispose(scene);renderer.dispose()}};
}
