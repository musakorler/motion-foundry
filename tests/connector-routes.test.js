import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseConnectors} from '../src/connector-routes.js';

const item=(server,tool)=>({server,tool});
const host=tool=>item('codex_apps',tool);
const catalog=[
 host('mcp__codex_apps__spline_create_scene'),host('spline_3d_generate_3d_model'),
 host('heygen_create_video_from_avatar'),host('heygen_create_lipsync'),host('heygen_create_speech'),host('heygen_create_music'),
 host('google_drive_search'),host('google_drive_fetch'),host('google_drive_list_folder'),host('google_drive_delete_file'),
 host('canva_create_design'),host('canva_create_design_from_brand_template'),host('canva_create_video'),
 host('higgsfield_generate_video'),host('higgsfield_generate_image'),host('higgsfield_generate_video_batch'),
 item('drawing-reader','cad_read_file'),item('archive','search_assets'),item('reference','search_primary_sources')
];
const route=(prompt,tools=catalog,language='tr')=>chooseConnectors({prompt,language},tools);
const names=(...args)=>route(...args).selected.map(x=>x.tool);

test('ordinary local graphics, edits and delivery specifications do not imply provider use',()=>{
 for(const prompt of [
  'Bina üzerindeki gün ışığını ve rüzgârı anlatan bir mimari reklam filmi üret.',
  'Sarı çizgi üç boyutlu bir binaya dönüşsün. Logo animasyonu ve müzik olsun.',
  'Make a 4K video. A 3D architectural animation with a slow orbit.',
  'Mevcut videoyu kısalt, müzik istemiyorum. Birleştir ve başlık ekle.',
  'Edit my footage, add subtitles and export a video.',
  'Prepare a video for a brand. No talking avatar or narration.'
 ])assert.deepEqual(route(prompt),{selected:[],unmatched:[],localOnly:false},prompt);
});

test('local-only and explicit exclusions override conflicting names',()=>{
 for(const prompt of [
  'Sadece yerel çalış, HeyGen ile konuşan avatar üret.',
  'Dış hizmet kullanma. Higgsfield ile video üret.',
  'Buluta yükleme. Özgün müzik bestele.',
  'Local only, generate an AI video in Canva.',
  'No external tools. Use Spline for a 3D scene.',
  'Do not upload my footage. Generate an avatar.'
 ])assert.deepEqual(route(prompt),{selected:[],unmatched:[],localOnly:true},prompt);
 assert.deepEqual(names("HeyGen'i kullanmadan Higgsfield ile fotogerçekçi video üret."),['higgsfield_generate_video']);
 assert.deepEqual(names('Use Canva for a video. Do not use Higgsfield.'),['canva_create_video']);
 const missing=route('HeyGen ile avatar oluştur, dış ses ve müzik istemiyorum.',[item('different','create_avatar_video')]);
 assert.deepEqual(missing.selected,[]);
 assert.deepEqual(missing.unmatched,['actor']);
});

test('quoted titles, screen copy, code and unwanted effects cannot route connector calls',()=>{
 for(const prompt of [
  'Başlık “HeyGen avatar oluştur”. Metin «Canva poster tasarla».',
  'Show the caption "Use Higgsfield to create a video".',
  'Animate the logo.\n> Generate music and create an avatar.',
  'Yazı olarak ‘Özgün müzik bestele’ görünsün.',
  'Higgsfield video üretme. Müzik ve seslendirme istemiyorum.',
  'No music or narration. No avatars.',
  'Avatar da istemiyorum. Seslendirme kullanma.'
 ])assert.deepEqual(names(prompt),[],prompt);
});

test('choose one exact action per need with scoped providers and stable ordering',()=>{
 const prompt="Spline ile 3D sahne oluştur, Google Drive'daki logo dosyasını bul. Canva ile bir marka afişi tasarla. HeyGen ile bir avatar konuştur.";
 const result=route(prompt);
 assert.deepEqual(result,route(prompt,[...catalog].reverse()));
 assert.deepEqual(result.selected.map(c=>c.tool),[
  'mcp__codex_apps__spline_create_scene','google_drive_search','canva_create_design','heygen_create_video_from_avatar'
 ]);
 for(const c of result.selected){
  assert.ok(catalog.some(item=>item.server===c.server&&item.tool===c.tool));
  assert.ok(c.reason.length>0);
 }
 assert.deepEqual(names('Canva marka şablonuyla afiş tasarla.'),['canva_create_design_from_brand_template']);
 assert.deepEqual(names("Google Drive'daki logo dosyasını getir."),['google_drive_fetch']);
});

test('new providers need only exact safe tool names, not hard-coded integrations',()=>{
 const custom=[item('InkLab','generateVideo'),item('AudioKit','text_to_speech'),item('Composer','generate_music'),
  item('Geometry','create_3d_scene'),item('AvatarStudio','generate_avatar_video')];
 const prompt='Generate a photorealistic video, then create a voiceover and compose original music.';
 const r=route(prompt,custom,'en');
 assert.deepEqual(r.selected.map(x=>x.tool),['generateVideo','text_to_speech','generate_music']);
 assert.ok(r.selected.every(c=>c.reason));
 assert.deepEqual(names('Use InkLab to create a video.',[...catalog,...custom]),['generateVideo']);
 assert.deepEqual(names('Create a talking avatar.',custom),['generate_avatar_video']);
 assert.deepEqual(names('Use Geometry for a 3D scene.',custom),['create_3d_scene']);
 assert.deepEqual(names('Sabit referans görseli üret.'),['higgsfield_generate_image']);
 assert.deepEqual(names('Mevcut videoda dudak senkronu yap.'),['heygen_create_lipsync']);
});

test('targeted CAD, asset and primary-source lookups do not imply broad searches',()=>{
 assert.deepEqual(names('DWG dosyasındaki çizimi oku.'),['cad_read_file']);
 assert.deepEqual(names('Find the brand logo asset.'),['search_assets']);
 assert.deepEqual(names('Check the claim against primary sources.'),['search_primary_sources']);
 assert.deepEqual(names('Bu iddiayı resmi kaynaklardan doğrula.'),['search_primary_sources']);
 assert.deepEqual(names('Gün ışığı tasarrufunu anlatan animasyon üret.'),[]);
 assert.deepEqual(names('Verify the official sources.',[item('private','search_documents'),item('docs','list_files')]),[]);
 assert.deepEqual(names('Find the logo.',[item('storage','list_files'),item('storage','search_files')]),[]);
});

test('ambiguous and sensitive action names never qualify, even with provider prefixes',()=>{
 const risky=['list_files','search','fetch','run_code','execute','clone_voice','delete_video','publish_video','send_video',
  'login','generate_video_and_send','issue_api_key','bulk_create_video','delete_generate_video','publish_create_video',
  'unknown__create_video','create_video_batch','create_video_on_behalf_of','get_video_status','generate_audio',
  'a'+('_1'.repeat(70))+'_create_video','id'+('_'.repeat(90))+'generate_video'];
 const r=route('Generate a photorealistic video. Compose music and create a voiceover.',risky.map(host),'en');
 assert.deepEqual(r.selected,[]);
 assert.deepEqual(r.unmatched,['video','music','voice']);
});

test('a provider exclusion covers its scoped operations and whole named lists in either language',()=>{
 const tools=[...catalog,host('higgsfield_scene_builder_3d_generate_video')];
 for(const prompt of ['Make a photorealistic film, do not use HeyGen or Higgsfield.',
  'HeyGen ve Higgsfield kullanma. Fotogerçekçi video oluştur.'])
  assert.deepEqual(names(prompt,tools),['canva_create_video']);
 assert.deepEqual(route('Use MissingLab MCP to generate an AI video.',tools).unmatched,['video']);
 assert.deepEqual(names('Canva ile videomu kısalt.',tools),[]);
 assert.deepEqual(names('Özgün film müziği üret.',tools),['heygen_create_music']);
 assert.deepEqual(names('No talking presenter, no TTS, no music.',tools),[]);
});
