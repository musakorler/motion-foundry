import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {root} from '../src/runtime.js';
import {join} from 'node:path';

test('stdio handshake, listing, reading and validation',async()=>{
 const c=new Client({name:'motion-test',version:'0.3.0'});
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:[join(root,'src/mcp.js')]}));
  const {tools}=await c.listTools();
  assert.equal(tools.length,18);
  const call=(name,args)=>c.callTool({name,arguments:args});
  assert.ok((await call('render_massing',{points:[[0,0],[1,1],[0,1],[1,0]],units:'m',floors:3,floorHeight:3.1})).isError);
  assert.ok((await call('read_world',{hash:'bad'})).isError);
  assert.ok((await call('render_story',{id:'missing',revision:'0'.repeat(64)})).isError);
  const library=JSON.parse((await call('list_shots',{})).content[0].text);
  assert.ok(library.presets.length>=3);
  assert.ok((await call('read_shot',{id:'../../package'})).isError);
  if(library.guides.length)assert.ok(!(await call('read_shot',{id:library.guides[0]})).isError);
  const {content}=await call('get_profile',{id:'orbit'});
  const project=JSON.parse(content[0].text);
  assert.equal(project.id,'orbit');
  const valid=await call('validate_project',{project});
  assert.ok(!valid.isError);
  assert.ok((await call('validate_project',{project:{...project,engine:'exec'}})).isError);
 }finally{await c.close()}
});
