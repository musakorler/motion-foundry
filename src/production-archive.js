// CLI import/restore take local paths. The assistant's read API accepts only
// snapshot IDs and model names from that snapshot's authenticated manifest.
import {createHash} from 'node:crypto';
import {
 closeSync,constants,fstatSync,lstatSync,mkdirSync,mkdtempSync,openSync,
 readdirSync,readSync,realpathSync,renameSync,rmSync,writeFileSync
} from 'node:fs';
import {basename,dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';
import {z} from 'zod';
import {run,tools} from './runtime.js';

const MiB=1024**2,perFile=512*MiB,total=2048*MiB,maxFiles=4096;
const hex=/^[0-9a-f]{64}$/,sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const stat=path=>lstatSync(path,{throwIfNoEntry:false});
const safePart=part=>part && !part.startsWith('.') && !/[<>:"/\\|?*\x00-\x1f\x7f]|[. ]$/.test(part) &&
 !/^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part) && Buffer.byteLength(part)<=255;
const validPath=s=>s.length<=512&&s.split('/').length<=24&&s.split('/').every(safePart);
const name=z.string().trim().min(1).max(160).regex(/^[^\x00-\x1f\x7f]+$/);
const file={bytes:z.int().min(0).max(perFile),hash:z.string().regex(hex)};
const movieSchema=z.strictObject({
 ...file,width:z.int().positive().max(8192),height:z.int().positive().max(8192),
 fps:z.number().positive().max(240),frames:z.int().positive(),duration:z.number().positive().max(3600),
 codec:z.enum(['h264','hevc','av1','vp9']),audio:z.boolean()
});
const archive=z.strictObject({
 version:z.literal(1),title:name,
 files:z.array(z.strictObject({path:z.string().refine(validPath),...file})).min(1).max(maxFiles),
 movie:movieSchema.optional()
});
const localPath=s=>{
 check(typeof s==='string'&&s.trim()&&!/^(?:[a-z]+:\/\/|\\\\|\/\/)/i.test(s),'Select a local path.');
 return resolve(s);
};
function contains(dir,candidate){
 const rel=relative(dir,candidate);
 return !isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep);
}
function root(ws){
 const dir=join(ws.projectDir,'productions');
 check(stat(ws.projectDir)?.isDirectory(),'Invalid projects directory.');
 if(!stat(dir))mkdirSync(dir,{recursive:true,mode:0o700});
 check(stat(dir)?.isDirectory(),'Invalid productions directory.');
 return realpathSync(dir);
}
function folder(ws,id){
 check(typeof id==='string'&&hex.test(id),'Invalid production ID.');
 const dir=join(root(ws),id);
 check(stat(dir)?.isDirectory(),'Missing or unsafe production snapshot.');
 return dir;
}

// Use bounded chunks and exclusive destinations. Source filenames never become
// paths in the archive. Scripts, HTML and other files stay inert, without +x.
function copy(file,limit,destination,collect=false){
 const info=stat(file);
 check(info?.isFile()&&info.size<=limit,'Use a regular file within the size limit. Links are not accepted.');
 const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0));
 let out;
 try{
  const before=fstatSync(fd);
  check(before.isFile()&&before.dev===info.dev&&before.ino===info.ino&&before.size===info.size,'File changed during import.');
  if(destination)out=openSync(destination,'wx',0o600);
  const hash=createHash('sha256'),buffer=Buffer.alloc(Math.min(MiB,info.size+1)),chunks=[];
  let bytes=0,n;
  while((n=readSync(fd,buffer,0,buffer.length,null))){
   bytes+=n;
   check(bytes<=info.size,'File grew during copy.');
   const part=buffer.subarray(0,n);
   hash.update(part);
   if(collect)chunks.push(Buffer.from(part));
   if(out!==undefined)writeFileSync(out,part);
  }
  check(bytes===info.size&&before.mtimeMs===fstatSync(fd).mtimeMs,'File changed during copy.');
  return {bytes,hash:hash.digest('hex'),...(collect?{data:Buffer.concat(chunks)}:{})};
 }finally{closeSync(fd);if(out!==undefined)closeSync(out)}
}
function checked(file,entry,destination,collect=false){
 const result=copy(file,entry.bytes,destination,collect);
 check(result.bytes===entry.bytes&&result.hash===entry.hash,'Archive integrity check failed.');
 return result.data;
}
function inventory(source){
 const files=[];
 let bytes=0,entries=0;
 function walk(dir,prefix){
  for(const item of readdirSync(dir)){
   if(item.startsWith('.')||['node_modules','__pycache__'].includes(item))continue;
   const path=prefix+item,child=join(dir,item),s=stat(child);
   check(++entries<=maxFiles*2&&validPath(path),'Unsupported filename or excessively large project tree.');
   if(s?.isDirectory()){walk(child,path+'/');continue}
   check(s?.isFile(),'Remove symlinks and special files before archiving.');
   check(!/\.(pem|key|p12|pfx)$/i.test(item),'Remove private keys before archiving.');
   bytes+=s.size;
   check(files.length<maxFiles&&bytes<=total&&s.size<=perFile,'Use at most 4096 files, 512 MiB each and 2 GiB total.');
   files.push(path);
  }
 }
 walk(source,'');
 check(files.length,'Select a non-empty project directory.');
 return files.sort();
}

async function probe(path){
 const {ffprobe}=tools();
 check(ffprobe,'FFprobe is required to import a movie.');
 try{
  const {stdout,stderr}=await run(ffprobe,['-v','error','-protocol_whitelist','file','-f','mov',
   '-enable_drefs','0','-use_absolute_path','0','-count_frames','-show_streams','-show_format',
   '-of','json','-i',path],{timeout:300000,maxBuffer:MiB,windowsHide:true});
  const {streams,format}=JSON.parse(stdout);
  const videos=streams.filter(x=>x.codec_type==='video'),[v]=videos;
  if(stderr.trim()||videos.length!==1)throw Error();
  const [num,den]=v.avg_frame_rate.split('/').map(Number);
  // Match the dimensions after FFmpeg autorotation, including older rotate tags.
  const rotation=Number(v.side_data_list?.find(x=>x.rotation!=null)?.rotation??v.tags?.rotate??0);
  const swap=Math.abs(rotation%180)===90;
  return {width:swap?v.height:v.width,height:swap?v.width:v.height,fps:num/den,frames:+v.nb_read_frames,duration:+(v.duration||format.duration),
   codec:v.codec_name,audio:streams.some(x=>x.codec_type==='audio')};
 }catch{throw Error('FFprobe could not decode the selected MP4. Check the file and try again.')}
}

export async function importProduction(ws,{source,title,movie}={}){
 title=name.parse(title);
 const input=localPath(source);
 check(stat(input)?.isDirectory(),'Select a project directory, not a symlink or ZIP file.');
 const src=realpathSync(input),store=root(ws);
 check(dirname(src)!==src&&!contains(src,store)&&!contains(store,src),'Keep the input outside the production archive.');
 const paths=inventory(src),tmp=mkdtempSync(join(store,'.import-'));
 try{
  let remaining=total;
  const files=paths.map((path,i)=>{
   const from=join(src,path);
   check(realpathSync(from)===from,'Source directory changed during import.');
   const asset=copy(from,Math.min(perFile,remaining),join(tmp,'asset-'+i));
   remaining-=asset.bytes;
   return {path,...asset};
  });
  let video;
  if(movie!==undefined){
   const input=localPath(movie),target=join(tmp,'movie.mp4');
   check(/\.mp4$/i.test(input),'Choose a local MP4 file.');
   video={...copy(input,perFile,target),...await probe(target)};
  }
  const data=archive.parse({version:1,title,files,movie:video});
  const manifest=JSON.stringify(data),id=sha(manifest),dest=join(store,id);
  writeFileSync(join(tmp,'manifest.json'),manifest,{flag:'wx',mode:0o600});
  if(!stat(dest)){
   try{renameSync(tmp,dest);return inspectProduction(ws,id)}
   catch(e){if(!['EEXIST','ENOTEMPTY'].includes(e.code))throw e}
  }
  return await verifyProduction(ws,id);
 }finally{rmSync(tmp,{recursive:true,force:true})}
}

export function inspectProduction(ws,id){
 const dir=folder(ws,id),manifest=join(dir,'manifest.json');
 const {hash,data}=copy(manifest,16*MiB,null,true);
 check(hash===id,'Archive manifest integrity check failed.');
 const parsed=archive.parse(JSON.parse(data.toString('utf8')));
 const {title,files,movie}=parsed;
 const bytes=files.reduce((n,f)=>n+f.bytes,0);
 check(bytes<=total&&files.every((f,i)=>!i||files[i-1].path<f.path),'Invalid production inventory.');
 const models=files.map(f=>f.path).filter(p=>/\.(glb|gltf)$/i.test(p));
 return {id,title,date:stat(manifest).mtime.toISOString(),bytes,models,files,
  ...(movie?{movie:{...movie,file:join(dir,'movie.mp4')}}:{})};
}
export function listProductions(ws){
 const rows=[];
 for(const id of readdirSync(root(ws)).filter(s=>hex.test(s))){
  try{
   const {files,...entry}=inspectProduction(ws,id);
   rows.push({...entry,fileCount:files.length});
  }catch{console.error('Skipping invalid production '+id.slice(0,12))}
 }
 return rows.sort((a,b)=>b.date.localeCompare(a.date));
}
export async function verifyProduction(ws,id){
 const item=inspectProduction(ws,id),dir=folder(ws,id);
 item.files.forEach((f,i)=>checked(join(dir,'asset-'+i),f));
 if(item.movie)checked(item.movie.file,item.movie);
 return {...item,verified:true};
}
export function productionHistory(ws){
 return listProductions(ws).flatMap(({id,title,date,movie})=>{
  if(!movie)return [];
  const info=stat(movie.file);
  if(!info?.isFile()||info.size!==movie.bytes)return [];
  return [{id,archiveId:id,title,date,engine:'external',file:movie.file,duration:movie.duration,
   passed:true,check:'FFprobe at import. Use production-verify to recheck integrity.'}];
 });
}

export function readArchiveModel(ws,id,path){
 check(typeof path==='string'&&validPath(path)&&/\.glb$/i.test(path),'Select a GLB path from this production.');
 const {files}=inspectProduction(ws,id),i=files.findIndex(f=>f.path===path);
 check(i>=0&&files[i].bytes<=32*MiB,'Select an archived GLB of at most 32 MiB.');
 const b=checked(join(folder(ws,id),'asset-'+i),files[i],null,true);
 check(b.length>=20&&b.readUInt32LE(0)===0x46546c67&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length&&
  b.readUInt32LE(12)>0&&b.readUInt32LE(12)<=b.length-20&&b.readUInt32LE(16)===0x4e4f534a,'Invalid binary glTF 2.0 model.');
 return b;
}

export async function restoreProduction(ws,id,destination){
 const dir=folder(ws,id),target=localPath(destination);
 const dest=join(realpathSync(dirname(target)),basename(target)),store=root(ws);
 check(!contains(store,dest),'Restore outside the production archive.');
 check(!stat(dest),'Choose a new, unused destination folder.');
 const {files}=await verifyProduction(ws,id);
 mkdirSync(dest,{mode:0o700});
 for(const [i,f] of files.entries()){
  const to=join(dest,f.path);
  mkdirSync(dirname(to),{recursive:true,mode:0o700});
  check(realpathSync(dirname(to))===dirname(to),'Unsafe restore directory.');
  checked(join(dir,'asset-'+i),f,to);
 }
 return {id,destination:dest,fileCount:files.length};
}

// Copy only the verified MP4 into a new private render directory. Never run files
// from the archive or pass a user-selected path to the renderer.
export function verifyProductionMovie(ws,id,destination){
 const {movie}=inspectProduction(ws,id);
 check(movie,'This production has no video.');
 checked(movie.file,movie,destination);
 return movie;
}
export async function stageProductionMovie(ws,id,destination){
 verifyProductionMovie(ws,id,destination);
 return probe(destination);
}
