import {clean,unquoted} from './intent.js';

// Storyboards can suggest a cut on any shot. The performance audit only
// permits a black frame when the author explicitly names the final frame.
export function requestsBlackCut(text,{finalFrame=false}={}){
 const direction=clean(unquoted(text.replace(/“[^”]*”|"[^"]*"/g,' '))).replace(/\s+/g,' ');
 return direction.split(/[.!?;]/).some(part=>{
  if(/\b(?:no|not|never|avoid|don't|don’t|without|instead of|asla|degil|olmasin|istemiyorum|yok|yapma)\b/.test(part))return false;
  if(!finalFrame)return /\b(?:siyaha kes(?:iliyor|ilir|ilsin)?|cuts? to black)\b/.test(part);
  return /\bson karede[,]? siyaha kes(?:iliyor|ilir|ilsin)?\b/.test(part)||
   /\b(?:cuts? to black (?:on|at|for) (?:the )?(?:last|final) frame|(?:last|final) frame[,:]? cuts? to black)\b/.test(part);
 });
}
