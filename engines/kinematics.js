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
