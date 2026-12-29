# Planning a brief · İstemden plana

[Film](film.md) · [Video düzenle](film.tr.md) · [Stories](stories.md) · [Sahneler](stories.tr.md) · [Sound and captions](finish.md)

## Türkçe

**Otomatik** seçiliyken birkaç cümle yazın. Araç yerel kurallarla bir plan önerir. Planda süreyi, kesit sırasını, dosya sayısını, sesi ve kadrajı kontrol edin. Tanınmayan istekler olabilir. Gerekirse doğrudan bir çalışma modu seçin. Önizleme tek başına üretim, indirme veya ödeme başlatmaz.

| Örnek istem | Planda kontrol edin |
| --- | --- |
| Videomu sekiz saniyeye kes. Sesi dengele. Kararma olmasın. | 8 sn, normal hız, ses dengeleme açık, kararma kapalı. |
| Yüklediğim videoyu 0–5 sn ve 10–15 sn kes. Yatay, dikey ve kare olarak dışa aktar. 4K 60 fps. | İki kesitten 10 saniyelik üç çıktı. 2160 piksel kısa kenar ve 60 fps teslim hedefidir. Büyütme ayrıntı eklemez. Kareler tekrar edilebilir veya atlanabilir. |
| Bir dakika otuz saniye süren bir film planla. | 90 saniye. Çekim sınırlarını ve sahne sürelerini üretimden önce gözden geçirin. |
| Mira sağa gitsin, Piko sola gitsin. | **Sahne kur → Kepler** içinde iki ayrı katman hareketi. İsimleri evrendeki gibi yazın. |
| Kendi kayıtlarıma otomatik Türkçe altyazı ekle. | Sesli bir MP4 çıktı seçin. **Ses ve altyazı** içinde yerel Whisper taslağı alın. Dili, metni ve zamanları kontrol edin. |

Kesitler kaynak videonun saniyelerini gösterir. Hız tüm kesitlerde ortaktır. Tek bir hız seçin. 0,5×, 1×, 1,5× ve 2× desteklenir. Başlığı tırnak içine alın. “4K” başlık olarak yazıldığında boyut ayarını değiştirmez. Metinde birden fazla teslim oranı istiyorsanız kadrajı **Otomatik** bırakın. Elle seçilen teslim ayarları metindeki ayarların önüne geçer.

Sahne düzenleyicisi yön, yaklaşma, uzaklaşma, yerinde durma ve basit bir sıçrama için konum ve ölçek anahtarları kullanır. “Mira sağa gitmesin” konumu sabit tutar. Yalnızca bir konumun sabitlenmesi, video veya hareketli çizimin kendi iç hareketini durdurmaz. Sarılmak ya da satranç oynamak gibi eylemler için uygun çizim dizisi veya klip gerekir. Bu malzemeyi zaman çizelgesine kendiniz yerleştirin. Tek dosyalık **START.html** hızlı komutu tek kamera hareketiyle sınırlıdır.

## English

Start in **Auto** and inspect the proposed route before approving any tools. The local parser recognizes common instructions and may miss nuances. Choose a mode directly when you need more control. A preview does not start production, install models or pay for services.

| Example | What to check |
| --- | --- |
| Trim my video to eight seconds. Normalize audio. No fade. | Eight seconds, original speed, normalization enabled and no fade. |
| Trim my video to 0–5 s and 10–15 s. Export landscape, portrait and square at 4K 60 fps. | Two cuts and three ten-second outputs. A 2160-pixel short side and 60 fps are delivery targets. Upscaling adds no new detail. Converting frame rates may repeat or drop frames. |
| Plan a one minute and thirty second film. | A 90-second timeline. Review the proposed shot boundaries. |
| Move Mira right and Piko left. | In **Direct a scene → Kepler**, check both named layers. |
| Transcribe my recording. | Select an MP4 export with speech. Draft local Whisper captions under **Sound and captions**. Review language, text and timing. |

Film cuts refer to the source clock. Choose one speed for all cuts from 0.5×, 1×, 1.5× and 2×. Put titles in quotes to keep them out of settings. Leave the aspect set to **Auto** for multiple output ratios. Explicit delivery controls take priority over the brief.

Story directions use position and scale keys. A layer can move, zoom, hold or follow a short jump arc. A hold keeps transforms steady while an embedded video or sprite may continue playing. Supply matching art or video for performances such as hugging or playing chess, then place that material in the timeline editor. The standalone **START.html** quick editor accepts a single camera move.

For a requested local text-to-speech preview, choose **Sound and captions** and check the configured Piper model and voice rights. Listen before adding the draft. Speech recognition and voice generation each require their own local executable and model. Timed SRT or a licensed recording remain available independently. Generated-shot assembly outputs MP4. Use **Exports** to convert a finished MP4 to MOV or WebM.
