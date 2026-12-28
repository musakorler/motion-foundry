// Select a graphics backend before starting FFmpeg. An unavailable driver can
// trigger one fresh software session. Once encoding starts we never replay it.
const common=['--disable-background-networking','--disable-extensions','--disable-sync','--no-first-run'];
const software=['--enable-unsafe-swiftshader','--use-angle=swiftshader'];

export function deviceType(renderer){
 if(!renderer)return 'unverified';
 if(/swiftshader|llvmpipe|softpipe|software|microsoft basic render|lavapipe|mesa offscreen/i.test(renderer))return 'software';
 return /apple (?:m\d|a\d|gpu)|nvidia|geforce|radeon|intel.*(?:graphics|arc)|adreno|mali-/i.test(renderer)
  ?'hardware-reported':'unverified';
}

// Runs inside the same isolated page as the actual scene. Use a tiny canvas
// without touching the target's context type or its antialiasing settings.
export function probeWebGL(needsFloat){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=4;
 const gl=canvas.getContext('webgl2');
 if(!gl||gl.isContextLost())return {reason:'webgl2'};
 try{
  const pixel=new Uint8Array(4);
  gl.clearColor(.25,.5,.75,1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.readPixels(1,1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
  if(gl.getError()!==gl.NO_ERROR||pixel.some((v,i)=>Math.abs(v-[64,128,191,255][i])>2))return {reason:'readback'};
  if(needsFloat){
   if(!gl.getExtension('EXT_color_buffer_float')&&!gl.getExtension('EXT_color_buffer_half_float'))return {reason:'float-buffer'};
   const texture=gl.createTexture(),frame=gl.createFramebuffer();
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,4,4);
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE||gl.getError()!==gl.NO_ERROR)return {reason:'float-buffer'};
  }
  const debug=gl.getExtension('WEBGL_debug_renderer_info');
  return {renderer:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):''};
 }finally{
  gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
}

export async function startRenderer({launch,chrome,preferGPU,needsFloat,prepare}){
 async function open(automatic,fallback=null){
  let browser,reason='launch',device='software';
  try{
   browser=await launch({executablePath:chrome,headless:true,args:[...common,...(automatic?['--enable-gpu']:software)]});
   const page=await browser.newPage();
   await page.setOfflineMode(true);
   if(automatic){
    reason='webgl2';
    const probe=await page.evaluate(probeWebGL,needsFloat);
    if(probe.reason){reason=probe.reason;throw Error('WebGL probe failed.')}
    device=deviceType(probe.renderer);
   }
   reason='first-frame';
   const readFrame=await prepare(page);
   // Use the checked frame exactly once. A second draw would double count
   // the first shot's subjects in cinema framing reports.
   const first=automatic?await readFrame(0):null;
   if(automatic&&(!first||first.length<4||first.readUInt16BE(0)!==0xffd8||first.readUInt16BE(first.length-2)!==0xffd9))
    throw Error('Invalid JPEG from frame zero.');
   return {browser,page,readFrame,first,backend:{
    requested:preferGPU?'auto':'swiftshader',selected:automatic?'chrome-auto':'swiftshader',device,fallback
   }};
  }catch(error){
   if(browser)await browser.close().catch(()=>{});
   if(automatic)return open(false,reason);
   throw error;
  }
 }
 return open(preferGPU);
}
