# Motion Foundry verilerinizi nerede tutar?

**Sürüm 1.9.0 · 30 Aralık 2026 · Teknik bilgilendirme**

Studio ve standart video üretimi bilgisayarınızda çalışır. Studio varsayılan olarak `127.0.0.1:4318` adresini kullanır. Bu adres doluysa başlatıcı boş bir yerel bağlantı noktası seçer. Terminalde yazan adresi kullanın. Bu sürümde proje oluşturmak için Motion Foundry hesabı açmanız gerekmez. Başka kullanıcılarla paylaşılan bir bilgisayarda ayrı işletim sistemi hesabı kullanın. Yerel sunucuyu bir tünel veya yönlendirmeyle internete açmayın.

**Yerel çalışmak için** fikrinizi klavyeyle yazın, “Sahne kur” veya “Video düzenle” seçin. Dikte, ücretli yapay zekâ üretimi ve harici asistanlar ayrı veri akışlarıdır. Aşağıdaki açıklamaları önce gözden geçirin.

**Müşteriye yalnızca video teslim edecekseniz** önce seçtiğiniz `movie.mp4`, `movie.webm` veya `movie.mov` dosyasını izleyin. Gerekiyorsa kontrol ettiğiniz `cover.jpg` dosyasını da ekleyin. Çıktı klasörünün tamamını göndermek, videoda görünmeyen marka notlarını ve kaynakları da paylaşabilir.

## Ses dosyaları ve GPU çalışma defterleri

Studio, dışa aktarımda seçili kayıtları yerel olarak tek kanallı WAV biçimine dönüştürür. Ses önbelleği her sunucunun kendi belleğindedir. Yalnızca seçilen kayıtlar işlem sırasında geçici bir klasöre yazılır. Normal sunucu kapanışında veya 30 dakika kullanılmadığında temizlenir. Ani kapanışta geçici kopyalar kalabilir. Komut satırındaki `finish-audio` ise kaydı `.motion/finish-audio` içinde saklar. Altyazılar MP4’e, eşlik eden SRT ve VTT dosyalarına ve işlem raporuna yazılır. Silme sırasında bu kopyaları da inceleyin.

[GPU defteri](../cloud.md) seçtiğiniz çekimin metnini ve ayarları içerir. Metnin kodlanması onu gizlemez. Defteri siz başka bir ortama yüklediğinizde o sağlayıcı içeriği alır. Özel bilgileri çıkartın, kullanım hakkını ve maliyeti denetleyin. Sağlayıcının saklama, paylaşım ve silme ayarlarını ayrıca inceleyin.

## Tek dosyalık Start sürümü

`Motion-Foundry.html` ve ZIP içindeki `START.html` aynı düzenleyicidir. Görsel seçme, başlık, komut, önizleme ve video kaydı tarayıcı içinde çalışır. Çekim planı da yerel hazırlanır. Bu sürüm mikrofonu ve ücretli video servislerini kullanmaz. İçerikler otomatik olarak kaydedilmez. **Projeyi kaydet** ile indirilen dosyada başlık ve görselin işlenmiş kopyası bulunur. İndirilen belgeler tarayıcınızın seçtiği klasöre yazılır. Bunları silmek için ilgili kopyaları ve varsa eşitlenen kopyaları kontrol edin. Yalnızca kendi çalışmanızı veya güvenilir kaynaklardan gelen projeleri açın. GitHub ve kılavuz bağlantılarına tıklamak dış sayfaları açar.

## Sohbetten kurulum

[Asistan kurulumu](../sohbet.md) seçilen istemciye kişisel beceri ve kullanıcı düzeyinde yerel MCP kaydı ekler. Yerel bir çalışma dizini oluşturur ve doğrulama videosunu saklar. Aynı işletim sistemi hesabından iki asistana da kurarsanız ikisi aynı yerel arşive bağlanabilir. Ayrı müşterilerin gizli işleri için ayrı çalışma alanları kullanın. İstemci izinleri, araç çıktıları ve sohbet metinleri asistan sağlayıcısının koşullarına tabidir. Bağlantı, dosya konumları ve kaldırma adımları kurulum kılavuzunda açıklanır.

## Bilgisayarınızda kalan kayıtlar

Yollar kurulum klasörüne göredir. Proje ve çıktı kayıtları için otomatik bir son silme tarihi ayarlanmamıştır.

| Konum | İçerik ve amaç |
| --- | --- |
| `projects/<kimlik>.json` | Metinler, marka, görüntü ve hareket ayarları ile serbest metin hafızası (`memory`). Aynı kimlikle kaydetmek bu profili günceller. |
| `projects/series/queue.json` | Seri üretiminde kullanılan konu, metin ve varsa kaynak bağlantıları. |
| `exports/<üretim>/` | Hareketli grafik üretiminde MP4, kapak, tam profilin kopyalarını içeren `project.json` ve `report.json`, varsa seri bilgisi, motor dosyaları ve `review.json` içindeki puan ve not. |
| `.motion/` | Etkin profil kimliği, araçlar, varsa tarayıcı yolu ve üretim sırasında geçici dosyalar. Kesintiden sonra kalıntılar olabilir. |
| Tarayıcı ve indirilenler | Studio dil tercihini `mf.lang` anahtarında saklar. Dışa aktarılan profil JSON'u hafızayı da içerir. |
| CAD çalışma klasörünüz | Kaynak çizim konum ve müşteri bilgisi taşıyabilir. Kontur işlenirken XY koordinatları merkeze taşınır. Şekil ve ölçülerden proje yine de tanınabilir. Kaynak dosyayı, GLB modelini ve MP4 önizlemeyi depodan ayrı tutun. |

## Fikir, dikte ve video düzenleme

- **Planı göster** seçeneğine tıkladığınızda Studio, yazdığınız veya dikte ettiğiniz metni yerel sunucuya gönderir. Studio planı kurallarla çıkarır. Bu adım Google veya fal ile bağlantı kurmaz. Seçilen örnek evren yerelde oluşturulabilir. “Sahneyi aç” bir bölüm kaydeder. Tırnak içine aldığınız başlık veya başlık yoksa istemin ilk 70 karakterine kadarı bölüm adına girebilir. Metin katmanlarını ve yedekleri de kontrol edin.
- **Konuş** seçeneği onayınızla tarayıcının [konuşma tanıma özelliğini](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) başlatır. Tarayıcı mikrofon sesini tanıma için dış sunucuya gönderebilir. Bu, ücretli üretim kapalıyken de mümkündür. Studio sonucu metin alanına ekler ve kendi ses kaydını oluşturmaz. Sistem diktesinin gizlilik ayarları ayrıdır. Hassas bilgileri klavyeyle girin.
- **Video düzenle** akışında düzenleme ayarları ve varsa başlık, sayfa geçişinde tarayıcı oturumunda `mf.filmPlan` altında tutulur. Editör okurken bu kaydı kaldırır. Dışa aktarmada, kestiğiniz bölüm kısa olsa bile seçili dosyanın tamamı yerel sunucuda `.motion/clip-*` içine geçici olarak kopyalanır. İşlem `.motion/finish-*` içinde hazırlanır. Kaynak dosyanız yerinde kalır. Video ve `report.json` dosyası `exports/` altında saklanır. Raporda ayarlar, başlık ve teknik kontroller yer alır. Biçim dönüşümü ayrı bir çıktı oluşturur. Normal işlem sonunda geçici kopyalar temizlenir. Beklenmedik kapanma sonrasında Studio duruyorken kalıntıları kontrol edin.

## İsteğe bağlı ücretli üretim

1. **API anahtarınızı koruyun.** [Sağlayıcı kılavuzunda](../providers.md) açıklanan oturum alanını veya açılışta Google için `MOTION_GEMINI_KEY`, fal için `MOTION_FAL_KEY` değişkenini kullanın. Tarayıcıya girilen anahtar, ilgili istekte yerel sunucuya iletilir. Anahtarınızı tarayıcıya kaydetmeyin, isteme, proje dosyasına veya hata bildirimine yazmayın. Oturumu sonlandırmak için sekmeyi kapatın ve Studio’yu durdurun. Yeniden başlatmadan önce kullanmadığınız ortam değişkenini kaldırın.
2. **Bağlantıyı sınayın.** Erişim testi yalnızca seçtiğiniz sağlayıcıya ilgili anahtar ve model kimliğiyle bir bilgi sorgusu yapar. Metin ve görüntüler gönderilmez. Başarılı yanıt ödeme, kota veya video üretim yetkisini doğrulamaz.
3. **Gönderimi denetleyin.** Her çekimin metnini, ortak talimatları, seçili kareleri, istek sayısını ve toplam üretim süresini inceleyin. Aktarım yetkinizi ve ücretli işlemleri onaylarsanız Studio yeni klipleri sırayla ister. Her istek süre ve kadraj ayarlarıyla birlikte o çekimin metnini seçtiğiniz sağlayıcıya gönderir ve ayrı bir ücret doğurabilir. Studio otomatik tekrar denemez. Bağlantı kopsa veya yerel doğrulama başarısız olsa bile yeni bir istekten önce sağlayıcı hesabınızdaki kullanımı kontrol edin.
4. **Google Gemini Omni.** Her istekte en fazla altı seçili PNG karesi eklenebilir. Evrenin ilk altı görseli önceden işaretlenebilir. Aynı seçim her yeni çekime uygulanır. Videodan yalnızca ilk kare kullanılabilir. Kaynak video ve sesi bu akışta bilgisayarda kalır. Studio [etkileşim kaydını](https://aistudio.google.com/docs/interactions-overview#data-storage-retention) kapatmak için `store: false` kullanır. Google’ın diğer kayıt ve saklama uygulamaları için [koşulları](https://aistudio.google.com/docs/terms) inceleyin.
5. **fal üzerinden Wan 2.6.** Bu bağlantı yalnızca metin ve ayarları kabul eder. Studio, Wan isteklerini 5, 10 veya 15 saniyeye yukarı yuvarlar. Yerel kurguda kesilen fazla süre ücretlendirilebilir. Studio varsayılan 720p veya seçtiğiniz 1080p kaynak çözünürlüğünü de fal’a iletir. Bu seçim ücreti etkileyebilir. 4K teslim için yerelde büyütme adımı yeni bir ücretli istek göndermez. Studio, fal’dan istek ve yanıt içeriğini işlem geçmişine eklememesini ve oluşturulan medya için bir saatlik saklama süresi uygulamasını ister. Video fal’ın içerik dağıtım ağından indirilir. Bu tercihler tüm sistem günlüklerini ve diğer işleme faaliyetlerini kapsamaz. [Saklama ayarlarını](https://docs.fal.ai/model-apis/model-endpoints/storage) ve [gizlilik politikasını](https://fal.ai/legal/privacy-policy) inceleyin.
6. **fal üzerinden Seedance 2.0.** Onaylanan metin, ayarlar ve seçili PNG dosyaları sağlayıcıya iletilir. Oyunculu film komutu özgün metni ve çekim talimatlarını birlikte gönderir. İlgisiz kişisel bilgileri çıkarın. Terminalde anahtar gizli girilebilir. `.motion` altında onay için özet ve son kullanma zamanı saklanır. Proje metni ve dosya adları özel çıktı klasörünüzde bulunabilir. [Sağlayıcı rehberini](../providers.md) inceleyin.
7. **Yerel çıktı.** Geçici alanlar `.motion/omni-*` ve `.motion/wan-*` altındadır. Başarılı her üretimde `exports/<üretim>/` içinde MP4 ve `report.json` kalır. Raporda üretim kimliği, model, yapay üretim işareti, teknik ölçümler ve istem, referans ve video için SHA-256 özetleri bulunur. Rapora açık istem metni, referans görselleri veya anahtar yazılmaz. Aynı veri özetlerden eşleştirilebilir. Sonuç videosu da tanınabilir kişi ve mekânları gösterebilir.
8. **Yerel birleştirme.** Doğrulanmış klipleri birleştirme adımı yeni bir çevrimiçi üretim başlatmaz. Geçici dosyalar `exports/.assembly-*` içinde işlenir. Yeni videonun raporunda klip kimlikleri, dosya özetleri ve kurgu ayarları bulunur. Önceki klipler ayrıca saklanır.

## Sahneler ve evren kayıtları

[Sahneler](../stories.tr.md) editörü evren oluştururken seçtiğiniz görselleri, video kliplerini ve notları yerel Studio sunucusuna iletir. `projects/worlds/` dosyaları tüm kaynakları içerir. Dışa aktarılan videoda duyulmayan sesler ve dosya üst verileri de kaynakta kalabilir. Bölüm sürümleri `projects/stories/` içinde, çıktı kopyaları `exports/` içinde saklanır. `.mfstory.json` yedeği bir bölümle birlikte evrenin kullanılmayan tüm kaynaklarını ve notlarını da içerir. Bu dosyayı herkese açık bir alana koymayın.

Bir evreni silmek ona bağlı bölümlerin tekrar üretilmesini engeller. Silmeden önce saklanması gereken sürümleri kontrol edin. Gerekiyorsa yerel kayıtları, eski sürümleri, çıktıları, tarayıcı indirmelerini ve yedekleri birlikte ele alın. Asistanın evren sorgusu medya dosyalarının baytlarını içermez. İsimler, notlar, katman metinleri ve yerel çıktı yolları istemciye gidebilir.

## CAD önizlemesi ve model paylaşımı

1. Studio'da `/cad` sayfası seçtiğiniz DXF dosyasını tarayıcıda okur. Önizleme ve GLB dosyası tarayıcıda oluşturulur. Bu işlemde kaynak DXF, Motion Foundry sunucusuna yüklenmez.
2. MP4 istediğinizde tarayıcı, model için merkeze taşınmış XY noktalarını, kat sayısını ve yükseklik ayarlarını yalnızca bilgisayarınızdaki yerel sunucuya gönderir. Dönüştürülmüş geometri `exports/<üretim>/model.mfplan.json` dosyasında saklanır. Bu dosyayı da proje verisi olarak koruyun.
3. Bir asistan üzerinden MCP ile model oluşturursanız konuşmaya veya araç çağrısına verdiğiniz kontur noktalarını istemci de görür. İstemci bunları uzak bir sağlayıcıya iletebilir. Paylaşma izniniz yoksa yerel tarayıcı akışını kullanın.

## Hangi durumlarda bilgisayarın dışına veri çıkabilir?

- **İndirme ve kurulum.** GitHub, npm ve seçilen bileşenlerin indirme sunucularıyla ağ bağlantısı kurulur. Node.js, tarayıcı, Blender, Remotion ve Video Shotcraft dosyaları kuruluma bağlı olarak indirilebilir. Sunucular IP adresi ve istenen dosya gibi bağlantı bilgilerini alabilir. [GitHub gizlilik bildirimi](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) ve [bileşen listesi](../notices.md) ilgili sağlayıcıları incelemenize yardımcı olur.
- **Sohbet ve asistanlar.** Bir sohbete yapıştırdığınız JSON veya yüklediğiniz çizim o sağlayıcıya gider. Yerel MCP bağlantısı üzerinden asistan profil hafızasını, son 20 üretimin yollarını, puanları, notları ve sıradaki bölümü okuyabilir. Profil veya puan yazabilir ve üretim başlatabilir. İstemci bu sonuçları uzak modele gönderebilir. Hesabınızın saklama, eğitim ve bölge ayarlarını kontrol edin. Parola, erişim anahtarı ve özel müşteri verilerini hafızaya yazmayın.
- **Kurulum seçimi.** Tam kurulum varsayılan olarak proje içi asistan bağlantı ayarlarını oluşturur. Bunlar yerel dosya yolları içerebilir. İlgili dosyalar `.codex/config.toml`, `.mcp.json` ve `.gemini/settings.json` olarak adlandırılır. Kurucu mevcut dosyaları korur. Bu adımı atlamak için bağımlılıkları kurduktan sonra `npm run setup -- --full --no-connect` kullanın. Bu seçenek daha önce kurulmuş bağlantıları kaldırmaz. [Asistan kılavuzu](../assistants.md) bağlantıları açıklar.
- **Paylaşım ve yedekleme.** Bulutla eşitlenen klasörler, Git gönderimleri, hata kayıtları ve ekran görüntüleri kopya oluşturabilir. Herkese açık bir hata bildirimine yalnızca sentetik örnek ve kişisel bilgilerden arındırılmış hata metni ekleyin.

## Bir projeyi nasıl temizlersiniz?

1. İlgili zamanlanmış işi durdurun, devam eden üretimin bitmesini bekleyin ve Studio'yu kapatın. Saklamaya yetkili ve yükümlü olduğunuz dosyaları ayırın.
2. İlgili profili ve kuyruk kaydını kaldırın. Eski üretim klasörleri ayrı kopyalar içerir. Kullanılmayan evren ve bölüm sürümlerini, video düzenleme çıktılarını ve geçici dosya kalıntılarını da gözden geçirin. İlgili klasörleri, CAD ara dosyalarını ve indirilmiş JSON kopyalarını ayrı ayrı kontrol edin. Geçmişin silinmesi seri üretiminde tekrar kontrolünü etkileyebilir.
3. Gerekiyorsa tarayıcıdaki bu adrese ait site verilerini temizleyin. Asistan kullanmayı bırakıyorsanız istemciden Motion Foundry bağlantısını devre dışı bırakın. Paylaşılan ayar dosyalarındaki diğer araçların kayıtlarını koruyun.
4. Çöp kutusu, eşitlenen cihazlar, yedekler ve dış hizmetlerdeki kopyaları ayrı yönetin. Yerel silme işlemi sağlayıcı kayıtlarını, sohbet geçmişini, Git geçmişini veya başka kişilerdeki kopyaları silmez.

Kişisel verinizle ilgili bir talebi, veriyi işleyen ilgili kuruluşun doğrulanmış özel kanalına yöneltin. Bu teknik açıklama belirli bir veri sorumlusunun resmî aydınlatma metni yerine geçmez. İşletmeci kimliği, veri işleme rolleri ve başvuru kanalı [ticari hazırlık listesinde](release.tr.md) açık konudur.

## Yerel oyuncu ve model araçları

Yerel kontrol, ComfyUI için aynı bilgisayarın 127.0.0.1 adresinde servis ve model bilgisini sorgular. Bu kontrole metin ve medya dahil edilmez. Yerel klip üretimini başlattığınızda istem yerel sunucuya iletilir. Sunucunun kayıtları ve PNG çıktıları kalabilir. Eklentiler ve ağ bağlantıları sizin denetiminizdedir. Yalnızca güvendiğiniz bir kurulum kullanın. `model-files` komutunun `--download` seçeneği ağırlıkları Hugging Face üzerinden indirir.

Yerel diyalog ve oyuncu denemelerinde ses, ağız hareketi ve doğrulama dosyaları çıktı klasöründe tutulur. Desteklenen Mac bilgisayarlarda oyuncu çıktıları Apple Vision ile örneklenir. Geçici görüntüler işlem sonunda kaldırılır. Ölçümler raporda kalır. İzinli sesleri ve görüntüleri kullanın. [Veri akışı ve sınırlar](../local-production.md).

## Ses, altyazı ve asistanlar

[İsteğe bağlı yerel konuşma](../speech.md) için yalnızca güvendiğiniz çalıştırılabilir dosyaları seçin. Whisper geçici bir ses kopyası, Piper ise geçici metin ve ses dosyaları kullanır. Studio ses önizlemesini tarayıcıya döndürür. Komut satırı ve MCP ses taslağını ve yapay üretim işaretini `.motion/finish-audio` altında tutar. Yeni çıktı oluşturduğunuzda konuşma veya altyazı bu dosyada da yer alabilir.

Kurulum hazır ses veya konuşma modeli içermez. Yalnızca izinli kayıtları kullanın. Üretilen WAV konuşmayı, SRT ve WebVTT ise altyazının açık metnini içerir. Dosyalar ve özetleri `exports` altında kalır. Tarayıcıdan indirdiğiniz kopyalar ayrıca İndirilenler klasöründe bulunabilir. Silmeden önce kullanmak istediğiniz kayıtları yedekleyin.

Asistan, o oturumda görülebilen araç adlarını planlama sırasında kullanabilir. Asistanın kendi sohbet geçmişi ve veri politikaları geçerlidir. Harici bir işlem için alıcı, içerik ve ücret onayını inceleyin. Antigravity seçilirse [kullanıcı düzeyindeki yapılandırma](../antigravity.md) aynı hesaptaki projelerde görünür.
