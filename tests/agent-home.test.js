import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,existsSync,writeFileSync,readFileSync} from 'node:fs';
import {rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {locations,materialize,installSkill} from '../scripts/agent-home.mjs';

function lab(t){
 const home=mkdtempSync(join(tmpdir(),'mf chat home '));
 t.after(()=>rmSync(home,{recursive:true,force:true}));
 return home;
}
const commit='b'.repeat(40);
test('GitHub payload expands once in a private persistent folder and preserves projects',t=>{
 const home=lab(t),cache=join(home,'download');
 const {root}=locations('codex',{HOME:home},'darwin');
 mkdirSync(cache);
 writeFileSync(join(cache,'file.js'),'release');
 writeFileSync(join(cache,'.npmignore'),'projects/');
 assert.ok(materialize(cache,root,commit));
 assert.equal(readFileSync(join(root,'.gitignore'),'utf8'),'projects/');
 mkdirSync(join(root,'projects'));
 writeFileSync(join(root,'projects','my film'),'mine');
 assert.equal(materialize(cache,root,commit),false);
 assert.throws(()=>materialize(cache,root,'a'.repeat(40)),/Preserved/);
 writeFileSync(join(root,'file.js'),'custom');
 assert.throws(()=>materialize(cache,root,commit),/Preserved/);
 assert.equal(readFileSync(join(root,'projects','my film'),'utf8'),'mine');
 assert.equal(readFileSync(join(root,'file.js'),'utf8'),'custom');
});
test('Never replace another installation, copy local media or enable unrelated clients',t=>{
 const home=lab(t),cache=join(home,'cache');
 const env={HOME:home,CLAUDE_CONFIG_DIR:join(home,'my assistant')};
 const a=locations('codex',env,'linux'),b=locations('claude',env,'linux');
 assert.throws(()=>locations('all',env));
 assert.equal(a.root,b.root);
 assert.equal(b.skill,join(env.CLAUDE_CONFIG_DIR,'skills','motion-foundry'));
 mkdirSync(join(cache,'exports'),{recursive:true});
 assert.throws(()=>materialize(cache,a.root,commit),/local state/);
 assert.equal(existsSync(a.root),false);
 assert.equal(installSkill(a.skill,a.root),'added');
 assert.equal(installSkill(a.skill,a.root),'existing');
 const file=join(a.skill,'SKILL.md');
 assert.ok(readFileSync(file,'utf8').includes('render_brief'));
 assert.ok(!existsSync(b.skill));
 writeFileSync(file,'my instructions');
 assert.throws(()=>installSkill(a.skill,a.root),/Existing skill/);
 assert.equal(readFileSync(file,'utf8'),'my instructions');
});
