import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {blackEdges} from '../src/black-cut.js';
import {tools,run} from '../src/runtime.js';
import {reviewShots} from '../src/shot-review.js';
import {inspect} from '../src/quality.js';

test('distinguish opening and closing fades from dropped frames and flat video',async t=>{
 const root=mkdtempSync(join(tmpdir(),'Fade checks ')),file=join(root,'movie.mp4');
 t.after(()=>rmSync(root,{recursive:true,force:true}));
 const rt=tools(),spec={width:320,height:180,fps:24,duration:3,audio:false,background:'#000000',ink:'#ffffff'};
 const make=filter=>run(rt.ffmpeg,['-v','error','-nostdin','-y','-f','lavfi','-i','testsrc2=s=320x180:r=24:d=3',
  '-vf',filter,'-c:v','libx264','-threads','1','-pix_fmt','yuv420p',file]);
 const audit=options=>inspect(file,spec,rt,options);
 await make('fade=t=in:st=0:d=0.5,fade=t=out:st=2:d=0.5');
 const out=await audit();
 assert.ok(out.humanReviewRequired&&out.blackEdges.opening&&out.blackEdges.closing>=11);
 assert.equal((await reviewShots(file,[3],rt))[0].flatFrames,0);
 const end=blackEdges('Siyaha kararsın.');
 assert.deepEqual(end,{intro:false,outro:true});
 assert.equal(blackEdges('Do not fade to black. Title “Fade from black”.').intro,false);
 const hold=i=>"drawbox=x=0:y=0:w=iw:h=ih:color=black:t=fill:enable='gte(n,"+i+")'";
 await make(hold(60));
 await assert.rejects(audit(),/Blank frame/);
 assert.equal((await audit(end)).blackEdges.closing,12);
 assert.equal((await reviewShots(file,[3],rt,undefined,end))[0].flatFrames,0);
 await make(hold(0));
 await assert.rejects(audit(end),/Blank frame/);
 await make(hold(20).replace("gte(n,20)","eq(n,20)"));
 await assert.rejects(audit({intro:true,outro:true}),/Blank frame at 20/);
});
