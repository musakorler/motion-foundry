// Generate the exact same standalone file for the release and GitHub's source ZIP.
import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {demoWorld,pavilionWorld} from '../src/worlds.js';

process.chdir(join(import.meta.dirname,'..'));
const scratch=mkdtempSync(join(tmpdir(),'foundry-browser-'));
const read=p=>readFileSync(p,'utf8').replace(/\r\n/g,'\n');
const sha=buf=>createHash('sha256').update(buf).digest('base64');
try{
 const world=demoWorld({projectDir:scratch});
 const buildOptions={entryPoints:['portable/start.js'],bundle:true,write:false,format:'iife',platform:'browser',
  minify:true,legalComments:'inline',target:['chrome110','safari16.4'],define:{__KEPLER__:JSON.stringify(world),__PAVILION__:JSON.stringify(pavilionWorld({projectDir:scratch}))}};
 const js=(await build(buildOptions)).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
 const css=read('portable/style.css')+read('studio/board.css');
 const page=read('portable/template.html')
  .replace('@@HASH@@',()=>sha(js)).replace('@@CSS@@',()=>css).replace('@@JS@@',()=>js);
 if(process.argv.includes('--check')){
  if(read('START.html')!==page)throw Error('Rebuild START.html with npm run build:portable');
 }else writeFileSync('START.html',page);
 console.log('Standalone studio · '+Buffer.byteLength(page)+' bytes');
}finally{rmSync(scratch,{recursive:true,force:true})}
