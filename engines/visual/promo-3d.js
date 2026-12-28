// A single local WebGL layer per monitor. Only the selected models are built.
// Native 2D exports use promo.js directly, so they don't ship or start Three.
import * as THREE from 'three'
import {drawPromo as paint} from './promo.js'
import {office, tower} from './architecture.js'
import {environment,gradeShader} from './environment.js'

const layers = new WeakMap()
function createLayer(){
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {alpha:true, antialias:true})
  if (!gl) throw unavailable()
  const renderer = new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setClearColor(0,0)
  return {renderer, models:new Map()}
}

function unavailable(){
  return Object.assign(Error('WebGL 2 is required for architectural 3D scenes.'),{code:'WEBGL_UNAVAILABLE'})
}

// Work in linear light on the transparent model only. The headline, chart
// background and sun path remain ordinary Canvas artwork, outside this pass.
function createPost(width,height){
  const frame=new THREE.WebGLRenderTarget(width,height,{
    type:THREE.HalfFloatType,samples:2,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter
  })
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1)
  const material=new THREE.ShaderMaterial({
    uniforms:{image:{value:frame.texture},bloom:{value:false},grading:{value:false}},
    vertexShader:`
      varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D image;
      uniform bool bloom,grading;
      ${gradeShader}
      void main(){
        vec4 pixel=texture2D(image,v);
        vec3 rgb=pixel.rgb/max(.0001,pixel.a);
        if(bloom){
          vec3 halo=vec3(0.);
          vec2 dir=vec2(.962,.272);
          for(int i=0;i<8;i++){
            float t=(float(i)+1.)/8.;
            vec2 offset=dir*vec2(.85,1.)*(.004+.04*t*t);
            vec3 glow=textureLod(image,v+offset,1.+t*2.6).rgb;
            halo+=max(vec3(0.),glow-.47)*(1.-.6*t);
            dir=mat2(-.737,.676,-.676,-.737)*dir;
          }
          rgb+=halo*.104;
        }
        if(grading)rgb=gradeColor(rgb,v);
        gl_FragColor=vec4(rgb,pixel.a);
        #include <colorspace_fragment>
        gl_FragColor.rgb*=pixel.a;
      }`
  })
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material)
  scene.add(quad)
  return {
    draw(renderer,model,settings,w,h){
      frame.setSize(w,h)
      renderer.setRenderTarget(frame)
      try { renderer.render(model.scene,model.camera) }
      finally { renderer.setRenderTarget(null) }
      material.uniforms.bloom.value=!!settings.bloom
      material.uniforms.grading.value=!!settings.grading
      renderer.render(scene,camera)
    },
    dispose(){frame.dispose();quad.geometry.dispose();material.dispose()}
  }
}

function drawModel(layer,model,settings={},width,height){
  const {renderer}=layer,{scene}=model
  const shadows=settings.shadowMap!==false
  if((settings.hdri||settings.bloom||settings.grading)&&
    !renderer.extensions.has('EXT_color_buffer_float')&&!renderer.extensions.has('EXT_color_buffer_half_float'))
    throw unavailable()
  renderer.shadowMap.enabled=shadows
  if((model.shadows??true)!==shadows){
    scene.traverse(object=>{if(object.receiveShadow)object.material.needsUpdate=true})
    model.shadows=shadows
  }
  // The original drawings use Phong shading. Switch only their architectural
  // surfaces to standard materials for environment lighting. Keep the glass,
  // airflow shaders and invisible shadow casters intact.
  if(settings.hdri&&!scene.environment){
    layer.hdr??=environment(renderer,new THREE.Vector3(-.24,.33,-1).normalize())
    if(!model.surfaces){
      model.surfaces=[]
      scene.traverse(mesh=>{
        if(!mesh.material?.isMeshPhongMaterial)return
        const lit=new THREE.MeshStandardMaterial({roughness:.62,metalness:.08})
        model.surfaces.push({mesh,original:mesh.material,lit})
      })
    }
    scene.environment=layer.hdr.texture
    scene.environmentIntensity=.38
    for(const {mesh,lit} of model.surfaces)mesh.material=lit
  }else if(!settings.hdri&&scene.environment){
    scene.environment=null
    for(const {mesh,original} of model.surfaces)mesh.material=original
  }
  if(settings.atmosphere)scene.fog??=new THREE.Fog(0xe1ebef,16,32)
  else scene.fog=null
  if(settings.bloom||settings.grading){
    layer.post??=createPost(width,height)
    layer.post.draw(renderer,model,settings,width,height)
  }else renderer.render(scene,model.camera)
}

function spatial(ctx,kind,s,scale){
  let layer = layers.get(ctx)
  if (!layer) layers.set(ctx,layer=createLayer())
  const {renderer,models} = layer
  if (renderer.getContext().isContextLost()) throw unavailable()
  const w = Math.ceil(1000 * scale), h = Math.ceil(850 * scale)
  if (renderer.domElement.width !== w || renderer.domElement.height !== h)
    renderer.setSize(w,h,false)
  if (!models.has(kind)) models.set(kind,kind==='wind3d' ? tower() : office())
  const model = models.get(kind)
  model.seek(s)
  drawModel(layer,model,s.environment,w,h)
  ctx.drawImage(renderer.domElement,0,0,1000,850)
}

export function drawPromo(ctx,p,time){
  paint(ctx,p,time,spatial)
}

export function disposePromo(ctx){
  const layer = layers.get(ctx)
  if (!layer) return
  for (const {scene,surfaces} of layer.models.values()){
    for(const {mesh,lit,original} of surfaces??[])(mesh.material===lit?original:lit).dispose()
    scene.traverse(object=>{
      object.geometry?.dispose()
      object.material?.dispose()
      object.shadow?.dispose()
      if (object.isInstancedMesh) object.dispose()
    })
  }
  layer.post?.dispose()
  layer.hdr?.dispose()
  layer.renderer.dispose()
  layer.renderer.forceContextLoss()
  layers.delete(ctx)
}
