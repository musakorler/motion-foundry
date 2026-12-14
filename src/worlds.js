// Each world is a content-addressed snapshot. It never points at a live image URL
// or mutable file. SHA-256 protects the identity pinned by an episode. It is not
// proof of authorship or a substitute for a trusted backup of the episode itself.
import {createHash, randomUUID} from 'node:crypto';
import {
  closeSync, constants, copyFileSync, fstatSync, linkSync, lstatSync, mkdirSync, openSync,
  readdirSync, readFileSync, rmSync, writeFileSync
} from 'node:fs';
import {join} from 'node:path';
import {crc32} from 'node:zlib';
import {z} from 'zod';

const MiB=1024**2, maxFile=24*MiB, maxImage=5*MiB, maxClip=12*MiB;
const hashPattern=/^[0-9a-f]{64}$/;
const name=z.string().min(1).max(60).regex(/^[^\u0000-\u001f\u007f]+$/).refine(s=>!!s.trim());
const common={
  id:z.string().regex(/^[a-z][a-z0-9-]{0,39}$/),
  name, role:z.enum(['location','character','prop']), ratio:z.number().positive().optional()
};
const image=z.strictObject({...common,data:z.string().max(4*Math.ceil(maxImage/3)+32),
  frames:z.int().min(1).max(32),rate:z.int().min(1).max(30)});
const videoSide=z.int().min(1).max(4096);
const video=z.strictObject({...common,clip:z.string().max(4*Math.ceil(maxClip/3)+32),
  videoWidth:videoSide,videoHeight:videoSide});
const original=z.strictObject({...common,builtin:z.enum(['sky','rover','bird','pavilion'])});
const fields={name,notes:z.string().max(2000).regex(/^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/),
  assets:z.array(z.union([image,original,video])).max(24)};
const draftSchema=z.strictObject(fields);
const storedSchema=z.strictObject({hash:z.string().regex(hashPattern),...fields});
const hash=value=>createHash('sha256').update(value).digest('hex');

function check(ok,message='Invalid or unsupported image. Use static PNG, JPEG or WebP.'){
  if(!ok)throw Error(message);
}
function dimensions(w,h){
  check(w>0&&h>0&&w<=8192&&h<=8192&&w*h<=16_000_000,
    'Each image must be at most 8192 pixels per side and 16 megapixels total.');
  return [w,h];
}

// Inspect container dimensions before the browser decodes pixels. Animated
// containers would advance on a separate clock. Only explicit sheets are timed.
export function png(b){
  check(b.length>=45&&b.subarray(0,8).toString('hex')==='89504e470d0a1a0a');
  let size,pixels=0;
  for(let i=8;i+12<=b.length;){
    const n=b.readUInt32BE(i),type=b.toString('latin1',i+4,i+8),end=i+8+n;
    check(end+4<=b.length&&crc32(b.subarray(i+4,end))===b.readUInt32BE(end));
    check(!['acTL','fcTL','fdAT'].includes(type),'Animated PNG is unsupported. Use a horizontal sprite sheet.');
    if(i===8){
      check(type==='IHDR'&&n===13);
      size=dimensions(b.readUInt32BE(i+8),b.readUInt32BE(i+12));
      check([1,2,4,8,16].includes(b[i+16])&&[0,2,3,4,6].includes(b[i+17])&&
        b[i+18]===0&&b[i+19]===0&&b[i+20]<=1);
    }else{
      check(type!=='IHDR');
      if(type==='IDAT')pixels+=n;
      if(type==='IEND'){
        check(!n&&pixels>0&&end+4===b.length);
        return size;
      }
    }
    i=end+4;
  }
  throw Error('Incomplete PNG image.');
}
export function jpeg(b){
  check(b.length>=12&&b.readUInt16BE(0)===0xffd8&&b.readUInt16BE(b.length-2)===0xffd9);
  let size,scans=0;
  for(let i=2;i<b.length;){
    check(b[i]===255);
    while(b[i]===255)i++;
    const marker=b[i++];
    if(marker===0xd9){
      check(i===b.length&&size&&scans);
      return size;
    }
    check(i+2<=b.length&&marker!==0&&marker!==0xd8&&marker!==0xdc);
    const len=b.readUInt16BE(i);
    check(len>=2&&i+len<=b.length);
    if(marker>=0xc0&&marker<=0xcf&&![0xc4,0xc8,0xcc].includes(marker)){
      check(!size&&[0xc0,0xc1,0xc2].includes(marker)&&len>=11&&b[i+2]===8);
      size=dimensions(b.readUInt16BE(i+5),b.readUInt16BE(i+3));
    }
    i+=len;
    if(marker===0xda){
      check(size&&len>=8&&++scans<=128);
      const start=i;
      while(i<b.length){
        if(b[i]!==255){i++;continue}
        const next=b[i+1];
        if(next===0||(next>=0xd0&&next<=0xd7)){i+=2;continue}
        break;
      }
      check(i>start);
    }
  }
  throw Error('Incomplete JPEG image.');
}
function webp(b){
  check(b.length>=26&&b.toString('latin1',0,4)==='RIFF'&&
    b.toString('latin1',8,12)==='WEBP'&&b.readUInt32LE(4)===b.length-8);
  let outer,size;
  for(let i=12;i<b.length;){
    check(i+8<=b.length);
    const type=b.toString('latin1',i,i+4),n=b.readUInt32LE(i+4),p=i+8;
    i=p+n+(n%2);
    check(i<=b.length&&type!=='ANIM'&&type!=='ANMF');
    if(type==='VP8X'){
      check(p===20&&n===10&&!(b[p]&2));
      outer=dimensions(1+b.readUIntLE(p+4,3),1+b.readUIntLE(p+7,3));
    }else if(type==='VP8L'){
      check(!size&&n>5&&b[p]===0x2f);
      const info=b.readUInt32LE(p+1);
      size=dimensions(1+(info&0x3fff),1+((info>>>14)&0x3fff));
    }else if(type==='VP8 '){
      check(!size&&n>10&&b.readUIntBE(p+3,3)===0x9d012a);
      size=dimensions(b.readUInt16LE(p+6)&0x3fff,b.readUInt16LE(p+8)&0x3fff);
    }
  }
  check(size&&(!outer||outer.every((n,i)=>n===size[i])));
  return size;
}

function embedded(uri,prefix,limit,budget){
  const encoded=uri.slice(prefix[0].length);
  check(encoded.length%4===0&&encoded.length<=4*Math.ceil(limit/3),'Invalid or oversized media.');
  const bytes=Buffer.from(encoded,'base64');
  check(bytes.length<=limit&&(budget.bytes+=bytes.length)<=16*MiB,
    'Use images up to 5 MiB, clips up to 12 MiB and at most 16 MiB per world.');
  check(bytes.toString('base64')===encoded,'Invalid base64 media.');
  return bytes;
}

// Check the container here. The browser must also decode it and confirm the
// declared dimensions and duration before using any frames in an episode.
function clipRatio(a,budget){
  check(++budget.clips<=3,'Use at most 3 clips per world.');
  check(a.videoWidth*a.videoHeight<=8_300_000,'Use clips of at most 8.3 megapixels.');
  const prefix=/^data:video\/(mp4|webm);base64,/.exec(a.clip);
  check(prefix,'Embed a local MP4 or WebM file.');
  const b=embedded(a.clip,prefix,maxClip,budget);
  if(prefix[1]==='mp4'){
    check(b.length>=16&&b.toString('latin1',4,8)==='ftyp'&&
      b.readUInt32BE(0)>=16&&b.readUInt32BE(0)<=b.length,'Invalid MP4 file type box.');
  }else{
    check(b.length>=12&&b.readUInt32BE(0)===0x1a45dfa3&&
      b.subarray(4,4096).includes('webm'),'Invalid WebM header.');
  }
  return a.videoWidth/a.videoHeight;
}

function assetRatio(a,budget){
  if(a.builtin)return a.builtin==='sky'||a.builtin==='pavilion'?16/9:1;
  if('clip' in a)return clipRatio(a,budget);
  const prefix=/^data:image\/(png|jpeg|webp);base64,/.exec(a.data);
  check(prefix,'Embed a local PNG, JPEG or WebP file.');
  const bytes=embedded(a.data,prefix,maxImage,budget);
  const [width,height]=({png,jpeg,webp})[prefix[1]](bytes);
  check((budget.pixels+=width*height)<=48_000_000,'Use at most 48 megapixels per world.');
  check(width%a.frames===0,'A horizontal sprite sheet must divide into equal-width frames.');
  return width/a.frames/height;
}

// Rebuild in fixed key order. Never rely on JSON key order supplied by a client.
// Built-in drawings also pin their source, normalizing checkout line endings.
function checked(input,stored){
  check(Array.isArray(input?.assets)&&input.assets.length<=24,'Use at most 24 assets per world.');
  const parsed=(stored?storedSchema:draftSchema).safeParse(input);
  check(parsed.success,'Invalid world fields. Check names, asset IDs, types and limits.');
  const {name,notes,assets}=parsed.data,ids=new Set(),budget={bytes:0,pixels:0,clips:0};
  for(const a of assets){
    check(!ids.has(a.id),'Asset IDs must be unique in a world.');
    ids.add(a.id);
    const ratio=assetRatio(a,budget);
    check((!stored&&a.ratio===undefined)||a.ratio===ratio,'Asset aspect ratio does not match the source.');
    a.ratio=ratio;
  }
  // Existing observatory-only worlds retain their original digest.
  const sources=new Set(assets.filter(a=>a.builtin).map(a=>a.builtin==='pavilion'?'pavilion':'observatory'));
  const artwork=[...sources].sort().map(file=>
    readFileSync(new URL('../engines/visual/'+file+'.js',import.meta.url),'utf8').replace(/\r\n/g,'\n'));
  const art=artwork.length?hash(artwork.join('\0')):null;
  const world={name,notes,assets:assets.map(({ratio,...asset})=>({...asset,ratio}))};
  const digest=hash(JSON.stringify({version:1,art,...world}));
  check(!stored||digest===parsed.data.hash,'World integrity check failed. Restore the pinned assets and matching artwork.');
  return {hash:digest,...world};
}

export function verifyWorld(world){return checked(world,true)}

function folder(ws){
  const dir=join(ws.projectDir,'worlds');
  mkdirSync(dir,{recursive:true,mode:0o700});
  check(lstatSync(dir).isDirectory(),'Invalid world directory.');
  return dir;
}
export function getWorld(ws,id){
  check(typeof id==='string'&&hashPattern.test(id),'Invalid world hash.');
  const file=join(folder(ws),id+'.json');
  check(lstatSync(file,{throwIfNoEntry:false})?.isFile(),'Pinned world missing. Restore the original snapshot.');
  const fd=openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0));
  try{
    const info=fstatSync(fd);
    check(info.isFile()&&info.size<=maxFile,'Invalid world snapshot.');
    const data=JSON.parse(readFileSync(fd,'utf8'));
    check(data?.hash===id,'Wrong world snapshot. Check the pinned hash.');
    return verifyWorld(data);
  }finally{closeSync(fd)}
}
export function listWorlds(ws){
  const worlds=[];
  for(const file of readdirSync(folder(ws)).sort()){
    if(!/^[0-9a-f]{64}\.json$/.test(file))continue;
    try{
      const {hash,name}=getWorld(ws,file.slice(0,64));
      worlds.push({hash,name});
    }catch{
      // Keep other series available. Opening the damaged ID will fail closed.
      console.error('Skipping unreadable world '+file.slice(0,12));
    }
  }
  return worlds;
}
export function createWorld(ws,input){
  const world=checked(input,false),dir=folder(ws),file=join(dir,world.hash+'.json');
  if(lstatSync(file,{throwIfNoEntry:false}))return getWorld(ws,world.hash);
  // Link a complete file atomically. Another writer cannot replace a snapshot.
  const tmp=join(dir,randomUUID()+'.tmp');
  writeFileSync(tmp,JSON.stringify(world)+'\n',{mode:0o600,flag:'wx'});
  try{
    try{linkSync(tmp,file)}
    catch(err){
      // Some portable drives do not support hard links. Still require an
      // exclusive create. A partial copy can never pass getWorld verification.
      if(!['ENOTSUP','EOPNOTSUPP','EPERM','ENOSYS'].includes(err.code))throw err;
      copyFileSync(tmp,file,constants.COPYFILE_EXCL);
    }
    return world;
  }catch(err){
    if(err.code==='EEXIST')return getWorld(ws,world.hash);
    throw err;
  }finally{rmSync(tmp,{force:true})}
}
export function demoWorld(ws){
  return createWorld(ws,{
    name:'Kepler',
    notes:'Dağ gözlemevinin turkuaz gece göğü, kehribar renkli araştırma robotu Mira ve kanatlı mekanik kuş Piko.',
    assets:[
      {id:'sky',name:'Kepler',role:'location',builtin:'sky'},
      {id:'rover',name:'Mira',role:'character',builtin:'rover'},
      {id:'bird',name:'Piko',role:'character',builtin:'bird'}
    ]
  });
}

export function pavilionWorld(ws){
  return createWorld(ws,{
    name:'Pavilion',notes:'Coastal arcade. A study in light and form.',
    assets:[{id:'pavilion',name:'Pavilion',role:'location',builtin:'pavilion'}]
  });
}
