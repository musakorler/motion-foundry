// Local timeline and stage. Imported names and text only enter DOM text/value properties.
export function mountEditor(host, episode, world, renderer, tr, onChange) {
  const t = (en, turkish) => tr ? turkish : en;
  const {duration, fps, width, height, layers} = episode;
  const assets = new Map(world.assets.map(a => [a.id, a]));
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
  const round = n => Math.round(n * 1e6) / 1e6;
  const percent = n => (n / duration * 100) + '%';
  const snap = n => round(clamp(Math.round(n * fps) / fps, 0, duration));
  const current = () => layers[index];
  const same = (u, v) => Math.abs(u - v) < 1e-7;
  const keyAt = (u = time) => current().keys.find(k => same(k.time, u));
  const visible = layer => time >= layer.start && (time < layer.end || time === layer.end && time === duration);
  const kind = {
    text:t('Text','Metin'), rect:t('Rectangle','Dikdörtgen'), ellipse:t('Ellipse','Elips'),
    asset:t('Asset','Varlık')
  };
  const role = {
    character:t('Character','Karakter'), location:t('Setting','Mekân'), prop:t('Object','Nesne')
  };
  const label = layer => layer.kind === 'asset' ? assets.get(layer.value).name :
    layer.kind === 'text' ? layer.value : kind[layer.kind];
  let time = 0, index = layers.findLastIndex(l => visible(l) && l.kind === 'asset' && assets.get(l.value).role === 'character');
  if (index < 0) index = Math.max(0, layers.findLastIndex(visible));
  let raf = 0, started = 0, pointer = null, marks = [];
  const past = [], future = [];
  const abort = new AbortController();
  const root = document.createElement('div');
  root.className = 'cut';
  const find = selector => root.querySelector(selector);
  const get = key => find('[data-key="'+key+'"]');
  const icons = {
    play:'M6 3l14 9-14 9z', pause:'M6 4h4v16H6zM14 4h4v16h-4z',
    before:'M6 5v14M18 5l-9 7 9 7z', after:'M18 5v14M6 5l9 7-9 7z',
    undo:'M9 5L3 11l6 6M3 11h10q7 0 7 8', redo:'M15 5l6 6-6 6m6-6H11q-7 0-7 8',
    higher:'M12 20V4m-6 6 6-6 6 6', lower:'M12 4v16m-6-6 6 6 6-6',
    copy:'M4 14V4h10M9 9h11v11H9z', remove:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    rect:'M3 5h18v14H3z', ellipse:'M3 12a9 8 0 1 0 18 0a9 8 0 1 0-18 0',
    text:'M4 7V4h16v3m-8-3v16m-4 0h8', asset:'M3 4h18v16H3zM3 17l6-7 7 8m-3-4 3-3 5 6M16 8h.1',
    prev:'M15 5l-7 7 7 7', next:'M9 5l7 7-7 7',
    key:'M12 3l9 9-9 9-9-9z', expand:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  const button = (key,title,word='') => '<button type="button" data-key="'+key+'" title="'+title+'" aria-label="'+title+'">'+icon(key)+word+'</button>';
  const field = (key,title,min,max,step=1) => '<label>'+title+'<input data-key="'+key+'" type="number" min="'+min+'" max="'+max+'" step="'+step+'"></label>';
  root.innerHTML = `
    <div class="ct-main">
      <div class="ct-tools">
        <label class="ct-add">${icon('asset')} ${t('Add asset','Varlık ekle')} ▾
          <select data-key="add" aria-label="${t('Add asset','Varlık ekle')}"><option value="">${t('Choose an asset','Varlık seçin')}</option></select>
        </label>
        ${button('text',kind.text,kind.text)}${button('rect',kind.rect)}${button('ellipse',kind.ellipse)}
        <b></b>${button('undo',t('Undo','Geri al'))}${button('redo',t('Redo','Yinele'))}
      </div>
      <div class="ct-stage">
        <div class="ct-screen">
          <canvas tabindex="0" aria-label="${t('Drag a layer to set its position','Katmanı sürükleyerek konumlandırın')}"></canvas>
          <div class="ct-outline" hidden></div>
        </div>
      </div>
      <div class="ct-transport">
        ${button('before',t('Previous frame','Önceki kare'))}
        ${button('play',t('Play','Oynat'))}
        ${button('after',t('Next frame','Sonraki kare'))}
        <div class="ct-clock"><span data-key="now"></span> / ${duration} s</div>
        <b></b><span class="ct-format">${width} × ${height} · ${fps} fps</span>
        ${button('expand',t('Fullscreen','Tam ekran'))}
      </div>
      <div class="ct-timeline">
        <div class="ct-ruler"><strong>${t('Layers','Katmanlar')} <span data-key="count"></span></strong>
          <div class="ct-ticks"><input data-key="seek" type="range" min="0" max="${duration}" step="any" value="0" aria-label="${t('Playhead','Oynatma konumu')}"></div>
        </div>
        <div class="ct-rows"></div>
      </div>
    </div>
    <div class="ct-inspector">
      <div class="ct-box">
        <div class="ct-line">
          <strong data-key="title"></strong>
          ${button('higher',t('Move forward','Öne al'))}${button('lower',t('Move backward','Arkaya al'))}
          ${button('copy',t('Duplicate layer','Katmanı çoğalt'))}${button('remove',t('Delete layer','Katmanı sil'))}
        </div>
        <div class="ct-grid">
          <label class="ct-wide" data-key="assetLabel">${t('Source','Kaynak')}<select data-key="source"></select></label>
          <label class="ct-wide" data-key="textLabel">${kind.text}<textarea rows="2" data-key="words" maxlength="180"></textarea></label>
          <label data-key="colorLabel" class="ct-wide">${t('Color','Renk')}<input data-key="color" type="color"></label>
          ${field('start',t('In (s)','Başlangıç (sn)'),0,duration,.1)}
          ${field('end',t('Out (s)','Bitiş (sn)'),0,duration,.1)}
          ${field('width',t('Width (%)','Genişlik (%)'),.1,400)}
          ${field('height',t('Height (%)','Yükseklik (%)'),.1,400)}
        </div>
      </div>
      <div class="ct-box">
        <div class="ct-line">
          <strong>${t('Keyframes','Anahtar kareler')}</strong>
          ${button('prev',t('Previous key','Önceki anahtar'))}
          <span data-key="number"></span>
          ${button('next',t('Next key','Sonraki anahtar'))}
        </div>
        <div class="ct-grid">
          ${field('keyTime',t('Time (s)','Zaman (sn)'),0,duration,.1)}
          <button type="button" data-key="toggle"></button>
          ${field('x','X (%)',-300,400)}${field('y','Y (%)',-300,400)}
          ${field('scale',t('Scale (%)','Ölçek (%)'),1,800)}
          ${field('rotation',t('Rotation (°)','Dönüş (°)'),-3600,3600)}
          ${field('opacity',t('Opacity (%)','Opaklık (%)'),0,100)}
          <label>${t('Easing','Geçiş')}<select data-key="ease">
            <option value="smooth">${t('Smooth','Yumuşak')}</option>
            <option value="linear">${t('Linear','Doğrusal')}</option>
            <option value="hold">${t('Hold','Sabit')}</option>
          </select></label>
        </div>
        <p role="status"></p>
      </div>
    </div>`;
  host.replaceChildren(root);
  const stage = find('.ct-stage'), screen = find('.ct-screen'), canvas = find('canvas');
  const outline = find('.ct-outline'), timeline = find('.ct-timeline'), rows = find('.ct-rows');
  const warning = find('[role=status]');
  for (const a of world.assets) {
    for (const id of ['add','source']) get(id).add(new Option(role[a.role]+' · '+a.name, a.id));
  }
  const refs = Object.fromEntries(Array.from(root.querySelectorAll('[data-key]'), el => [el.dataset.key, el]));
  const tracks = ['x','y','scale','rotation','opacity'];
  const guide = t('Move the playhead, then drag a layer to position it or pull a corner to scale. Changes add a keyframe.',
    'Oynatma çizgisini taşıyın. Katmanı sürükleyin veya köşesinden boyutlandırın. Değişiklikler bir anahtar kare ekler.');
  const limit = t('Limit reached. Remove a keyframe first.','Sınıra ulaştınız. Önce bir anahtar kare silin.');
  function fit() {
    const factor = Math.max(.01, Math.min((stage.clientWidth-24)/width, (stage.clientHeight-24)/height));
    screen.style.width = width*factor+'px';
    screen.style.height = height*factor+'px';
    const steps = clamp(Math.floor(find('.ct-ticks').clientWidth/54), 2, 10);
    const ticks = find('.ct-ticks');
    ticks.querySelectorAll('span').forEach(node=>node.remove());
    for (let i=0; i<=steps; i++) {
      const tick = document.createElement('span');
      tick.textContent = +(i*duration/steps).toFixed(2)+'s';
      tick.style.left = i/steps*100+'%';
      ticks.append(tick);
    }
  }
  function draw() {
    renderer.draw(canvas, episode, time);
    const layer = current(), pose = renderer.pose(layer, time), key = keyAt();
    outline.hidden = !!raf || !visible(layer) || pose.opacity === 0;
    if (!outline.hidden) {
      Object.assign(outline.style, {
        left:pose.x*100+'%', top:pose.y*100+'%',
        width:layer.width*pose.scale*100+'%', height:layer.height*pose.scale*100+'%',
        transform:'translate(-50%, -50%) rotate('+pose.rotation+'deg)'
      });
    }
    timeline.style.setProperty('--ct-time', percent(time));
    refs.seek.value = time;
    refs.now.textContent = time.toFixed(2);
    refs.keyTime.value = time;
    refs.keyTime.disabled = !key;
    refs.number.textContent = (key ? layer.keys.indexOf(key)+1 : '–')+' / '+layer.keys.length;
    refs.prev.disabled = layer.keys[0].time >= time;
    refs.next.disabled = layer.keys.at(-1).time <= time;
    refs.toggle.disabled = key ? layer.keys.length === 1 : layer.keys.length >= 100;
    refs.toggle.textContent = key ? t('− Remove key','− Kareyi sil') : t('+ Add key','+ Kare ekle');
    refs.toggle.classList.toggle('ct-keyed',!!key);
    for (const name of tracks) refs[name].value = +((key || pose)[name]*(name === 'rotation' ? 1 : 100)).toFixed(3);
    for (const [node,mark] of marks) node.classList.toggle('ct-here', same(time,mark.time));
  }
  // A retimed key cannot cross its neighbours. Preserve their precise,
  // potentially sub-frame positions while snapping dragged keys to frames.
  function retime(button,layerIndex,key,e) {
    if (pointer || e.button!==0) return;
    if (!button.isConnected) { selectLayer(layerIndex,key.time);return; }
    const x=e.clientX, rect=button.parentElement.getBoundingClientRect();
    const layer=layers[layerIndex], j=layer.keys.indexOf(key);
    const min=(layer.keys[j-1]?.time ?? -1) + 1e-6;
    const max=(layer.keys[j+1]?.time ?? duration+1) - 1e-6;
    const old=key.time;
    if (min>max) return;
    const drag={id:e.pointerId};
    pointer=drag;
    button.setPointerCapture(e.pointerId);
    button.onpointermove=event=>{
      if (event.pointerId!==e.pointerId) return;
      const dx=event.clientX-x;
      if (!drag.before && Math.abs(dx)<3) return;
      if (!drag.before) {
        drag.before=snapshot();
        index=layerIndex;
        button.classList.add('ct-drag');
      }
      const next=snap(old + dx / rect.width * duration);
      if (next<min || next>max) return;
      key.time=time=next;
      button.style.left=percent(next);
      draw();
    };
    button.onlostpointercapture=()=>{
      button.onpointermove=null;
      button.onlostpointercapture=null;
      pointer=null;
      if (drag.before) commit(drag.before);
    };
  }
  function list() {
    const scroll = timeline.scrollTop;
    marks = [];
    refs.count.textContent = layers.length;
    rows.replaceChildren();
    for (let i=layers.length-1; i>=0; --i) {
      const layer = layers[i];
      const row = document.createElement('div');
      row.className = 'ct-layer';
      row.classList.toggle('ct-active',i===index);
      const name = document.createElement('button');
      name.type = 'button';
      name.setAttribute('aria-pressed',String(i===index));
      name.innerHTML = icon(layer.kind);
      const text = document.createElement('span');
      text.textContent = name.title = label(layer);
      name.append(text);
      name.onclick = () => selectLayer(i);
      const line = document.createElement('div');
      line.className = 'ct-track';
      const band = document.createElement('div');
      band.style.left = percent(layer.start);
      band.style.width = percent(layer.end-layer.start);
      band.className = 'ct-clip';
      band.dataset.type = layer.kind === 'asset' ? assets.get(layer.value).role : layer.kind;
      line.append(band);
      line.onpointerdown = event => {
        if (event.target.closest('button')) return;
        const rect = line.getBoundingClientRect();
        selectLayer(i, snap(duration * (event.clientX-rect.left)/rect.width));
      };
      for (const key of layer.keys) {
        const diamond = document.createElement('button');
        diamond.type = 'button';
        diamond.className = 'ct-point';
        diamond.style.left = percent(key.time);
        const name = label(layer)+' · '+key.time+' s';
        diamond.title = name;
        diamond.setAttribute('aria-label',name);
        diamond.onpointerdown = event => retime(diamond,i,key,event);
        diamond.onclick = () => selectLayer(i,key.time);
        line.append(diamond);
        if (i===index) marks.push([diamond,key]);
      }
      row.append(name,line);
      rows.append(row);
    }
    timeline.scrollTop = scroll;
  }
  function sync(reveal=false) {
    const layer = current();
    const full = layers.length >= 60;
    refs.undo.disabled = !past.length;
    refs.redo.disabled = !future.length;
    refs.remove.disabled = layers.length===1;
    refs.higher.disabled = index===layers.length-1;
    refs.lower.disabled = index===0;
    refs.copy.disabled = refs.text.disabled = refs.rect.disabled = refs.ellipse.disabled = full;
    refs.add.disabled = full || !assets.size;
    refs.title.textContent = layer.kind==='asset' ? role[assets.get(layer.value).role] : kind[layer.kind];
    refs.textLabel.hidden = layer.kind!=='text';
    refs.colorLabel.hidden = layer.kind==='asset';
    refs.assetLabel.hidden = layer.kind!=='asset';
    refs.source.value = layer.value;
    refs.words.value = layer.value;
    for (const name of ['start','end','color','ease']) refs[name].value = layer[name];
    for (const name of ['width','height']) refs[name].value = +(layer[name]*100).toFixed(3);
    warning.textContent = guide;
    list();
    draw();
    if (reveal) {
      const active = find('.ct-active').getBoundingClientRect(), area = timeline.getBoundingClientRect();
      if (active.bottom > area.bottom) timeline.scrollTop += active.bottom-area.bottom;
      else if (active.top < area.top+30) timeline.scrollTop -= area.top+30-active.top;
    }
  }
  function stop() {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
      refs.play.innerHTML = icon('play');
      refs.play.title = t('Play','Oynat');
      refs.play.setAttribute('aria-label',refs.play.title);
      draw();
    }
  }
  function selectLayer(i,seekTo) {
    stop();
    index=i;
    if (seekTo !== undefined) time=seekTo;
    else if (!visible(current())) time=current().start;
    sync();
  }
  function snapshot() { return {index,time,layers:structuredClone(layers)}; }
  function commit(before) {
    past.push(before);
    if (past.length>40) past.shift();
    future.length=0;
    sync(true);
    onChange();
  }
  function change(fn) {
    stop();
    const before=snapshot();
    fn();
    commit(before);
  }
  function restore(from,to) {
    if (!from.length) return;
    stop();
    to.push(snapshot());
    const state=from.pop();
    layers.splice(0,layers.length,...state.layers);
    index=state.index;
    time=state.time;
    sync(true);
    onChange();
  }
  function ensureKey() {
    const layer=current();
    let key=keyAt();
    if (!key) {
      if (layer.keys.length>=100) return null;
      key={time};
      const pose=renderer.pose(layer,time);
      for (const name of tracks) key[name]=pose[name];
      layer.keys.push(key);
      layer.keys.sort((a,b)=>a.time-b.time);
    }
    return key;
  }
  function add(kind,value='') {
    if (layers.length>=60) return;
    const asset = assets.get(value);
    const location = asset?.role==='location';
    const ratio = (asset?.ratio || 1) * height / width;
    const w = Math.min(.52, ratio*.46);
    const layer = {
      kind, value, color:kind==='text'?'#ffffff':'#ff794e',
      width: location ? 1 : kind==='text' ? .7 : clamp(w,.001,1),
      height: location ? 1 : kind==='text' ? .12 : clamp(w/ratio,.001,1),
      start:0, end:duration, ease:'smooth',
      keys:[{time:0,x:.5,y:.5,scale:1,rotation:0,opacity:1}]
    };
    change(()=>{
      // Insert new scenery in front of previous backdrops, behind the cast.
      index=location ? layers.findLastIndex(l=>l.kind==='asset' && assets.get(l.value).role==='location')+1 : layers.length;
      layers.splice(index,0,layer);
    });
  }
  refs.add.onchange=()=>{
    const id=refs.add.value;
    refs.add.value='';
    if (assets.has(id)) add('asset',id);
  };
  refs.text.onclick=()=>{ add('text', t('New title','Yeni başlık')); refs.words.focus(); refs.words.select(); };
  refs.rect.onclick=()=>add('rect');
  refs.ellipse.onclick=()=>add('ellipse');
  refs.copy.onclick=()=>change(()=>{
    layers.splice(index+1,0,structuredClone(current()));
    index++;
  });
  refs.remove.onclick=()=>change(()=>{
    layers.splice(index,1);
    index=Math.min(index,layers.length-1);
  });
  refs.higher.onclick=()=>change(()=>{ layers.splice(index+1,0,layers.splice(index,1)[0]);index++; });
  refs.lower.onclick=()=>change(()=>{ layers.splice(index-1,0,layers.splice(index,1)[0]);index--; });
  refs.undo.onclick=()=>restore(past,future);
  refs.redo.onclick=()=>restore(future,past);
  refs.ease.onchange=()=>change(()=>{current().ease=refs.ease.value;});
  refs.source.onchange=()=>change(()=>{current().value=refs.source.value;});
  // Keep live text and color changes under a single undo step per edit.
  for (const [input,field] of [[refs.words,'value'],[refs.color,'color']]) {
    let fresh=true;
    input.onfocus=()=>{stop();fresh=true;};
    input.oninput=input.onchange=()=>{
      const value=input.value;
      if (!value.trim() || current()[field]===value) return;
      if (fresh) {
        past.push(snapshot());
        if (past.length>40) past.shift();
        future.length=0;
        refs.undo.disabled=false;
        refs.redo.disabled=true;
        fresh=false;
      }
      current()[field]=value;
      const name=find('.ct-active > button');
      name.querySelector('span').textContent=name.title=label(current());
      draw();
      onChange();
    };
    input.onblur=()=>{
      fresh=true;
      input.value=current()[field];
    };
  }
  for (const name of ['start','end','width','height','keyTime',...tracks]) {
    const input=refs[name];
    input.onfocus=stop;
    input.onkeydown=e=>{ if (e.key==='Enter') input.blur(); };
    input.onchange=()=>{
      const layer=current();
      const value=clamp(input.valueAsNumber,+input.min,+input.max);
      if (!Number.isFinite(value)) { sync();return; }
      if (name==='keyTime') {
        const mark=keyAt();
        if (!mark || layer.keys.some(k=>k!==mark && same(k.time,value))) {
          sync();warning.textContent=t('A key already exists at that time.','Bu zamanda zaten bir anahtar kare var.');return;
        }
        change(()=>{
          mark.time=time=value;
          layer.keys.sort((a,b)=>a.time-b.time);
        });
      } else if (tracks.includes(name)) {
        if (!keyAt() && layer.keys.length>=100) { sync();warning.textContent=limit;return; }
        change(()=>{ ensureKey()[name]=round(value/(name==='rotation'?1:100)); });
      } else if (name==='start' || name==='end') {
        if ((name==='start' && value>=layer.end) || (name==='end' && value<=layer.start)) {
          sync();warning.textContent=t('Out must be later than In.','Bitiş, başlangıçtan sonra olmalı.');return;
        }
        change(()=>{layer[name]=value;if (!visible(layer)) time=layer.start;});
      } else {
        change(()=>{layer[name]=round(value/100);});
      }
    };
  }
  refs.toggle.onclick=()=>change(()=>{
    const key=keyAt(), keys=current().keys;
    if (key && keys.length>1) keys.splice(keys.indexOf(key),1);
    else ensureKey();
  });
  function seek(sec) {
    stop();
    time=clamp(sec,0,duration);
    draw();
  }
  refs.seek.oninput=()=>seek(snap(+refs.seek.value));
  refs.prev.onclick=()=>seek(current().keys.findLast(k=>k.time<time)?.time??time);
  refs.next.onclick=()=>seek(current().keys.find(k=>k.time>time)?.time??time);
  refs.before.onclick=()=>seek(snap(time-1/fps));
  refs.after.onclick=()=>seek(snap(time+1/fps));
  function tick(stamp) {
    const next=round(Math.floor((Math.max(0,stamp-started)/1000 % duration)*fps)/fps);
    if (next!==time) { time=next;draw(); }
    raf=requestAnimationFrame(tick);
  }
  refs.play.onclick=()=>{
    if (raf) { stop(); return; }
    refs.play.innerHTML=icon('pause');
    refs.play.title=t('Pause','Duraklat');
    refs.play.setAttribute('aria-label',refs.play.title);
    started=performance.now()-time*1000;
    raf=requestAnimationFrame(tick);
  };
  refs.expand.hidden=!stage.requestFullscreen;
  refs.expand.onclick=async()=>{
    try {
      await stage.requestFullscreen();
      canvas.focus();
      if (!raf) refs.play.click();
    }
    catch { warning.textContent=t('Fullscreen unavailable.','Tam ekran kullanılamıyor.'); }
  };
  // Use inverse rotation to test a pointer against each visible layer's local bounds.
  function hit(x,y) {
    return layers.findLastIndex(layer=>{
      if (!visible(layer)) return false;
      const pose=renderer.pose(layer,time);
      if (pose.opacity<=0) return false;
      const a=pose.rotation*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
      const dx=(x-pose.x)*width, dy=(y-pose.y)*height;
      return Math.abs(dx*c+dy*s)<=layer.width*width*pose.scale/2 &&
        Math.abs(dy*c-dx*s)<=layer.height*height*pose.scale/2;
    });
  }
  function corner(event,r) {
    if (outline.hidden || document.fullscreenElement===stage) return null;
    const layer=current(), p=renderer.pose(layer,time);
    const a=p.rotation*Math.PI/180, c=Math.cos(a), s=Math.sin(a);
    const cx=r.left+r.width*p.x, cy=r.top+r.height*p.y;
    const w=r.width*layer.width*p.scale/2, h=r.height*layer.height*p.scale/2;
    const x=w*c-h*s, y=w*s+h*c;
    const dx=event.clientX-cx, dy=event.clientY-cy, length=Math.hypot(x,y);
    const radius=Math.min(event.pointerType==='touch'?15:8,length*.5);
    if (Math.min(Math.hypot(x-dx,y-dy),Math.hypot(x+dx,y+dy)) < radius)
      return {cx,cy,distance:Math.hypot(dx,dy)};
    return null;
  }
  canvas.onpointerdown=event=>{
    if (pointer || event.button!==0) return;
    if (document.fullscreenElement===stage) { refs.play.click();return; }
    stop();
    const r=canvas.getBoundingClientRect();
    const resize=corner(event,r);
    const i=resize ? index : hit((event.clientX-r.left)/r.width,(event.clientY-r.top)/r.height);
    if (i<0) return;
    index=i;
    sync(true);
    if (current().keys.length>=100 && !keyAt()) { warning.textContent=limit;return; }
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,r,resize,pose:{...renderer.pose(current(),time)}};
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove=event=>{
    if (!pointer) {
      canvas.style.cursor=corner(event,canvas.getBoundingClientRect()) ? 'nwse-resize' : '';
      return;
    }
    if (pointer.id!==event.pointerId) return;
    const dx=event.clientX-pointer.x, dy=event.clientY-pointer.y;
    if (!pointer.before && Math.hypot(dx,dy)<2) return;
    if (!pointer.before) {
      pointer.before=snapshot();
      pointer.key=ensureKey();
      list();
    }
    if (pointer.resize) {
      const {cx,cy,distance}=pointer.resize;
      pointer.key.scale=round(clamp(pointer.pose.scale*Math.hypot(event.clientX-cx,event.clientY-cy)/distance,.01,8));
    } else {
      pointer.key.x=round(clamp(pointer.pose.x+dx/pointer.r.width,-3,4));
      pointer.key.y=round(clamp(pointer.pose.y+dy/pointer.r.height,-3,4));
    }
    draw();
  };
  canvas.onlostpointercapture=()=>{
    if (pointer?.before) commit(pointer.before);
    pointer=null;
  };
  root.onkeydown=event=>{
    if (pointer || event.target.closest('input,select,textarea') || event.altKey) return;
    if ((event.metaKey||event.ctrlKey) && event.key.toLowerCase()==='z') {
      event.preventDefault();
      (event.shiftKey ? refs.redo : refs.undo).click();
    } else if (event.code==='Space' && !event.target.closest('button')) {
      event.preventDefault();
      refs.play.click();
    } else if (event.key==='ArrowRight' || event.key==='ArrowLeft') {
      event.preventDefault();
      (event.key==='ArrowLeft' ? refs.before : refs.after).click();
    }
  };
  root.addEventListener('pointerdown',event=>{
    if (document.fullscreenElement===stage) return;
    if (!event.target.closest('[data-key="play"]')) stop();
    if (event.target.closest('canvas,.ct-track') && find('.ct-inspector').contains(document.activeElement)) {
      document.activeElement.blur();
    }
  },{capture:true,signal:abort.signal});
  const observer=new ResizeObserver(fit);
  observer.observe(stage);
  observer.observe(find('.ct-ticks'));
  fit();
  sync(true);
  return {
    destroy() {
      cancelAnimationFrame(raf);
      abort.abort();
      observer.disconnect();
      root.remove();
    }
  };
}
