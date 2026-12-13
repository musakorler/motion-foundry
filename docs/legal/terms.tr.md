# Motion Foundry kullanım koşulları

**Herkese açık önizleme 1.0.0 · 13 Aralık 2026**

Bu sayfa önizlemenin kullanım kapsamını açıklar. Motion Foundry için ücretli hizmet sözleşmesi ve ticari lisans koşulları henüz belirlenmedi. Depodaki [kullanım açıklamasını](../../README.md) ve [bileşen bildirimlerini](../notices.md) birlikte okuyun.

Tek dosyalık Start düzenleyicisi de yerel önizleme kapsamındadır. Video biçimi ve gerçek zamanlı kayıt başarısı tarayıcıya bağlıdır. Tam Studio ayrı kurulur. [İlk adımlar](../first.tr.md) ve [dosyalarınızın konumu](privacy.tr.md) hakkında bilgi edinebilirsiniz.

## Neler yapabilirsiniz?

- Motion Foundry'yi indirip bilgisayarınıza kurabilir, yerel olarak deneyebilir, kendi sahnelerinizi tasarlayabilir ve videolarınızı oluşturabilirsiniz. Studio'nun bu akışında hesap açma veya ödeme adımı yoktur.
- Bu izin özgün yazılımı yeniden dağıtma, satma, kendi ürününüz olarak sunma veya barındırılan bir hizmete dönüştürme hakkı vermez. GitHub üzerindeki görüntüleme ve çatallama (*fork*) hakları saklıdır. Depoyu herkese açmak tek başına açık kaynak lisansı sağlamaz. Bkz. [GitHub Hizmet Koşulları, D.5](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users) ve [GitHub lisans rehberi](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).
- Kendi içeriğiniz üzerindeki mevcut haklarınız sizde kalır. Yazılımı kullanmanız, çıktıda yer alan başka kişilere ait tasarımlar, markalar, sesler veya görseller üzerinde size ek hak sağlamaz. Hazır videoyu paylaşma ile düzenlenebilir projeyi, araçları ve kaynak kodunu dağıtma izinlerini ayrı değerlendirin.
- Kullanacağınız motorun lisansını kullanım amacınıza göre kontrol edin. Özellikle [Remotion](https://www.remotion.dev/license) için kuruluşunuz ve kullanım biçiminiz önemlidir. Kurulum bir üçüncü taraf lisansı satın almaz.

## Dikte ve yapay zekâ seçenekleri

- Tarayıcı diktesi mikrofon sesini bir konuşma tanıma hizmetine iletebilir. Yerel çalışma için metni klavyeyle girin. [Veri akışlarını ve saklanan dosyaları](privacy.tr.md) inceleyin.
- Gemini Omni ayrı, isteğe bağlı bir Google hizmetidir. [Google koşullarına](https://aistudio.google.com/docs/terms) göre API, desteklenen bölgelerde profesyonel veya ticari amaçla çalışan 18 yaş ve üzeri geliştiricilere yöneliktir. Reşit olmayanlara yönelik veya 18 yaşından küçüklerin erişmesi muhtemel uygulamalarla ilgili kısıtları inceleyin. [Kullanım bedelini](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) ve hesabınızın yetkisini önceden kontrol edin.
- Wan 2.6, fal üzerinden isteğe bağlı kullanılabilir. [fal koşullarındaki](https://fal.ai/legal/terms-of-service) 18 yaş veya bulunduğunuz yerde geçerli reşit olma yaşı şartını, son kullanıcılara ilişkin yükümlülükleri, [model bilgilerini ve ücretleri](https://fal.ai/models/wan/v2.6/text-to-video) kontrol edin.
- [Erişim testi](../providers.md) seçilen sağlayıcıya model için bilgi sorgusu gönderir. Ücretli üretim öncesi sağlayıcıyı, her klibin son metnini, varsa Google’a gidecek referans karelerini, istek sayısını ve süreleri inceleyin. Ortak onay birden fazla ücretli isteği kapsayabilir. Wan için yukarı yuvarlanan süre kurguda kesilse de ücretlendirilebilir. Varsayılan 720p yerine 1080p kaynak seçerseniz birim ücret değişebilir. Her birinin aktarım yetkisini ve bedelini ayrı değerlendirin. Zaman aşımı sonrası yeniden gönderim yeni bir ücret doğurabilir.
- Yerel bölüm aynı evren kaynaklarını tekrar kullanır. Yeni görüntü üreten bir model, referanslarla bile karakterin yüzünü, giysiyi veya mekânı değiştirebilir. Bölümleri karşılaştırın, yapay görüntüleri açıkça belirtin ve belgeselde gerçek bir olayın kanıtı olarak sunmayın.

## Projeye başlamadan önce

1. **Yetkiyi doğrulayın.** Çizimi veren kişinin 3B modele dönüştürmeye, yapay zekâ sağlayıcısıyla paylaşmaya ve tanıtımda kullanmaya hangi kapsamda izin verebildiğini ayrı ayrı kontrol edin. Proje teslimi için verilen izin sosyal medya yayınına uzanmayabilir. [Kültür ve Turizm Bakanlığının eser ve hak sahipliği açıklamaları](https://telifhaklari.ktb.gov.tr/TR-332449/genel-sorular.html) değerlendirmeye yardımcı olur.
2. **İhtiyacınız olan kısmı alın.** ZWCAD veya başka bir CAD uygulamasından çalışırken özgün çizimin bir kopyasında yalnızca izinli bina oturumunu ayırın. Antet, imza, isim, adres, hassas tesis ayrıntıları ve gereksiz koordinatları çıkarın. Geometri tek başına da projeyi tanıtabilir.
3. **Modeli doğrulayın.** Kontur ve yükseklikten üretilen kütle temsili bir görselleştirmedir. Birim, ölçek, yön, kat sayısı ve yüksekliği proje sorumlusuyla karşılaştırın. Bu çıktıya dayanarak uygulama, statik hesap, metraj, ruhsat, enerji performansı veya sertifika kararı vermeyin.

## Paylaşmadan önce

- Yetkisiz kişisel veri, telif ihlali, yanıltıcı kimlik taklidi veya izinsiz müşteri açıklaması içeren bir yayın hazırlamayın. Temsili model ve varsayımsal sonuçları açıkça etiketleyin. Bir sertifika, ölçüm veya müşteri onayı iddiasını kaynağından doğrulayın.
- Teknik testlerin geçmesi içerik doğruluğunu, izinleri veya kampanya başarısını kanıtlamaz. Son videoyu sesle birlikte izleyin, kapağı inceleyin ve gerekli yayın onayını alın. Günlük üretim de bu kontrolden geçmelidir.
- Yerel projeleri yedekleyin. Paylaşılacak dosyaları tek tek seçin. Profil, rapor ve model dosyaları videoda görünmeyen veriler içerebilir. [Veri ve silme kılavuzu](privacy.tr.md) ayrıntıları açıklar.

Bu önizleme için belirli bir destek süresi, kesintisiz çalışma ya da her cihazda uyumluluk taahhüdü verilmemiştir. Bu açıklama yürürlükteki zorunlu hakları sınırlamaz. Ticari sürüm için [açık kararlar](release.tr.md) ayrıca listelenmiştir.
