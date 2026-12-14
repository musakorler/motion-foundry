# GLB karaktere oyunculuk ve konuşma ekleme

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English reference](#actor-tracks) · [Türkçe diyalog](dialogue.md) · [Sahne ve kamera](cinematic.md)

Bir karakterin modelini ve yüz kontrollerini hazırladıysanız aynı dosyaya farklı oyunlar verebilirsiniz. Motion Foundry hazır GLB modelini yerelde hareketlendirir. Tek fotoğraftan ya da yazılı tariften fotogerçekçi bir oyuncu oluşturmaz. Modelin iskeleti, yüz şekilleri ve hareket kalitesi sonucu belirler.

## Hazır deneme filmi

Kendi karakteriniz olmasa da depoda `npm run demo:actor` komutunu çalıştırabilirsiniz. Dört saniyelik örnekte küçük bir robot önce kameraya döner, ardından “Merhaba! Birlikte bir film yapalım mı?” der. Şekiller ve hareketler [betikten](../scripts/actor-demo.mjs) üretilir. Harici görsel veya video modeli kullanılmaz.

- Önce `node src/cli.js voices` ile yerel Türkçe ses bulunduğunu kontrol edin. Demo listedeki ilk sesi kullanır. Liste boşsa önce işletim sisteminize Türkçe bir ses ya da eSpeak NG ekleyin.
- Chrome, FFmpeg ve FFprobe gerekir. `npm run doctor` ile kurulumu kontrol edin. İşlem için en az 300 MB boş alan ayırın.
- Komutun döndürdüğü `file` yolunda 1280 × 720, 24 fps MP4 dosyası bulunur. `source` düzenlenebilir sahneyi, `report` teknik sonuçları gösterir. Sonraki deneme için çıktıdaki sahnenin kopyasını düzenleyin. Karakteri tekrar kullanmak için yerel arşivi saklayın.

## Kendi karakterinizle ilk deneme

Codex veya Claude Code içinde şöyle bir istekle başlayabilirsiniz.

> Motion Foundry ile arşivimdeki deniz karakterinin yüz şekillerini, gözlerini ve el kemiklerini listele. Dört saniye, 24 fps bir deneme hazırla. Deniz önce karşısındakine baksın, sonra gülümseyip sağ eliyle selam versin. Yüklü Türkçe sesle “Merhaba dünya!” desin. Önce gerekli ağız şekillerini ve zamanlamayı kontrol et. Yalnızca yerel dosyalarımı kullan. Eksik kontrol varsa adını bildir.

1. Kullanma hakkınız olan GLB ve gerekli kaynakların bulunduğu ayrı bir klasör hazırlayın. Doku ve animasyonlar GLB içine gömülü olmalı. Arşiv komutu klasördeki diğer dosyaları da kopyalar.
2. `node src/cli.js production-import ./karakter "Deniz"` komutuyla klasörü yerel arşive ekleyin. Sonuçtaki `id` değerini alın.
3. `node src/cli.js rig ARSIV_KIMLIGI deniz.glb` komutuyla mevcut kontrolleri listeleyin. Dosya adını arşivde göründüğü gibi yazın. `morphTargets` yüz şekillerini, `nodes` hareket ettirebileceğiniz adları, `joints` iskelet eklemlerini ve `clips` hazır hareketleri gösterir. Aynı adı taşıyan düğüm ve klipleri modelde ayırt edilebilir hâle getirin.
4. Aşağıdaki örneği `scene.json` olarak kaydedin. Arşiv kimliğini, model yolunu ve kontrol adlarını kendi modelinize uyarlayın. Örnekte modelin başlangıç noktası ayakları hizasında ve yüzü kameraya dönüktür. Kullanmıyorsanız ilgili hareketi ve bağlantısını birlikte kaldırın.
5. Konuşma için [96 karelik ses örneğini](dialogue.md) üretin. Çıktının tam kimliğini sahnenin en üst düzeyine `"dialogue": "CIKTI_KIMLIGI"` olarak ekleyin. Ağız şekilleri varsayılan olarak `viseme_aa`, `viseme_PP` gibi adlar kullanır. Kendi adlarınızı aşağıdaki eşlemeyle belirtebilirsiniz.
6. `node src/cli.js rig-check scene.json` ile sahneyi, dosya bütünlüğünü, kontrol adlarını ve zamanlamayı sınayın. `node src/cli.js cinema-render scene.json` ile önizleme üretin. İlk denemeyi 360p izleyin. Yüzün görünürlüğünü, göz yönünü, dudak kapanışını, ses ile el hareketinin zamanlamasını kontrol edin.

```json
{
  "id": "selam",
  "title": "Deniz",
  "fps": 24,
  "aspect": "16:9",
  "resolution": "360p",
  "environment": {
    "sky": "#243449",
    "horizon": "#b9c7cf",
    "sun": "#ffedcc",
    "sunPosition": [-3, 4, 3],
    "fog": 0.01,
    "seed": 17
  },
  "parts": [{
    "id": "deniz",
    "shape": "glb",
    "model": {"archive": "ARSIV_KIMLIGI", "path": "deniz.glb"},
    "keys": [{"at": 0, "position": [0, 0, 0]}],
    "actor": {
      "rig": {"eyes": ["Eye.L", "Eye.R"], "blink": ["Blink.L", "Blink.R"]},
      "clip": {"name": "Idle", "speed": 1, "loop": true},
      "gaze": [{"frame": 0, "yaw": -8, "pitch": 2}, {"frame": 10, "yaw": 0, "pitch": 0}],
      "blinks": [{"frame": 7, "peak": 9, "end": 12}],
      "expressions": [{
        "target": "Smile",
        "keys": [{"frame": 0, "weight": 0}, {"frame": 24, "weight": 0.4}, {"frame": 80, "weight": 0.15}]
      }],
      "gestures": [{
        "node": "Hand.R",
        "keys": [
          {"frame": 0, "rotation": [0, 0, 0]},
          {"frame": 18, "rotation": [0, 0, 12]},
          {"frame": 24, "rotation": [0, 0, -12]},
          {"frame": 30, "rotation": [0, 0, 12]},
          {"frame": 42, "rotation": [0, 0, 0]}
        ]
      }]
    }
  }],
  "shots": [{
    "end": 4,
    "subject": "deniz",
    "goal": "Bakış, gülümseme ve selam",
    "lens": 45,
    "camera": [{"at": 0, "position": [0, 1.5, 2.5], "target": [0, 1.4, 0]}]
  }],
  "sounds": [],
  "particles": []
}
```

**Devamlılık.** Sonraki bölümde çıktıdaki `scene.json` dosyasını temel alın. `worldLock` değerini koruyun. Bu kilit karakter dosyasını, ölçeğini, kontrol eşlemelerini ve sahnenin sabit özelliklerini denetler. Kamera, konuşma ve hareket değişebilir. Animasyon sırasında yüzün gerçekten benzer görünmesi ve eklemlerin doğal davranması için görüntüyü ayrıca inceleyin. Tekrar üretim için arşivi ve ses çıktısını da saklayın.

## Actor tracks

Run `npm run demo:actor` for an original talking robot built entirely from procedural geometry. The four-second, 720p demo uses the first local Turkish voice listed by `node src/cli.js voices`. Have Chrome, FFmpeg, FFprobe and at least 300 MB free space available. The command prints paths for the MP4, editable scene and report. Keep the local GLB archive and dialogue export when revising shots.

Inspect the archived GLB with `rig ARCHIVE_ID relative/path.glb` or MCP `inspect_rig`. Run `rig-check scene.json` or MCP `cinema_check` before rendering. The preflight checks the active GLB scene and any linked dialogue. It cannot assess a pose, a shader or a performance. The sample above uses illustrative rig names. Replace them with the original glTF names, including punctuation and case. Face channels require unique names in the mesh’s `extras.targetNames`. Multiple mesh primitives sharing one channel move together.

| Field under `parts[].actor` | What it does |
| --- | --- |
| `rig.eyes`, `rig.blink` | Identify one or two eye nodes and up to four eyelid morph targets. |
| `rig.visemes` | Map mouth codes to your model’s exact names. For example, `{"aa":"MouthOpen","PP":"LipsTogether"}`. Other codes use `viseme_` plus the code. |
| `clip` | Play one embedded animation by name. `startFrame` holds the first pose until playback starts. `speed` ranges from 0.05 to 4. `loop` defaults to false and holds the last pose. Omitting the clip on an actor uses its rest pose. GLBs without an actor continue looping the first available clip. |
| `gestures` | Apply local rotation offsets in degrees to named nodes, including head, spine, arms and hands. Each key uses `[x,y,z]` in YXZ order. Rotations interpolate along the shortest quaternion arc after sampling the clip. |
| `expressions` | Animate named morph weights from 0 to 1. Use separate tracks for brows, cheeks and mouth corners. |
| `gaze`, `blinks` | Drive both eyes with pitch and yaw in local degrees. A blink moves from neutral at `frame` to closed at `peak` and neutral at `end`. Check the orientation of each eye in the source rig. |
| `visemes` | Optional manual track. For example, `[{"frame":0,"viseme":"sil","weight":0},{"frame":6,"viseme":"aa","weight":0.7},{"frame":10,"viseme":"sil","weight":0}]`. Use this or linked dialogue for a given actor. |

Actor keys use **absolute frame numbers**, starting at 0 and strictly increasing through at most the final frame. The last key holds. Blink events may start later and cannot overlap. A four-second film at 24 fps has frames 0–95. Body placement and camera keys still use seconds. Avoid driving a node or shape from two control tracks.

Mouth codes are `PP FF TH DD kk CH SS nn RR aa E I O U`. Silence uses `sil` with zero weight. Manual values blend linearly. Turkish audio generates approximate keys from the transcript and speech energy. Listen for mismatches and check closures on the actual rig. The full movie mixes dialogue with the optional synthesized score. Single-shot inserts remain silent and keep the absolute animation clock.

Use at most 12 GLBs, 32 MiB each and 48 MiB combined. Each primitive supports up to 96 morph targets within the file’s overall limit of three million vertex–target pairs. A rig with missing shapes, ambiguous node names or unsupported embedded data needs adjustments in the source project.

Run `npm run smoke:actors` for a local integration test. It renders a synthetic skinned triangle, a temporary dialogue mix and a silent insert. The test uses an installed Turkish voice or a test tone and deletes the temporary files. It checks the rendering and audio pipeline. Realism and speech accuracy require review with your own model and voice.
