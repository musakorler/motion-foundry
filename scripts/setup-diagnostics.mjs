// Loaded before npm ci. Only the child running setup inherits Windows system CAs.
import {stripVTControlCharacters} from 'node:util';

export function setupEnvironment(input=process.env,platform=process.platform,flags=process.allowedNodeEnvironmentFlags){
 const env={...input};
 delete env.MOTION_GEMINI_KEY;
 delete env.MOTION_FAL_KEY;
 if(platform==='win32'&&flags.has('--use-system-ca')){
  const key=Object.keys(env).find(k=>k.toUpperCase()==='NODE_OPTIONS')||'NODE_OPTIONS';
  const options=env[key]||'';
  if(!/(?:^|[\s"])--(?:no-)?use-system-ca(?:[\s"]|$)/.test(options)){
   env[key]=(options+' --use-system-ca').trim();
  }
 }
 return env;
}

// npm and node:test can bury the first failure under hundreds of passing tests.
// Never echo whole child logs. They may contain proxy credentials or npm tokens.
export function setupFailure(error,t){
 const stdout=stripVTControlCharacters(String(error.stdout||''));
 const stderr=stripVTControlCharacters(String(error.stderr||''));
 const output=stdout+'\n'+stderr;
 const failed=/^\s*(?:not ok \d+ - |✖ (?!failing tests:))/m;
 if(/npm test failed/.test(stderr)||failed.test(stdout)){
  const summary=stdout.lastIndexOf('✖ failing tests:');
  const report=summary>=0?stdout.slice(summary):stdout;
  const at=report.search(failed);
  const lines=at<0?[]:report.slice(at).trim().split(/\r?\n/);
  const cause=lines.slice(1,12).find(line=>/^\s*(?:error:|[\w.]*Error\b|Error \[)/i.test(line));
  const detail=[lines[0],cause].filter(Boolean).map(s=>s.trim().slice(0,300)).join('\n');
  return [t('Yerel doğrulama başarısız oldu (npm test). MCP kaydı yapılmadı.',
   'Local verification failed (npm test). MCP registration was not attempted.'),detail,
   t('Ayrıntılar için kurulum klasöründe npm test çalıştır. Testleri atlama.',
    'Run npm test in the installation folder for details. Keep the tests enabled.')].filter(Boolean).join('\n');
 }
 const tls=output.match(/\b(?:UNABLE_TO_VERIFY_LEAF_SIGNATURE|UNABLE_TO_GET_ISSUER_CERT(?:_LOCALLY)?|SELF_SIGNED_CERT_IN_CHAIN|DEPTH_ZERO_SELF_SIGNED_CERT|CERT_HAS_EXPIRED|ERR_TLS_CERT_ALTNAME_INVALID)\b/);
 if(tls)return tls[0]+' · '+t('TLS sertifikası doğrulanamadı. Sistem saatini ve ağın sertifika zincirini kontrol et. TLS doğrulamasını açık tut. Bkz. docs/setup.md.',
  'TLS certificate verification failed. Check the clock and the network certificate chain. Keep TLS verification enabled. See docs/setup.md.');
 const network=output.match(/\b(?:EAI_AGAIN|ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT)\b/);
 if(network)return network[0]+' · '+t('İndirme başarısız oldu. Ağ ve proxy erişimini kontrol et.',
  'Download failed. Check network and proxy access.');
 const launcher=stderr.split(/\r?\n/).findLast(line=>line.startsWith('Motion Foundry · '))?.replace(/^Motion Foundry · /,'');
 if(launcher&&!launcher.startsWith('npm '))return launcher;
 const stage=launcher?.match(/^npm (ci|run setup)\b/)?.[0];
 const cause=output.split(/\r?\n/).find(line=>/^(?:npm (?:error|ERR!) code |Error: |Incomplete setup\.)/i.test(line));
 return [stage||launcher||error.code||error.signal,cause?.slice(0,300),
  t('Kurulum durdu. Ayrıntılar ve kurtarma adımları için docs/setup.md dosyasına bak.',
   'Setup stopped. See docs/setup.md for diagnostic and recovery steps.')].filter(Boolean).join('\n');
}
