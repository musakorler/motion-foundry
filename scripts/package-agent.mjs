// Package only a committed tree. The outer package has no dependencies or install
// hooks. npx runs the explicit command, then npm ci installs the inner lock once.
import {checkPublic} from './check-public.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';

const out=resolve(process.argv[2]||'mf.tgz');
const cwd=resolve(import.meta.dirname,'..');
const git=(...args)=>execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
const commit=git('rev-parse','HEAD');
checkPublic(commit);
const {version,engines}=JSON.parse(git('show',commit+':package.json'));
const bin='app/scripts/install-agent.mjs';
for(const f of [bin.slice(4),'scripts/agent-register.mjs','scripts/agent-check.mjs','src/chat.js','package-lock.json']){
 git('cat-file','-e',commit+':'+f);
}
const scratch=mkdtempSync(join(tmpdir(),'mf-release-'));
try{
 const file=join(scratch,'package.json');
 writeFileSync(file,JSON.stringify({
  name:'motion-foundry-agent',version,private:true,engines,bin:{'motion-foundry':bin},
  repository:'github:musakorler/motion-foundry',motionFoundryCommit:commit
 },null,2)+'\n');
 git('archive','--format=tar.gz','--output='+out,'--prefix=package/','--add-file='+file,'--prefix=package/app/',commit);
 console.log('GitHub installer',version,commit,out);
}finally{rmSync(scratch,{recursive:true,force:true})}
