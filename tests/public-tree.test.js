import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {checkPath,checkPublic} from '../scripts/check-public.mjs';

test('Public release filters private folders, generated media, modified samples and credentials',()=>{
 for(const path of ['.env.local','notes/.mcp.json','project/secret.pem','projects/customer.json','tmp/line.WAV','mix.vtt','exports/new/private.txt','examples/voices/tr-female.wav'])
  assert.throws(()=>checkPath(path,Buffer.from('fixture')),/private/);
 assert.throws(()=>checkPath('file.txt',Buffer.from('ghp_'+'a'.repeat(36))),/credential/);
 checkPath('examples/voices/tr-female.wav',readFileSync(new URL('../examples/voices/tr-female.wav',import.meta.url)));
});

test('Readme avoids tracking embeds and all relative destinations exist in the package',()=>{
 const file=new URL('../README.md',import.meta.url);
 const readme=readFileSync(file,'utf8');
 assert.doesNotMatch(readme,/!\[[^\]]*\]\(https?:|<iframe|<script|<img\b/i);
 for(const [,target] of readme.matchAll(/\]\(([^)]+)\)/g)){
  if(target.startsWith('https://'))continue;
  assert.ok(existsSync(new URL(target,file)),target);
 }
});

// Installations from release archives have no Git tree to inspect.
if(existsSync(new URL('../.git',import.meta.url))){
 test('Committed release tree contains only approved public files',()=>checkPublic());
}
