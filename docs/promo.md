# Tanıtım

Bir izleyicinin filmden sonra cevaplayabileceği tek bir soruyla başlayın. Hareket, cevabın nasıl ortaya çıktığını göstersin. Örneğin rüzgârın bir yapı çevresinde nasıl yön değiştirdiğini anlatmak için çizgilerin cepheye yaklaşması ve köşeden dönmesi yeterli olabilir.

## Studio

1. Kurulu kaynak kopyasında `npm start -- --promo` komutunu kullanın. Tanıtım ekranında konuyu yazın veya **Kayıtlı projeyi aç** ile [örnek dosyayı](../examples/promo.json) seçin.
2. Süre, oran ve hız otomatik kalabilir. Başlığı tırnak içinde yazın veya sağdaki alanı kullanın. Birden çok sahne için her satıra bir başlık ve gerekirse dik çizgiden sonra açıklama yazın.
3. **Tanıtım planını göster** ile hareketi inceleyin. Zaman cetvelini sürükleyin. Bir metin alanına tıklamak ilgili sahneyi gösterir. Görsel türü, hareket hızı ve renkler değiştirilebilir. Önizleme sessizdir. Kaynak video kullanan planlarda görüntü ve ses, üretilen MP4 üzerinden kontrol edilir.
4. **Projeyi indir** düzenlenebilir JSON'u saklar. **Araçları incele →** ile araçları ve eksikleri kontrol edin. **Araçları onayla ve MP4 üret** ayrı bir çıktı oluşturur. Teknik doğrulamadan geçen filmin görüntüsünü, okunurluğunu ve sesini paylaşmadan önce kontrol edin.

### Gün ışığı ve rüzgârı 2B ve 3B karşılaştırma

[Sahneye özel kamera hareketi](camera.md) ile her çizim ve model için ilk ve son kareyi ayarlayabilirsiniz. [Gün ışığı örneği](../examples/camera.json) önce 2B çizime yaklaşır, ardından 3B modelin etrafında döner.

**Mimari sahne** alanını **Otomatik** bırakın. “Gün ışığı ve rüzgâr sahnelerini hem 2B hem 3B üretip karşılaştır” yazın. [Hazır örnek](../examples/architecture.json) aynı isteği 16 saniyeye böler. Önce ofis kesitini, ardından kuleyi görürsünüz. Her konunun iki görünümü art arda dörder saniye oynar. Tek bir görünüm için **2B** veya **3B** seçin. Planda sahne menüsünden bu seçimi ayrı ayrı değiştirebilirsiniz. Kaydedilen proje, her sahnenin son seçimini saklar.

* **Gün ışığı** için 2B çizim pencerenin zemine düşen izini gösterir. 3B modelde aynı güneş hareketiyle pencere kayıtlarının ve eşyaların gölgeleri yer değiştirir.
* **Rüzgâr** için 2B çizimde akış izlerini sabit açıdan takip edin. 3B modelde kamera hareket ederken kulenin önünden, arkasından ve üzerinden geçen akış çizgilerini karşılaştırın.
* 3B görünüm, WebGL 2 destekli tarayıcı gerektirir. Önizleme ve video aynı yerel Three.js sahnesini kullanır. HyperFrames, GSAP zaman çizelgesini kare kare ilerletir. 2B çıktılar Three.js yüklemez. Bu modeller temsili çizimlerdir. Gerçek bir binanın gün ışığı, rüzgâr hızı veya basınç değerlerini hesaplamaz.

### Hangi sahne ne zaman kullanılır?

| İhtiyaç | Görüntü | Gereken kaynak |
| --- | --- | --- |
| Kısa fikir, slogan veya kapanış | Hareketli yazı veya kapanış | Gösterilecek metin |
| Yapı çevresindeki rüzgâr, odada gün ışığı | 2B çizim veya 3B model | Temsili anlatım yeterliyse ek dosya gerekmez |
| Akış, devre veya süreç | Hareketli bağlantılar | Sahneye ait kısa açıklama |
| Değerlerin karşılaştırılması | Sıfır çizgili çubuk grafiği | 2–5 satır etiket ve sayı, örneğin `Ocak | 12,5` |
| Gerçek konum, ürün görüntüsü, oyuncu veya ses | Tam kadraj MP4 üstüne yazı | Kullanma izni bulunan çekim, varsa gerekli ses |

**Sahneler, grafik ve kaynak video** altında en fazla 512 MiB boyutunda izinli bir MP4 seçebilirsiniz. Seçtiğiniz dosya bu bilgisayarda proje arşivine kopyalanır. Aynı kaynak arşiv kimliği ile tekrar kullanılabilir. Kaynak videonun sesini korumak için ses alanından seçin. Yerel müzik veya sessiz çıktı da seçilebilir. Yerel müzikte ritim, sahne girişleri ve tonlar hareket hızına ve çizimin konusuna göre değişir. Çekim, seçilen süreyi ve boyutu kırpma ya da büyütme olmadan karşılamalıdır. Dosyanın bütünlük kontrolü kullanım haklarını veya çekimin konuyla eşleştiğini ispatlamaz.

**Sınırlar** · MP4, 3–120 tam saniye, 24/25/30/60 fps ve 16:9, 9:16, 1:1 veya 4:5. Planlayıcı Türkçe ve İngilizce ifadeleri yerel kurallarla yorumlar. Teknik çizimler temsili olup ölçüm verisi içermez. Bilinmeyen bir ürünün özgün şeklini, konuşan kişiyi veya coğrafi sınırları metinden çıkaramaz. Spesifik bir çekim gerekiyorsa kaynak ekleyin. Ritim ve sahne tipi önerilerini gözden geçirin. MP4 çıktısı, bağımsız bir yaratıcı kalite onayı sağlamaz.

## CLI ve sohbet

```sh
node src/cli.js brief examples/promo.json
node src/cli.js render-brief examples/promo.json --approve-tools REVIEW_ID
```

İlk komut planı gösterir. Onaylıyorsanız ikinci komutta REVIEW_ID yerine toolPlan.reviewId değerini yazın. İkinci komut video oluşturur. Düzenlenen projeyi doğrudan `node src/cli.js render proje.json` ile inceleyin ve onaylıyorsanız aynı komutu `--approve-tools REVIEW_ID` ile çalıştırın. Her üretim kendi klasörüne `movie.mp4`, `project.json`, `report.json` ve düzenlenebilir `hyperframes/` kaynaklarını kaydeder. `qa.reviewFrames` her sahnenin ortasındaki kareyi verir. Arşiv kimliği kullanılan bir JSON için aynı yerel kaynak arşivi gerekir.

## Extending the local workflow

Start with the reference and the subject. Inspect motion and audio, then select one visual idea per beat. For commissioned work, author custom art when the built-in treatments cannot demonstrate the idea. Keep independent assets and scene timing editable. Avoid a stock illustration that implies an unknown product, measurement or location.

* Use `plan_brief` with `mode: "auto"` for route selection, or `mode: "promo"` with `world: "none"`. Review modules and blockers. `ready` means a plan exists. Edit the returned project and call `validate_project` and `render_project` for an authorized export. Never upload, charge or publish through a fallback.
* Copy in `promo.points` accepts optional `kind` and `detail`. For `bars` supply `values` with two to five label/value objects. For exact timing, put a contiguous range for every point in the prompt, beginning at zero. Attach chart values to their timed point. Without time codes, the planner allocates whole frames using reading load and chart density.
* For architectural diagrams, `promo.depth` accepts `auto`, `flat` and `three`. Auto uses architectural context or a specific 3D request. Set `points[].kind` to `wind` / `daylight` for 2D or `wind3d` / `daylight3d` for 3D. An explicit 2D kind stays flat even with the 3D default. Explicit 3D with a flat-only request reports a conflict. Provide both kinds yourself when supplying points or timecodes for a comparison. For matched exports, duplicate the project and change only the relevant scene kinds and ID to preserve the seed, score and timing.
* [Customize a camera move](camera.md) on an individual scene in Studio or set `promo.points[].cameraMove` in a brief. Run `node tests/camera-smoke.js` to compare the local preview with six decoded frames.
* New drawings belong in reviewed source code. Add the kind in `src/promo-schema.js`, its selection rule in `src/promo.js`, the drawing in `engines/visual/promo.js` or its Three.js layer in `engines/visual/architecture.js` and the local controls in `studio/welcome.js`. The preview and HyperFrames export share the drawing function. Use absolute time, design for both orientations and keep imported data inert. Never evaluate scripts in a brief or imported project.
* For specialized footage, prepare the necessary shot in a suitable local workflow and attach the authorized MP4. The promo planner can signal missing CAD, 3D, voice or actor sources. It cannot produce these performances itself. Keep the underlying sources and verify cuts, sync and content separately.
* Run `npm test`, `npm run smoke:home`, `npm run smoke:promo` and `npm run smoke:stories`. Review actual decoded results as well.
