# Bir kat planından 3B bina kütlesi

[English](cad.md) · [Kullanım kılavuzu](handbook.tr.md) · [Örnek DXF](../examples/footprint.dxf) · [Deneysel ZWCAD komutu](../adapters/zwcad/MFEXPORT.lsp)

**Önce örneği deneyin.** Studio'yu açıp **CAD ↗** düğmesine basın. Yeni sekmede sentetik bir L planı görürsünüz. Arayüz İngilizceyse sağ üstten **TR** seçin. **Oynat** ile katların ayrılıp birleştiğini izleyin. Zaman çubuğuyla açı ve kat ayrımını inceleyin. **Örneği aç** başlangıç ayarlarını geri yükler.

![Örnek L planın ölçüleri ve 3B önizlemesi](cad.png)

Örnekte 20 × 14 m dış sınırdan 8 × 6 m girinti çıkar. Bina oturumu 232 m² kalır. Dört katın her biri 3,2 m olduğunda toplam yükseklik 12,8 m olur. Kat sayısını 5 yapınca yükseklik 16 m'ye çıkar. Yükseklikler kullanıcı girişidir.

## Kendi ZWCAD projenizle çalışma

Çizimi ve 3B türevlerini kullanma yetkinizi kontrol edin. Projenin kopyasında çalışın. Müşteri bilgilerini ve gereksiz konum verilerini paylaşmayın. Gerçek çizimleri veya çıktılarını GitHub'a koymayın.

### A. Deneysel MFEXPORT komutu

1. Çiziminizin ölçü birimini bilinen bir ölçüyle karşılaştırın. Model sekmesinde bina dış sınırının tek bir kapalı, düz kenarlı, sıfır genişlikli **LWPOLYLINE** olduğundan emin olun. Z kotu ve kalınlık sıfır, normal dünya +Z yönünde olmalıdır.
2. [LISP desteği](https://www.zwsoft.com/product/zwcad) olan ZWCAD kurulumunuzda `APPLOAD` ile indirdiğiniz depodaki `adapters/zwcad/MFEXPORT.lsp` dosyasını seçin. Eklentiyi inceleyin ve yerel yazılım politikanıza uyun. Sistem güvenlik ayarlarını gevşetmeyin.
3. Komut satırına `MFEXPORT` yazın. Dış sınırı tek tıklamayla seçin. Yeni ve boş bir dosya adıyla yerel DXF kaydedin. Eklenti seçilen sınırın köşelerini ve birimini `MF-OUTLINE` katmanına aktarır. Çizimi değiştiren bir komut içermez. DXF **kaynak XY konumunu** korur. Dosyayı gizli tutun.
4. İlk denemede örnek planı kullanın. Eklentinin yapısı ve DXF kayıt sırası otomatik test edildi. ZWCAD içinde çalışması henüz doğrulanmadı. Uygulamanız komutu desteklemiyorsa aşağıdaki yöntemi izleyin.

### B. Eklenti kullanmadan

ZWCAD veya uyumlu bir çizim programında dış sınırı bir kopyada tek başına ayrı bir katmana alın. Model alanını metin biçiminde DXF olarak kaydedin. Katman adını not edin. DWG'yi yeniden adlandırmak biçimini dönüştürmez.

### Studio'ya aktarın

1. **CAD ↗ → Dosya seç** ile DXF'yi açın. Varsayılan katman `MF-OUTLINE`. Elle dışa aktardıysanız gerekirse katman adını değiştirin.
2. **Çizim birimi** alanını önce **INSUNITS** konumunda bırakın. Başlıkta birim yoksa doğru birimi elle seçin. Çelişen beyanları çizimde düzeltin. Eklenti 2 (ft), 4 (mm), 5 (cm) ve 6 (m) kodlarını kabul eder.
3. **Kat sayısı** (1–80) ile **kat yüksekliğini** (1–10 metre) girin. İki alan yeni DXF yüklendiğinde boş gelir. Toplam yükseklik, X ve Y boyutları ile oturum alanını proje sorumlusuyla doğrulayın. Şüphedeyseniz dışa aktarmayın.
4. **GLB indir** ile katları birleşmiş model olarak indirin. Blender'da **File → Import → glTF 2.0** ile açın. Yüzey renkleri temsili, ince cephe çizgileri ve zemin yalnız önizlemede ve videodadır. CAD'deki X ve Y, glTF'de X ve −Z olur. Dikey eksen +Y, birim metredir. Coğrafi konum korunmaz.
5. **MP4 oluştur** ile 6 saniyelik sessiz 1280 × 720, 24 fps video üretin. Teknik kontrolden sonra indirme bağlantısı görünür. `exports/<üretim>/` içinde video, kapak, rapor ve `model.mfplan.json` yer alır. Bu son dosyayı **Dosya seç** ile yeniden açabilirsiniz. Standart profil düzenleyicisi CAD planını değiştirmez.

DXF tarayıcıda okunur. GLB indirmesi yerel tarayıcıda hazırlanır. Video için yalnızca merkeze taşınmış noktalar ve kat bilgileri yerel sunucuya gider. Şekil hâlâ projeyi tanıtabilir. [Veri saklama ve silme](legal/privacy.tr.md) bölümünü okuyun.

## Komut satırı ve asistan

Kurulum klasöründe örnek için aşağıdaki satırı çalıştırın.

```sh
npm run mf -- cad examples/footprint.dxf 4 3.2
```

Sıra dosya, kat sayısı, kat yüksekliği (m), isteğe bağlı katman ve birimdir. Terminalde ondalık nokta kullanın. Bir modeli tekrar üretmek için `npm run mf -- cad "model.mfplan.json"` komutuna gerçek dosya yolunu verin.

Yerel MCP istemcisi `render_massing` aracına tek bir kapalı sınırın sıralı XY köşelerini, çizim birimini, kat sayısını ve metre cinsinden kat yüksekliğini iletebilir. [Örnek veri](cad.md#assistant-input) sentetiktir. Çizime erişen bir asistan yalnızca izinli veriyi kullanmalı, seçili konturu doğrulamalı, eksik ölçüleri sormalıdır. Sınır kutusundan bina şekli çıkarılamaz. Gizli noktaları bir sohbete yapıştırmayın.

## Tanınmayan çizimler

- **Katman bulunamadı.** Model alanındaki nesnenin türü ve katman adı ile kapalı olma bayrağını doğrulayın. Bloklar ve dış referanslar otomatik çözülmez.
- **Birden çok veya hatalı kontur.** Seçilen katmanda tek bir çizgi zinciri bırakın. Yay, üst üste binen parçalar, kesişimler, tekrarlanan kapanış noktası ve iç boşluklar desteklenmez. 3–512 köşe ve en fazla 8 MiB metin DXF kullanın.
- **Beklenmeyen boyut.** Bilinen bir uzunlukla ölçeği doğrulayın. Santimetreyi veya milimetreyi metre olarak yorumlamak modeli büyütür.
- **Farklı kat planları, avlu veya detaylı bina isteniyor.** Bu sürüm tek oturumu bütün katlara uygular. Kapı, pencere, taşıyıcı sistem, çatı biçimi, tesisat ve malzeme tespit etmez. Sonucu BIM, uygulama projesi, metraj veya mühendislik hesabı için kullanmayın.
