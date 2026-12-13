# Motion Foundry ile ilk video

[English](first.md) · [v0.4.0 ZIP paketini indir](https://github.com/musakorler/motion-foundry/releases/download/v0.4.0/Motion-Foundry-v0.4.0.zip)

Arkadaşınıza yukarıdaki ZIP bağlantısını gönderin. İlk deneme için temel paket yeter. Hesap, ücretli anahtar veya kişisel çekim gerekmez.

## 1. Stüdyoyu açın

ZIP’in tamamını bulut eşitlemesi dışında, yazabildiğiniz bir klasöre çıkarın. `START.html` dosyasını açın. İlk kurulum internet gerektirir.

| Sistem | Temel kurulum | Sonraki açılış |
| --- | --- | --- |
| Mac | `Quickstart.command` dosyasını çift tıklayın. | `Studio.command` |
| Windows | `Quickstart.cmd` dosyasını çift tıklayın. | `Studio.cmd` |
| Linux | Klasörde terminal açıp `sh Install.command --base` çalıştırın. | `sh Studio.command` |

Mac’te Terminal kullanacaksanız `cd` ve bir boşluk yazıp klasörü pencereye sürükleyin. Enter’a basın ve `sh Install.command --base` çalıştırın. Bir güvenlik engeliyle karşılaşırsanız [kurulum notlarına](setup.md) bakın.

Terminal açık kalsın. Tarayıcı açılmazsa [yerel stüdyoyu açın](http://127.0.0.1:4318/) veya terminalde yazan adresi kullanın. Üstte **TR** görünüyorsa tıklayın. Örnekler arasındaki oklarla **Kepler** animasyonunu veya **Yellowstone** doğa çekimlerini seçip görsele tıklayın.

![Karşılama ekranı ve örnek istem](welcome.png)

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
bash -c 'read -rsp "Google API key: " MOTION_GEMINI_KEY && export MOTION_GEMINI_KEY && exec sh Studio.command'
```

**Windows PowerShell**

```powershell
& {
    $env:MOTION_GEMINI_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Google API key' -AsSecureString)).Password
    try { .\Studio.cmd } finally { Remove-Item Env:MOTION_GEMINI_KEY -ErrorAction SilentlyContinue }
}
```

**Yapay zekâ → Planı göster** ile metni ve seçili kareleri inceleyin. Yalnızca göndermeye yetkili olduğunuz içerikle onay verin. Her onaylı istek metni ve en fazla altı referans karesini Google’a gönderir ve ücret doğurabilir. Hedef 3–15 saniyelik 720p MP4’tür. Üretilen görüntülerde kimlik ve olgusal doğruluk garanti edilmez. Hata olursa tekrar denemeden önce hesabınızdaki işlemleri kontrol edin. İşiniz bitince Studio’yu durdurup terminali kapatın.

</details>

[Sinema rehberi](cinema.tr.md) · [Kullanım kılavuzu](handbook.tr.md) · [Gizlilik](legal/privacy.tr.md) · [Koşullar](legal/terms.tr.md)
