// Position under constant gravity and linear drag. Use the analytic limit at
// zero drag, so evaluation does not depend on frame rate or render order.
export function ballistic(x,v,g,k,t){
 if(k*t<1e-5)return x+v*t+(.5*g-.5*k*v)*t*t;
 const travel=-Math.expm1(-k*t)/k;
 return x+v*travel+g*(t-travel)/k;
}
// Cubic Hermite, with nonuniform secants and monotonicity limiting.
// Euler tracks are unwrapped by the author, e.g. 350 -> 370 for a short turn.
export function sample(keys,t,key,fallback){
 if(t<=keys[0].at)return keys[0][key]??fallback;
 const i=keys.findIndex(x=>x.at>t);
 if(i<0)return keys.at(-1)[key]??fallback;
 const a=keys[i-1],b=keys[i],dt=b.at-a.at,u=(t-a.at)/dt;
 const prev=keys[i-2],next=keys[i+1];
 const slope=(x,y)=>x*y>0?2*x*y/(x+y):0;
 return fallback.map((base,j)=>{
  const value=k=>(k[key]??fallback)[j]??base;
  const v=value(a),w=value(b),d=(w-v)/dt;
  const m=prev?slope((v-value(prev))/(a.at-prev.at),d):d;
  const n=next?slope(d,(value(next)-w)/(next.at-b.at)):d;
  return v+(w-v)*u*u*(3-2*u)+dt*u*(1-u)*(m*(1-u)-n*u);
 });
}

// Analytic motion of a sphere above an infinite horizontal plane. Recompute
// from t=0 for every frame so isolated retakes and timeline seeks agree.
// The ground removes normal energy only. Tangential velocity stays constant.
export function spherePosition(origin,radius,{velocity,ground,gravity,restitution},t){
 const [x,y,z]=origin,[vx,vy,vz]=velocity;
 const base=ground+radius,h=y-base;
 const impact=Math.sqrt(vy*vy+2*gravity*h);
 const hit=vy<0?2*h/(impact-vy):(vy+impact)/gravity;
 let height=0;
 if(t<hit)height=h+t*(vy-.5*gravity*t);
 else if(restitution>0&&impact>0){
  const speed=impact*restitution,period=2*speed/gravity;
  let elapsed=t-hit,scale=1;
  if(restitution===1)elapsed%=period;
  else{
   const stop=period/(1-restitution);
   if(elapsed>=stop)return [x+vx*t,base,z+vz*t];
   const jumps=Math.floor(Math.log1p(-elapsed/stop)/Math.log(restitution));
   scale=restitution**jumps;
   elapsed-=stop*(1-scale);
  }
  height=elapsed*(speed*scale-.5*gravity*elapsed);
 }
 return [x+vx*t,base+Math.max(0,height),z+vz*t];
}
