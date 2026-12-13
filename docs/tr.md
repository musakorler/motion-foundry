# Motion Foundry ile ilk video

Bu sürüm bilgisayarınızda çalışır. Türkçe ve İngilizce arayüz sunar. Hazır sahneleri kullanmak için yapay zekâ aboneliği gerekmez.

[Kurulum ve ilk iki sahne](first.tr.md) · [Video düzenleme](film.tr.md) · [Sinema rehberi](cinema.tr.md) · [Ayrıntılı kılavuz](handbook.tr.md) · [ZWCAD ile 3B model](cad.tr.md) · [Koşullar](legal/terms.tr.md) · [Gizlilik](legal/privacy.tr.md)

**Herkese açık önizleme.** Kişiler ve kurumlar [yerel kullanım lisansı](../LICENSE.md) kapsamında indirip kendi videolarını oluşturabilir. Yazılımı yeniden satma ve dağıtma için ek izin verilmemiştir.

**Özgün sahneler ve diziler** için [Sahneler kılavuzunu](stories.tr.md) açın. Kendi çizimlerinizi ve kısa kliplerinizi katmanlayın. İki bölümü karşılaştırın ve onaylı karakterlerle devam edin.

## Kurulum

1. GitHub'da **Code → Download ZIP** ile indirin ve arşivi çıkarın. Otomatik eşzamanlamanın dosyaları yerelden kaldırmadığı bir klasör seçin.
2. Mac’te **Install.command**, Windows’ta **Install.cmd** dosyasını açın. Linux’ta klasörün içinden `sh Install.command` çalıştırın. İlk kurulumda internet ve birkaç GB boş alan gerekir. İşletim sistemi çalıştırmayı engellerse [kurulum rehberindeki](setup.md) npm yöntemini kullanın.
3. Tam kurulum Three.js, HyperFrames, FFmpeg, FFprobe, tarayıcı desteği, Blender, Remotion ve Video Shotcraft başvuru dosyalarını hazırlar. [Remotion lisansını](https://www.remotion.dev/license) ticari kullanımdan önce kontrol edin. Kurulum lisans satın almaz.
4. Sonraki açılışlarda Mac’te **Studio.command**, Windows’ta **Studio.cmd** veya terminalde `npm start` yeterlidir. Arayüz yalnız bilgisayarınızda açılır.

## İlk deneme

Gerekirse sağ üstte **TR** seçin. **Motion grafik** bölümünü açın. Üst çubuktaki **+** ile yeni bir profil oluşturun. Tasarım bölümünde sahne, metin ve renkleri değiştirin. Hareket bölümünden kamera açısını, tempoyu ve hareket miktarını belirleyin. Çıktı bölümünde kadrajı, süreyi ve motoru seçin. Önizlemede zaman çizelgesini sürükleyin. Videoyu dışa aktarın ve sesli sonucu izleyin.

Hafıza alanına kalıcı yaratıcı tercihlerinizi yazın. Örneğin “İlk karede nesne bütünüyle görünsün. Hızlı yakınlaşma kullanma.” Bu notu yerel asistana iletebilirsiniz. Kamera ve tempo gibi kesin kuralları ilgili ayarlara da girin. Otomatik sıra yazılı notları kendi başına yorumlamaz.

Çıktılar `exports` klasörüne ayrı ayrı kaydolur. Her profil tesliminde MP4, kapak, profil ve teknik kontrol raporu vardır. HyperFrames çıktısı düzenlenebilir proje, Blender çıktısı ayrıca 3B sahne dosyası içerir. Kaydedilmiş projeler ve raporlar kişisel notlarınızı içerebilir. Paylaşmadan önce inceleyin.

## Kat planından animasyon

**CAD ↗** ile örneği açın. DXF dosyanızdan tek bir kapalı dış sınır seçin, kat sayısı ve yüksekliğini girin. Önizlemeyi kontrol ettikten sonra GLB modeli indirin veya MP4 üretin. [ZWCAD kılavuzu](cad.tr.md) deneysel eklentiyi ve elle aktarımı açıklar.

## Sohbetle çalışmak

Tam kurulum yerel asistanların proje ayarlarını hazırlar. Temel kurulumda `npm run connect -- all` kullanın. İlgili uygulamada klasörü yeniden açın ve bağlantıyı onaylayın. Masaüstü veya web sohbeti yerel dosyaları çalıştıramıyorsa profilinizi JSON olarak dışa aktarın. Özel notları çıkarıp aşağıdaki gibi bir istekle sohbete yükleyin.

> Aynı alan adlarını ve veri türlerini koru. Yeni profilin kimliği mimari olsun. 1080 × 1920 piksel, 8 saniye, 30 fps, stack sahnesi, isometric kamera ve smooth hareket kullan. Türkçe kısa bir mimarlık başlığı yaz. Yalnızca içe aktarılabilir JSON dosyası ver.

Dönen dosyayı Profil sekmesinden içe aktarın. Bağlantı ayrıntıları [asistan rehberinde](assistants.md).

## Günlük üretim

`npm run mf -- init-series` komutuyla kendinize ait bir örnek sıra oluşturun. `projects/series/queue.json` içinde marka profilini, saat dilimini ve metinleri düzenleyin. `npm run mf -- plan` öneriyi gösterir. `npm run mf -- daily` bir kez çalıştırır. `npm run mf -- schedule 09:00` çalıştığı sürece günlük üretimi izler. Bilgisayar açık ve işlem çalışıyor olmalıdır. Sıra bitince sistem yeni metin bekler. Kendi kendine yayın yapmaz.

Üç sahnenin dışındaki içerikler için yeni bir çizim veya kod geliştirmek gerekir. Teknik kontrolden geçmek, izlenme başarısını ya da bağımsız editoryal onayı göstermez. [Karar ağacı ve inceleme yöntemi](series.md).
