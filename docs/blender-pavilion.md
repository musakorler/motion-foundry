# Kıyı pavyonu · Editable Blender pavilion

[Kurulum / Setup](setup.md) · [Araç onayı / Tool review](tool-review.md) · [Bileşenler / Components](notices.md)

## Türkçe

Studio'da `/realism` sayfasındaki **Blender** seçeneği düzenlenebilir bir kıyı sahnesi oluşturur. Kurucu Blender 5.3.1 kullanır. Intel işlemcili Mac’lerde 4.5.18 LTS kurulur. Sahne Linux’ta her iki sürümle kaydedilip tekrar açıldı. Önce `npm run doctor` çıktısında Blender'ı kontrol edin. Zaten kuruluysa gerektiğinde `BLENDER_PATH` değişkenini çalıştırılabilir dosyaya yönlendirin. [İsteğe bağlı kurulum](setup.md) ayrı bir indirmedir.

Komut satırında aşağıdaki ayarları `settings.json` adıyla kaydedin. Bu örnekte zaman çizelgesi sekiz saniye ve 192 karedir. `samples` kare başına Cycles örnekleme sınırını, `seed` kıyı ve ağaç biçimlerindeki çeşitliliği belirler.

```json
{
  "width": 1920,
  "height": 1080,
  "fps": 24,
  "duration": 8,
  "samples": 32,
  "seed": 42
}
```

| Ayar / Setting | Sınır / Range |
| --- | --- |
| `width`, `height` | 320–3840 px, çift sayı / even, `width × height ≤ 8294400` |
| `fps` | 24, 25, 30, 60 |
| `duration` | 1–120 s |
| `samples` | 1–512 |
| `seed` | 1–999999 |

İlk komut araç planını gösterir. Planı inceledikten ve işlemi onayladıktan sonra ikinci komutta `REVIEW_ID` yerine aynı planın `toolPlan.reviewId` değerini yazın. Ayarları değiştirirseniz yeni bir plan alın.

```sh
node src/cli.js pavilion-blend settings.json
node src/cli.js pavilion-blend settings.json --approve-tools REVIEW_ID
```

Komutun döndürdüğü `file` yolundaki `scene.blend` dosyasını açıp zaman çizelgesinde 1, 96 ve 192. kareleri karşılaştırın. Dosya harici görsel, model veya betik gerektirmez. Blender pavyonu ve Three.js önizlemesi ayrı sahnelerdir. Önizlemedeki efekt düğmeleri Blender sahnesini değiştirmez.

- **Mimari** — Kemer ve sütun sayısını **Vault** ve **Pier** nesnelerinde **Array** ile düzenleyin. Çatı ve döşeme ölçülerini de kontrol edin.
- **Kamera** — **Camera | Slow approach** konum anahtarlarını değiştirin. Bakış noktasını **Focus | Colonnade** nesnesi belirler.
- **Su ve ışık** — **Animated swell** üzerindeki şekil anahtarları dalgaları hareket ettirir. Küçük dalgalar malzeme düğümlerindedir. **World** içindeki Nishita gökyüzü güneşi ve yansımaları aydınlatır. Renk dönüşümü AgX, parlama efekti ise **Compositor** içindedir.

Çıktı bir Blender projesidir. Bir kareyi görmek için **Render Image**, tüm animasyonu PNG dizisi olarak almak için **Render Animation** kullanın. Dosyayı yeni bir klasöre kaydedip göreli `//frames/pavilion-` çıktı yolunu kontrol edin. Tüm kareleri üretmek zaman ve disk alanı gerektirir. Sahne sessizdir. Su hareketi, arazi ve güneş konumu görsel anlatım amaçlıdır. Bunlardan saha ölçümü veya mühendislik sonucu çıkarılamaz.

## English

Open Studio at `/realism` and choose **Blender** to create an editable coastal pavilion. The installer selects Blender 5.3.1, or 4.5.18 LTS on Intel Macs. The scene was saved and reopened on Linux with both versions. Check `npm run doctor` first. If Blender is already available, point `BLENDER_PATH` to the executable when needed. The [optional setup](setup.md) downloads a separate application.

For the CLI, save the JSON example above as `settings.json`. The first command previews the tool plan. After reviewing and approving the operation, substitute its `toolPlan.reviewId` for `REVIEW_ID` in the second command. Review again if the settings change. The example sets up 192 frames over eight seconds. The `samples` value limits Cycles samples per frame. The `seed` controls variation in the headlands and trees.

Open `scene.blend` at the returned `file` path and scrub frames 1, 96 and 192. All geometry, procedural materials and animation are stored in the file. No external images, linked libraries or scripts are required. The Blender pavilion and the Three.js preview are separate scenes. Effect switches in the preview do not alter this Blender project.

- Adjust **Array** modifiers on **Vault** and **Pier** to change the number of bays. Check the roof and deck dimensions after editing.
- Edit the location keys on **Camera | Slow approach**. Move **Focus | Colonnade** to change the sight line.
- Inspect the shape keys on **Animated swell** for the travelling waves and material nodes for fine ripples. The Nishita sky provides daylight and reflections. AgX controls colour rendering and the compositor adds a subtle glow.

The output is a silent Blender project. Save a copy in a new folder and check the relative output path `//frames/pavilion-`. Use **Render Image** for a still, then **Render Animation** for a PNG sequence if needed. Allow enough time and storage for every frame. The setting, waves and sun position are illustrative. They have no surveyed or predictive engineering accuracy.
