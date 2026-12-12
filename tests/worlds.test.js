import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {
  mkdtempSync,rmSync,readFileSync,writeFileSync,statSync,truncateSync
} from 'node:fs';
import {crc32} from 'node:zlib';
import {workspace} from '../src/projects.js';
import {createWorld,getWorld,listWorlds,verifyWorld,demoWorld} from '../src/worlds.js';

function temp(t){
  const dir=mkdtempSync(join(tmpdir(),'Motion world '));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return workspace(dir);
}
const path=(ws,w)=>join(ws.projectDir,'worlds',w.hash+'.json');
// Original flat 4 × 2 teal raster in each supported format, with no external files.
const [png,jpeg,webp]=[
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEklEQVR4AWKy7O78j4yZGNAAAAAA///0fyc4AAAABklEQVQDAOYwCTXmbO9wAAAAAElFTkSuQmCC',
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAACAAQDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAABgf/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCaAI0Sf//Z',
  'data:image/webp;base64,UklGRjYAAABXRUJQVlA4ICoAAABwAQCdASoEAAIAAUAmJaACdAFAAAD+5fo7s1he0c/+YJ/7/f9/vJcAAAA='
];
const hero={id:'bee',name:'Arı',role:'character',data:png,frames:2,rate:12};
const draft={name:'Kovan',notes:'Aynı bal rengi.',assets:[hero]};

test('Stable identity across reloads, key order, backups and identical submissions',t=>{
  const ws=temp(t),world=createWorld(ws,draft);
  assert.match(world.hash,/^[0-9a-f]{64}$/);
  assert.equal(world.assets[0].ratio,1);
  const before=statSync(path(ws,world));
  const again=createWorld(ws,{assets:world.assets,notes:draft.notes,name:draft.name});
  assert.deepEqual(world,again);
  assert.equal(statSync(path(ws,world)).ino,before.ino);
  const reopened=workspace(ws.base);
  assert.deepEqual(getWorld(reopened,world.hash),world);
  assert.deepEqual(listWorlds(reopened),[{hash:world.hash,name:'Kovan'}]);
  const verified=verifyWorld(JSON.parse(JSON.stringify(world)));
  const {hash,...backup}=verified;
  assert.equal(createWorld(temp(t),backup).hash,hash);
  assert.throws(()=>createWorld(ws,world));
});

test('A new drawing, sprite rate, character or story note forms a new revision without modifying the old one',t=>{
  const ws=temp(t),original=createWorld(ws,draft);
  for(const input of [
    {...draft,notes:'Bal rengi. Geceleri mavi.'},
    {...draft,assets:[{...hero,name:'Yıldız'}]},
    {...draft,assets:[{...hero,rate:8}]},
    {...draft,assets:[{...hero,data:jpeg}]},
    {...draft,assets:[{...hero,data:webp}]}
  ]){
    const version=createWorld(ws,input);
    assert.notEqual(version.hash,original.hash);
    assert.deepEqual(getWorld(ws,version.hash),version);
    assert.throws(()=>verifyWorld({...version,hash:original.hash}));
  }
  assert.equal(listWorlds(ws).length,6);
  assert.deepEqual(getWorld(ws,original.hash),original);
});

test('Changed, swapped, missing or oversized snapshots cannot replace a locked identity',t=>{
  const ws=temp(t),world=createWorld(ws,draft),file=path(ws,world);
  writeFileSync(file,JSON.stringify({...world,notes:'tampered'}));
  assert.throws(()=>getWorld(ws,world.hash),/integrity/);
  assert.throws(()=>createWorld(ws,draft),/integrity/);
  assert.equal(JSON.parse(readFileSync(file)).notes,'tampered');
  const other=createWorld(ws,{...draft,assets:[]});
  writeFileSync(file,JSON.stringify(other));
  assert.throws(()=>getWorld(ws,world.hash),/Wrong world/);
  truncateSync(file,24*1024**2+1);
  assert.throws(()=>getWorld(ws,world.hash),/snapshot/);
  rmSync(file);
  assert.throws(()=>getWorld(ws,world.hash),/missing/);
  assert.throws(()=>getWorld(ws,'../'+world.hash));
});

function changePNG(edit){
  const b=Buffer.from(png.split(',')[1],'base64');
  edit(b);
  b.writeUInt32BE(crc32(b.subarray(12,29)),29);
  return 'data:image/png;base64,'+b.toString('base64');
}
test('Only embedded stills or valid sprite strips of known size can be pinned',t=>{
  const ws=temp(t);
  for(const change of [
    {data:'https://example.org/a.png'},{data:'data:image/svg+xml;base64,PHN2Zy8+'},
    {data:png.replace('png','jpeg')},{data:jpeg.slice(0,-4)},{data:webp.slice(0,-4)},
    {data:changePNG(b=>b.writeUInt32BE(8193,16))},
    {data:changePNG(b=>{b.writeUInt32BE(4096,16);b.writeUInt32BE(4096,20)})},
    {data:png+' '},{frames:3},{rate:0},{frames:0},{ratio:2},{id:'../x'},
    {url:'https://example.org'},{builtin:'sky'}
  ])assert.throws(()=>createWorld(ws,{...draft,assets:[{...hero,...change}]}));
  assert.throws(()=>createWorld(ws,{...draft,assets:[hero,hero]}));
  assert.throws(()=>createWorld(ws,{...draft,assets:[{id:'x',name:'X',role:'prop',builtin:'other'}]}));
  assert.deepEqual(listWorlds(ws),[]);
});

test('Bundled cast and environment are locked together and can be extended without changing the demo',t=>{
  const ws=temp(t),sample=demoWorld(ws);
  assert.deepEqual(sample.assets.map(a=>a.id),['sky','rover','bird']);
  assert.deepEqual(sample.assets.map(a=>a.ratio),[16/9,1,1]);
  assert.deepEqual(getWorld(ws,sample.hash),sample);
  const changed=createWorld(ws,{...draft,assets:[...sample.assets,hero]});
  assert.notEqual(changed.hash,sample.hash);
  assert.deepEqual(demoWorld(ws),sample);
});

test('Animated containers, excessive asset counts and aggregate decoded pixels are rejected',t=>{
  const ws=temp(t);
  const raw=Buffer.from(png.split(',')[1],'base64');
  const animation=Buffer.alloc(20);
  animation.writeUInt32BE(8);
  animation.write('acTL',4);
  animation.writeUInt32BE(2,8);
  animation.writeUInt32BE(crc32(animation.subarray(4,16)),16);
  const apng='data:image/png;base64,'+Buffer.concat([raw.subarray(0,33),animation,raw.subarray(33)]).toString('base64');
  assert.throws(()=>createWorld(ws,{...draft,assets:[{...hero,data:apng}]}),/Animated/);
  const large=changePNG(b=>{b.writeUInt32BE(4000,16);b.writeUInt32BE(4000,20)});
  const assets=Array.from({length:4},(_,i)=>({...hero,id:'actor-'+i,data:large}));
  assert.throws(()=>createWorld(ws,{...draft,assets}),/48 megapixels/);
  assert.throws(()=>createWorld(ws,{...draft,assets:Array(25).fill(hero)}),/24 assets/);
  assert.deepEqual(listWorlds(ws),[]);
});

// Container headers test identity and validation only. Browser decoding is a
// separate check at preview and render time.
const videoURI=(type,bytes)=>'data:video/'+type+';base64,'+bytes.toString('base64');
const mp4Header=Buffer.from('000000186674797069736f6d0000020069736f6d6d703431','hex');
const mp4=videoURI('mp4',mp4Header);
const webm=videoURI('webm',Buffer.from('1a45dfa3874282847765626d','hex'));
const clip={id:'field',name:'Meadow',role:'location',clip:mp4,videoWidth:1920,videoHeight:1080};

test('Clips retain their exact bytes and dimensions without changing existing image world identities',t=>{
  const ws=temp(t);
  assert.equal(createWorld(ws,draft).hash,'d39c61f8ccb61f51cfe1cd693f1d794dc85def7b912276e41dd58a613bc02457');
  const input={...draft,assets:[hero,clip,{...clip,id:'tree',clip:webm}]};
  const w=createWorld(ws,input);
  assert.equal(w.assets[1].ratio,16/9);
  assert.equal(w.assets[2].clip,webm);
  assert.deepEqual(getWorld(ws,w.hash),w);
  const changed=structuredClone(w);
  changed.assets[1].clip=webm;
  assert.throws(()=>verifyWorld(changed),/integrity/);
  const resized=structuredClone(w);
  resized.assets[1].videoWidth=1280;
  resized.assets[1].videoHeight=720;
  assert.throws(()=>verifyWorld(resized),/integrity/);
});

test('Clip uploads enforce source, container, ratio, dimensions, count and world size limits',t=>{
  const ws=temp(t);
  for(const alteration of [
    {clip:'https://example.org/movie.mp4'},{clip:'file:///movie.webm'},{clip:png},
    {clip:mp4.replace('mp4','webm')},{clip:webm.replace('webm','mp4')},
    {clip:mp4+'\n'},{clip:mp4+'!!!!'},{clip:mp4.slice(0,-4)},{clip:''},
    {videoWidth:0},{videoHeight:4097},{videoWidth:3.1},{videoWidth:4096,videoHeight:2160},
    {videoHeight:undefined},{ratio:1},{frames:1},{data:png}
  ])assert.throws(()=>createWorld(ws,{...draft,assets:[{...clip,...alteration}]}));
  const many=Array.from({length:4},(_,i)=>({...clip,id:'clip-'+i}));
  assert.throws(()=>createWorld(ws,{...draft,assets:many}),/3 clips/);
  const bytes=Buffer.alloc(8*1024**2+1);
  mp4Header.copy(bytes);
  const large=videoURI('mp4',bytes);
  assert.throws(()=>createWorld(ws,{...draft,assets:many.slice(0,2).map(a=>({...a,clip:large}))}),/16 MiB/);
  const oversized=mp4+'A'.repeat(16*1024**2);
  assert.throws(()=>createWorld(ws,{...draft,assets:[{...clip,clip:oversized}]}));
  assert.deepEqual(listWorlds(ws),[]);
});
