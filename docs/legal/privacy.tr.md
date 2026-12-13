# Motion Foundry verilerinizi nerede tutar?

**Herkese açık önizleme 0.5.0 · 13 Aralık 2026 · Teknik bilgilendirme**

Studio ve standart video üretimi bilgisayarınızda çalışır. Studio varsayılan olarak `127.0.0.1:4318` adresini kullanır. Bu adres doluysa başlatıcı boş bir yerel bağlantı noktası seçer. Terminalde yazan adresi kullanın. Bu sürümde proje oluşturmak için Motion Foundry hesabı açmanız gerekmez. Başka kullanıcılarla paylaşılan bir bilgisayarda ayrı işletim sistemi hesabı kullanın. Yerel sunucuyu bir tünel veya yönlendirmeyle internete açmayın.

**Yerel çalışmak için** fikrinizi klavyeyle yazın, “Sahne kur” veya “Video düzenle” seçin. Dikte, ücretli yapay zekâ üretimi ve harici asistanlar ayrı veri akışlarıdır. Aşağıdaki açıklamaları önce gözden geçirin.

**Müşteriye yalnızca video teslim edecekseniz** önce seçtiğiniz `movie.mp4`, `movie.webm` veya `movie.mov` dosyasını izleyin. Gerekiyorsa kontrol ettiğiniz `cover.jpg` dosyasını da ekleyin. Çıktı klasörünün tamamını göndermek, videoda görünmeyen marka notlarını ve kaynakları da paylaşabilir.

## Tek dosyalık Start sürümü

`Motion-Foundry.html` ve ZIP içindeki `START.html` aynı düzenleyicidir. Görsel seçme, başlık, komut, önizleme ve video kaydı tarayıcı içinde çalışır. Mikrofon kullanılmaz. İçerikler otomatik olarak kaydedilmez. **Projeyi kaydet** ile indirilen dosyada başlık ve görselin işlenmiş kopyası bulunur. İndirilen belgeler tarayıcınızın seçtiği klasöre yazılır. Bunları silmek için ilgili kopyaları ve varsa eşitlenen kopyaları kontrol edin. Yalnızca kendi çalışmanızı veya güvenilir kaynaklardan gelen projeleri açın. GitHub ve kılavuz bağlantılarına tıklamak dış sayfaları açar.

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

- **Planı göster** seçeneğine tıkladığınızda Studio, yazdığınız veya dikte ettiğiniz metni yerel sunucuya gönderir. Studio planı kurallarla çıkarır. Bu adım Google'a üretim isteği göndermez. Seçilen örnek evren yerelde oluşturulabilir. “Sahneyi aç” bir bölüm kaydeder. Tırnak içine aldığınız başlık veya başlık yoksa istemin ilk 70 karakterine kadarı bölüm adına girebilir. Metin katmanlarını ve yedekleri de kontrol edin.
- **Konuş** seçeneği onayınızla tarayıcının [konuşma tanıma özelliğini](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) başlatır. Tarayıcı mikrofon sesini tanıma için dış sunucuya gönderebilir. Bu, Gemini kapalıyken de mümkündür. Studio sonucu metin alanına ekler ve kendi ses kaydını oluşturmaz. Sistem diktesinin gizlilik ayarları ayrıdır. Hassas bilgileri klavyeyle girin.
- **Video düzenle** akışında düzenleme ayarları ve varsa başlık, sayfa geçişinde tarayıcı oturumunda `mf.filmPlan` altında tutulur. Editör okurken bu kaydı kaldırır. Dışa aktarmada, kestiğiniz bölüm kısa olsa bile seçili dosyanın tamamı yerel sunucuda `.motion/clip-*` içine geçici olarak kopyalanır. İşlem `.motion/finish-*` içinde hazırlanır. Kaynak dosyanız yerinde kalır. Video ve `report.json` dosyası `exports/` altında saklanır. Raporda ayarlar, başlık ve teknik kontroller yer alır. Biçim dönüşümü ayrı bir çıktı oluşturur. Normal işlem sonunda geçici kopyalar temizlenir. Beklenmedik kapanma sonrasında Studio duruyorken kalıntıları kontrol edin.

## İsteğe bağlı ücretli üretim

1. **Bağlantı.** Gemini Omni için yerel sunucunun `MOTION_GEMINI_KEY` ortam değişkeni kullanılır. Anahtarı isteme, proje dosyasına veya hata bildirimine yazmayın. Bu erişimi kapatmak için değişkeni kaldırıp Studio'yu yeniden başlatın.
2. **Gönderim.** Yapay zekâ planında metne çekim önerileri eklenir. Düzenlenebilir metnin tamamını ve işaretli küçük resimleri kontrol edin. Bir evren seçerseniz ilk altı görsel önceden işaretlenebilir. İçeriği aktarmaya yetkili olduğunuzu ve tek ücretli üretimi onaylayıp son soruyu kabul ederseniz yerel sunucu Google'a metni, seçilen en fazla altı PNG referansı (klipler için ilk kare), süre ve kadraj gibi ayarları gönderir. İstek API anahtarıyla doğrulanır. Referanssız çalışmak için “Referanssız” seçin. Bu akış kaynak kliplerin sesini veya tamamını göndermez.
3. **Saklama ve ücret.** Sunucu [etkileşim kaydını](https://aistudio.google.com/docs/interactions-overview#data-storage-retention) kapatmak için `store: false` kullanır. Google'ın diğer kayıt ve saklama uygulamaları için [hizmet koşullarını](https://aistudio.google.com/docs/terms) inceleyin. [Güncel ücreti](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) kontrol edin. Studio otomatik tekrar denemez. Bağlantı kopsa veya yerel doğrulama başarısız olsa bile işlem ücret doğurmuş olabilir. Yeniden göndermeden önce sağlayıcı hesabınızdaki kullanımı kontrol edin.
4. **Yerel çıktı.** Geçici alan `.motion/omni-*` içindedir. Başarılı üretimde `exports/<üretim>/` içinde MP4 ve `report.json` kalır. Raporda üretim kimliği, model, yapay üretim işareti, teknik ölçümler ve istem, referans ve video için SHA-256 özetleri bulunur. Rapora açık istem metni, referans görselleri veya anahtar yazılmaz. Aynı veri özetlerden eşleştirilebilir. Sonuç videosu da tanınabilir kişi ve mekânları gösterebilir.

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
