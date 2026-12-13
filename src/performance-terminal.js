// Interactive terminal only. Keys never appear in shell history or argv.
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {read} from './projects.js';
import {perform} from './performance.js';

export async function performanceTerminal(ws,file,options){
 const input=process.stdin,screen=process.stderr;
 if(!input.isTTY||!screen.isTTY||options.render||options.approval!==undefined||options.audit)
  throw Error('Use --interactive alone in your own terminal with a project and optional --mode or --dialogue.');
 let muted=false;
 const output=new Writable({write(data,encoding,done){if(!muted)screen.write(data);done()}});
 const rl=createInterface({input,output,terminal:true,historySize:0});
 const ask=async(question,secret=false)=>{
  screen.write(question);muted=secret;
  try{return (await rl.question('')).trim()}
  finally{muted=false;if(secret)screen.write('\n')}
 };
 const stop=()=>{rl.close();process.exitCode=130};
 rl.on('SIGINT',stop);
 try{
  let plan=await perform(ws,file,options);
  if(plan.route==='blocked')return plan;
  const tr=read(file).brief.language==='tr';
  const t=(a,b)=>tr?a:b;
  const cancelled={status:'cancelled',sent:false,rendered:false};
  if(plan.route==='local'){
   screen.write(JSON.stringify(plan,null,2)+'\n');
   const yes=await ask(t('İzinli görüntü ve seslerle yerel denemeyi başlatmak için YEREL yazın. ','Type LOCAL to run with authorized local materials. '));
   if(yes!==(tr?'YEREL':'LOCAL'))return cancelled;
   return await perform(ws,file,{...options,render:true});
  }
  if(!plan.cloud.configured){
   screen.write(t('Bulut önerildi. Sağlayıcıya istek yapılmadı. Çıkmak için Enter tuşuna basın.\n','Cloud suggested. Nothing sent. Press Enter to cancel.\n'));
   const key=await ask(t('Kişisel fal anahtarı (gizli, bu oturum için) ','Personal fal key (hidden, this session only) '),true);
   if(!key)return cancelled;
   options={...options,key};
   plan=await perform(ws,file,options);
  }
  if(plan.route!=='cloud'||!plan.payment)throw Error('Production plan changed. Start a fresh preview.');
  screen.write(JSON.stringify(plan.cloud,null,2)+'\n');
  const yes=await ask(t('Yukarıdaki metin ve görseller fal / Seedance hizmetine iletilecek. Ücreti ve koşulları inceleyin. 18 yaşını doldurduysanız, gerekli izinleriniz varsa ve tek ücretli isteği kabul ediyorsanız ONAY yazın. Diğer yanıtlar iptal eder. ',
    'Review pricing and terms. The text and pictures above will go to fal / Seedance. If you are 18+, have permission and approve one paid request, type APPROVE. Anything else cancels. '));
  if(yes!==(tr?'ONAY':'APPROVE'))return cancelled;
  return await perform(ws,file,{...options,approval:plan.payment.token});
 }finally{rl.close()}
}
