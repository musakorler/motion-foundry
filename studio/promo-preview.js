import {drawPromo,disposePromo} from './promo-art.js'

// A visual monitor, not an encoded export. The editable project is read on
// each draw, so changing a line never requires a second copy of the timeline.
export function promoPreview(container,p,t,labelOf){
 const {scenes,footage}=p.promo
 const element=(tag,cls,text='')=>{
  const n=document.createElement(tag)
  n.className=cls
  n.textContent=text
  return n
 }
 if(footage){
  container.replaceChildren(element('p','promo-monitor-note',t(
   'Bu plan kaynak video içeriyor. Görüntü ve metin yerleşimini dışa aktarılan MP4 dosyasında kontrol et.',
   'This plan uses source footage. Review the picture and text placement in the exported MP4.')))
  return ()=>{}
 }

 const monitor=element('section','promo-monitor')
 const heading=t('Sessiz önizleme','Silent preview')
 monitor.setAttribute('aria-label',heading)
 const top=element('div','promo-monitor-top')
 const sceneName=element('span','promo-monitor-scene')
 top.append(element('strong','',heading),sceneName)
 const stage=element('div','promo-monitor-stage')
 const canvas=element('canvas','')
 canvas.width=p.width
 canvas.height=p.height
 canvas.setAttribute('role','img')
 const ctx=canvas.getContext('2d',{alpha:false})
 stage.append(canvas)
 const warning=element('p','promo-monitor-note')
 warning.hidden=true
 stage.append(warning)
 const bar=element('div','promo-monitor-controls')
 const play=element('button','promo-monitor-play')
 play.type='button'
 const frameCount=Math.round(p.fps*p.duration)
 const timeline=element('div','promo-monitor-timeline')
 const scrub=element('input','')
 scrub.type='range'
 scrub.min='0'
 scrub.max=String(frameCount-1)
 scrub.step='1'
 scrub.setAttribute('aria-label',t('Kare seç','Select frame'))
 const ticks=element('div','promo-monitor-ticks')
 ticks.setAttribute('aria-hidden','true')
 for(const scene of scenes.slice(1)){
  const tick=element('span','')
  tick.style.left=(100*scene.start/p.duration)+'%'
  ticks.append(tick)
 }
 timeline.append(scrub,ticks)
 const counter=element('span','promo-monitor-time')
 bar.append(play,timeline,counter)
 monitor.append(top,stage,bar)
 container.replaceChildren(monitor)
 let frame=0,request=null,dialog=null
 const pad=n=>String(n).padStart(2,'0')
 const code=f=>[Math.floor(f/(60*p.fps)),Math.floor(f/p.fps)%60,f%p.fps].map(pad).join(':')
 function paint(value){
  frame=Math.min(frameCount-1,Math.max(0,Math.round(value)))
  const seconds=frame/p.fps
  try {
   drawPromo(ctx,p,seconds)
   canvas.hidden=false
   warning.hidden=true
  } catch(error) {
   if(error.code!=='WEBGL_UNAVAILABLE')throw error
   canvas.hidden=true
   warning.hidden=false
   warning.textContent=t('3B önizleme için WebGL 2 gerekli. Tarayıcıda grafik hızlandırmayı aç veya 2B seç.',
    '3D preview requires WebGL 2. Enable browser graphics acceleration or select 2D.')
  }
  const index=scenes.findIndex(scene=>frame<Math.round(scene.end*p.fps))
  sceneName.textContent=t('Sahne ','Scene ')+(index+1)+' / '+scenes.length+' · '+labelOf(scenes[index].kind)
  canvas.setAttribute('aria-label',scenes[index].headline||heading)
  scrub.value=String(frame)
  scrub.setAttribute('aria-valuetext',t('Kare ','Frame ')+frame+' · '+code(frame))
  counter.textContent=code(frame)
 }
 function stop(){
  if(request!==null)cancelAnimationFrame(request)
  request=null
  dialog?.removeEventListener('close',stop)
  dialog=null
  play.textContent=t('Oynat','Play')
 }
 play.onclick=()=>{
  if(request!==null){stop();return}
  if(frame===frameCount-1)paint(0)
  const start=performance.now(),first=frame
  dialog=monitor.closest('dialog')
  dialog?.addEventListener('close',stop)
  play.textContent=t('Durdur','Pause')
  function tick(now){
   if(!monitor.isConnected||(dialog&&!dialog.open)){stop();return}
   const next=first+Math.max(0,Math.floor((now-start)*p.fps/1000))
   if(next!==frame)paint(next)
   if(frame===frameCount-1)stop()
   else request=requestAnimationFrame(tick)
  }
  request=requestAnimationFrame(tick)
 }
 monitor.closest('dialog')?.addEventListener('close',()=>disposePromo(ctx),{once:true})
 scrub.oninput=()=>{stop();paint(scrub.valueAsNumber)}
 stop()
 paint(0)
 return function refresh(sceneIndex,pose){
  stop()
  const scene=scenes[sceneIndex]
  if(!scene)return paint(frame)
  if(pose==='from')return paint(scene.start*p.fps)
  if(pose==='to')return paint(scene.end*p.fps-1)
  paint((scene.start+scene.end)*.5*p.fps)
 }
}
