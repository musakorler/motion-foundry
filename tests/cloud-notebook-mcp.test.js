import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root,run} from '../src/runtime.js';

test('cloud_notebook is a read-only local preview and CLI stdout is an unexecuted notebook',async t=>{
 const cwd=mkdtempSync(join(tmpdir(),'Bulut önizleme '));
 t.after(()=>rmSync(cwd,{recursive:true,force:true,maxRetries:3}));
 const filename='yerel ayarlar.json';
 const env={MOTION_FAL_KEY:'dummy-secret-for-test'};
 const settings={target:'colab',model:'wan-1.3b',prompt:'Kemerlerin üzerinde gün ışığı.',
  seconds:3,aspect:'16:9',seed:42,language:'tr'};
 const client=new Client({name:'notebook-test',version:'1.0.0'});
 const call=args=>client.callTool({name:'cloud_notebook',arguments:args});
 const cli=async data=>{
  writeFileSync(join(cwd,filename),JSON.stringify(data));
  return run(process.execPath,[join(root,'src','cli.js'),'cloud-notebook',filename],{cwd,env});
 };
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'src','mcp.js')],cwd,env}));
  const {tools}=await client.listTools(),tool=tools.find(t=>t.name==='cloud_notebook');
  assert.equal(tool.annotations.readOnlyHint,true);
  assert.equal(tool.annotations.openWorldHint,false);
  assert.equal(tool.annotations.destructiveHint,false);
  assert.equal(tool.inputSchema.additionalProperties,false);
  assert.deepEqual(Object.keys(tool.inputSchema.properties).sort(),Object.keys(settings).sort());
  for(const args of [{...settings,target:'remote'},{...settings,seconds:6},{...settings,seed:1.5},
   {...settings,run:true},{...settings,key:'x'},{...settings,prompt:''},{...settings,path:'movie.ipynb'}])
   assert.ok((await call(args)).isError);
  await assert.rejects(cli({...settings,upload:true}));
  const result=await call(settings);
  assert.ok(!result.isError,result.content[0].text);
  const output=JSON.parse(result.content[0].text);
  assert.match(output.filename,/^[a-zA-Z0-9_.-]+\.ipynb$/);
  assert.equal(output.target,settings.target);
  assert.equal(output.fps,16);
  assert.equal(output.seconds,settings.seconds);
  assert.ok(output.width>output.height&&output.frames>0);
  const {stdout}=await cli(settings);
  const notebook=JSON.parse(stdout);
  assert.equal(notebook.nbformat,4);
  assert.equal(notebook.nbformat_minor,5);
  assert.ok(notebook.cells.some(cell=>cell.cell_type==='code'));
  for(const cell of notebook.cells.filter(c=>c.cell_type==='code')){
   assert.equal(cell.execution_count,null);
   assert.deepEqual(cell.outputs,[]);
  }
  assert.deepEqual(notebook.cells.map(c=>c.source),output.notebook.cells.map(c=>c.source));
  assert.ok(!stdout.includes(env.MOTION_FAL_KEY)&&!result.content[0].text.includes(env.MOTION_FAL_KEY));
  assert.deepEqual(readdirSync(cwd),[filename]);
 }finally{await client.close()}
});
