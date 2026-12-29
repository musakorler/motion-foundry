import test from 'node:test';
import assert from 'node:assert/strict';
import {reviews} from '../src/tool-review.js';
import {connectorPlan} from '../src/connectors.js';
import {needsPerformance,wanBlock} from '../studio/wan-route.js';

test('permission to consider cloud or paid tools never constitutes an approval',()=>{
 const host={server:'heygen',tool:'create_avatar_video'};
 for(const prompt of ['HeyGen kullanmak istemiyorum. Avatar üret.', 'HeyGen kullanmayı yasaklıyorum. Avatar üret.'])
  assert.deepEqual(connectorPlan({prompt,language:'tr'},[host]).selected,[]);
 const plan=prompt=>connectorPlan({prompt,language:'tr'},[]);
 for(const s of ['Bulut kullanmak istiyorum','Bulut kullanmanı istiyorum','Buluta yüklemek istiyorum','Buluta bağlanmak istiyorum']){
  assert.equal(plan(s).localOnly,false,s);
  assert.equal(plan(s).invoked,false);
 }
 for(const s of ['Bulut kullanmak istemiyorum','Bulutu kullanmayı yasaklıyorum','Bulut kullanmak istemem','Bulut kullanmayın','Bulut kullanma','Buluta yükleme','Dosyalarımı dışarı gönderme','Never upload my files'])assert.equal(plan(s).localOnly,true,s);
 for(const s of ['Ücretli ve ücretsiz araçları kullanabilirsin','Ücretsiz veya ücretli yap','Free and paid tools','Başlık “Tek kuruş harcama”'])assert.equal(plan(s).freeOnly,false,s);
 for(const s of ['Tek kuruş harcama','Kredi harcama','Ücretli araçları kullanmayınız','Para harcamayalım','No fees','Free tier only','Budget: $0','Sadece ücretsiz araçlar','Free and paid tools. No budget.','Ücretli ve ücretsiz araçları karşılaştır. Ücretli kullanma.'])assert.equal(plan(s).freeOnly,true,s);
});
test('Turkish transfer refusals keep the file local even when a tool is named',()=>{
 const host={server:'heygen',tool:'create_avatar_video'};
 const plan=direction=>connectorPlan({prompt:direction+'. HeyGen ile avatar üret.',language:'tr'},[host]);
 for(const direction of [
  'Dosyalarımı paylaşmak istemiyorum','Verilerimi aktarmak istemiyorum',
  'Bulut kullanmaya izin vermiyorum','Dosyanın paylaşılmasına izin vermiyorum',
  'Verilerimi dışarı aktarmaya onay vermiyorum','Çekim dosyaları aktarılmasın'
 ]){
  const route=plan(direction);
  assert.equal(route.localOnly,true,direction);
  assert.deepEqual(route.selected,[],direction);
 }
 for(const direction of [
  'Dosyalarımı paylaşmak istiyorum','Verilerimi aktarmak istiyorum',
  'Bulut kullanmaya izin veriyorum','Bulutu kullanmana izin veriyorum',
  'Dosyanın paylaşılmasına izin veriyorum','Başlık “Verilerimi aktarmak istemiyorum”'
 ]){
  const route=plan(direction);
  assert.equal(route.localOnly,false,direction);
  assert.equal(route.selected[0]?.server,'heygen',direction);
  assert.equal(route.invoked,false);
 }
});
test('an excluded provider stays excluded without blocking a different requested provider',()=>{
 const tools=['heygen','studio2'].map(server=>({server,tool:'create_avatar_video'}));
 const route=direction=>connectorPlan({prompt:direction,language:'tr'},tools);
 for(const direction of ['HeyGen’e izin vermiyorum','HeyGen ile çalışmak istemiyorum','HeyGen’i kullanmaya izin vermiyorum']){
  const plan=route(direction+'. Avatar üret.');
  assert.equal(plan.localOnly,false,direction);
  assert.deepEqual(plan.selected.map(x=>x.server),['studio2'],direction);
 }
 assert.equal(route('HeyGen’i kullanmaya izin veriyorum. Avatar üret.').selected[0]?.server,'heygen');
 assert.equal(route('HeyGen ile çalışmak istemiyorum. Studio2 ile avatar üret.').selected[0]?.server,'studio2');
});
test('declined Turkish spending blocks the paid handoff, while permission still requires review',()=>{
 const host={server:'heygen',tool:'create_avatar_video'};
 const review=reviews({});
 const inspect=direction=>review.connector({language:'tr',prompt:'HeyGen ile avatar üret. '+direction,
  hostTools:[host],request:{...host,recipient:'Studio',payloadSummary:'Avatar',argumentsSha256:'a'.repeat(64),
   cost:{maximum:1,unit:'credits'}}},{});
 for(const direction of [
  'Para harcamak istemem','Ücretli bir araç kullanmak istemem','Paralı hizmet istemeyiz',
  'Ücretli seçeneklere izin vermiyorum','Para harcanmasına onay vermiyorum'
 ])assert.equal(inspect(direction).status,'blocked',direction);
 for(const direction of [
  'Para harcamak istiyorum','Ücretli bir araç kullanmak istiyorum','Para harcanmasına onay veriyorum',
  'Ücretli hizmete izin vermek istiyorum','Başlık “Para harcamak istemem” olsun'
 ])assert.equal(inspect(direction).status,'connector_approval_required',direction);
});
test('a per-action ceiling blocks mismatched currency and cannot replace explicit approval',()=>{
 const host={server:'narrator',tool:'create_voiceover'};
 const limit={maximum:3,unit:'credits'};
 const review=reviews({});
 const ask=(cost,spendingLimit=limit,grant={})=>review.connector({language:'en',prompt:'Create a voiceover',spendingLimit,
  hostTools:[host],request:{...host,recipient:'Studio',payloadSummary:'One line',argumentsSha256:'a'.repeat(64),cost}},grant);
 for(const cost of ['unknown',{maximum:4,unit:'credits'},{maximum:2,unit:'USD'}])assert.equal(ask(cost).status,'blocked');
 const proposal=ask(limit);
 assert.equal(proposal.status,'connector_approval_required');
 assert.throws(()=>ask(limit,{...limit,maximum:4},{approvedReview:proposal.reviewId,allowCharge:true,allowTransfer:true}));
});
test('empty landscapes are eligible, positive actor, dialogue and reference requests still block',()=>{
 const check={cast:[],requires:[]};
 for(const prompt of ['5 saniye insansız dağ manzarası','No people, just a silent animated waterfall. 5 seconds.','İnsan olmadan boş oda']){
  assert.equal(wanBlock({prompt,shot:{duration:5}},check,false),'');
  assert.equal(wanBlock({prompt,shot:{duration:5}},check,true),'refs');
  assert.equal(wanBlock({prompt,shot:{duration:5}},{...check,requires:['actor']},false),'performance');
 }
 for(const s of ['No people. A man appears.','İnsansız sahne, bir kadın girer.','No actors, include speech','@Image1'])assert.equal(needsPerformance(s),true,s);
});
