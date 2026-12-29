# Üretim sınırları · Production limits

[İstem örnekleri](briefs.md) · [Çekim seçenekleri](shot-options.md) · [English](#english)

## Hangi işte ek kaynak gerekir?

Otomatik mod bir çalışma yolu önerir. Örneğin “Mira sağa yürüsün” mevcut bir karakterin konumunu değiştirir. “Mira sandalyeye otursun, satranç taşı alsın” için uygun pozlar, nesne teması ve zamanlanmış animasyon gerekir. Karakterin ekranda hareket etmesi bu eylemlerin gerçekleştiğini göstermez.

| Hedef | Yerelde yapılabilen | Ek kontrol veya kaynak |
| --- | --- | --- |
| Röportaj, eğitim, ürün, sosyal medya | Kesme, hız, kadraj, renk, farklı oranlarda dışa aktarma | Metin özeti ve otomatik kesit seçiminde sözlerin bağlamını karşılaştırın. Dikey kadrajda yüzleri ve yazıları gözden geçirin. |
| Seslendirme ve altyazı | Kayıt ve efekt miksajı, SRT ve WebVTT, MP4 içinde seçilebilir yazı | Konuşma taslakları için [yerel modeller](speech.md) gerekir. Özel adları, sayıları, telaffuzu ve izinleri kontrol edin. |
| Sinema, oyunculuk ve diyalog | Çekim planı, kilitli sahne, uyumlu iskelet ve varlıklarla animasyon, kurgu | Uzun çekimlerde kimlik, duygusal performans ve dudak uyumu için oyuncu, animasyon veya model çıktısı gerekir. Devamlılığı çekim çekim denetleyin. |
| Gerçekçi 3B ve fizik | [Malzeme, aydınlatma, kamera, parçacıklar ve düz zeminde seken küre](cinematic.md) | Kumaş, akışkan, temas, kırılma ve çarpışma çözümü için ayrı simülasyon veya hazırlanmış görüntü gerekir. Teknik bir görselleştirmeyi ölçüm olarak kullanmayın. |
| Yerel veya bulut yapay zekâ | Donanım kontrolü, kurulu ComfyUI ile uyumlu çekimler, GPU çalışma defteri | Model, bellek, erişim, kota ve ücret bilgisini ayrıca doğrulayın. Defter indirmek bir üretim işi başlatmaz. [Çekim bazında karşılaştırın](shot-options.md). |
| Teslim | Kare ve ses akışı kontrolleri, örnek kareler, seçili biçimlerde çıktı | Büyütme eksik ayrıntı üretmez. Daha yüksek FPS, kaynakta olmayan anları geri getirmez. HDR, 8K ana kopya veya yayıncı teslim şartları için ayrı iş akışı gerekir. |

## 1.8 denetiminde değişenler

| Kullanıcı açısından risk | Uygulanan kontrol | Tekrar deneme |
| --- | --- | --- |
| Türkçe süre, olumsuz talimat, toplu oran, iki karakterin yönü veya otomatik altyazı yanlış anlaşılabilir | Desteklenen kalıpları ayrı okuyun. Uygulanamayan eylemleri plan aşamasında inceleyin. | [İstem ve plan testleri](../tests/brief-fidelity.test.js) |
| Boyut ve FPS atlanabilir, dikey kırpma sonrası büyütme gizli kalabilir | Film hedefini ve gerçek dosyayı karşılaştırın. Kırpılmış kaynağın boyutu rapora girer. | [Film testleri](../tests/film.test.js) |
| Yeniden kurgu altyazıyı veya yapay üretim bilgisini kaybedebilir, kısa klip donabilir | Desteklenen metni kesite göre zamanlayın. Belirsiz köken ayrı kalır. Kısa çekimde son kareyi tutmak için açık seçim gerekir. | [125 saniyelik test](../tests/timeline-fidelity.test.js) |
| Sıfır bütçe veya veri aktarımı yasağı gözden kaçabilir, insansız manzara elenebilir | Öneri, aktarım ve harcama kararlarını ayırın. Bir işlemin üst sınırı tüm proje için bir harcama sayacı değildir. | [Yönlendirme testleri](../tests/routing-fidelity.test.js) |
| Siyah açılış hatalı bulunabilir, altyazı sınırları çakışabilir, oynatıcı dosyanın sonunu okuyamayabilir | Kısa geçişler ile boş görüntüyü ayırın. Ortak altyazı sınırları ve HTTP son bayt isteği desteği kullanın. | [Geçiş testleri](../tests/edge-review.test.js) · [Dosya erişimi](../tests/core.test.js) |

## English

Choose the smallest workflow that meets the brief. A plan, configured model or passing technical report cannot establish acting quality, visual continuity, rights or factual accuracy. Inspect the delivered picture, listen to the mix and check captions in the intended player.

| Workflow | Working bounds |
| --- | --- |
| [Standalone](first.md) | Short real-time browser recordings of 3–15 seconds. The MP4 sample count is shown where available. Timing depends on the browser. Use Studio for frame-accurate delivery. |
| [Film](film.md) | One source, 1–12 cuts, up to 600 selected source seconds, 512 MiB input. Shared speed and format settings. SDR up to 4K and 60 fps. The first supported text track is retimed. Review warnings about other subtitles, resizing and rate conversion. |
| [Assembly](assistants.md) | Up to 40 verified sources or intervals of 1–15 seconds each, 600 seconds total. Supply sufficient footage or explicitly approve a hold per short clip. |
| [Finish](finish.md) | Verified SDR MP4 up to 20 minutes and 512 MiB. One video and at most one audio stream. Up to 12 inserts, 121 seconds each. Up to 600 cues, each with two lines and 240 characters in total. |
| [3D](cinematic.md) | Up to 40 shots in 120 seconds. Combine checked sequences for longer work. Model rigging, contact, complex dynamics and animation beyond supported controls need their own assets or simulation. |
| [Generation](shot-options.md) | Local Wan and notebook paths are silent 1–5 second inserts. Paid providers have their own constraints. Model downloads, upload rights, cost and access require independent checks. External editors may use manual handoffs. |
| [Performance](benchmark.md) | The CPU comparison measures a short x264 workload. It cannot predict GPU inference speed, sustained thermal behavior or the best model for a scene. |
