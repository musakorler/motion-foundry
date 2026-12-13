# Motion Foundry ile ilk video

[English](first.md) · [Tek dosya indir](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry.html) · [Studio ZIP paketini indir](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry-v0.5.0.zip)

## Kurmadan deneyin

Arkadaşınıza **[Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry.html)** bağlantısını gönderin. Giriş yapmak, terminal açmak veya ek bir program yüklemek gerekmez.

1. İndirdiğiniz dosyayı bilgisayarda güncel Chrome veya Safari ile açın. ZIP’i çıkardıysanız aynı araç `START.html` dosyasındadır.
2. Kepler sahnesini seçin veya kullanma izniniz olan bir PNG, JPEG ya da WebP görseli açın. Başlığı ve hareketi değiştirin. Kadrajı ve 3–15 saniye arasında bir süreyi seçip önizlemeyi oynatın.
3. **Videoyu oluştur** düğmesine basın. İşlem boyunca sekmeyi önde tutun. **Videoyu indir** ile tarayıcının desteklediği MP4 veya WebM dosyasını kaydedin.
4. Düzenlemeye devam etmek için sekmeyi kapatmadan **Projeyi kaydet** ile bir kopya indirin. Bu dosya görselinizi içerir. Studio’yu kurduktan sonra **Sahneler → Aç** ile içeri alabilirsiniz.

Tarayıcı kayıt yapamıyorsa güncel bir masaüstü tarayıcısı deneyin veya projeyi Studio’da açın. Kendi videonuzu düzenlemek, dizi hazırlamak, CAD veya HyperFrames kullanmak için aşağıdaki adımları izleyin.

![Tek dosyalık başlangıç ekranı](start.png)

## 1. Studio’yu yerel olarak çalıştırın

[ZIP’i indirin](https://github.com/musakorler/motion-foundry/releases/download/v0.5.0/Motion-Foundry-v0.5.0.zip) ve tamamını bulut eşitlemesi dışında yazabildiğiniz bir klasöre çıkarın. Çevrimdışı kurulum rehberi `SETUP.html` dosyasındadır. İlk kurulum için internet gerekir. [Node.js 24 LTS](https://nodejs.org/en/download) ve beraberindeki npm’i kurun.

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

<details>
<summary>İsteğe bağlı ücretli video üretimi için Google bağlantısı</summary>

Önce [Google API koşullarını](https://aistudio.google.com/docs/terms) inceleyin. Bu bağlantı desteklenen bölgelerdeki 18 yaş ve üzeri profesyonel geliştiriciler içindir. [Model erişimini](https://aistudio.google.com/docs/omni) ve [ücretleri](https://ai.google.dev/gemini-api/docs/pricing) kontrol edin. [Google AI Studio](https://aistudio.google.com/apikey) anahtarınızı yalnızca gizli terminal istemine girin. Projeye, sohbete veya fikir kutusuna yazmayın.

Kurulumu tamamlayın, Studio’yu durdurun. Kurulum klasöründe yeni bir terminal açın. Aşağıdaki komut ilgili oturum için `MOTION_GEMINI_KEY` tanımlar ve Studio’yu başlatır.

**Mac veya Linux, Bash ile**

```sh
bash -c 'read -rsp "Google API key: " MOTION_GEMINI_KEY && export MOTION_GEMINI_KEY && exec node src/cli.js studio'
```

**Windows PowerShell**

```powershell
& {
    $env:MOTION_GEMINI_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Google API key' -AsSecureString)).Password
    try { node src/cli.js studio } finally { Remove-Item Env:MOTION_GEMINI_KEY -ErrorAction SilentlyContinue }
}
```

**Yapay zekâ → Planı göster** ile metni ve seçili kareleri inceleyin. Yalnızca göndermeye yetkili olduğunuz içerikle onay verin. Her onaylı istek metni ve en fazla altı referans karesini Google’a gönderir ve ücret doğurabilir. Hedef 3–15 saniyelik 720p MP4’tür. Üretilen görüntülerde kimlik ve olgusal doğruluk garanti edilmez. Hata olursa tekrar denemeden önce hesabınızdaki işlemleri kontrol edin. İşiniz bitince Studio’yu durdurup terminali kapatın.

</details>

[Sinema rehberi](cinema.tr.md) · [Kullanım kılavuzu](handbook.tr.md) · [Gizlilik](legal/privacy.tr.md) · [Koşullar](legal/terms.tr.md)
