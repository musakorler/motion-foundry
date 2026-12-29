// Inspect dark edge runs in the same 64x36 luma samples used for QA.
// A smooth ramp gets flagged for review. A hard black hold needs a direction.
export function edgeReview(buffer,fps,{intro=false,outro=false,expectFinalBlack=false}={}){
 const stride=64*36,n=buffer.length/stride,limit=Math.min(Math.floor(n/3),Math.ceil(fps));
 function check(reverse,declared){
  const peak=i=>{
   const j=(reverse?n-1-i:i)*stride;
   let max=0;
   for(let k=j;k<j+stride;k++)max=Math.max(max,buffer[k]);
   return max;
  };
  let count=0;
  while(count<n&&peak(count)<6)count++;
  if(!count||count>limit||count+3>=n)return 0;
  if(declared)return count;
  // A lone decoder glitch followed by a sudden cut is not a fade.
  const a=peak(count),b=peak(count+1),c=peak(count+2),d=peak(count+3);
  return a<65&&a+2<=b&&b+2<=c&&c+2<=d&&d-a>=14?count:0;
 }
 const opening=check(false,intro),closing=expectFinalBlack?0:check(true,outro);
 return {opening,closing,frames:opening+closing};
}
