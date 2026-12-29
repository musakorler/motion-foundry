# Çekim seçenekleri · Shot options

## Türkçe

AI planındaki `preflight.shotOptions` bölümünde her çekim için kullanılabilecek kaynakları karşılaştırın. `shots[].options[].id` ile `routes[].id` eşleşir. Bir seçeneğin `conditions` listesi gerekli insan kontrollerini gösterir. Mevcut ön kontrol engelleri geçerlidir. Bu karşılaştırma özgün metni veya dosya yollarını içermez. Üretim, yükleme ve ödeme başlatmaz.

- **Süre** · `firstFrame` dahildir, `endFrameExclusive` hariçtir. `requestSeconds` kaynak için istenen toplam süreyi gösterir. `trimFrames` teslim hızına dönüştürdükten sonra kesilecek kare sayısıdır.
- **Örnek** · 25 fps hızında 76–325 aralığı 249 karedir. Sessiz görüntü için `pieces` iki adet 5 saniyelik istek önerir. Planı elle 76–201 ve 201–325 olarak bölün. İkinci parçadan bir kare kesin. Birleşimi ve hareketin sürekliliğini kontrol edin.
- **Ayrıntı** · `delivery` hedef boyut ve hızdır. `detail` değeri `native` yerel veya defter modelinin kullandığı çözünürlüğü, `requested` ücretli araca iletilebilecek boyutu, `unknown` henüz incelenmemiş çekimi ifade eder. Büyütme ve kare hızı dönüşümü kaynaktan daha fazla gerçek ayrıntı sağlamaz.
- **Seçim** · İzinli çekim her zaman bir seçenektir. Uygun görünen yerel ComfyUI modelleri deneme gerektirir. Defterler GPU, kota, ücret ve veri aktarımı kontrolünden sonra elle çalıştırılır. Oyunculuk, temas, replik ve dudak senkronu için sessiz Wan parçaları önerilmez. Ücretli seçeneklerde hesap, fiyat, referans görselleri, haklar ve çıktı kontrol edilir. Aktarım ve harcama ayrıca onaylanır.
- **Kısıtlar** · Yalnızca yerel isteklerde defterler ve ücretli servisler gizlenir. Ücretsiz isteklerde ücretli servisler gizlenir. Hesapta sıfır maliyet doğrulanamıyorsa defteri çalıştırmayın.

## English

In an AI plan, join `preflight.shotOptions.shots[].options[].id` to `routes[].id` to compare sources for each cut. The standalone preflight returns `shotOptions` directly. Each option carries review conditions. The comparison omits prompt text and file paths, preserves all preflight blockers, and never runs a model, transfers files or spends credits.

Frame intervals include `firstFrame` and exclude `endFrameExclusive`. For a silent insert at 25 fps, frames 76 through 324 require 249 frames. Split the plan manually following `pieces` and request two five-second clips. Conform both to 25 fps, remove one frame from the end of the second clip and check continuity. `requestSeconds` on an option totals all its pieces. `trimFrames` uses the delivery frame rate.

| Source | Detail and conditions |
| --- | --- |
| Cleared footage | Unknown size and rate until inspected. Confirm rights and sufficient usable duration. |
| Local ComfyUI | Eligible inventory only. Both Wan profiles generate 832 × 480 at 16 fps before padding. Verify local inference with a test. |
| Manual notebook | Wan 1.3B uses 832 × 480 and 14B uses 1280 × 720 at 16 fps. Review prompt, GPU, quotas, transfer and fees before running any cells. |
| Paid model | The [adapter limits](providers.md) supply durations, requested resolutions, prompt and PNG limits. Account access, actual frame rate, native detail and price remain unverified. Approve transfer and cost separately. |

Portrait swaps width and height. `delivery` describes the intended master. Upscaling cannot recover missing native detail. Silent Wan routes exclude performance, dialogue, lip sync, contact and explicit image references. Dialogue candidates require an adapter that explicitly requests audio. Review voice, timing and likeness independently. The filters use brief text and preflight requirements, so always verify the final prompt and source.

Local-only requests exclude notebooks and paid services. Free-only requests exclude paid services and require verified zero cost before any manual notebook run.
