import * as T from 'three';

// One periodic height field yields actual mesh displacement and a matching
// tangent-space normal texture. All inputs are numbers, no external images.
export function reliefMaps({repeats,depth,normal}){
 const n=128,values=new Float32Array(n*n),map=new Uint8Array(n*n*4),normals=new Uint8Array(n*n*4);
 const height=(x,y)=>values[((y+n)%n)*n+(x+n)%n];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=2*Math.PI*x/n,v=2*Math.PI*y/n;
  values[y*n+x]=.5+.27*Math.cos(u+.55*Math.sin(v))+.16*Math.sin(2*v+.72*Math.cos(u))+.07*Math.cos(5*u+4*v);
 }
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(y*n+x),h=Math.round(255*height(x,y));
  map.set([h,h,h,255],i);
  const dx=(height(x-1,y)-height(x+1,y))*n/2;
  const dy=(height(x,y-1)-height(x,y+1))*n/2;
  const s=127/Math.hypot(dx,dy,1);
  normals.set([Math.round(128+s*dx),Math.round(128+s*dy),Math.round(128+s),255],i);
 }
 const texture=bytes=>{
  const tex=new T.DataTexture(bytes,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(...repeats);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
 };
 return {...(normal&&{normalMap:texture(normals),normalScale:new T.Vector2(normal,normal)}),
  ...(depth&&{displacementMap:texture(map)})};
}

export function repeatedMesh(geometry,material,instances){
 const mesh=new T.InstancedMesh(geometry,material,instances.length);
 const temp=new T.Object3D();
 for(const [index,instance] of instances.entries()){
  temp.position.fromArray(instance.position);
  temp.rotation.set(...(instance.rotation??[0,0,0]).map(a=>a*Math.PI/180),'YXZ');
  temp.scale.setScalar(instance.scale??1);temp.updateMatrix();
  mesh.setMatrixAt(index,temp.matrix);
 }
 mesh.computeBoundingSphere();
 return mesh;
}

// Duplicated UVs converge at sphere poles and cylinder caps. Displace the
// shared geometry once, tapering the height at the join. This also keeps
// bounds and the shadow pass in sync with the displaced silhouette.
export function displaceSurface(geometry,shape,texture,depth){
 const {position,normal,uv}=geometry.attributes;
 const {data,width:n}=texture.image;
 const [rx,ry]=texture.repeat.toArray();
 const at=(i,j)=>data[4*(((j+n)%n)*n+(i+n)%n)]/255;
 const mix=(a,b,k)=>a+(b-a)*k;
 const delta=new T.Vector3();
 for(let i=0;i<position.count;i++){
  const u=uv.getX(i),v=uv.getY(i);
  if(shape==='tube'&&Math.abs(normal.getY(i))>.99)continue;
  const taper=shape==='ring'?1:Math.min(1,8*v,8*(1-v));
  if(!taper)continue;
  const x=u*rx*n-.5,y=v*ry*n-.5,a=Math.floor(x),b=Math.floor(y);
  const height=mix(mix(at(a,b),at(a+1,b),x-a),mix(at(a,b+1),at(a+1,b+1),x-a),y-b);
  delta.fromBufferAttribute(normal,i).multiplyScalar((height-.5)*depth*taper);
  position.setXYZ(i,position.getX(i)+delta.x,position.getY(i)+delta.y,position.getZ(i)+delta.z);
 }
 position.needsUpdate=true;
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
}
