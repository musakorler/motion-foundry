// Run against the immutable release tree or staged index. Never echo file contents.
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const sampleDigests = new Set([
 'examples/winter/forage.mp4 e58ef7427bb156082893cda9e2b541b988012e858f9293e9cff95086129669cf',
 'examples/winter/plain.mp4 0bfa820857246b76c0695f1f89520554889e13634c8098c4bf3342ca28fc407e',
 'examples/winter/snow.mp4 3b7a4d916b5c464500a0efe46bdf60c99a3462eacffbe2e6e6396291d1f89b5a',
 'examples/voices/en-female.wav cd30f019f0bf5733d50f40293170e590e948e713343aa16498bef19f3dc3fd11',
 'examples/voices/en-male.wav ee0b1d221d47cdeeae273b21ffe885f7efe2d37e8f776d73c565578de1bc4f09',
 'examples/voices/tr-female.wav 1d8a4c4b3cd4268883aa73bbd4bdfa3ac5d5e636d64fe112d124a283498f0e98',
 'examples/voices/tr-male.wav 17f1a5447469495f87bb9e3ca54722ac3c3b4dd8df7123f178ed0bd7c8688906'
]);
const forbidden=/(?:^|\/)(?:\.env(?:\..*)?|\.npmrc|\.mcp\.json|\.motion|\.codex|\.claude|\.gemini|node_modules|projects|references|exports|id_rsa|id_ed25519|credentials\.json|mcp_config\.json)(?:\/|$)|\.(?:p12|pfx|key|pem|srt|vtt|zip|tgz|wav|webm|mp[34]|mov|ogg|flac|m4a|safetensors|onnx|mfstory\.json|mfepisode\.json)$/i;
const keyPattern=/-----BEGIN (?:RSA |OPENSSH |EC |DSA |ENCRYPTED )?PRIVATE KEY-----|\b(?:gh[pousr]_[a-zA-Z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,}|sk-(?:proj-)?[\w-]{32,})\b/;
export function checkPath(path,bytes){
 if(forbidden.test(path)&&!sampleDigests.has(path+' '+createHash('sha256').update(bytes).digest('hex')))
  throw Error('Unapproved media, private path or archive. Review staged files.');
 if(keyPattern.test(bytes.toString('latin1')))throw Error('Possible credential. Review staged files privately.');
}
export function checkPublic(commit='HEAD'){
 const git=(...args)=>execFileSync('git',args,{cwd:resolve(import.meta.dirname,'..'),maxBuffer:40*1024*1024});
 const tree=commit==='--staged'?git('write-tree').toString().trim():commit;
 if(tree!=='HEAD'&&!/^[a-f0-9]{40}$/.test(tree))throw Error('Use HEAD, --staged or a full commit hash.');
 const records=git('ls-tree','-rz',tree).toString().split('\0').filter(Boolean);
 for(const record of records){
  const [meta,path]=record.split(/\t(.*)/s);
  const [mode,type,oid]=meta.split(' ');
  if(!['100644','100755'].includes(mode)||type!=='blob')throw Error('Release must contain regular files only.');
  checkPath(path,git('cat-file','blob',oid));
 }
 console.log('Public path and credential checks passed for '+records.length+' tracked files.');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)checkPublic(process.argv[2]);
