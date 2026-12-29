import * as T from 'three';

// Depth-aware lens blur with a bounded circle of confusion, linear highlights
// and deterministic dither. The focus plane tracks the requested point of aim.
export function optics(renderer,camera,width,height,look={}){
 const hdr=renderer.extensions.has('EXT_color_buffer_float');
 const image=new T.WebGLRenderTarget(width,height,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType),
  samples:width<=1920?Math.min(4,renderer.capabilities.maxSamples):0
 });
 const uniforms={
  // An 8-bit target clips at 1. Use a soft shoulder below clipping there.
  threshold:{value:hdr?1:.75},spillGain:{value:hdr?1:4},
  gain:{value:2**(look.exposure??0)},saturation:{value:look.saturation??1},bloom:{value:look.bloom??1},
  frame:{value:image.texture},depth:{value:image.depthTexture},radius:{value:0},seed:{value:0},
  near:{value:camera.near},far:{value:camera.far},focus:{value:0},pixel:{value:new T.Vector2(1/width,1/height)}
 };
 const pass=new T.ShaderMaterial({
  uniforms,depthWrite:false,depthTest:false,
  vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D frame,depth;
  uniform vec2 pixel;uniform float near,far,radius,focus,seed,gain,saturation,bloom,threshold,spillGain; varying vec2 p;
  float z(vec2 uv){return near*far/(far-(far-near)*texture2D(depth,uv).x);}
  void main(){
    float d=z(p);
    float r=clamp(abs(1.-focus/max(d,.001))*radius,0.,7.);
    vec3 base=texture2D(frame,p).rgb;
    float samples=1.;
    vec3 spill=vec3(0.);
    for(int i=0;i<12;i++){
      float fi=float(i)+.5;
      vec2 u=vec2(cos(fi*2.39996),sin(fi*2.39996))*sqrt(fi/12.);
      vec2 uv=p+u*pixel*r;
      float w=smoothstep(.25,1.,r)*smoothstep(.68,.99,z(uv)/d);
      base+=w*texture2D(frame,uv).rgb;samples+=w;
      spill+=max(vec3(0.),min(vec3(6.),texture2D(frame,p+u*pixel*8.).rgb)-threshold)*spillGain;
    }
    vec2 vignette=p-.5;
    vec3 col=(base/samples+.014*bloom*spill)*(1.07-.62*dot(vignette,vignette));
    col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,saturation);
    gl_FragColor=vec4(max(vec3(0.),col)*gain,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy+seed,vec2(.06711056,.00583715))));
    gl_FragColor.rgb+=(grain-.5)*.009;
  }`
 });
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,1);
 screen.add(new T.Mesh(new T.PlaneGeometry(2,2),pass));
 return (scene,focus,lens,fStop,t)=>{
  uniforms.focus.value=focus;
  uniforms.seed.value=t*317.;
  // Dimensions in metres. 36 mm horizontal gate. Limit blur in screen pixels.
  uniforms.radius.value=width*lens*lens/(72000*fStop*Math.max(.01,focus-lens/1000));
  renderer.setRenderTarget(image);renderer.render(scene,camera);
  renderer.setRenderTarget(null);renderer.render(screen,flat);
 };
}
