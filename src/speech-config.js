// The host alone supplies executable and model paths. Never accept paths,
// switches or voice identities from a project, a browser or a connector.
import {accessSync,constants,statSync} from 'node:fs';
import {isAbsolute} from 'node:path';

export function speechConfig(kind){
 const prefix=kind==='whisper'?'MOTION_WHISPER':'MOTION_PIPER';
 const bin=process.env[prefix+'_BIN'],model=process.env[prefix+'_MODEL'];
 const ok=(file,mode)=>{
  try{
   if(!file||!isAbsolute(file))return false;
   const s=statSync(file);
   if(!s.isFile()||!s.size)return false;
   accessSync(file,mode);
   return true;
  }catch{return false}
 };
 const ready=ok(bin,constants.X_OK)&&ok(model,constants.R_OK)&&
  (kind==='whisper'||model.endsWith('.onnx')&&ok(model+'.json',constants.R_OK));
 return {ready,bin,model,prefix};
}
export const speechOptions=()=>({
 whisper:speechConfig('whisper').ready,piper:speechConfig('piper').ready,inferenceTested:false
});
