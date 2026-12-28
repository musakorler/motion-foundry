# Kıyıda gün batımı

Studio’da `/realism` sayfası, beton bir pavyonun 3B sahnesini aynı kamerayla farklı ışık ve yüzey ayarlarında incelemenizi sağlar. Su, dağlar, taş yüzeyler, ağaçlar ve gökyüzü kodla üretilir. Sahne harici görüntü, model ve ağ bağlantısı kullanmaz.

İlk denemede [sekiz saniyelik örneği](../examples/realism.json) kullanın. `build` seçili etkileri sırayla ekler. Son görünümü sabit tutmak için `custom` seçin. Kameranın, suyun ve havadaki parçacıkların hareketi her iki modda da sürer. Aynı kareyi karşılaştırmak için oynatmayı durdurun ve `custom` modunda tek bir ayarı değiştirin.

| Ayar | Sahnede ne değişir? |
| --- | --- |
| Displacement | Dört sıradağın yüzey noktaları yükseklik alanına göre yer değiştirir. |
| Instancing | Aynı geometriyi paylaşan düşey kanatlar, tavan çıtaları, servi yaprakları ve kıyı taşları eklenir. |
| Normal map | Betonun kalıp izleri, gözenekleri ve derzleri ışığı farklı açılarla yansıtır. Silüet değişmez. |
| PBR | Mat beton, ahşap ve metal yüzeyler kendi pürüzlülük ve metaliklik değerleriyle ışığı yansıtır. |
| Shadow map | Güneş yönünden hesaplanan gölgeler merdiven, zemin ve yapı elemanlarına düşer. |
| Ambient occlusion | Ekrandaki komşu derinlik örnekleriyle yakın yüzeylerin birleşimleri koyulaşır. |
| HDRI | Kodla üretilmiş yüksek dinamik aralıklı panoramadan yarı küresel çevre ışığı ve yansımalar hesaplanır. Etki PBR açıkken görülür. |
| Atmospheric scattering | Ufuk rengi, güneş çevresindeki saçılma, ince bulutlar ve uzaklığa bağlı pus eklenir. |
| Particle system | Parçacıklar kendi konumlarına ve zamana bağlı hareket eder. Geometri arkadaki parçacıkları gizler. |
| Bloom | Parlak bölgeler, farklı ölçeklerde örneklenip çevrelerine ışık halesi olarak karıştırılır. |
| Color grading | Gölgeler soğur, parlak alanlar ısınır. Ton eğrisi ve kenar kararması uygulanır. |

**Sınırlar** — On bir katmanın tamamı bu özgün sahnede bulunur. [Beş ışık ve renk ayarı](camera.md) Tanıtım içindeki 3B gün ışığı ve rüzgâr sahnelerinde de kullanılabilir. Atmosfer ve temas gölgeleri görsel yaklaşımlardır. Su, yansıtılmış kamera ve dalga dokusu kullanır. Güneş konumu ve ışık şiddeti ölçüm amacı taşımaz. Dahili HDR görüntü işleme sonunda SDR ve sessiz MP4 üretilir. [Blender sahnesi](blender-pavilion.md) ayrı bir tasarımdır. Kendi pavyonunu düzenlemek isteyenler için Cycles projesi sunar.

## Local rendering

Open Studio at `/realism`, or preview the CLI tool plan with `node src/cli.js realism examples/realism.json`. [Review the tools](tool-review.md) before adding `--approve-tools REVIEW_ID` to the same command. For MCP, use `render_realism` with the same JSON. This example below uses a portrait frame and turns off particles and bloom throughout the shot.

```json
{
  "mode": "custom",
  "width": 720,
  "height": 1280,
  "duration": 8,
  "fps": 24,
  "effects": {"particles": false, "bloom": false}
}
```

Effect keys are `displacement`, `instancing`, `normalMap`, `pbr`, `shadowMap`, `ambientOcclusion`, `hdri`, `atmosphere`, `particles`, `bloom` and `grading`. Omitted flags default to true. In `build` mode, false flags skip the corresponding layer. The camera completes one circuit of its short path over the selected duration.

This local scene requires WebGL 2 with floating-point colour support. The first frame and some setting changes compile shaders. On slower devices use a smaller image first. The scene uses a procedural floating-point environment for PBR reflections, an approximate sky and screen-space contact shading. Output is silent SDR. The [Blender project](blender-pavilion.md) uses its own architecture and animation.

Run `node tests/realism-layers-smoke.js` to compare each layer with the reference frame in offline Chromium and check the result after a backward seek.
