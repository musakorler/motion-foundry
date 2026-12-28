import {test} from 'node:test';
import assert from 'node:assert/strict';
import {realismSchema,pavilionSchema} from '../src/realism.js';
import {atTime,layers} from '../engines/realism-layers.js';
import {reviews} from '../src/tool-review.js';

test('Realism and Blender accept bounded settings only',()=>{
 for(const schema of [realismSchema,pavilionSchema]){
  assert.equal(schema.parse({}).duration,8);
  for(const change of [{width:321},{width:3840,height:2162},{duration:0},{fps:90},{file:'scene.blend'},{script:'file.py'}])
   assert.equal(schema.safeParse(change).success,false);
 }
 for(const effects of [{hdr:true},{bloom:'yes'},{grading:1}])assert.equal(realismSchema.safeParse({effects}).success,false);
 assert.equal(pavilionSchema.safeParse({effects:{bloom:false}}).success,false);
 assert.equal(pavilionSchema.safeParse({samples:513}).success,false);
 assert.equal(layers.length,11);
 const settings=realismSchema.parse({mode:'build',effects:{pbr:false}});
 const count=time=>Object.values(atTime(settings,time)).filter(Boolean).length;
 assert.equal(count(0),0);assert.equal(count(8-1/24),10);assert.equal(count(0),0);
 assert.equal(atTime(settings,7.95).pbr,false);
});
test('Scene review binds changes and keeps Blender authoring independent from video tools',async()=>{
 const review=reviews({},{inspect:ids=>ids.map(id=>({id,name:id,available:true}))});
 const input=realismSchema.parse({mode:'build'});
 const plan=await review.check('render_realism',input);
 assert.ok(plan.tools.some(x=>x.id==='three'));
 await assert.rejects(review.check('render_realism',{...input,mode:'custom'},plan.reviewId));
 const blender=await review.check('create_pavilion',pavilionSchema.parse({}));
 assert.deepEqual(blender.tools.map(x=>x.id),['blender']);
});
