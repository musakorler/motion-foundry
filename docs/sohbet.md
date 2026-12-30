# Motion Foundry’yi sohbetten kullanın

[Ses, efekt ve altyazı](finish.md) · [Bulut GPU çalışma defterleri](cloud.md) · [Komut ve MCP örnekleri](assistants.md#finish-a-movie)

[MCP seçimi ve iddia kontrolü · Live tool discovery and claim review](mcp-discovery.md)

[English](assistants.md) · [Sürüm dosyaları](https://github.com/musakorler/motion-foundry/releases/tag/v1.9.0) · [Gizlilik](legal/privacy.tr.md)

Kendi bilgisayarınızda oturum açtığınız **Codex** veya **Claude Code** içinde çalışın. Bu yöntem yerel komut çalıştırma ve kullanıcı düzeyinde araç ekleme izni gerektirir. ChatGPT’nin sıradan web sohbeti yerel Codex ayarlarınızı okumaz. İş hesabınızda araçları yöneticiniz sınırlayabilir.

[Cihaz ve bulut seçenekleri](production-options.md) için `production_options` aracını kullanın. Kurulu sunucunun sürümünü `list_profiles` ile kontrol edin.

## Windows

İlk kurulum için [Studio ZIP paketini](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Motion-Foundry-v1.9.0.zip) kalıcı bir klasöre çıkarın. Klasörde Dosya Gezgini adres çubuğuna `cmd` yazın ve Enter’a basın. Claude Code için `Install.cmd -Agent claude`, Codex için `Install.cmd -Agent codex` çalıştırın. Kurulumdan sonra klasörü taşımayın. Önceki npx kurulumunu güncellemek için aşağıdaki güncelleme adımlarını izleyin.

Windows x64’te uygun Node.js ve npm yoksa kurulum nodejs.org üzerinden yerel bir kopya indirir ve SHA-256 değerini doğrular. npx paket indirilmeden sertifika hatası verirse ZIP yolunu kullanabilirsiniz. Sorun devam ederse ağ yöneticinizden sertifika zincirini denetlemesini isteyin. TLS doğrulamasını açık tutun.

## Kaynak kopyasından kurulum

1.9.0 sürümü [yerel video](local-production.md) ve [GPU defterleri](cloud.md) için Wan 2.2 seçenekleri sunar. [Tanıtım](promo.md) akışını da kullanabilirsiniz. Yayımlanmış paketi kullanmak için aşağıdaki tek satırlık komutu seçin.

Paketi kendiniz hazırlamak için güvendiğiniz bir Git kopyasında `npm run pack:agent` ile son commit’i paketleyin. Aynı klasörde `npx --yes --package=file:./mf.tgz motion-foundry codex` komutunu çalıştırın. Claude Code için `codex` yerine `claude` yazın. Mevcut kurulum için [güncelleme adımlarını](#mevcut-kurulumu-güncelleme) izleyin. Kurulum, önceki kodun ve becerinin doğruluğunu kontrol eder. Yeni sohbette `plan_brief` aracının `promo` modunu sunduğunu doğrulayın.

## Bir defa kurun

[Node.js 26 LTS ve npm](https://nodejs.org/en/download) yüklü olmalı. Desteklenen en eski Node sürümü 22.19. Asistanınızın komut satırı aracı erişilebilir olmalı. İnternet bağlantısı ve gerektiğinde Chrome veya Chromium gerekir. Kurulum mevcut tarayıcıyı arar, bulamazsa uygun bir tarayıcı indirmeyi dener. Git veya Motion Foundry hesabı gerekmez.

Kullandığınız aracın altındaki **tek satırı** sohbete yapıştırın. İsterseniz `npx` ile başlayan kısmı doğrudan Terminal’de çalıştırabilirsiniz. Yalnızca kaynağını doğruladığınız paketleri kurun. `--yes` npm’in kurulum sorusunu onaylar. Asistan ayrıca izin isteyebilir.

### Codex

```text
Şu komutu çalıştırıp Motion Foundry’yi Codex kullanıcıma kur. Oluşan MP4 dosyasını göster. npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz codex
```

### Claude Code

```text
Şu komutu çalıştırıp Motion Foundry’yi Claude Code kullanıcıma kur. Oluşan MP4 dosyasını göster. npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz claude
```

Bu sürümün kaynak kodu GitHub paketinden kalıcı klasöre kopyalanır. Temel kurulum Three.js, HyperFrames, FFmpeg ve FFprobe içerir. Yerel testler yapılır ve MCP üzerinden üç saniyelik bir Kepler videosu üretilir. Kurulum, seçtiğiniz asistana bir kişisel beceri ve yerel araç kaydı ekler. Ücretli üretim veya yayın başlatmaz. Başka bir bilgisayarda ayrıca kurmalısınız.

Git ile indirdiğiniz mevcut bir kopyayı kullanmak için o klasörde `npm run agent -- codex` veya `npm run agent -- claude` çalıştırın. Kurulduktan sonra klasörü taşımayın. İsteğe bağlı Blender, Remotion ve Video Shotcraft için [tam kurulum koşullarını](setup.md) inceleyin. Seçtiğiniz komutun sonuna `--full` eklenebilir.

### Yerel film üretimi

[Çekim kontrolü ve yerel model kılavuzunu açın](local-production.md). Kurulu asistan, metni çekimlere ayırır ve eksikleri listeler. Hazır GLB karaktere hareket verebilir, onaylı Türkçe kayıtla ağız şekillerini eşleyebilir ve desteklenen Mac modellerinde görüntüyü inceleyebilirsiniz. Her kareyi insan gözüyle kontrol edin. Yerel video modeli ayrıca kurulur. Bu sekiz yeni araç tek dosyalık tarayıcı sürümünde bulunmaz.

[Otomatik motor seçimi ve oyunculu film rehberi](performance.md)

### Mevcut kurulumu güncelleme

Yükleyici **0.7.0**, **0.8.0**, **1.0.0**, **1.1.0**, **1.2.0**, **1.2.1**, **1.3.0** paketlerini ve `8e181fa` kaynak kodundan hazırlanan **1.2.0-dev.1** paketini tanır.

Devam eden üretimleri bitirin. Kişisel dosyalarınızı yedekleyin. Aynı Node kurulumunu ve klasörleri kullanarak yukarıdaki kurulum komutunuzun sonuna `--upgrade` ekleyin. Kod ve beceri değiştirilmediyse yükleyici yeni sürümü ayrı bir klasörde hazırlar. Önceki kodu komşu bir yedek klasörüne taşır. Projeler ve çıktılar yerinde kalır. Her iki asistanı kullanıyorsanız her biri için komutu bir kez çalıştırın. Sonra yeni sohbet açın.

[Özgün 3B film, dünya kilidi ve çekim düzeltme](cinematic.md) · [Yerel proje ve GLB arşivi](production-archive.md)

## İlk işinizi isteyin

Fikrinizi kendi cümlelerinizle anlatın. Araç seçmeniz gerekmez. Asistan [araç planını](tool-review.md) gösterir ve üretimden önce yanıtınızı bekler. Eksik bir bileşen varsa indirme ve kurulum için ayrıca izin ister. Buluta aktarım ve ücretli işlemler ayrı onay gerektirir.

Kurulum çıktısında **MP4** yolunu, **Skill** ve **MCP** satırlarını kontrol edin. Araçlar görünmezse yeni sohbet açın veya uygulamayı yeniden başlatın. Aynı konuşmada devam etmek için “Kurulumun yazdırdığı yerel CLI yoluyla ilerle” diyebilirsiniz.

| İstek | Sohbete yazabileceğiniz örnek |
| --- | --- |
| Kısa animasyon | Motion Foundry ile Mira sağa ilerlerken kamerayı yaklaştır. 6 saniye, dikey, 24 fps. “İlk Sinyal” başlıklı MP4’ü üret ve dosyayı göster. |
| Seri | Bir önceki videonun evrenini, karakter dosyalarını ve bölüm sürümünü kullan. Yeni bölümde Piko yükselsin. Önce değişen noktaları listele. |
| Senaryo | 30 saniyelik 6 çekim planla. Her çekim için kamera, ışık, ses, görsel efekt ve devamlılık notu yaz. Üretim başlatma. |
| Ses ve altyazı | [Yerel konuşma araçları](speech.md) hazırsa son MP4’teki Türkçe konuşmayı yazıya dök. Zamanları ve metni onaylamam için göster. |
| Montaj | Son iki doğrulanmış MP4’ü sırayla listele. Her birinin ilk 4 saniyesini al. 16:9, 1080p, 24 fps olarak yerelde birleştir ve sonucu doğrula. |
| Aynı çekimden iki kesit | Son doğrulanmış MP4’ten önce 8,25–10,25 saniyeyi, sonra 1–4 saniyeyi al. Kaynak sesini koru. 16:9, 1080p, 24 fps olarak birleştir. |

`assemble_clips` ve `node src/cli.js assemble clips.json` aynı çıktı kimliğini birden fazla kez kabul eder. Her kesitte `start` görüntü ve sesin kaynaktaki başlangıç saniyesidir. Yazılmazsa sıfırdan başlanır. Başlangıç dosyanın sonundan önce olmalıdır. `duration` kesitin saniye cinsinden süresidir ve tam kare sayısına karşılık gelmelidir. Kaynak bir kareden fazla eksikse daha uzun bir kayıt seçin veya kesiti kısaltın. Son kareyi bilerek dondurmak istiyorsanız yalnızca ilgili kesite `"holdLastFrame": true` ekleyin. Eksik sesin yerine sessizlik eklenir.

Her kaynak MP4 en fazla 20 dakika ve 512 MiB olabilir. Doğrudan montajda 1–40 kesiti, kesit başına 1–15 saniye ve toplamda en fazla 10 dakika olacak şekilde birleştirin. Yapay zekâ çekim planı en fazla 120 saniye sürer. [Örnek JSON dosyasında](assistants.md#cut-multiple-excerpts-from-one-export) iki yere de doğrulanmış MP4 kimliğini yazın.

Kişisel beceriyi doğrudan çağırmak için Codex’te `$motion-foundry`, Claude Code’da `/motion-foundry` kullanabilirsiniz. Asistanın araç çıktıları ve sohbet, kullandığınız hizmetin koşullarına tabidir.

Yerel üretim hazır çizimleri, onaylı evrenleri, hareketli grafikleri ve mevcut görüntüleri kullanır. Yeni bir karakter veya yeni bir çekim için ayrıca kaynak ya da tasarım gerekebilir. [Bulut video üretimi](providers.md) bu sohbet bağlantısının dışındadır. ChatGPT veya Claude üyeliği, üçüncü taraf video API’si için otomatik bakiye sağlamaz. Sohbete API anahtarı yapıştırmayın.

## Dosyalar ve izinler

| Sistem | GitHub komutunun kurulum dizini |
| --- | --- |
| macOS | `~/Library/Application Support/motion-foundry` |
| Windows | `%LOCALAPPDATA%\motion-foundry` |
| Linux | `$XDG_DATA_HOME/motion-foundry` veya `~/.local/share/motion-foundry` |

Mac’te Finder’ın **Git** menüsünde **Klasöre Git** seçeneğini kullanabilirsiniz. İsterseniz sohbete “Motion Foundry’nin son MP4 dosyasının bulunduğu klasörü aç” yazın. Çıktılar `exports/`, kişisel işler `projects/` altındadır. İki asistana da kurarsanız aynı işletim sistemi kullanıcısı altında bu dosyaları paylaşırlar. Projeleri birbirinden ayırmak için [proje düzeyinde kayıt](assistants.md#local-tools) kullanın.

## Sorun giderme ve kaldırma

- `npx` bulunamıyorsa Node.js ile npm’i kurun, ardından asistanı yeniden açın.
- Kurulumu kontrol etmek için `codex mcp get motion-foundry` veya `claude mcp get motion-foundry` çalıştırın. Sohbette “Motion Foundry profillerini listele” diyerek gerçek bir araç çağrısını da doğrulayın.
- “60 saniye yerine 30 saniye” gibi düzeltmeleri doğrudan yazabilirsiniz. Zaman kodlu bir senaryoda “Kısıtlar” başlığı altına “Logo görünmesin” ya da “2. sahnede kamera sabit” gibi kısa notlar ekleyin. Üretimden önce her klibin metnini kontrol edin. Özel bilgileri isteme yazmayın.
- Dışa aktarma yarıda kesilirse Studio’da çıktıları açın. Önceki işlemin kapandığı doğrulanabilirse kilidi onayınızla arşivleyebilirsiniz. Bu işlem otomatik olarak yeniden üretim başlatmaz.
- Yarım kalan kurulumda aynı komutu yeniden çalıştırın. Bir kilit uyarısı varsa önce ilgili kurulumun hâlâ çalışıp çalışmadığını kontrol edin. Yalnızca durmuş bir işlemin bildirdiği kilit dosyasını kaldırın.
- Aynı adlı özel bir beceri veya başka bir sunucu kaydı varsa yükleyici onu değiştirmez. Eski konumu ve kişisel değişikliklerinizi yedekleyip çakışmayı giderin. Farklı sürümün kaynak dosyaları üzerine otomatik yazılmaz.
- Kaldırma için önce bağlantıyı kontrol edin. Yalnızca bu kurulumun kaydını `codex mcp remove motion-foundry` veya `claude mcp remove --scope user motion-foundry` ile kaldırın. Kendi beceri klasörünüzdeki ilgili `motion-foundry` alt klasörünü kaldırın. Varsayılan yollar `~/.agents/skills/motion-foundry` ve `~/.claude/skills/motion-foundry` şeklindedir. Özel Claude ayarlarında `CLAUDE_CONFIG_DIR` kullanılır. Diğer asistanın hâlâ kullandığı kurulumu koruyun. Projeler ve çıktılar kendiliğinden silinmez.

[Codex MCP](https://developers.openai.com/codex/mcp/) · [Codex becerileri](https://developers.openai.com/codex/skills/) · [Claude Code MCP](https://code.claude.com/docs/en/mcp) · [Claude Code becerileri](https://code.claude.com/docs/en/skills)
