// A single local WebGL layer per monitor. Only the selected models are built.
// Native 2D exports use promo.js directly, so they don't ship or start Three.
import * as THREE from 'three'
import {drawPromo as paint} from './promo.js'
import {office, tower} from './architecture.js'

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
  renderer.render(model.scene,model.camera)
  ctx.drawImage(renderer.domElement,0,0,1000,850)
}

export function drawPromo(ctx,p,time){
  paint(ctx,p,time,spatial)
}

export function disposePromo(ctx){
  const layer = layers.get(ctx)
  if (!layer) return
  for (const {scene} of layer.models.values()){
    scene.traverse(object=>{
      object.geometry?.dispose()
      object.material?.dispose()
      object.shadow?.dispose()
      if (object.isInstancedMesh) object.dispose()
    })
  }
  layer.renderer.dispose()
  layer.renderer.forceContextLoss()
  layers.delete(ctx)
}
