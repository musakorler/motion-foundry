# Motion Foundry

Motion Foundry, bilgisayarınızda çalışan bir **video düzenleme ve animasyon stüdyosudur**. Studio’da doğrudan çalışabilir veya fikrinizi Codex, Claude Code ya da Google Antigravity CLI sohbetinde tarif edebilirsiniz.

**[Tek dosyayla deneyin](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry.html)** · [Studio ZIP](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry-v1.6.2.zip) · [Türkçe kılavuz](docs/handbook.tr.md) · [English examples](docs/use-cases.md)

![Işık ve Form sahnesinde kıyıdaki kemerli yapının gölgesi suya düşüyor.](docs/pavilion.jpg)

## Motion Foundry ile neler yapabilirsiniz?

| Proje | İlk deneme |
| --- | --- |
| **Kurumsal tanıtım ve ürün videosu** | Ürün çekiminize başlık ekleyin. Bir parçanın nasıl çalıştığını [hareketli grafikle anlatın](docs/promo.md). |
| **Mimari animasyon** | Gün ışığının bir odada nasıl ilerlediğini [2B çizim ve 3B modelde karşılaştırın](docs/promo.md). |
| **Çizgi film ve eğitim serisi** | Kendi çizimlerinizi bir sahneye yerleştirin. [Aynı karakter ve mekânlarla ikinci bölümü oluşturun](docs/stories.tr.md). |
| **Kısa film ve belgesel** | Bir çekimin giriş ve çıkışını seçin, ortam sesini koruyun ve [dikey bir fragman hazırlayın](docs/film.tr.md). |

[Altı video fikri ve uygulama adımları](docs/use-cases.tr.md) · [Studio önizlemesi](docs/welcome.png) · [Hareketli grafik editörü](docs/studio.png)

## İlk videomu nasıl oluştururum?

**Tarayıcıda deneyin.** [Tek HTML dosyasını](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/Motion-Foundry.html) indirip bilgisayarınızda Chrome veya Safari ile açın. **Işık ve Form** sahnesinin başlığını değiştirin, süreyi 6 saniye seçin ve **Videoyu oluştur** düğmesine basın. Kaydı bitene kadar sekmeyi önde tutun. [İlk adımlar](docs/first.tr.md)

**Studio’da düzenleyin.** ZIP’i yerel bir klasöre çıkarıp `SETUP.html` dosyasını açın. Kurulumdan sonra kendi çekiminizi düzenleyebilir, [DXF planından bina kütlesi oluşturabilir](docs/cad.tr.md) veya [zaman kodlu metni altyazıya çevirebilirsiniz](docs/sound.md). [Mac ve Windows kurulumu](docs/setup.md)

## Sohbetten nasıl video üretirim?

Node.js 22.19 veya üzeri, npm ve seçtiğiniz istemci gerekir. Yalnızca kendi istemcinizin komutunu çalıştırın. Kurulum bağımlılıkları indirir, örnek bir MP4 üretir ve kullanıcı profilinize bir skill ile MCP sunucusu ekler. [Kurulumun değiştirdiği dosyalar](docs/sohbet.md) · [Paket özetleri](https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/SHA256SUMS.txt)

**Codex**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/mf.tgz codex
```

**Claude Code**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/mf.tgz claude
```

**[Google Antigravity CLI](docs/antigravity.md)**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.2/mf.tgz agy
```

Yeni sohbette Codex için `$motion-foundry`, Claude Code ve Antigravity için `/motion-foundry` yazın. Ardından fikrinizi ekleyin. Önerilen araçları inceleyip üretimi onaylayın.

> Pavilion sahnesinde sabah ışığı suya yansısın. Kamera yavaşça yaklaşsın. Başlık “Günün ilk ışığı”. 6 saniye, yatay, müzikli ve konuşmasız.

[Önceki kurulumu güncelleme](docs/sohbet.md) · [Diğer MCP istemcileri](docs/assistants.md) · [Araç seçimi ve onay](docs/tool-review.md)

OpenMontage kullanıyorsanız [kurgu planının zamanlamasını ayrı bir oturuma aktarmak](docs/openmontage.md) için önizlemeyi inceleyin. Aktarım otomatik yapılmaz.

## Sık sorulan sorular

### Yapay zekâ aboneliği gerekiyor mu?

Tarayıcıdaki örnekler ve yerel Studio için gerekmez. İlk Studio kurulumu internet kullanır. Sohbet istemcileri ve isteğe bağlı bulut modellerinin hesap, veri paylaşımı ve ücret koşulları ayrıdır. [Bağlantı izinleri](docs/mcp-discovery.md)

### Videoyu hangi formatlarda dışa aktarabilirim?

Tek dosyalık editör tarayıcı desteğine göre 3–15 saniyelik MP4 veya WebM kaydeder. Studio’nun [video düzenleyicisi](docs/film.tr.md) MP4, WebM ve kurgu için MOV ProRes sunar.

### Kendi ses kaydımı kullanabilir miyim?

Evet. [Karakterlere kendi kayıtlarınızı](docs/voice-cast.md) atayabilir veya çekiminizin sesini koruyabilirsiniz. [Ses ve altyazı kılavuzu](docs/sound.md) onayladığınız WAV kaydını filme eklemeyi ve ses düzeyini ölçmeyi anlatır. Uygulama kendiliğinden seslendirme eklemez.

### Oyunculu bir kısa film hazırlayabilir miyim?

Kendi çekimlerinizi kurgulayabilirsiniz. Paket, metinden fotogerçekçi oyuncu üreten bir video modeli içermez. [Oyunculu film kılavuzu](docs/performance.md) ile önce ihtiyaçları kontrol edin.

> Motion Foundry ile yalnızca yerel çalış. “Şehir Uyanmadan” adlı 10 saniyelik kısa filmi beş eşit plana ayır. 0–2 s Boş iskele. 2–4 s İlk vapur. 4–6 s Açılan kepenk. 6–8 s Islak kaldırım. 8–10 s Gün doğumu.

## Kullanım ve gizlilik

[Herkese açık önizleme 1.6.2](https://github.com/musakorler/motion-foundry/releases/tag/v1.6.2) yerel kullanım içindir. Müşteri işleri için [lisans kapsamını](LICENSE.md), [bileşen koşullarını](docs/notices.md) ve kullandığınız materyallerin haklarını kontrol edin.

[Gizlilik](docs/legal/privacy.tr.md) · [Erişilebilirlik](docs/accessibility.md) · [Güvenlik bildirimi](SECURITY.md) · [Katkı](CONTRIBUTING.md)

## Motion Foundry in English

Motion Foundry is a local video editor and animation studio for motion graphics, architectural visualization and short films. Edit footage in Studio or describe a scene in Codex, Claude Code or Google Antigravity CLI.

[Six video projects](docs/use-cases.md) · [First video](docs/first.md) · [User handbook](docs/handbook.md) · [Chat setup](docs/assistants.md) · [Development](docs/develop.md) · [Privacy and use](docs/legal/overview.md)
