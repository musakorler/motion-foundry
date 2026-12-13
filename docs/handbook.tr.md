# Motion Foundry kullanım kılavuzu

[English](handbook.md) · [GitHub](https://github.com/musakorler/motion-foundry) · [Kurulum ayrıntıları](setup.md) · [ZWCAD ve bina modeli](cad.tr.md)

Herkese açık önizleme sürümü. Bu örnekte katmanların hareket ettiği altı saniyelik dikey bir tanıtım hazırlayacak, MP4 dosyasını kontrol edecek ve aynı tasarımla bir seri oluşturacaksınız. İlk video için yapay zekâ hesabı gerekmez.

**Kendi karakterleriniz ve mekânlarınızla animasyon** için [Sahneler kılavuzunu](stories.tr.md) açın. Bu editör kendi zaman çizelgesini ve kilitli evrenlerini kullanır. Aşağıdaki adımlar hazır profil düzenleyicisine aittir.

## 1. Stüdyoyu açın

1. [Depoda](https://github.com/musakorler/motion-foundry) **Code → Download ZIP** seçin. Arşivi, bulut eşitlemesi dışında yazabildiğiniz yerel bir klasöre çıkarın. Kurulum için internet, tam pakette yaklaşık 4 GB geçici alan ve videolar için ayrıca boş disk alanı ayırın.
2. Aşağıdaki tabloda sisteminize uygun yolu izleyin. İlk deneme için temel paket yeterli. Tam kurulum Blender, Remotion, Video Shotcraft başvuru kitaplığı ve yerel asistan ayarlarını da içerir. Önce [Remotion koşullarını](https://www.remotion.dev/license) ve [bileşen notlarını](notices.md) okuyun.
3. Kurulum penceresini açık tutun. Tarayıcı açılmazsa pencerede yazan adresi kopyalayın. Varsayılan adres `http://127.0.0.1:4318/`. Doğrudan `index.html` açmayın. Türkçeye geçmek için üstte **TR** seçin.
4. İşiniz bitince üretimin tamamlanmasını bekleyin, kaydedin ve terminalde **Ctrl+C** ile sunucuyu durdurun.

| Sistem | İlk çalıştırma | Sonraki açılış |
| --- | --- | --- |
| macOS | `Install.command` dosyasını açın. Tam paket sorusunda temel paket için `n` yazın. | `Studio.command` |
| Windows | Tam paket için `Install.cmd` açın. Temel paket için Komut İstemi'nde `Install.cmd -Base` çalıştırın. | `Studio.cmd` |
| Linux | Terminalde `sh Install.command --base` veya `sh Install.command --full` | `sh Studio.command` |

**Mac'te terminalden açmak için** Terminal'e `cd` yazın, bir boşluk bırakın, çıkardığınız klasörü Finder'dan pencereye sürükleyin ve Enter'a basın. Sonra `sh Install.command --base` çalıştırın. Sistem güvenlik uyarısı verirse kaynağı ve yerel politikayı doğrulayın. Güvenlik denetimlerini kapatmayın.

## 2. İlk animasyonunuz

[Ana ekranda](first.tr.md) bu alıştırma için **Motion grafik** seçin. Kendi çekimleriniz için [Video düzenle](film.tr.md) bölümünü kullanın.

[Stüdyo ekranını görüntüleyin](studio.png). Profil, bir videoyu yeniden üretmek için gereken ayarları saklar. Aynı profilden birden fazla video oluşturabilirsiniz.

1. Üst listeden `stack` profilini seçin. Yanındaki **+** ile çoğaltın. **Profil → Profil kodu** alanına `atolye-01` yazın. Yeni bir kod önceki çalışmanızı korur.
2. **Tasarım → Sahne** bölümünde **Katman** seçin. **Metin** alanlarına sırayla marka için “Atölye”, başlık için “Bir yapının katmanları”, açıklama için “Döşemeden çatıya, adım adım.” ve kapanış için “Atölye · 01” yazın.
3. **Renkler** bölümünde zemin için `#eee9de`, yazı için `#222625`, vurgu için `#007a65` kullanın. **Hareket** sekmesinde **İzometrik**, **Akıcı**, yoğunluk **%45** ve başlangıç değeri **74** seçin.
4. **Çıktı** sekmesinde genişliği **720**, yüksekliği **1280**, süreyi **6** saniye, kare hızını **30**, motoru **Three.js** seçin. **Müzik ekle** seçeneğini açın. Önizleme sessizdir. Uygulama müziği üretim sırasında yerel olarak oluşturur.
5. **Önizleme** ekranında oynatın. Odak bir düğmede veya form alanında değilken boşluk tuşuyla duraklatın. Zaman çizgisinde sürükleyin veya ok düğmeleriyle kare kare gezin. Başlığı, en geniş hareketi ve son kareyi kontrol edin.
6. **Kaydet** ile ayarları saklayın. Mac’te **⌘ + S**, diğer sistemlerde **Ctrl + S** aynı işi yapar. Ardından **MP4 üret** seçin. Üretim o anki taslağı kullanır. Profili kalıcı olarak güncellemek için ayrıca kaydetmeniz gerekir.
7. **Videolar** bölümünde tamamlanan videoyu açın. **MP4 indir** ile bir kopya alın. Beklenen sonuç 180 karelik dikey bir videodur. Dosyanın aslı kurulum klasöründe `exports/<üretim-kodu>/movie.mp4` yolundadır.

**Bir alternatif deneyin.** **Bu sürümü kullan** ile önceki ayarları geri çağırın. Kamerayı **Üstten** yapın, diğer ayarları koruyun. Profili `atolye-02` adıyla kaydedin ve yeniden üretin. İki MP4'ü telefonda karşılaştırın. Hangi açı katmanları daha iyi anlatıyor?

## 3. Neleri özelleştirebilirsiniz?

| Ayar | Seçenek ve sınırlar |
| --- | --- |
| Sahne | **Yörünge** halkalar, **Katman** ayrılan plakalar, **Dalga** hareketli bir yüzey oluşturur. |
| Kamera ve hareket | İzometrik, Önden, Üstten, Kaydırma. Akıcı, Dinamik veya Sade. Yoğunluk %0–100, JSON'da 0–1. |
| Çeşitleme | Başlangıç değeri 1–999999 arasında tam sayıdır. **Rastgele** yeni değer seçer. Karşılaştırma için değeri ve motoru koruyun. Yazı tipleri bilgisayara göre değişebilir. |
| Kadraj | 16:9, 9:16, 1:1, 4:5 veya özel ölçü. Her kenar 320–3840 arasında çift sayı, toplam en çok 8.294.400 piksel. Hazır oran seçmek ölçüleri değiştirir. |
| Süre | 3–120 tam saniye. Saniyede 24, 25, 30 veya 60 kare. |
| Metin | Başlık zorunlu, en çok 70 karakter. Marka 32, açıklama 110, kapanış 48 karakter. Dar kadrajda kısa yazın. |
| Renk | `#rrggbb` biçimi. Yazı ve zemin kontrastı en az 4,5:1 olmalı. |
| Profil | Kod en fazla 40 karakterdir. `a-z` harfiyle başlayın, küçük Latin harfleri, rakam ve tire kullanın. Ayrılmış sistem adlarından kaçının. |
| Yaratıcı hafıza | En çok 800 karakter. Örneğin “Kamera yavaş ilerlesin, kapanış iki kelime olsun.” Asistan bu notu okuyabilir. Sonucu değiştirmek için ilgili ayarları da düzenleyin. |

**Kendi sahnenizi tasarlarken** temel editörde geometri ailelerinden birini seçersiniz. Metne “bir bina ekle” yazmak yeni bir 3B nesne oluşturmaz. Yeni geometri için [geliştirme kılavuzunu](develop.md) kod yazabilen asistanınıza verin veya bir Blender sahnesinin kopyasını düzenleyin. Mevcut çizimlerden model üretme adımları ve kapsamı [ZWCAD kılavuzunda](cad.tr.md) yer alır.

| Motor | Ne zaman seçilir? |
| --- | --- |
| Three.js | Stüdyoda gördüğünüz hareketi doğrudan videoya dönüştürmek için başlayın. |
| HyperFrames | `hyperframes/` içindeki zaman çizelgesini ve metinleri düzenlemek için seçin. Arka plan videodur. Kamera değişikliği için profilden tekrar üretin. |
| Remotion | Aynı sahneyi React ile geliştirmek için kullanın. Ek kurulum gerekir. |
| Blender | Düzenlenebilir kamera ve nesneler için `scene.blend` dosyasını açın. Yazı ve müzik sonradan eklenir. Işık ve geometri önizlemeden farklı olabilir. Önce kısa bir test yapın. |

[İleri düzey motorlar](advanced.md) · [Sahne geliştirme ve düzenleme](develop.md)

## 4. Sohbet asistanıyla çalışın

**ChatGPT, Claude veya Gemini web sohbeti.** **Profil → JSON indir** seçin. Dosya bir ayar listesidir. Başka bir hizmete vermeden önce kopyasından müşteri bilgilerini temizleyin. Gerekirse `memory` alanını `""` yapın. [Örnek isteği](../examples/agent-prompt.md) veya şu metni kullanın.

> Bu profili temel al. Renkleri, ölçüleri ve süreyi koru. Kamerayı önden göster, hareketi sadeleştir, Türkçe başlığı üç kelimeye indir. Kimliği atolye-03 yap. Tüm alanları içeren geçerli JSON döndür. Ek açıklama ekleme.

Yanıtı düz metin olarak `atolye-03.json` adıyla kaydedin. **Profil → JSON içe aktar** ile açın, kontrol edin, sonra **Kaydet** seçin. 64 KB altında tek bir [tam profil](../templates/stack.json) kullanın. Üretim klasöründen alacaksanız `project.json` seçin. `report.json` ayrıca kontrol sonuçlarını içerir ve profil olarak içe aktarılamaz.

**Yerel araç bağlantısı.** Tam kurulum Codex, Claude Code ve Gemini CLI için proje ayarlarını mevcut dosyaların üzerine yazmadan hazırlar. Temel kurulumda ihtiyacınıza göre `npm run connect -- codex`, `npm run connect -- claude` veya `npm run connect -- gemini` çalıştırın. Claude Desktop için `npm run connect` çıktısını [bağlantı kılavuzuna](assistants.md) göre ekleyin. İstemciyi yeniden başlatın, projeyi ve izinleri inceleyin, önce “Motion Foundry profillerini listele” diyerek deneyin. GitHub bağlantısını sohbete yapıştırmak eklenti kurmaz.

Studio projeleri ve videoları yerel klasörde saklar. Kurulum ve ek araç indirmeleri ağ kullanır. Asistana verdiğiniz metinler ve araç sonuçları sağlayıcıya gidebilir. Stüdyo bağlantısını internete açmayın. Özel proje dosyalarını GitHub'a eklemeyin.

## 5. Yayın öncesi kontrol ve geri bildirim

- **Teknik kontrol.** Uygulama videoyu çözerek kare sayısını, süreyi, ölçüleri, kodlamayı, boş kareleri, hareketi ve kontrastı kontrol eder. Ses açıksa ses düzeyi ve zamanlaması da incelenir. Başarısız kontrol teslimi durdurur. **JSON raporu** içinde `qa.warnings` alanında uzun süre hareketsiz kalan bölümleri inceleyin.
- **İçerik kontrolü.** MP4'ü hedef ekranda sesli izleyin. İlk ve son kareyi, metnin okunma süresini, kırpılmayı, bilgi kaynaklarını, kullanım haklarını ve önceki iki videoyla benzerliği kontrol edin. Teknik başarı yayın onayı vermez.
- **Geri bildirim.** **Videolar → Videoyu puanla** bölümünde 1–5 puan verin, en fazla 500 karakterlik somut bir not ekleyip **Puanı kaydet** seçin. Aynı videonun önceki değerlendirmesi güncellenir. Seri planlayıcı sayısal puanları kullanır. Yazılı notlar asistana yol gösterir.
- **Düzeltme.** **Bu sürümü kullan** ile taslağı açın, düzeltin, yeni kodla kaydedin ve tekrar üretin. Her üretim ayrı klasördedir. Paylaşmak için MP4'ü seçin. Rapor ve profil yaratıcı hafızayı içerebilir.

## 6. Her sabah 09.00'da seri üretimi

Aşağıdaki komutları `package.json` dosyasının bulunduğu klasörde çalıştırın. Terminal örnekleri `node` ve `npm` komutlarının erişilebilir olduğunu varsayar. Gerekirse [kurulum seçeneklerini](setup.md) izleyin.

**Terminal npm komutunu bulamazsa** kurucu Node.js dosyasını yalnızca bu klasöre yüklemiş olabilir. Mac veya Linux üzerinde `.motion/tools.nosync/` içinde tek bir `node-v…` klasörü varsa proje kökünde `./.motion/tools.nosync/node-v*/bin/node src/cli.js plan` çalıştırabilirsiniz. Windows Komut İstemi’nde kurucunun x64 sürümü için `.motion\tools.nosync\node-v24.24.0-win-x64\node.exe src\cli.js plan` kullanın. Bu örneklerdeki `plan` yerine aşağıdaki `init-series`, `daily` veya `schedule 09:00` seçeneklerinden birini yazabilirsiniz. İlk adım kuyruk oluşturmaktır.

1. `atolye-01` profilini kaydedin. `npm run mf -- init-series` ile örnek kuyruk oluşturun. Dosya zaten varsa yedeğini alıp doğrudan düzenleyin.
2. `projects/series/queue.json` dosyasını düz metin editöründe açın. Aşağıdaki örneği UTF-8 olarak kaydedin. `profile` değeri kayıtlı kodla eşleşmeli.

```json
{
  "profile": "atolye-01",
  "timezone": "Europe/Istanbul",
  "vary": ["camera", "motion"],
  "episodes": [
    {"title": "Döşeme", "subtitle": "Yatay katmanları keşfedin.", "endcard": "Atölye · 01"},
    {"title": "Çatı", "subtitle": "En üst katmana yakından bakın.", "endcard": "Atölye · 02"}
  ]
}
```

3. `npm run mf -- plan` ile bugünkü öneriyi üretim yapmadan okuyun. `ready` gördüğünüzde `npm run mf -- daily` ilk videoyu hemen oluşturur. İlk üretimi sabaha bırakmak için bu son komutu atlayın.
4. Ayrı bir terminalde `npm run mf -- schedule 09:00` çalıştırın. Süreç belirtilen saat diliminde her 20 saniyede bir saati kontrol eder. Bilgisayar uyanık, terminal açık kalmalı. Yeniden başlatınca komutu tekrar çalıştırın. Saati kaçırırsanız `daily` komutunu kullanın. Durdurmak için **Ctrl+C** tuşlayın.
5. Sonucu **Videolar** bölümünde inceleyin ve puanlayın. Yeni başlık ve açıklamalar ekleyerek kuyruğu besleyin. Sistem kendiliğinden yayın yapmaz.

İlk bölüm profilin görsel ayarlarını kullanır. Sonraki bölümlerde başlangıç değeri ilerler, izin verdiğiniz özelliklerden en fazla biri değişir. Örnekte sahne sabittir. `vary` için `[]` kamera, hareket ve sahneyi sabitler. Başlık ve açıklamanın birlikte tekrarı atlanır. `already-delivered` aynı profil için o gün üretim yapıldığını, `queue-empty` kullanılmamış bölüm kalmadığını belirtir. Geçmişi silmek bu kararları etkiler. [Karar kuralları ve puanlama](series.md)

## 7. Terminal ve sorun giderme

| Durum | Yapılacak işlem |
| --- | --- |
| Araçları kontrol etme | `npm run doctor` ile eksikleri görün. `npm test` ile testleri çalıştırın. `npm run smoke` geçici bir video üretip kontrol eder ve siler. |
| Profil bulma ve üretme | `npm run mf -- profiles` ile listeleyin. `npm run mf -- show atolye-01` ile kontrol edin. `npm run render -- atolye-01` kalıcı MP4 üretir. |
| HyperFrames düzenleme | `npm run mf -- history` ile HyperFrames çıktısının kodunu bulun. `npm run mf -- preview EXPORT_ID` komutunda `EXPORT_ID` yerine bu kodu yazın. |
| Kamera fikri arama | Video Shotcraft kuruluysa `npm run mf -- shots camera` ile başvuru metinlerini arayın. Reçeteleri sahneye kendiniz uygulayın. |
| Tarayıcı boş veya bağlantı kesildi | Sunucuyu ve terminal adresini kontrol edin. WebGL 2 destekli bir tarayıcı kullanın. Bağlantı geri gelince sayfayı yenileyin. |
| Eksik motor veya düşük bellek | Three.js ile 320 × 320, 3 saniye, 24 kare/sn deneyin. Diğer işleri kapatın, boş disk alanını kontrol edin. Ek motor için [kurulum adımlarını](advanced.md) izleyip Studio'yu tekrar açın. |
| Profil reddedildi | Başlık, kod, çift sayı ölçüler ve kontrastı kontrol edin. JSON'da eksik ya da fazladan alan olup olmadığını [şemayla](../examples/project.schema.json) karşılaştırın. |
| İstek zaman aşımına uğradı | Yeniden göndermeden önce `npm run mf -- history` ile sonucu kontrol edin. Aynı kurulumda tek üretim çalışır. Yalnızca işlemin sona erdiğini doğruladıktan sonra sahipsiz `.motion/render.lock` klasörünü kaldırın. |

## 8. Yedekleme, güncelleme ve kaldırma

1. **Yedekleyin.** Üretim bitince zamanlayıcıyı ve Studio'yu kapatın. `projects/` (profiller ve kuyruk), `exports/` (MP4, kapak, rapor, puanlar ve düzenleme kaynakları), varsa `.motion/active.json`, `references/` ve kendi kod değişikliklerinizi özel bir konuma kopyalayın. Mac'te gizli dosyalar için **⌘ + Shift + .** kullanın. Yedekten bir video ve bir profil açın.
2. **Güncelleyin.** Yeni sürümü ayrı klasöre kurun. Yedeklediğiniz verileri dosya çakışmalarını kontrol ederek taşıyın. Eski `node_modules`, araçlar, kilitler ve eski yola bağlı asistan ayarlarını taşımayın. Yeni konum için bağlantıları ve özel zamanlayıcı yollarını yenileyin. Geçmişi, bir profili ve kısa bir üretimi doğrulayın. İki zamanlayıcıyı aynı anda açmayın.
3. **Kaldırın.** Yedeği kontrol edin. Kendi oluşturduğunuz zamanlanmış görevleri durdurun. Asistan ayarlarından yalnızca `motion-foundry` kaydını ve verdiğiniz izinleri kaldırın. Kurulum klasörünü kaldırmak içindeki yerel çalışmaları da siler. İndirilen kopyaları, tarayıcı verilerini, paylaşılan sistem araçlarını ve dış hizmetlere verdiğiniz dosyaları ayrıca değerlendirin.

## Yayın öncesi belgeler

[Önizleme kullanım koşulları](legal/terms.tr.md) · [Verilerin saklanması ve silinmesi](legal/privacy.tr.md) · [Yayın kontrol listesi taslağı](legal/release.tr.md) · [Üçüncü taraf bileşenleri](notices.md)
