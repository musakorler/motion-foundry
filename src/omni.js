// Compatibility for callers using the original single-provider API.
// Never let a caller route a Google key to another provider.
import {generateClip,models} from './providers.js';

export async function generateOmni(ws,input,onStage=()=>{},fetchImpl=globalThis.fetch,providerKey=process.env.MOTION_GEMINI_KEY){
 if(!input||typeof input!=='object'||'model' in input||'resolution' in input)
  throw Error('Review the Gemini clip settings.');
 const model=models.find(item=>item.env==='MOTION_GEMINI_KEY');
 return generateClip(ws,{...input,model:model.id,resolution:'720p'},onStage,providerKey,fetchImpl);
}
