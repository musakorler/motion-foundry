# Motion Foundry ile ilk video

**Sohbet içinde üretim** için [Codex ve Claude Code kurulumunu](sohbet.md) kullanın. Komut yerel araçları ekler ve ilk MP4’ü doğrular.

**[Motion-Foundry.html dosyasını indirin](https://github.com/musakorler/motion-foundry/releases/download/v1.6.1/Motion-Foundry.html)** ve bilgisayarınızda güncel Chrome ya da Safari ile açın. Işık ve Form animasyonunu veya kendi görselinizi kullanın. Başlık, hareket ve kadrajı seçin. Süreyi 3–15 saniye arasında ayarlayın. **Videoyu oluştur → Videoyu indir** ile tarayıcıya göre MP4 veya WebM alın. Düzenlenebilir bir kopya için **Projeyi kaydet** düğmesine basın. Hesap veya kurulum gerekmez.

[Kurulum ve ilk iki sahne](first.tr.md) · [Video düzenleme](film.tr.md) · [Sinema rehberi](cinema.tr.md) · [Ayrıntılı kılavuz](handbook.tr.md) · [ZWCAD ile 3B model](cad.tr.md) · [Koşullar](legal/terms.tr.md) · [Gizlilik](legal/privacy.tr.md)

**Herkese açık önizleme.** Kişiler ve kurumlar [yerel kullanım lisansı](../LICENSE.md) kapsamında indirip kendi videolarını oluşturabilir. Yazılımı yeniden satma ve dağıtma için ek izin verilmemiştir.

**Özgün sahneler ve diziler** için [Sahneler kılavuzunu](stories.tr.md) açın. Kendi çizimlerinizi ve kısa kliplerinizi katmanlayın. İki bölümü karşılaştırın ve onaylı karakterlerle devam edin.

## Studio kurulumu

1. [Studio ZIP dosyasını indirin](https://github.com/musakorler/motion-foundry/releases/download/v1.6.1/Motion-Foundry-v1.6.1.zip) ve tamamını yerel bir klasöre çıkarın. `SETUP.html` kurulum adımlarını gösterir. `START.html` tek dosyalık aracı açar.
2. [Node.js 24 LTS](https://nodejs.org/en/download) ile npm’i kurun. Klasörde [terminal açın](first.tr.md) ve `node scripts/launch.mjs` çalıştırın. Mac’te `.command` dosyalarını açmanız gerekmez.
3. İlk çalıştırmada Three.js, HyperFrames, FFmpeg, FFprobe ve tarayıcı desteği hazırlanır. Kurulum internet gerektirir. Tarayıcı açılmazsa terminalde yazan adresi kullanın. Sonraki açılışlarda aynı komutu çalıştırın.
4. Blender, Remotion ve Video Shotcraft için `node scripts/launch.mjs --full` kullanabilirsiniz. [Remotion lisansını](https://www.remotion.dev/license) ticari kullanımdan önce kontrol edin. Kurulum lisans satın almaz.

## İlk deneme

Gerekirse sağ üstte **TR** seçin. **Motion grafik** bölümünü açın. Üst çubuktaki **+** ile yeni bir profil oluşturun. Tasarım bölümünde sahne, metin ve renkleri değiştirin. Hareket bölümünden kamera açısını, tempoyu ve hareket miktarını belirleyin. Çıktı bölümünde kadrajı, süreyi ve motoru seçin. Önizlemede zaman çizelgesini sürükleyin. Videoyu dışa aktarın ve sesli sonucu izleyin.

Hafıza alanına kalıcı yaratıcı tercihlerinizi yazın. Örneğin “İlk karede nesne bütünüyle görünsün. Hızlı yakınlaşma kullanma.” Bu notu yerel asistana iletebilirsiniz. Kamera ve tempo gibi kesin kuralları ilgili ayarlara da girin. Otomatik sıra yazılı notları kendi başına yorumlamaz.

Çıktılar `exports` klasörüne ayrı ayrı kaydolur. Her profil tesliminde MP4, kapak, profil ve teknik kontrol raporu vardır. HyperFrames çıktısı düzenlenebilir proje, Blender çıktısı ayrıca 3B sahne dosyası içerir. Kaydedilmiş projeler ve raporlar kişisel notlarınızı içerebilir. Paylaşmadan önce inceleyin.

## Kat planından animasyon

**CAD ↗** ile örneği açın. DXF dosyanızdan tek bir kapalı dış sınır seçin, kat sayısı ve yüksekliğini girin. Önizlemeyi kontrol ettikten sonra GLB modeli indirin veya MP4 üretin. [ZWCAD kılavuzu](cad.tr.md) deneysel eklentiyi ve elle aktarımı açıklar.

## Sohbetle çalışmak

Yerel asistanların projeye bağlanması için `npm run connect -- all` kullanın. İlgili uygulamada klasörü yeniden açın ve bağlantıyı onaylayın. Masaüstü veya web sohbeti yerel dosyaları çalıştıramıyorsa profilinizi JSON olarak dışa aktarın. Özel notları çıkarıp aşağıdaki gibi bir istekle sohbete yükleyin.

> Aynı alan adlarını ve veri türlerini koru. Yeni profilin kimliği mimari olsun. 1080 × 1920 piksel, 8 saniye, 30 fps, stack sahnesi, isometric kamera ve smooth hareket kullan. Türkçe kısa bir mimarlık başlığı yaz. Yalnızca içe aktarılabilir JSON dosyası ver.

Dönen dosyayı Profil sekmesinden içe aktarın. Bağlantı ayrıntıları [asistan rehberinde](assistants.md).

## Günlük üretim

`npm run mf -- init-series` komutuyla kendinize ait bir örnek sıra oluşturun. `projects/series/queue.json` içinde marka profilini, saat dilimini ve metinleri düzenleyin. `npm run mf -- plan` öneriyi gösterir. `npm run mf -- daily` bir kez çalıştırır. `npm run mf -- schedule 09:00` çalıştığı sürece günlük üretimi izler. Bilgisayar açık ve işlem çalışıyor olmalıdır. Sıra bitince sistem yeni metin bekler. Kendi kendine yayın yapmaz.

Üç sahnenin dışındaki içerikler için yeni bir çizim veya kod geliştirmek gerekir. Teknik kontrolden geçmek, izlenme başarısını ya da bağımsız editoryal onayı göstermez. [Karar ağacı ve inceleme yöntemi](series.md).
