import * as T from 'three'

// A generated floating-point panorama supplies diffuse and rough reflections.
// The narrow high-radiance lobe is deliberately brighter than display white.
export function environment(renderer,sun) {
  const tau=Math.PI*2
  const w=512,h=256,data=new Uint16Array(w*h*4),v=new T.Vector3()
  const half=T.DataUtils.toHalfFloat
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const a=((x+.5)/w-.5)*tau, b=((y+.5)/h-.5)*Math.PI
    v.set(Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a))
    const dusk=Math.exp(-Math.abs(v.y)*4)
    const hot=Math.exp(280*(v.dot(sun)-1))*32
    const light=v.y<0 ? .18 : 1
    data.set([half((.29+dusk)*light+hot),half((.43+dusk*.57)*light+hot*.66),
      half((.68+dusk*.18)*light+hot*.31),half(1)],4*(x+y*w))
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  map.mapping=T.EquirectangularReflectionMapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const pmrem=new T.PMREMGenerator(renderer)
  const target=pmrem.fromEquirectangular(map)
  pmrem.dispose()
  map.dispose()
  return target
}

// A shared linear-light grade. Run before output transfer and alpha compositing.
export const gradeShader=`
vec3 gradeColor(vec3 rgb,vec2 uv) {
  float lum=dot(rgb,vec3(.21,.72,.07));
  rgb*=mix(vec3(.58,.93,1.12),vec3(1.16,1.01,.82),smoothstep(.09,.52,lum));
  rgb=mix(vec3(lum),rgb,1.14);
  rgb*=1.-.66*dot(uv-.5,uv-.5);
  rgb=max(rgb*1.07-.014,vec3(0.));
  rgb=clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.);
  return rgb;
}`
