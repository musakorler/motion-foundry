const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const form = $('#settings');
const field = name => form.elements.namedItem(name);
const canvas = $('#film');
const stage = $('.screen');
const seek = $('#seek');
const watch = $('#watch');
const projectMenu = $('#profiles');
const engineNames = {three: 'Three.js', hyperframes: 'HyperFrames', remotion: 'Remotion', blender: 'Blender'};
const colors = {background:'Canvas', ink:'Ink', accent:'Accent'};
const palettes = {
  Clay:['#f4ebda','#232522','#c34b26'],
  Inkstone:['#16181c','#f6f1e8','#ffab79'],
  Pine:['#0e3431','#fff9ed','#d7eb91'],
  Mist:['#d8e4f6','#17253b','#2d55e0']
};
const textLimits = {id:40, brand:32, title:70, subtitle:110, endcard:48, memory:800};
const ranges = {width:[320,3840], height:[320,3840], duration:[3,120], intensity:[0,1], seed:[1,999999]};
const choices = {
  style:['orbit','stack','wave'], camera:['isometric','front','overhead','dolly'],
  motion:['smooth','kinetic','minimal'], engine:Object.keys(engineNames), fps:[24,25,30,60]
};
const keys = [...Object.keys(textLimits), ...Object.keys(ranges), ...Object.keys(colors), ...Object.keys(choices), 'audio'];
const tr = {
  'Back to Studio':'Stüdyoya dön', 'Voice library':'Ses kütüphanesi', 'Skip to settings':'Ayarlara geç',
  'Color presets':'Hazır renkler', Clay:'Kil', Inkstone:'Mürekkep', Pine:'Çam', Mist:'Sis',
  'Motion graphics':'Hareketli grafikler', 'Edit output settings':'Çıktı ayarlarını değiştir',
  'Stories':'Sahneler', 'Choose a profile':'Profil seç', 'Duplicate profile':'Profili çoğalt', 'Switch language':'Dili değiştir',
  'Save profile':'Profili kaydet', Save:'Kaydet', 'Export MP4':'MP4 üret', Preview:'Önizleme', Exports:'Videolar',
  'Full screen':'Tam ekran', 'Play or pause':'Oynat veya duraklat', 'Connecting to studio…':'Stüdyoya bağlanılıyor…',
  'Previous frame':'Önceki kare', 'Next frame':'Sonraki kare', Loop:'Döngü', 'Seek by frame':'Kareye git',
  Design:'Tasarım', Motion:'Hareket', Output:'Çıktı', Profile:'Profil', Scene:'Sahne',
  Orbit:'Yörünge', Stack:'Katman', Wave:'Dalga', Palette:'Renkler', Canvas:'Zemin', Ink:'Yazı', Accent:'Vurgu',
  Text:'Metin', Brand:'Marka', Headline:'Başlık', Description:'Açıklama', 'Closing line':'Kapanış metni',
  Camera:'Kamera', Isometric:'İzometrik', Front:'Önden', Overhead:'Üstten', Dolly:'Kaydırma', Movement:'Hareket tarzı',
  Smooth:'Akıcı', Kinetic:'Dinamik', Minimal:'Sade', Intensity:'Yoğunluk', Variation:'Çeşitleme', Seed:'Başlangıç değeri',
  Shuffle:'Rastgele', 'Keep the same seed to reproduce a variation.':'Aynı çeşitlemeyi elde etmek için başlangıç değerini koruyun.',
  'Video size':'Video boyutu', 'Width (px)':'Genişlik (px)', 'Height (px)':'Yükseklik (px)', 'Swap dimensions':'Boyutları değiştir',
  'Length (s)':'Süre (sn)', 'Frame rate':'Kare hızı', 'Include soundtrack':'Müzik ekle',
  'Preview is silent. Sound is added during export.':'Önizleme sessizdir. Müzik videoyu üretirken eklenir.',
  'Render engine':'Üretim motoru', 'Not installed':'Kurulu değil',
  'Blender uses a Three.js preview. Its final lighting and geometry differ.':'Blender için önizlemeyi Three.js oluşturur. Çıktının ışığı ve geometrisi farklıdır.',
  'Profile ID':'Profil kodu', 'Creative memory':'Yaratıcı hafıza',
  'Start with a lowercase letter. Use letters, digits and hyphens. A new ID saves a separate profile.':'Küçük harfle başlayın. Yalnızca a–z, rakam ve tire kullanın. Yeni kod ayrı bir profil oluşturur.',
  'Save preferences for your assistant. Notes travel with the profile. Change settings to affect the video.':'Asistanınız için yazdığınız notlar profille birlikte saklanır. Videoya yansıması için ilgili ayarları değiştirin.',
  'Use with a chat assistant':'Sohbet asistanıyla kullanın',
  'Download the profile, attach it to a chat and ask for an edited JSON file. Import the result here to preview it before saving.':'Profili indirip sohbete ekleyin. Asistandan düzenlenmiş bir JSON dosyası isteyin. Kaydetmeden önce sonucu buraya aktararak kontrol edin.',
  'Download JSON':'JSON indir', 'Import JSON':'JSON içe aktar', 'Download MP4':'MP4 indir',
  'Report JSON':'JSON raporu', 'Report includes profile memory.':'Rapor, profil hafızasını içerir.', 'Rate this export':'Videoyu puanla',
  'Choose…':'Seçin…', 'Note for future work':'Sonraki videolar için not', 'Save review':'Puanı kaydet',
  'Use this take':'Bu sürümü kullan', 'Review saved':'Değerlendirme kaydedildi', Dismiss:'Kapat', Close:'Kapat', 'Exporting…':'Üretiliyor…',
  'Profile saved':'Profil kaydedildi', 'Export ready':'Video hazır', 'No exports yet. Render an MP4 to see it here.':'Henüz video yok. Ürettiğiniz MP4 dosyaları burada görünecek.',
  'Unsaved changes will be lost. Continue?':'Kaydedilmemiş değişiklikler silinecek. Devam edilsin mi?',
  'Replace the saved profile?':'Kayıtlı profil değiştirilsin mi?', 'Unsaved changes':'Kaydedilmemiş değişiklikler',
  'Imported for preview. Save to keep this profile.':'Önizleme için içe aktarıldı. Profili saklamak için kaydedin.',
  'Preview unavailable. Check WebGL support.':'Önizleme açılamadı. WebGL desteğini kontrol edin.',
  'Select an installed engine in Output.':'Çıktı sekmesinde kurulu bir motor seçin.',
  'The maximum video area is 3840 × 2160.':'Video alanı en fazla 3840 × 2160 piksel olabilir.',
  'Check the highlighted fields.':'İşaretli alanları kontrol edin.', 'Invalid profile':'Geçersiz profil',
  'Choose a JSON profile smaller than 64 KB.':'64 KB altında bir JSON profili seçin.',
  'Use more contrast between canvas and ink.':'Zemin ve yazı arasındaki kontrastı artırın.',
  'Open this page through the local studio server.':'Sayfayı yerel stüdyo sunucusundan açın.',
  'Studio disconnected. Check the server and reload.':'Stüdyo bağlantısı kesildi. Sunucuyu kontrol edip sayfayı yenileyin.'
};
let lang = navigator.language.startsWith('tr') ? 'tr' : 'en';
try { lang = localStorage.getItem('mf.lang') || lang; } catch {}
const t = key => lang === 'tr' ? tr[key] ?? key : key;
const seconds = () => lang === 'tr' ? 'sn' : 's';
let state, draft, sourceId, dirty = false, pending = false, exporting = false, running = false;
let scene, frame = 0, playing = false, playStart, animation, rebuildTimer, stripTimer, toastTimer;
let watched, lastRatio = .2, initialPoster = false;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

for (const [name, values] of Object.entries(palettes)) {
  const button = element('button');
  button.type = 'button';
  button.dataset.tip = name;
  for (const color of values) {
    const swatch = element('span');
    swatch.style.backgroundColor = color;
    button.append(swatch);
  }
  button.onclick = () => {
    Object.keys(colors).forEach((key,i) => {
      field(key).value = values[i];
      $('#hex-' + key).value = values[i];
    });
    changed();
  };
  $('#swatches').append(button);
}

for (const [key, name] of Object.entries(colors)) {
  const label = element('div', null, 'color-item');
  const heading = element('span');
  heading.dataset.t = name;
  const wrap = element('span', null, 'picker');
  const swatch = element('input');
  swatch.type = 'color';
  swatch.name = key;
  swatch.dataset.tip = name;
  const hex = element('input');
  hex.type = 'text';
  hex.id = 'hex-' + key;
  hex.pattern = '#?[0-9a-fA-F]{6}';
  hex.maxLength = 7;
  hex.required = true;
  hex.spellcheck = false;
  hex.dataset.tip = name;
  hex.oninput = () => {
    if (hex.validity.valid) swatch.value = '#' + hex.value.replace(/^#/, '');
  };
  hex.onblur = () => { if (hex.validity.valid) hex.value = swatch.value; };
  swatch.oninput = () => { hex.value = swatch.value; };
  wrap.append(swatch, hex);
  label.append(heading, wrap);
  $('#colors').append(label);
}

for (const [key, name] of Object.entries(engineNames)) {
  const label = element('label');
  const radio = element('input');
  const hint = element('small');
  radio.type = 'radio';
  radio.name = 'engine';
  radio.value = key;
  hint.dataset.t = 'Not installed';
  label.append(radio, element('span', name), hint);
  $('.engines').append(label);
}

function translate() {
  document.documentElement.lang = lang;
  $('#lang').textContent = lang === 'tr' ? 'EN' : 'TR';
  all('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  all('[data-tip]').forEach(el => {
    el.title = t(el.dataset.tip);
    el.setAttribute('aria-label', el.title);
  });
  if (state) {
    updateControls();
    gallery();
    if (draft) { metadata(); ruler(); }
  }
}
$('#lang').onclick = () => {
  lang = lang === 'tr' ? 'en' : 'tr';
  try { localStorage.setItem('mf.lang', lang); } catch {}
  translate();
  if (state?.unsavedStudy) {
    Object.assign(state.unsavedStudy, study());
    if (!dirty && draft?.id === state.unsavedStudy.id) installProject(state.unsavedStudy);
  }
};
function message(text, error = false, sticky = false) {
  clearTimeout(toastTimer);
  $('#message').textContent = text;
  $('.message').classList.toggle('error', error);
  $('.message').hidden = !text;
  if (!sticky) toastTimer = setTimeout(() => { $('.message').hidden = true; }, error ? 8500 : 3600);
}
$('#dismiss').onclick = () => message('');
const fail = error => message(error.message, true);

async function api(path, body) {
  const options = body ? {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-motion-token': state.token },
    body: JSON.stringify(body)
  } : {cache: 'no-store'};
  let response;
  try { response = await fetch('/api/' + path, options); }
  catch { throw Error(t('Studio disconnected. Check the server and reload.')); }
  const data = await response.json();
  if (!response.ok || data.error) throw Error(data.error || response.statusText);
  return data;
}

function openTab(tab) {
  for (const el of all('[data-tab]')) el.setAttribute('aria-pressed', el.dataset.tab === tab);
  for (const el of all('.panel')) el.hidden = el.id !== tab;
  form.scrollTop = 0;
}
for (const button of all('[data-tab]')) button.onclick = () => openTab(button.dataset.tab);
function setGallery(show) {
  if (show) pause();
  $('#viewer').hidden = show;
  $('.meta').hidden = show;
  $('#gallery').hidden = !show;
  $('#edit').setAttribute('aria-pressed', !show);
  $('#archive').setAttribute('aria-pressed', show);
  if (!show && draft) fitPreview();
}
$('#dimensions').onclick = () => {
  openTab('output');
  field('width').focus();
};
$('#edit').onclick = () => setGallery(false);
$('#archive').onclick = () => setGallery(true);

function updateControls() {
  projectMenu.disabled = pending;
  $('#copy').disabled = pending;
  $('#save-btn').disabled = pending;
  $('#fields').disabled = pending && !exporting;
  $('#render').disabled = pending || running;
  $('#render').classList.toggle('working', exporting || running);
  $('#render span').textContent = t(exporting || running ? 'Exporting…' : 'Export MP4');
  for (const el of all('[name=engine]')) {
    el.disabled = !state.engines[el.value];
    el.parentNode.querySelector('small').hidden = !el.disabled;
  }
}
function chooseProfile(id) {
  const options = state.profiles.map(p => new Option(p.id, p.id));
  if (!options.some(o => o.value === id)) options.unshift(new Option(id, id));
  projectMenu.replaceChildren(...options);
  projectMenu.value = id;
}
function markDirty(value) {
  dirty = value;
  $('#dirty').hidden = !dirty;
  $('#dirty').title = t('Unsaved changes');
  document.title = (dirty ? '• ' : '') + draft.id + ' · Motion Foundry';
}
function parseProject(data) {
  if (data?.promo) throw Error(lang==='tr'?'Tanıtım sekmesinden Kayıtlı projeyi aç seçeneğini kullanın.':'Open this project in the Promo tab.');
  function check(test, name) {
    if (!test) throw Error(t('Invalid profile') + ' · ' + name);
  }
  check(data && typeof data === 'object' && Object.keys(data).length === keys.length && keys.every(k => Object.hasOwn(data,k)), 'JSON');
  for (const [key,n] of Object.entries(textLimits)) {
    check(typeof data[key] === 'string' && data[key].length <= n, key);
  }
  check(/^[a-z][a-z0-9-]{0,39}$/.test(data.id) && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(data.id), 'id');
  check(data.title.trim(), 'title');
  for (const [key, [min,max]] of Object.entries(ranges)) {
    check(Number.isFinite(data[key]) && data[key] >= min && data[key] <= max && (key === 'intensity' || Number.isInteger(data[key])), key);
  }
  check(data.width%2 === 0 && data.height%2 === 0, 'width / height');
  if (data.width*data.height > 8294400) throw Error(t('The maximum video area is 3840 × 2160.'));
  for (const key of Object.keys(colors)) check(typeof data[key] === 'string' && /^#[0-9a-f]{6}$/i.test(data[key]), key);
  for (const [key, list] of Object.entries(choices)) check(list.includes(data[key]), key);
  check(typeof data.audio === 'boolean', 'audio');
  return data;
}

function readDraft() {
  const result = {};
  for (const key of keys) {
    const input = field(key);
    if (key === 'audio') result[key] = input.checked;
    else if (Object.hasOwn(ranges,key) || key === 'fps') result[key] = Number(input.value);
    else result[key] = input.value;
  }
  return parseProject(result);
}
function validated() {
  const invalid = form.querySelector('input:invalid,textarea:invalid');
  if (invalid) {
    openTab(invalid.closest('.panel').id);
    invalid.reportValidity();
    throw Error(t('Check the highlighted fields.'));
  }
  return readDraft();
}
function installProject(project, changed = false) {
  parseProject(project);
  pause();
  draft = {...project};
  sourceId = changed ? null : project.id;
  for (const key of keys) {
    if (key === 'audio') field(key).checked = project[key];
    else field(key).value = String(project[key]);
  }
  for (const key of Object.keys(colors)) $('#hex-' + key).value = field(key).value;
  chooseProfile(project.id);
  markDirty(changed);
  updateControls();
  setGallery(false);
  frame = Math.floor(draft.fps * draft.duration * .28);
  lastRatio = .28;
  initialPoster = true;
  metadata();
  rebuild();
}
function changed() {
  if (!draft) return;
  markDirty(true);
  let next;
  try { next = readDraft(); } catch { return; }
  if (projectMenu.value !== next.id) chooseProfile(next.id);
  const rebuildNeeded = keys.some(k => !['id','memory','audio','engine'].includes(k) && draft[k] !== next[k]);
  draft = next;
  metadata();
  if (rebuildNeeded) {
    setGallery(false);
    pause();
    frame = Math.min(Math.round(lastRatio * count()), count()-1);
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(rebuild, 140);
  }
}
form.oninput = event => { if (event.target.id !== 'file') changed(); };
form.onsubmit = event => { event.preventDefault(); save(); };
const discard = () => !dirty || confirm(t('Unsaved changes will be lost. Continue?'));
projectMenu.onchange = () => {
  const profile = state.profiles.find(p => p.id === projectMenu.value);
  if (!profile || !discard()) { chooseProfile(draft.id); return; }
  if (profile.promo) { location.href='/?mode=promo&profile='+encodeURIComponent(profile.id);return; }
  installProject(profile);
};
$('#copy').onclick = () => {
  let copy;
  try { copy = validated(); } catch (err) { fail(err); return; }
  let i = 2;
  const name = copy.id.slice(0,34);
  do { copy.id = name + '-' + i++; } while (state.profiles.some(p => p.id === copy.id));
  installProject(copy, true);
  openTab('profile');
  field('id').focus();
  field('id').select();
};
$('#download').onclick = () => {
  try {
    const project = validated();
    const url = URL.createObjectURL(new Blob([JSON.stringify(project, null, 2)], {type:'application/json'}));
    const a = element('a');
    a.download = project.id + '.json';
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (err) { fail(err); }
};
$('#upload').onclick = () => $('#file').click();
$('#file').onchange = async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  try {
    if (file.size > 65536) throw Error(t('Choose a JSON profile smaller than 64 KB.'));
    const project = parseProject(JSON.parse(await file.text()));
    if (!discard()) return;
    installProject(project, true);
    openTab('design');
    message(t('Imported for preview. Save to keep this profile.'));
  } catch (err) { fail(err); }
};

$('#shuffle').onclick = () => { field('seed').value = 1 + Math.floor(Math.random()*999999); changed(); };
function resize(w,h) {
  field('width').value = w;
  field('height').value = h;
  changed();
}
$('#rotate').onclick = () => resize(field('height').value,field('width').value);
for (const b of all('[data-size]')) b.onclick = () => resize(...b.dataset.size.split('x'));
window.onbeforeunload = event => {
  if (dirty || exporting) { event.preventDefault(); event.returnValue = ''; }
};

// Preview time is integer frames. All thumbnails are real samples of this take.
const count = () => draft.fps * draft.duration;
const pad = n => String(n).padStart(2,'0');
const timecode = n => [Math.floor(n/draft.fps/60), Math.floor(n/draft.fps)%60, n%draft.fps].map(pad).join(':');
function insufficientContrast({ink,background}) {
  const luminance = color => {
    const [r,g,b] = color.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255)
      .map(v=>v<=.04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
    return .2126*r+.7152*g+.0722*b;
  };
  const a = luminance(ink), b = luminance(background);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05) < 4.5;
}
function metadata() {
  const {width,height,duration,fps,engine} = draft;
  $('#contrast').hidden = !insufficientContrast(draft);
  $('#dimensions').textContent = width + ' × ' + height;
  $('#dimensions').setAttribute('aria-label', t('Edit output settings')+' · '+$('#dimensions').textContent);
  for (const button of all('#swatches button')) {
    const preset = palettes[button.dataset.tip];
    button.setAttribute('aria-pressed', Object.keys(colors).every((k,i) => draft[k].toLowerCase() === preset[i]));
  }
  $('#format').textContent = [engineNames[engine], fps+' fps', duration + seconds()].join('  ·  ');
  $('#viewer').classList.toggle('portrait', height > width);
  $('#proxy').hidden = engine !== 'blender';
  $('#strength').textContent = Math.round(draft.intensity*100) + '%';
  for (const b of all('[data-size]')) {
    const [x,y] = b.dataset.size.split('x');
    b.setAttribute('aria-pressed', width*y === height*x);
    b.title = x + ' × ' + y;
  }
}
function fitPreview() {
  if (!draft || !stage.clientWidth) return;
  const margin = stage.clientWidth < 600 ? 24 : 56;
  const scale = Math.min((stage.clientWidth-margin)/draft.width, (stage.clientHeight-margin)/draft.height);
  canvas.style.width = Math.max(1, draft.width*scale)+'px';
  canvas.style.height = Math.max(1, draft.height*scale)+'px';
  ruler();
}
new ResizeObserver(() => { fitPreview(); scheduleStrip(); }).observe(stage);
function ruler() {
  const bar = $('#ruler');
  const target = draft.duration / Math.max(3, Math.floor(bar.clientWidth / 85));
  const step = [1,2,3,4,5,8,10,15,20,30,40,60].find(s => s >= target);
  bar.style.setProperty('--tick', (step / draft.duration * 20)+'%');
  bar.replaceChildren();
  function line(value) {
    const label = element('span', value + seconds());
    label.style.left = (value/draft.duration*100)+'%';
    bar.append(label);
  }
  for (let i = 0; i < draft.duration-step*.5; i += step) line(i);
  line(draft.duration);
}
function scheduleStrip() {
  clearTimeout(stripTimer);
  if (!scene) return;
  stripTimer = setTimeout(() => {
    const strip = $('#strip');
    if (!strip.clientWidth || !scene) return;
    let thumb;
    try {
      strip.width = strip.clientWidth*2;
      strip.height = strip.clientHeight*2;
      const ctx = strip.getContext('2d');
      const ratio = draft.width/draft.height;
      const tiles = Math.min(24, Math.max(2, Math.round(strip.width / strip.height / Math.max(1.1,ratio))));
      const width = strip.width / tiles;
      const tileHeight = Math.min(strip.height,width/ratio);
      const tileWidth = tileHeight*ratio;
      const mini = element('canvas');
      thumb = window.Motion.createScene(mini, {...draft, width:Math.ceil(tileWidth), height:Math.ceil(tileHeight)});
      ctx.fillStyle = draft.background;
      for (let i = 0; i < tiles; ++i) {
        const x = i*width;
        thumb.draw(draft.duration*(i+.5)/tiles);
        ctx.fillRect(x,0,width-1,strip.height);
        ctx.drawImage(mini,x+(width-tileWidth)/2,(strip.height-tileHeight)/2,tileWidth-1,tileHeight);
      }
    } catch (error) { console.warn(error); }
    finally { thumb?.dispose(); }
  }, 430);
}
function brokenPreview(error) {
  pause();
  $('#notice').hidden = false;
  $('#notice').textContent = t('Preview unavailable. Check WebGL support.')+' '+error.message;
  scene?.dispose();
  scene = null;
}
function rebuild() {
  clearTimeout(rebuildTimer);
  scene?.dispose();
  scene = null;
  fitPreview();
  seek.max = count() - 1;
  $('#end').textContent = timecode(count());
  const scale = Math.min(1,1600 / Math.max(draft.width,draft.height));
  const config = {...draft,width:Math.round(scale*draft.width),height:Math.round(scale*draft.height)};
  try {
    scene = window.Motion.createScene(canvas,config);
    $('#notice').hidden = true;
    showFrame(frame);
    scheduleStrip();
  } catch (error) { brokenPreview(error); }
}
function showFrame(n) {
  if (!draft || !scene) return;
  frame = Math.max(0,Math.min(count()-1,n));
  lastRatio = frame / count();
  seek.value = frame;
  seek.setAttribute('aria-valuetext', timecode(frame));
  $('#now').textContent = timecode(frame);
  $('#timeline').style.setProperty('--x',frame / (count()-1) * 100 + '%');
  try { scene.draw(frame/draft.fps); }
  catch (error) { brokenPreview(error); }
}
function advance(now) {
  if (!playing) return;
  let n = Math.floor((now-playStart)*draft.fps/1000);
  if (n >= count() && $('#loop').getAttribute('aria-pressed') !== 'true') {
    pause(); showFrame(count()-1); return;
  }
  n %= count();
  if (n >= 0 && n !== frame) showFrame(n);
  if (playing) animation = requestAnimationFrame(advance);
}
function setPlaying(value) {
  playing = value;
  $('#play').setAttribute('aria-pressed',String(value));
  canvas.setAttribute('aria-pressed',String(value));
}
function pause() {
  setPlaying(false);
  cancelAnimationFrame(animation);
  $('#play use').setAttribute('href', '#play-icon');
}
function togglePlay() {
  if (playing) return pause();
  if (!scene) return;
  if (initialPoster || frame === count()-1) showFrame(0);
  initialPoster = false;
  playStart = performance.now() - frame*1000/draft.fps;
  setPlaying(true);
  $('#play use').setAttribute('href', '#pause-icon');
  animation = requestAnimationFrame(advance);
}
canvas.onclick = $('#play').onclick = togglePlay;
seek.oninput = () => { initialPoster = false; pause(); showFrame(Number(seek.value)); };
$('#next').onclick = () => { initialPoster = false; pause(); showFrame(frame+1); };
$('#prev').onclick = () => { initialPoster = false; pause(); showFrame(frame-1); };
$('#loop').onclick = event => {
  const b = event.currentTarget;
  b.setAttribute('aria-pressed',b.getAttribute('aria-pressed') !== 'true');
};
$('#fullscreen').hidden = !document.fullscreenEnabled;
$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('#viewer').requestFullscreen();
  } catch (err) { fail(err); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.addEventListener('keydown', event => {
  if (!draft || watch.open) return;
  if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() === 's') { event.preventDefault(); $('#save-btn').click(); }
    if (event.key === 'Enter') { event.preventDefault(); $('#render').click(); }
    return;
  }
  if (event.target === canvas && event.key === 'Enter') {
    event.preventDefault();
    togglePlay();
    return;
  }
  if (event.target.closest('input,textarea,select,button,a') || $('#viewer').hidden) return;
  const button = {' ':'#play',ArrowRight:'#next',ArrowLeft:'#prev'}[event.key];
  if (typeof button === 'string') { event.preventDefault(); $(button).click(); }
});

function openFilm(record) {
  watched = record;
  $('#reuse').hidden = !!record.cad || !!record.story;
  $('#watch-title').textContent = record.title;
  $('#direct').href = record.url;
  $('#report').href = '/exports/' + encodeURIComponent(record.id) + '/report.json';
  $('#score').value = record.review?.score ?? '';
  $('#note').value = record.review?.note ?? '';
  $('#review-status').textContent = '';
  $('video').src = record.url;
  watch.showModal();
}
$('#close-player').onclick = () => watch.close();
$('#reuse').onclick = async () => {
  const record = watched;
  try {
    if (record.style==='promo') {
      if (discard()) location.href='/?mode=promo&take='+encodeURIComponent(record.id);
      return;
    }
    const response = await fetch($('#report').href);
    const project = parseProject((await response.json()).project);
    if (!watch.open || watched !== record || !discard()) return;
    watch.close();
    installProject(project, true);
    openTab('design');
    message(t('Imported for preview. Save to keep this profile.'));
  } catch (err) { $('#review-status').textContent = err.message; }
};
watch.onclose = () => {
  $('video').pause();
  $('video').removeAttribute('src');
  $('video').load();
};
$('#review').onsubmit = async event => {
  event.preventDefault();
  const record = watched;
  const review = {score:Number($('#score').value), note:$('#note').value};
  $('#review button').disabled = true;
  try {
    await api('feedback', {id:record.id,...review});
    record.review = review;
    if (record === watched) $('#review-status').textContent = t('Review saved');
    gallery();
  } catch (err) { $('#review-status').textContent = err.message; }
  finally { $('#review button').disabled = false; }
};
function gallery() {
  const container = $('#gallery');
  container.replaceChildren();
  $('#count').textContent = state.history.length;
  if (!state.history.length) container.append(element('p', t('No exports yet. Render an MP4 to see it here.')));
  const formatter = new Intl.DateTimeFormat(lang, {day:'numeric',month:'short',year:'numeric'});
  for (const item of state.history) {
    const b = element('button');
    const img = element('img');
    img.src = item.cover;
    img.loading = 'lazy';
    img.alt = '';
    const info = [formatter.format(new Date(item.date)),(item.story?t("Stories"):engineNames[item.engine]),item.duration+seconds()];
    if (item.review) info.push('★ '+item.review.score);
    b.append(img,element('strong',item.title),element('small',info.join(' · ')));
    b.onclick = () => openFilm(item);
    container.append(b);
  }
}
// The introductory project lives only in this tab until explicitly saved.
// Never replace a stored profile or depend on the user's default template.
function study() {
  return {
    id: 'relief', brand: 'STUDIO   /   01',
    title: lang === 'tr' ? 'Sesin biçimi' : 'Shape of sound',
    subtitle: lang === 'tr' ? 'Ritmin üç boyutlu bir yorumu.' : 'A study in rhythm and form.',
    endcard: 'Motion Foundry', width:1280, height:720, fps:30, duration:8,
    background:palettes.Clay[0], ink:palettes.Clay[1], accent:palettes.Clay[2],
    style:'wave', camera:'front', motion:'smooth', intensity:.81, seed:23,
    audio:true, memory:'', engine:'three'
  };
}
async function refresh() {
  state = await api('state');
  if (!state.profiles.some(p => p.id === 'relief')) {
    state.unsavedStudy = study();
    state.profiles.unshift(state.unsavedStudy);
  }
  gallery();
  if (draft) chooseProfile(draft.id);
  updateControls();
}
async function save() {
  if (!draft || pending) return;
  try {
    const project = validated();
    if (state.profiles.some(p => p !== state.unsavedStudy && p.id === project.id) && (dirty || project.id !== sourceId)) {
      if (!confirm(t('Replace the saved profile?') + ' (' + project.id + ')')) return;
    }
    pending = true;
    updateControls();
    await api('save',project);
    await refresh();
    sourceId = project.id;
    markDirty(false);
    message(t('Profile saved'));
  } catch (err) { fail(err); }
  finally { pending = false; updateControls(); }
}
$('#save-btn').onclick = save;
async function poll() {
  try {
    const status = await api('status');
    const done = running && !status.busy && !exporting;
    running = status.busy;
    if (done) await refresh();
    if (exporting && running) message(t('Exporting…') + ' ' + (status.stage || ''),false,true);
    updateControls();
  } catch (err) { if (!exporting) fail(err); }
  if (running || exporting) setTimeout(poll, 1600);
}
async function render() {
  if (!draft || pending || running) return;
  try {
    const project = validated();
    if (insufficientContrast(project)) {
      openTab('design');
      throw Error(t('Use more contrast between canvas and ink.'));
    }
    if (!state.engines[project.engine]) {
      openTab('output');
      throw Error(t('Select an installed engine in Output.'));
    }
    pause();
    pending = exporting = true;
    updateControls();
    message(t('Exporting…'),false,true);
    poll();
    const result = await api('render',project);
    await refresh();
    setGallery(true);
    const movie = state.history.find(h => h.url === result.url);
    if (movie) openFilm(movie);
    message(t('Export ready'));
  } catch (err) { fail(err); }
  finally { pending = exporting = false; updateControls(); }
}
$('#render').onclick = render;

async function start() {
  translate();
  try {
    if (location.protocol === 'file:') throw Error(t('Open this page through the local studio server.'));
    await refresh();
    const current = state.active && !state.project.promo ? state.project : state.profiles.find(p=>!p.promo);
    installProject(current);
    poll();
  } catch (error) {
    $('#notice').hidden = false;
    $('#notice').textContent = error.message;
    fail(error);
  }
}
start();
