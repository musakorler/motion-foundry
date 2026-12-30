import {test} from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {installSkill,isKnownReleaseMarker,materialize,skillStatus,skillText,upgradeRelease} from '../scripts/agent-home.mjs';

const read=file=>readFileSync(file,'utf8');
const from='a'.repeat(40),to='b'.repeat(40);
function lab(t){
 const tmp=mkdtempSync(join(tmpdir(),'mf upgrade Çekim alanı '));
 t.after(()=>rmSync(tmp,{force:true,recursive:true}));
 const original=join(tmp,'previous release'),source=join(tmp,'new release'),root=join(tmp,'installed here'),dir=join(tmp,'skills','motion-foundry');
 for(const [code,version] of [[original,'0.7.0'],[source,'0.8.0']]){
  mkdirSync(join(code,'src'),{recursive:true});
  writeFileSync(join(code,'src','app.js'),version);
  writeFileSync(join(code,'.npmignore'),'exports/');
  writeFileSync(join(code,'package.json'),JSON.stringify({version}));
 }
 materialize(original,root,from);
 const releases={[from]:[JSON.parse(read(join(root,'.motion','agent-release.json'))).digest]};
 for(const name of ['node_modules','exports','projects','references','.motion']){
  mkdirSync(join(root,name),{recursive:true});
  writeFileSync(join(root,name,'data'),name);
 }
 writeFileSync(join(root,'.motion','launch.json'),'old stamp');
 mkdirSync(dir,{recursive:true});
 const file=join(dir,'SKILL.md');
 writeFileSync(file,skillText(root,true));
 const upgrade=prepare=>upgradeRelease(source,root,to,prepare,releases);
 return {root,source,dir,file,upgrade,tmp};
}

test('Managed upgrade keeps prior sources, user data, generated skill and setup state separate',t=>{
 const {root,dir,file,upgrade}=lab(t);
 assert.equal(skillStatus(dir,root,true),'updated');
 assert.throws(()=>installSkill(dir,root),/Existing skill/);
 const backup=upgrade(stage=>{
  assert.notEqual(stage,root);
  assert.equal(read(join(stage,'src','app.js')),'0.8.0');
  assert.equal(read(join(root,'src','app.js')),'0.7.0');
  assert.equal(existsSync(join(stage,'projects')),false);
  mkdirSync(join(stage,'node_modules'));
  writeFileSync(join(stage,'node_modules','data'),'new dependencies');
  writeFileSync(join(stage,'.motion','launch.json'),'new stamp');
 });
 assert.equal(read(join(backup,'src','app.js')),'0.7.0');
 assert.equal(read(join(backup,'node_modules','data')),'node_modules');
 assert.equal(read(join(backup,'.motion','launch.json')),'old stamp');
 assert.equal(read(join(root,'src','app.js')),'0.8.0');
 assert.equal(read(join(root,'node_modules','data')),'new dependencies');
 assert.equal(read(join(root,'.motion','launch.json')),'new stamp');
 for(const name of ['exports','projects','references','.motion'])assert.equal(read(join(root,name,'data')),name);
 assert.equal(installSkill(dir,root,true),'updated');
 assert.match(read(file),/render_cinema/);
 assert.match(read(file),/production-import/);
 assert.equal(installSkill(dir,root,true),'existing');
 assert.equal(upgrade(()=>assert.fail('no second update')),null);
});
test('Edited code, added files, unrecognized releases and custom skills are never overwritten',t=>{
 const {source,root,dir,file,upgrade}=lab(t);
 const prepare=()=>assert.fail('must reject before setup');
 assert.throws(()=>upgradeRelease(source,root,to,prepare),/Unknown or modified/);
 writeFileSync(join(root,'src','custom.js'),'mine');
 assert.throws(()=>upgrade(prepare),/Unknown or modified/);
 renameSync(join(root,'src','custom.js'),join(root,'src','app.js'));
 assert.throws(()=>upgrade(prepare),/Unknown or modified/);
 assert.equal(read(join(root,'src','app.js')),'mine');
 writeFileSync(file,'my skill');
 assert.throws(()=>installSkill(dir,root,true),/Existing skill/);
 assert.equal(read(file),'my skill');
});
test('1.2.0 recognizes both ignore-file names on POSIX and Windows but still verifies installed bytes',t=>{
 const {root,source}=lab(t);
 const commit='1cf5ca47e20b359ebbf9aa55a1781004a62538f9';
 for(const digest of [
  'b3263273527b7a53eda5e4af61efed4379085b95351f200f2fce252daddf265f',
  '3af274148f7dfba406b61b6dd1e834d83f71e5d7a42a9babc984292ddb8b0cd9',
  'ce9a5072d1ad5ddba46a4850f2e4d325cb96a005a61bb27f5fea70923a6934cd',
  '461a7467d8eb3bbdef57ee71876ce80a9565c533afe8cc5a315a7b7c095be3af'
 ]){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  assert.ok(!isKnownReleaseMarker({commit:from,digest}));
  writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest}));
  assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('must verify installed bytes first')),/Unknown or modified/);
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
 assert.equal(read(join(root,'projects','data')),'projects');
});
test('1.2.1 recognizes both ignore-file names on POSIX and Windows and verifies installed bytes',t=>{
 const {root,source}=lab(t);
 const commit='0711b81a5d17c04d6b8fc9792eb3e84cc49edf12';
 for(const digest of [
  'c36c6d1a203ec1d4f2a1801c833c8ca7a9572b0e6405173f12e48f29e1eed9d2',
  '9ad16cdfff5a1eb9217e6801dc4ba67af02b0c2bb6ff68b537cc7d2c607d11ee',
  '320858b3e2d90cad9859ab3ff12476dc50355974d6c8f57cfb92ea95ca558931',
  '137a7cdde432c7cb8a3dea0ccaa872def7fdef119794a4bb6ec177cd9468031b'
  ]){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest}));
  assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('must verify installed bytes first')),/Unknown or modified/);
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
});
test('1.4.0 recognizes both ignore-file names on POSIX and Windows and verifies installed bytes',t=>{
 const {root,source}=lab(t);
 const commit='32e175c0762a9251c4be758b608c805508df5269';
 for(const digest of [
  '81c2fe0ca4e0ec64e146eff74b104fdea04e1194249d209a53a17a5921243b02',
  'f7a583715d571bec1098ee13692a0e209e67e8709fabd1d71a48feab2a3b358b',
  '80a25c886e704f4b1a98e2f187273438c0978dcc4c78a4a4f1d4b936a69fd9a7',
  '0ef923a8595aef813229d7dcc403c171293d09dfaab743729632c2dea9717f93'
 ]){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  assert.ok(!isKnownReleaseMarker({commit:from,digest}));
  writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest}));
  assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('must verify installed bytes first')),/Unknown or modified/);
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
 assert.equal(read(join(root,'projects','data')),'projects');
});
test('Current skill covers both architecture pairs and preserves custom changes',t=>{
 const {root,file,dir}=lab(t);
 for(const token of ['architecture.json','daylight3d','wind3d','promo.depth','Three.js','GSAP'])assert.ok(skillText(root).includes(token),token);
 writeFileSync(file,skillText(root));
 assert.equal(installSkill(dir,root,true),'existing');
 writeFileSync(file,skillText(root)+'custom');
 assert.throws(()=>installSkill(dir,root,true),/Existing skill/);
 assert.equal(read(file),skillText(root)+'custom');
});
test('An authentic 1.0.0 marker cannot authorize a different source tree',t=>{
 const {root,source,file,dir}=lab(t);
 writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({
  commit:'5dc5df103d851e4a58c4da677602ca31941d2f64',
  digest:'1a17fb23b68a18a4a208ca1877541aba5f90e69d3fe1437ba6f26e6624213bea'
 }));
 assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('must verify installed bytes first')),/Unknown or modified/);
 assert.equal(read(join(root,'projects','data')),'projects');
 const edited=skillText(root,'1.0.0').replace('preflight_brief','custom_preflight');
 writeFileSync(file,edited);
 assert.throws(()=>installSkill(dir,root,true),/Existing skill/);
 assert.equal(read(file),edited);
});
test('Setup failure, source changes during setup and a busy renderer leave live code untouched',t=>{
 const {root,upgrade}=lab(t);
 assert.throws(()=>upgrade(()=>{throw Error('no disk space')}),/no disk space/);
 assert.throws(()=>upgrade(stage=>writeFileSync(join(stage,'src','app.js'),'changed')),/Preserved/);
 mkdirSync(join(root,'.motion','render.lock'));
 assert.throws(()=>upgrade(()=>assert.fail('busy')),/rendering/);
 assert.equal(read(join(root,'src','app.js')),'0.7.0');
 assert.equal(read(join(root,'exports','data')),'exports');
 assert.equal(read(join(root,'.motion','launch.json')),'old stamp');
});
test('A late conflict restores every previous entry and releases only owned locks',t=>{
 const {root,upgrade}=lab(t);
 const stamp=join(root,'.motion','launch.json');
 rmSync(stamp);
 mkdirSync(stamp);
 assert.throws(()=>upgrade(()=>{}),/Unexpected setup marker/);
 assert.equal(read(join(root,'src','app.js')),'0.7.0');
 assert.equal(read(join(root,'node_modules','data')),'node_modules');
 assert.equal(read(join(root,'projects','data')),'projects');
 for(const name of ['launch.lock','render.lock'])assert.equal(existsSync(join(root,'.motion',name)),false);
});
test('A linked project directory or skill cannot redirect an upgrade', {skip:process.platform==='win32'},t=>{
 const {root,dir,file,tmp,upgrade}=lab(t);
 const demo=join(root,'.motion','agent-demo.json');
 symlinkSync(file,demo);
 assert.throws(()=>upgrade(()=>assert.fail('linked state')),/links/);
 rmSync(demo);
 renameSync(join(root,'projects'),join(tmp,'mine'));
 symlinkSync(join(tmp,'mine'),join(root,'projects'));
 assert.throws(()=>upgrade(()=>assert.fail('link')),/links/);
 renameSync(file,join(tmp,'personal'));
 symlinkSync(join(tmp,'personal'),file);
 assert.throws(()=>installSkill(dir,root,true),/Existing skill/);
 assert.equal(read(join(tmp,'personal')),skillText(root,true));
});

// Pin the normalized templates to their archived installers. A changed
// phrase in a shared paragraph must never strand an existing managed install.
test('Generated legacy skills match released text and require an explicit upgrade',t=>{
 const {dir,root,file}=lab(t);
 for(const [version,expected] of [
  [true,'11ad5533fbf3d8c8aa731dfc3110bba8996300540706698f0cbe8247b299899e'],
  ['0.8.0','ec39f800553965cf64b299d8e2e7f9d7213c92de7221d7040d5b716d6800b5c3'],
  ['1.0.0','0e88a723c308ac4642642028bd64c7f60fc52ce719a2191a513079fdf9f04879'],
  ['1.1.0','e82d5f358ec9ccf998b48241fb9c031ee9dd803ab26c981bcb5934b6cb21b2b9'],
  ['1.2.0-dev.1','3f2d5499f4c85592b82d8e83935919b7406e41561a41b664a04ea2f26fe62de3'],
  ['1.3.0','599bf24ab032da7cd0a9b1ee491659382fd8bc8100ffc6762de643e1d5212435'],
  ['1.8.0','1e12f2709c3c5dc13bcdbda00d57006eebb7264673dec5a81962cb028e42a12d'],
  ['1.7.0','0533994c0da748acbb5ce23e81831ab6770da0a0e2d81bcb276d8a699762fe13'],
  ['1.6.2','9775b3a2aae8fa0b33dc42dd85ef8c4664c88d1ebf15705670d7adcb89b8a18d'],
  ['1.6.1','85ae2bbf1e3d1eade8a608cb84dc70e70a1ff133fe8dc7fb13310b5837b922d6'],
  ['1.6.0','a2ad1e9cd82e36532a1ed37b25d894fbec2c47144f3d3d6d5ce163bc7392c7dc'],
  ['1.5.0','a46a87b25232a1b1cfee7256248f1e58ba7472bcf1efe7d05a07116f7b232bdf'],
  ['1.4.0','3ca968f0b41c8a94e982e2b52aa6f0715ffba58ac5077e3d251d051b75754650'],
  ['1.2.1','a248c4838f04647cb49e8aa652a9672ffda7564c0153cd64d6789e7de3d6bef9']
 ]){
  const template=skillText('mf-root',version).replaceAll(JSON.stringify(process.execPath),'"node"').replaceAll('\\\\','/');
  assert.equal(createHash('sha256').update(template).digest('hex'),expected);
  const old=skillText(root,version);
  writeFileSync(file,old);
  assert.throws(()=>installSkill(dir,root),/Existing skill/);
  assert.equal(read(file),old);
  assert.equal(installSkill(dir,root,true),'updated');
  const current=read(file);
  assert.ok(current.includes('project.promo.scenes')&&current.includes('HyperFrames'));
  assert.match(current,/tanıtım videosu/);
  assert.match(current,/validate_project/);
  assert.match(current,/firstFrame and endFrameExclusive/);
  assert.ok(current.includes('promo.json')&&current.includes('promo.md'));
  assert.doesNotMatch(current,/ready_voice|render_dialogue|dialogue_voices|render_voice_cast|voice_cast_status/);
  for(const tool of ['toolPlan.openMontage','mix_narration','wavHash','preflight_brief','local_models','inspect_rig',
   'cinema_check','review_vision','generate_local_clip','performance_status',
   'performance.md','voice-cast','lip-model'])assert.ok(current.includes(tool),tool);
  assert.match(current,/performance project\.json --render only when the user explicitly requests local rendering/);
  for(const safeguard of ['--mode local','--interactive','user’s own terminal','--send-and-pay TOKEN',
   'explicit user approval for that exact paid preview','Never retry a paid request automatically','Never ask for, display, or paste an API key'])
   assert.ok(current.includes(safeguard),safeguard);
  assert.match(current,/explicitly requested local generation/);
  assert.equal(installSkill(dir,root,true),'existing');
  writeFileSync(file,old+'custom');
  assert.throws(()=>installSkill(dir,root,true),/Existing skill/);
  assert.equal(read(file),old+'custom');
 }
});

test('The new skill preserves release 1.3.0 and ships matching tool consent guidance',()=>{
 const commit='0cc106db9571db6e9583e4c5ec6814b28baf265b';
 for(const digest of [
  '31bd387b2357555959c174262e6480304475cfaa081c6c3671f0f6a083478de3',
  'f0b7f92af73662729f8c7f646a9992a372dedbbe7da916bdbb85bc8b53298c9d',
  'e1e0caa2572bf194aacab52b4d07eaf357a26e56c56632cc76506f880e8b2f17',
  'f484ef8a32e29fab64505b0ed3bb7368c0071ba21337c1769160dd0a4beeef6f'
 ])assert.ok(isKnownReleaseMarker({commit,digest}));
 // A Windows checkout can convert tracked Markdown to CRLF. The managed
 // skill always uses LF. Only normalize the documentation fixture here.
 const guide=read(new URL('../skills/motion-foundry/SKILL.md',import.meta.url)).replace(/\r\n/g,'\n');
 const section=guide.slice(guide.indexOf('## Tool choice'),guide.indexOf('See [tool review]')).trim();
 assert.ok(section.includes('approvedReview')&&section.includes('separate explicit download'));
 assert.ok(skillText('sample root').includes(section));
});

test('Repo and both managed chat clients ship identical live MCP and claims guidance',()=>{
 const guide=read(new URL('../skills/motion-foundry/SKILL.md',import.meta.url)).replace(/\r\n/g,'\n');
 const section=guide.slice(guide.indexOf('## Live MCP'),guide.indexOf('## Tool choice')).trim();
 assert.ok(section.includes('review_connector')&&section.includes('hostTools')&&section.includes('primary sources'));
 assert.ok(skillText('sample root').includes(section));
 assert.ok(!skillText('sample root','1.4.0').includes(section));
});

// Git archive v1.6.2, with both ignore filenames and both path separators.
test('1.6.2 release markers stay bound to the exact tree and prior skill',t=>{
 const {root,source}=lab(t);
 const commit='28d9f89759774fc433c30a6fa372f049abc918b6';
 const digests=[
  '20fe3da5d0c18fefeae23efce55ee7fb58b7f7bef7a91cb39444405e2a744216',
  '5c34470ed8c3b4bedceced9cde41096e61fa22e56682ee126c95d41040a46194',
  '50e1fd446b2f0040f940a6adf2c6a385b4c086d7a20d35c16255cb86a44b7f23',
  '1eb4bc375fd1e153a8577d39fcb8587ca422181f61569bd674b6b01e9ee1a9ca'
 ];
 for(const digest of digests){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  assert.ok(!isKnownReleaseMarker({commit:from,digest}));
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
 writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest:digests[0]}));
 assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('untrusted source tree')),/modified release/);
 assert.equal(read(join(root,'projects','data')),'projects');
 assert.ok(skillText(root,'1.6.2').includes('Motion Foundry 1.6.2 ·'));
});

// Git archive v1.7.0, with both ignore filenames and both path separators.
test('1.7.0 release markers stay bound to the exact tree and prior skill',t=>{
 const {root,source}=lab(t);
 const commit='85841a2cafb76cb0b592d359433b8173df6e60b9';
 const digests=[
  '935875f434a2b0a12243d6a3377bb5ba058c9f5f164833e6e1654c8ca3916719',
  '2a5966e42c7d99206f829c16131800e643cdf4e01f7dde56f180e0dffac0aff3',
  '36499278b5d17e469d17c4dc99a5dbb36ae128d4458490f7533b30e07dfcf524',
  'eb89b6f7b2c348c835d413ff8abeeb9aaf16365bd0abdd2e85e29df027a148bf'
 ];
 for(const digest of digests){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  assert.ok(!isKnownReleaseMarker({commit:from,digest}));
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
 writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest:digests[0]}));
 assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('untrusted source tree')),/modified release/);
 assert.equal(read(join(root,'projects','data')),'projects');
 assert.ok(skillText(root,'1.7.0').includes('Motion Foundry 1.7.0 ·'));
});

// Git archive v1.8.0, with both ignore filenames and both path separators.
test('1.8.0 release markers stay bound to the exact tree and prior skill',t=>{
 const {root,source}=lab(t);
 const commit='9a715521023eaa043c62674a7fe2170752f5a618';
 const digests=[
  '1ce2ab76db0e5190c738f6c5b648a007642cba0011369a05f7df01eb6db3880f',
  '5170f739d1eb1ed99ebe7529eeca4b969af9d51d7d555e71495bb624f84325c9',
  'fc4fe9be13c0b4c9c4e637cdf9d810021774d1a430df2a315dc45ef8d242dcb7',
  'f62538f6d952951bc86ab4627703803621e22732202f735a8774f9059eca1e8e'
 ];
 for(const digest of digests){
  assert.ok(isKnownReleaseMarker({commit,digest}));
  assert.ok(!isKnownReleaseMarker({commit:from,digest}));
 }
 assert.ok(!isKnownReleaseMarker({commit,digest:'0'.repeat(64)}));
 writeFileSync(join(root,'.motion','agent-release.json'),JSON.stringify({commit,digest:digests[0]}));
 assert.throws(()=>upgradeRelease(source,root,to,()=>assert.fail('untrusted source tree')),/modified release/);
 assert.equal(read(join(root,'projects','data')),'projects');
 assert.ok(skillText(root,'1.8.0').includes('Motion Foundry 1.8.0 ·'));
 assert.ok(!skillText(root,'1.8.0').includes('Wan 2.2 5B'));
});

test('Current managed and repository skills share editing and pavilion guidance',()=>{
 const guide=read(new URL('../skills/motion-foundry/SKILL.md',import.meta.url)).replace(/\r\n/g,'\n');
 const version=JSON.parse(read(new URL('../package.json',import.meta.url))).version;
 const section=guide.slice(guide.indexOf('## Editing, camera'),guide.indexOf('## Voice, mix')).trim();
 for(const tool of ['edit_export','assemble_clips','optional start','video_tools','cameraMove','render_realism','create_pavilion','Wan 2.2 5B'])
  assert.ok(section.includes(tool),tool);
 for(const text of [guide,skillText('sample root')]){
  assert.ok(text.includes('Motion Foundry '+version+' ·'));
  assert.ok(text.includes(section));
 }
 assert.ok(!skillText('sample root','1.6.2').includes(section));
});
