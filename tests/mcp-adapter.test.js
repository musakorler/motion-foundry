// Real SDK transport, in-process. No model, server address, API key or network.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {InMemoryTransport} from '@modelcontextprotocol/sdk/inMemory.js';
import {z} from 'zod';
import {reviews} from '../src/tool-review.js';
import {hostBridge} from '../src/host-bridge.js';

test('a custom video tool works through a live MCP session only after exact transfer review',async()=>{
 const client=new Client({name:'test-studio',version:'1.0'});
 const server=new McpServer({name:'test-vendor',version:'1.0'});
 const pair={server:'Acme',tool:'animateFrameV2'};
 let count=0;
 server.registerTool(pair.tool,{inputSchema:{caption:z.string()},annotations:{destructiveHint:false}},
  ({caption})=>{count++;return {content:[{type:'text',text:'stub '+caption}]}});
 const [a,b]=InMemoryTransport.createLinkedPair();
 try{
  await server.connect(a);
  await client.connect(b);
  const bridge=hostBridge(new Map([[pair.server,client]]),reviews({}),[{...pair,capability:'video'}]);
  const args={language:'en',prompt:'Use Acme to generate video. Free tools only.',...pair,
   recipient:'Acme',payloadSummary:'One caption',arguments:{caption:'A leaf floats'},cost:'free'};
  for(const cost of ['unknown',{maximum:1,unit:'USD'}])
   assert.equal((await bridge.action({...args,cost})).status,'blocked');
  const review=await bridge.action(args);
  assert.equal(review.status,'connector_approval_required');
  assert.equal(count,0);
  const grant={approvedReview:review.reviewId,allowTransfer:true};
  const response=await bridge.action(args,grant);
  assert.equal(response.status,'response_received');
  assert.equal(response.verified,false);
  assert.equal(response.result.content[0].text,'stub A leaf floats');
  await assert.rejects(bridge.action(args,grant));
  assert.equal(count,1);
 }finally{await client.close();await server.close()}
});
