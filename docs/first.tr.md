# Motion Foundry ile ilk video

[English](first.md) · [Tek dosya indir](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry.html) · [Studio ZIP paketini indir](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry-v1.6.0.zip)

## Sohbetten üretin

[Codex veya Claude Code’a tek komutla kurun](sohbet.md). Ardından sohbete “Motion Foundry ile Pavilion sahnesinde ışığın değiştiği 6 saniyelik yatay bir video oluştur ve MP4’ü göster” yazın.

## Kurmadan deneyin

Arkadaşınıza **[Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry.html)** bağlantısını gönderin. Giriş yapmak, terminal açmak veya ek bir program yüklemek gerekmez.

1. İndirdiğiniz dosyayı bilgisayarda güncel Chrome veya Safari ile açın. ZIP’i çıkardıysanız aynı araç `START.html` dosyasındadır.
2. Işık ve Form sahnesini oynatın, başka bir örnek seçin veya kullanma izniniz olan bir PNG, JPEG ya da WebP görseli açın. Başlığı ve hareketi değiştirin. Kadrajı ve 3–15 saniye arasında bir süreyi seçip önizlemeyi oynatın.
3. **Videoyu oluştur** düğmesine basın. İşlem boyunca sekmeyi önde tutun. **Videoyu indir** ile tarayıcının desteklediği MP4 veya WebM dosyasını kaydedin.
4. Düzenlemeye devam etmek için sekmeyi kapatmadan **Projeyi kaydet** ile bir kopya indirin. Bu dosya görselinizi içerir. Studio’yu kurduktan sonra **Sahneler → Aç** ile içeri alabilirsiniz.

Tarayıcı kaydı gerçek zamanlıdır. Yoğun kullanımda kare sayısı değişebilir. Müzik seçtiğiniz halde MP4’te ses izi bulunamazsa Start uyarı verir. Kaydı yeniden deneyin veya tam kare sayısı için projeyi Studio’ya aktarın. İndirdiğiniz videonun sesini ve görüntüsünü her zaman kontrol edin.

Tarayıcı kayıt yapamıyorsa güncel bir masaüstü tarayıcısı deneyin veya projeyi Studio’da açın. Kendi videonuzu düzenlemek, dizi hazırlamak, CAD veya HyperFrames kullanmak için aşağıdaki adımları izleyin.

![Tek dosyalık başlangıç ekranı](start.png)

## 1. Studio’yu yerel olarak çalıştırın

[ZIP’i indirin](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry-v1.6.0.zip) ve tamamını bulut eşitlemesi dışında yazabildiğiniz bir klasöre çıkarın. Çevrimdışı kurulum rehberi `SETUP.html` dosyasındadır. İlk kurulum için internet gerekir. [Node.js 24 LTS](https://nodejs.org/en/download) ve beraberindeki npm’i kurun.

| Sistem | `SETUP.html` dosyasının bulunduğu klasörde terminal açın |
| --- | --- |
| Mac | Terminal’i açın. `cd` yazıp bir boşluk bırakın. Klasörü Finder’dan pencereye sürükleyin ve Enter’a basın. |
| Windows | Klasörü Dosya Gezgini’nde açın. Adres çubuğuna `cmd` yazıp Enter’a basın. |
| Linux | Klasörün içinde sağ tıklayıp terminal açma seçeneğini kullanın. |

İlk kurulumda ve sonraki açılışlarda aynı komutu çalıştırın.

```sh
node scripts/launch.mjs
```

İlk çalıştırmada bağımlılıklar indirilir ve testler yapılır. Terminal açık kalsın. Tarayıcı açılmazsa terminalde yazan adresi kopyalayın. Bağlantı noktası 4318’den farklı olabilir. Üstte **TR** görünüyorsa tıklayın. Oklarla Kepler veya Yellowstone örneğini seçip görsele tıklayın.

**Mac’te güvenlik uyarısı gördüyseniz** pencereyi kapatın. Bu önizleme imzalı bir Mac uygulaması olarak dağıtılmıyor. `.command` dosyalarını açmanız gerekmez. Güvenlik ayarlarını koruyun. Yalnızca kaynağına güvendiğiniz dosyaları çalıştırın. [Kurulum ve sorun giderme](setup.md)

![Tam stüdyonun karşılama ekranı](welcome.png)

## 2. İki farklı istekle aynı karakterleri deneyin

Ana sayfada **Sahne kur → Evren veya bölüm → Kepler** seçin. **Fikrini yaz veya söyle** kutusuna aşağıdaki metni girin. **Konuş** mikrofon izni ister. Tarayıcınız sesi çevrimiçi işleyebilir. Dikte sonrası metni ve tırnakları kontrol edin.

> Mira sağa doğru yavaşça hareket etsin. 8 saniye, yatay, müzikli. Başlık “Yeni bir sinyal”.

**Planı göster → Sahneyi aç** ile zaman çizelgesini açın. Oynatıp **Kaydet** seçin. Üstteki Motion Foundry logosuyla ana sayfaya dönün. **Evren veya bölüm** listesinden **↳ Yeni bir sinyal** kaydını seçin.

> Piko yukarı hareket etsin. 6 saniye, yatay. Başlık “Gökyüzü”.

Yeniden planı açın, sahneyi kontrol edip kaydedin. **Bölümler → Devamlılık kontrolü** altında iki kaydı karşılaştırın. **Aynı evren doğrulandı** mesajını ve Kepler, Mira, Piko kaynaklarını arayın. Bölüm numarasını, kadrajı ve görünürlüğü gözle kontrol edin.

Yerel araç mevcut çizimleri hareket ettirir. Yeni nesneler çizmez. Kendi karakterlerinizi **Kendi evrenimi oluştur** üzerinden ekleyebilirsiniz. [Sahneler kılavuzu](stories.tr.md)

## 3. Bir çekimi düzenleyin ve videoyu alın

Ana sayfanın altındaki **Video düzenle → Video seç** ile `examples/winter/plain.mp4` dosyasını açın. Girişe 1, çıkışa 5 yazın. Hız 1×, görünüm Belgesel, kadraj 16:9, boyut 720, teslim MP4 olsun. **Dışa aktar → Sonucu izle** ile dört saniyelik sessiz kesiti kontrol edin. [Kendi videonuzu düzenleme](film.tr.md)

Animasyon için **Sahneler** ekranında biçimi seçip **Üret** düğmesine basın. İzlemek için MP4, web için WebM, kurgu için MOV ProRes deneyin. **Çıktılar** üzerinden indirin. Dosyalar `exports/` klasöründe kalır. İşlem bitince kaydedip terminalde **Ctrl+C** ile durdurun.

## 4. Bir filmi planlayın

Studio’da **Yapay zekâ → Planı göster** yolunu izleyin. Önce aşağıdaki örneği fikir kutusunda deneyin. Plan bilgisayarınızda hazırlanır. Tek dosyalık Start sürümünde de çekim planı oluşturabilirsiniz.

> 30 saniyelik film, 16:9, 4K, 24 FPS. 0–5s gözlemevine yaklaş. 5–10s mavi bir ışık belirir. 10–15s Mira sinyali duyar. 15–20s teleskoba koşar. 20–25s kubbe açılır. 25–30s kamera 120° döner.

Altı çekimin başlangıç ve bitişlerini, kamera hareketini, görsel efektleri ve her birinin gönderilecek metnini kontrol edin. Çekim planı bir kurgu taslağıdır. Kamera ve efekt talimatlarının sonuçtaki karşılığını izleyerek değerlendirin.

Start’ta **Çok sahneli film planla** düğmesine basın. **Planı indir** ile metni ve düzenlediğiniz klip istemlerini kaydedin. Studio’da **Yapay zekâ** sekmesinde kullanacağınız evreni seçin, ardından **Kaydedilmiş planı aç** düğmesine basın. Aktarılan istemleri inceleyin. Tekrar kullanacağınız MP4’leri seçin. JSON proje metninizi içerir. Anahtar, ücret onayı, görsel ve video taşımaz.

### İsteğe bağlı ücretli üretim

1. Kurulu Studio’da **Gemini Omni** veya **Wan 2.6** seçin. [Sağlayıcıları, sınırları ve ücretleri karşılaştırın](providers.md). Google referans kareleri kabul eder. Wan bağlantısı yalnız metin kullanır. İki modelde de varsayılan kaynak 720p’dir. Wan için isteğe bağlı 1080p kaynak seçimi ücreti artırabilir.
2. Seçili sağlayıcıya ait API anahtarını oturum için ayrılan gizli alana girin. Anahtarı fikir kutusuna, sohbetlere veya proje dosyalarına yazmayın. Erişim testi sağlayıcıdan model bilgisi ister. Film üretmez ve ödeme yetkisini doğrulamaz.
3. İzinleri, çekimlerin metinlerini, varsa görselleri ve ücretli istek sayısını denetleyin. Örnekte altı yeni çekim isterseniz altı işlem ücretlendirilebilir. Yalnızca üretim istiyorsanız onay verin. Hata oluşursa yeniden göndermeden önce sağlayıcı hesabınızı kontrol edin.
4. Doğrulanmış klipleri yerelde birleştirin. Çıktı raporunda süre, kare sayısı ve çözünürlüğü kontrol edin. 30 saniyelik 24 FPS kurguda 720 kare beklenir. Bu akışta 4K dosyası, 720p veya 1080p kaynak kliplerin bilgisayarda büyütülmesiyle oluşur. Karakter, mekân ve olgu tutarlılığını ayrıca inceleyin.


[Sinema rehberi](cinema.tr.md) · [Kullanım kılavuzu](handbook.tr.md) · [Gizlilik](legal/privacy.tr.md) · [Koşullar](legal/terms.tr.md)
