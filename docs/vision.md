# Visual review with Apple Vision · Yerel görüntü incelemesi

## Türkçe

Mac'te bir videoda yüz, el ve bedenin hangi anlarda algılandığını kontrol edebilirsiniz. Örnek kareler arasındaki değişimleri ve referans görsellerine olan görsel uzaklığı karşılaştırabilirsiniz. Son kararı filmi izleyen kişi verir.

Proje klasöründe, yalnızca yerel videonuzu kullanarak başlayın.

```sh
node src/cli.js vision movie.mp4
```

Bu komut, kesim zamanları verilmediğinde videonun tamamından üç kare örnekler. Beş çekimli, on saniyelik bir film için aşağıdaki ayarları `options.json` olarak kaydedin. Süreleri kendi filminize göre düzenleyin. Referansınız veya hedef bölgeniz yoksa ilgili satırı silin.

```json
{
  "ends": [2, 4, 6, 8, 10],
  "samples": 5,
  "expect": ["faces", "hands", "poses", "contact"],
  "references": ["reference.png"],
  "contactZones": [{"shot": 2, "x": 0.45, "y": 0.5, "width": 0.15, "height": 0.2}]
}
```

```sh
node src/cli.js vision movie.mp4 options.json
```

- `ends` her çekimin bitiş saniyesidir. Son değer film süresine eşit olmalıdır. `samples` çekim başına bir ile beş kare seçer.
- `expect` her örnekte aranan ipuçlarını belirtir. `flaggedFrames` sıfırdan başlayan kare numaralarıdır. Önce `largestWithinShotChanges` altındaki kare aralıklarını ve işaretli karelerin çevresindeki hareketi izleyin. Kasıtlı yakın plan, karanlık veya örtüşme nedeniyle bir öğe algılanamayabilir.
- Örnekte ikinci çekimde bir nesnenin bulunması gereken bölge `contactZones` ile tanımlanır. Sol üst köşe (0, 0), sağ alt köşe (1, 1) kabul edilir. El noktalarının bu dikdörtgene girip girmediğini `zoneHits` gösterir. Bu değer fiziksel teması kanıtlamaz.
- `review_required` incelemenin sürdüğünü, `unavailable` otomatik incelemenin yapılamadığını bildirir. `null` veya sıfır kapsama ölçüm yapılamadığını gösterir. Yüzün aynı kişiye ait olup olmadığı, parmak anatomisi, ağırlık aktarımı, dudak senkronu ve gerçekçilik için görüntüyü ayrıca izleyin.

macOS 11 veya üstü, kurulu Xcode Command Line Tools ya da Xcode, FFmpeg ve FFprobe gerekir. Görüntüler yerelde işlenir. Program araç veya model indirmez. Diğer sistemlerde tam kare dizisi için `node src/cli.js shot-review movie.mp4 2 4 6 8 10` ile ışık ve hareket sürekliliğini teknik olarak inceleyebilirsiniz.

## English

Run the commands above from the checkout. By default the whole movie is treated as one shot. In the example, a ten-second movie has five two-second shots, with five samples per shot. Edit the cut ends and image paths to suit your film. Paths are relative to the command's working directory. For an exported movie in chat, request `review_vision` with the export ID. Use the CLI to supply local reference files.

### Before running

- The optional helper requires macOS 11 or newer with a selected Xcode or Command Line Tools installation, FFmpeg and FFprobe. The probe checks prerequisites only. Run `node tests/vision-smoke.js` to exercise real inference on synthetic footage. A skipped run means local inference was unavailable.
- Use a local constant-rate MP4 up to 120 seconds, 60 fps, 4096 pixels per side and 4 GiB. Supply up to 40 increasing frame-aligned cut ends in seconds through the full duration. Samples are centered in equal time bins. Short shots use each available frame at most once.
- Supply up to five authorized JPEG or PNG references, each up to 20 MiB and 50 megapixels. For face appearance checks, use a single clearly visible face. For location or lighting checks, match the camera angle, framing and composition.
- Processing uses local Apple Vision requests. No model download, remote endpoint or API key is involved. The helper compiles in a private temporary directory. Samples and reference copies are removed on normal completion or handled errors. An interrupted process may leave temporary files behind. Image feature vectors stay inside the helper. The report contains aggregate distances and counts. Keep the report private if you share sensitive material with your assistant.

### Reading the evidence

| Field | How to use it |
| --- | --- |
| `coverage` | Number of sampled frames or comparisons with evidence. A zero means no usable evidence for that cue. |
| `flags`, `flaggedFrames` | Inspect these zero-based frames and the surrounding action. Missing expected cues, changed counts and sparse landmarks are review prompts. |
| `handPoints`, `bodyPoints` | Counts of landmarks at confidence 0.3 or higher. Fewer than 12 hand or six body landmarks triggers a sparse warning. A detected landmark does not establish anatomical accuracy. |
| `contact.minimumHandGap` | Smallest 2D gap between landmarks on different detected hands, measured in normalized image coordinates. Camera perspective and occlusion affect the result. |
| `contact.zoneHits` | Whether at least one hand landmark lies in each supplied rectangle for that 1-based shot. Values follow input order. Null means no hand could be assessed. Zones are fixed throughout a shot. |
| `poseShift` | Mean and maximum displacement of shared body joints in normalized image coordinates. Requires exactly one detected pose in each sample and at least four shared joints. Camera movement contributes to the displacement. |
| `changeWithinShot` | Visual feature distance from the previous sample, reset at each declared cut. Inspect larger relative jumps within the same run. |
| `largestWithinShotChanges` | Up to three frame pairs per cue, sorted by nonzero change. Review these transitions first. Large changes can be intentional. |
| `referenceDistances` | Visual distances in reference input order. Smaller distances indicate greater image similarity. `scene` covers the full image. `faceCrop` compares generic image features only when both images have one detected face at least 32 pixels per side after scaling. No identity verification or universal score threshold is provided. |

Null means a comparison was unavailable. A distance of zero is a valid measurement. Apple Vision can miss faces, infer plausible joints on an incorrect hand or find shapes in an empty set. Samples can miss defects between frames. Review the entire movie including cut boundaries, acting, anatomy, contact, lip sync and sound. Use [shot review and repair](cinematic.md) for technical checks and replacements. Neither a clean flag list nor a successful process exit approves delivery.
