# Sohbetten özgün 3B film üretimi

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English and technical reference](#local-3d-production) · [Özel modeller ve arşiv](production-archive.md) · [Kurulum](sohbet.md)

Codex veya Claude Code’da kurulumdan sonra aşağıdaki isteği deneyin.

> Motion Foundry ile üç çekimlik Tidal Clock örneğini aç. İkinci çekimde merceği 55 mm yap. Önce 360p önizlemeyi üret. Her çekimi ve sesleri kontrol et. Sorun varsa düzelt. Sonra aynı sahneyi 1080p, 24 fps olarak yerelde üret. MP4 dosyasını ve düzenlenebilir kaynağı göster.

Kendi filminiz için sahneleri, karakterleri, süreyi ve özel istekleri normal cümlelerle anlatın. İstediğiniz çözünürlük, kare hızı ve oranı belirtin. Asistan, senaryoyu çekimlere ayırır ve desteklenen geometrileri, eklemleri, sesleri ve kamera hareketlerini düzenlenebilir sahne verisine çevirir. İsterseniz kendi GLB modellerinizi yerel arşive ekleyebilirsiniz. Geçmiş bir bölümü sürdürmek için çıktı kimliğini verin ve aynı dünya kilidinin kullanılmasını isteyin.

**Bu sürümde** yeni 3B akış sohbet araçlarında ve komut satırında çalışır. İnternetsiz HTML düzenleyici senaryoyu planlar. 3B film üretimi bilgisayarınızdaki Node.js, Chromium, Three.js ve FFmpeg ile çalışır. Kod yazabilen bir asistan gerektiğinde desteklenmeyen ayrıntılar için ayrıca proje geliştirebilir. Karmaşık insan hareketleri, yıkım ve akışkan simülasyonları uzman model, animasyon veya ayrı bir motor gerektirebilir. Sistemin bir sahneyi yorumlaması o sahneyi eksiksiz ürettiğini kanıtlamaz.

## Kalite ve düzeltme

1. **Metin ve çekim planı**. Özgün metni eksiltmeden yerel olarak planlayın. Bölüm başlıklarını, süreyi ve yapım notlarını kontrol edin. Kısa sessizlik, tüm filmin sesiyle ilgili bir karar değildir.
2. **Önizleme**. Karakterin neden harekete geçtiğini sessiz izlerken anlayabiliyor musunuz? Göz çizgisine, temas anına, ağırlığa ve kadrajda kaybolan hedeflere bakın. Orijinal referansla modeli karşılaştırın.
3. **Teslim**. Her çekim için bir kare, süre ve teknik rapor saklanır. Beklenmedik karanlık, donukluk ve parlaklık değişimlerini kontrol edin. Ses ölçümlerini dinleme testinden ayrı değerlendirin. Sadece sorunlu çekimi yenileyebilirsiniz. Yeni çıktı ilk MP4’ü korur.
4. **Devam filmi**. Çıktı klasöründeki `scene.json` dosyasını, varsa GLB arşivini ve kaynak proje dosyalarını yedekleyin. Dünya kilidi sabit model, kaplama, ışık, hiyerarşi ve eklem başlangıçlarını denetler. Kamera, poz, hasar ve öykü devamlılığı ayrıca incelenir.

## Local 3D production

The conversational assistant authors a scene using the supported data format. The local renderer accepts validated data only. For a planning request, return the plan without a render. For production, translate the actual brief into subjects, physical staging, light, shot intent and sound. Never substitute the sample clock for an unrelated subject. If a requested subject needs unavailable art, identify the missing assets and propose a feasible treatment. Keep private models in the user's working folder or [local production archive](production-archive.md).

| Action | In chat via MCP | From the repository root |
| --- | --- | --- |
| Plan the complete brief | `plan_brief` | `node src/cli.js brief brief.json` |
| Read the example | `cinema_example` | `node src/cli.js cinema-example` |
| Validate data | `validate_cinema` with scene and optional brief | `node src/cli.js cinema-check scene.json brief.json` |
| Render the full movie | `render_cinema` with scene | `node src/cli.js cinema-render scene.json` |
| Read editable source | `read_cinema` with id | `node src/cli.js cinema-open EXPORT_ID` |
| Render shot 2 only | `render_cinema` with scene and onlyShot 2 | `node src/cli.js cinema-shot scene.json 2` |
| Replace picture intervals | `repair_shots` | `node src/cli.js repair edit.json` |
| Review a file with cuts after 2, 3.5 and 6 seconds | local CLI | `node src/cli.js shot-review movie.mp4 2 3.5 6` |

For a working standalone test, run `node src/cli.js cinema-render examples/cinematic.json`. Read the emitted absolute paths. For a new film, copy the [example](../examples/cinematic.json) into your work folder and edit the copy. Use `node src/cli.js cinema-schema` for accepted fields. A comparison brief uses `{"mode":"ai","world":"none","language":"en","prompt":"…"}`. The CLI comparison exits with code 2 on mismatched timing, lens, resolution, aspect or frame rate. A lower resolution is expected for preview. Before final delivery resolve other discrepancies, and review any production notes that remained local. A match only checks the listed fields.

### Authoring rules

- Use metres, seconds, Y up and rotations in degrees in YXZ order. Time starts at zero and runs continuously across shots. Use 1–120 seconds, 24, 25, 30 or 60 fps. The horizontal film gate is 36 mm. Choose 16:9 or 9:16 and 360p, 720p, 1080p or 2160p. Hardware, disk space and scene complexity affect practical limits. Set `MOTION_GPU=auto` to try Chrome's default graphics backend for a local 3D render. The default is software rendering for compatibility.
- Each part needs a unique lowercase ID and its first pose at 0. Declare parents before children. Positions and rotations are local to the parent. Size scales descendants. Use unscaled groups for joints. Fixed pivots may rotate, while explicit `"joint":"slide"` allows local translation. Unwrap angles for a continuous turn. Interpolation uses bounded cubic curves. A GLB part references a verified archive ID and relative path. Without actor data the renderer plays the first animation if present. For a bound actor choose a named clip or author the motion with [actor controls](actors.md). Use the same asset and skeleton for each shot.
- Each shot has an exclusive end in seconds on a frame boundary. Its first camera key is at the previous end or zero. Camera positions are absolute. Target offsets are relative to the subject in world axes. A lower fStop increases simulated blur around that subject. Include a short goal describing what a viewer should understand. Keep the action on the same screen axis across a cut unless a change has motivation.
- To keep another important subject in the composition, add its ID to the shot's `watch` array. The report counts frames where the subject or a watched 3D origin falls outside the view, plus frames near the edge. This does not detect occlusion, outline clipping or whether the viewer notices the subject. Inspect the images before changing a deliberate exit.
- Use a common sun direction and fog density. Particle events follow an analytic gravity and linear drag trajectory from the requested start time. These particles do not collide. The optical pass simulates depth blur, highlight diffusion and grain. The renderer has no guarantee of photorealism, fluid dynamics, anatomically correct rigs or safe real-world flight loads.
- Sound events use a 48 kHz clock. Set start, length, frequency, optional ending frequency, gain and pan. Bell, wind, engine, impact, pulse and strings are synthesised locally. Overlapping cues mix together. Leave an actual gap for silence. An empty list creates a silent MP4 unless a [dialogue mix](dialogue.md) is linked. Single-shot inserts are silent.
- Use the returned `scene.json` as the next episode's source. Keep its worldLock, change the ID, motion, cuts and sound. The lock covers the static part descriptions, child pivots, referenced model IDs and environment. It does not freeze poses, root positions or camera motion. Remove it only for an intentional new design. The revision covers the complete saved scene. Archive hashes identify local content and are not proof of authorship.

### Shot repair

A six-second 24 fps example has three shots. To correct the middle shot, change the camera in a copy of the approved scene, keep the original cut times, then render only shot 2. A silent insert still evaluates the original absolute clock. Use real export IDs in this edit file.

```json
{
  "base": "20261213T090000000Z-clock-123abc",
  "fps": 24,
  "replacements": [
    {"id":"20261213T090100000Z-clock-456abc","startFrame":48,"endFrame":84,"sourceFrame":0}
  ]
}
```

Frame indices are zero-based and the end is exclusive. Inputs must be verified local exports of matching dimensions and constant frame rate, at most 512 MiB each. Use up to 40 ordered, disjoint intervals. Picture is re-encoded. The base AAC bitstream is copied and checked, or the original silence retained. Adjusting sound requires a new mix. The new export has a repair report pointing to the original and insert IDs. Keep the actual edited scene as your source for future work. Inspect the seams, character motion and sync. A recovered technical check never establishes story quality or audience reaction.

## Yerel ön kontrol ve oyuncular

[Önce gereken araçları kontrol edin](local-production.md). `cinema-check` süre, kesmeler, mercekler ve ayarları karşılaştırır. `rig-check` arşiv, yüz kontrolleri ve ses bağlantısını doğrular. Önceki bölümlerin onaylı `worldLock` değerini saklayın. Oyuncu olan MP4 çıktıları [yerel görüntü incelemesini](vision.md) de dener.

Use [local preflight](local-production.md#local-production) for a shot-by-shot inventory. A timeline match can coexist with missing characters and dialogue. Check the archive and audio with `rig-check`, then review the actual [frames](vision.md).

## Afterfall · Kamera, malzeme ve hareket

[Örneği açın](../examples/afterfall.json) · [4 saniyelik filmi izleyin](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Afterfall.mp4)

Bu sahnede kamera bir kılavuzu izlerken odak hareketli topu takip edebilir. Kemerler tek geometriden çoğaltılır. Topun hızını veya yer çekimini değiştirirseniz çarpma anlarındaki parçacık ve ses zamanlarını da güncelleyin. Denetlemek için `node src/cli.js cinema-check examples/afterfall.json` çalıştırın. Üretim için `cinema-render` komutuyla aynı dosyayı ve araç onayı akışını kullanın.

These settings work in your own cinema scene as well. Omitting them preserves ordinary keyframe animation.

| Field | Scope |
| --- | --- |
| Part `body` | Use an unparented, uniformly scaled ball. Keep key positions identical. Set initial `velocity` in metres per second, floor Y in `ground`, positive `gravity` (default 9.81) and `restitution` from 0 to 1. The analytic bounce uses a flat floor. Rotation stays keyframed. No friction, object collisions or automatic event triggers. |
| Part `instances` | List up to 512 local poses per primitive and 2,048 per scene. Each has `position`, optional Euler `rotation` and uniform `scale`. The part transform also scales offsets. Aim and focus at an individual part or a separate group pivot. |
| Part `relief` | Procedural tangent normals with integer UV repeats from 1 to 32 per axis and `normal` from 0 to 2. Use `depth: 0` for shading alone. Mesh displacement is available on tubes and non-physical balls up to 0.25 local units, and rings up to 0.06. Inspect high repeats at final size. |
| Shot focus | Use `focusSubject` or set a positive `focusDistance` in metres on every camera key. Omit both for focus at the point of aim. `watch` checks projected origins. Check full silhouettes and occlusions by eye. |
| Environment | `exposure` from −3 to +3 EV, `saturation` from 0 to 2, `bloom` from 0 to 3 and `shadowSize` of 512, 1024, 2048 or 4096. Devices without a floating-point render target approximate bloom from bright SDR highlights. |
