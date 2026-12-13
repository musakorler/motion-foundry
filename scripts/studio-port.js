// A port already in use may be a different checkout or an unrelated program.
// Only open the URL returned by a successful bind in this process.
export async function startStudio(listen,requested){
 const explicit=requested!==undefined&&requested!=='';
 if(explicit&&(!/^\d+$/.test(requested)||Number(requested)>65535))
  throw Error('MOTION_PORT must be a port number between 0 and 65535.');
 const port=explicit?Number(requested):4318;
 try{return await listen(port)}
 catch(e){
  if(e.code!=='EADDRINUSE')throw e;
  if(explicit)throw Error('MOTION_PORT '+port+' is in use. Unset MOTION_PORT to choose a free port.');
  return listen(0);
 }
}
