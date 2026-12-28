import {test} from 'node:test';
import assert from 'node:assert/strict';
import {threadBudget} from '../src/capacity.js';

test('adaptive encoding considers available cores, frame size, RAM and cut count',()=>{
 const hd={width:1920,height:1080};
 assert.deepEqual(threadBudget(hd,1,2),{encoder:1,filters:1,decoder:1});
 assert.deepEqual(threadBudget(hd,8,8),{encoder:7,filters:4,decoder:3});
 assert.equal(threadBudget({...hd,cuts:12},8,8).decoder,1);
 assert.ok(threadBudget(hd,32,8).encoder>threadBudget({width:3840,height:2160},32,8).encoder);
 assert.ok(threadBudget({width:3840,height:2160},32,64).encoder>threadBudget(hd,8,8).encoder);
 for(const size of [2,360,720,1440,2160,4320])for(const threads of [1,2,4,8,32,64]){
  const b=threadBudget({width:size*2,height:size},threads,64);
  for(const count of Object.values(b))assert.ok(Number.isInteger(count)&&count>=1&&count<=Math.min(threads,32));
 }
});
