![Motion Foundry · Kıyıda kemerli bir yapının üzerinden geçen sabah ışığı](docs/pavilion.jpg)

# Motion Foundry

Kendi bilgisayarınızda kısa film, animasyon ve hareketli grafik üretin. Fikrinizi sohbete yazın veya Studio’da bir sahne açın. Motion Foundry hangi araçlara ihtiyaç duyduğunu ve neyi paylaşacağını gösterir. Üretim kararını siz verirsiniz.

**[İlk sahneyi açın](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry.html)** · [Studio ZIP](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry-v1.6.0.zip) · [Sürüm ve doğrulama](https://github.com/musakorler/motion-foundry/releases/tag/v1.6.0) · [English guide](docs/first.md)

## Nerede çalışmak istiyorsunuz?

| Başlangıç | Nasıl kullanılır? |
| --- | --- |
| **Hemen denemek istiyorum** | Tek HTML dosyasını indirip Chrome veya Safari’de açın. **Işık ve Form** sahnesini oynatın, başlığı değiştirin ve 3–15 saniyelik videoyu kaydedin. Hesap gerekmez. [İlk adımlar](docs/first.tr.md) |
| **Sohbette üretmek istiyorum** | [Codex veya Claude Code](docs/sohbet.md), [Antigravity CLI](docs/antigravity.md) ya da [diğer MCP istemcileri](docs/assistants.md) ile çalışın. Planı inceleyin, kullanacağınız araçları onaylayın. |
| **Kurgu yapmak istiyorum** | ZIP’i yerel bir klasöre çıkarıp `SETUP.html` dosyasını açın. Tam Studio ile video düzenleyin, sahne kurun ve ses ekleyin. [Mac ve Windows kurulumu](docs/setup.md) |

### Sohbete tek komutla kurulum

Bilgisayarınızda Node.js 22.19 veya üzeri, npm ve seçtiğiniz istemci bulunmalı. Komut kaynak paketini indirir, bağımlılıkları kurar, bir test videosu oluşturur ve seçilen kullanıcı profiline skill ile MCP sunucusu ekler. Önce [değişecek dosyaları](docs/sohbet.md) ve [paket özetlerini](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/SHA256SUMS.txt) inceleyin.

**Codex**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/mf.tgz codex
```

**Claude Code**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/mf.tgz claude
```

**Google Antigravity CLI** · [İsteğe bağlı kurulum](docs/antigravity.md)

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/mf.tgz agy
```

Önceki kurulumunuzu yükseltmek için açık üretim işlemlerini sonlandırın. Değiştirilmemiş GitHub paketiyle kurduysanız komutun sonuna `--upgrade` ekleyin. Kurulumdan sonra yeni bir sohbette Codex için `$motion-foundry`, Claude Code ve Antigravity için `/motion-foundry` kullanın.

> Pavilion sahnesinde sabah ışığı suya yansısın. Başlık “Günün ilk ışığı”. Altı saniye, yatay. Türkçe kadın sesini önce dinlemek istiyorum.

## Sesleri dinleyin

Dört sentetik ses kurgu ve zamanlama denemeleri için hazır. Ses kayıtları aşağıda, okunan cümleler [ses kılavuzunda](docs/ready-voices.md). Kendi metninizi Studio’da **Ses kütüphanesi** ile çevrimdışı okutabilir, WAV olarak indirebilir ve bir MP4’e ekleyebilirsiniz.

| Dil | Kadın | Erkek |
| --- | --- | --- |
| Türkçe | [Dinle · WAV](examples/voices/tr-female.wav) | [Dinle · WAV](examples/voices/tr-male.wav) |
| English | [Listen · WAV](examples/voices/en-female.wav) | [Listen · WAV](examples/voices/en-male.wav) |

[Ses miksajı ve altyazı](docs/sound.md) · [Profesyonel kayıt ve karakter sesleri](docs/voice-cast.md) · [Dudak senkronu](docs/lip-sync.md)

## Bir sahneden filme

[Studio önizlemesi](docs/welcome.png) · [Hareketli grafik editörü](docs/studio.png) · [Tek dosyalık editör](docs/start.png) · [Ses ekranı](docs/voices.png)

- **Sahne kurun.** [Dizi ve karakter devamlılığı](docs/stories.tr.md) ile çizimleri ve mekânları sürümler arasında koruyun. [Kamera ve ışık rehberini](docs/cinema.tr.md) kullanın.
- **Hareket tasarlayın.** [HyperFrames, GSAP ve Three.js](docs/promo.md) ya da [CAD verileri](docs/cad.tr.md) ile çalışın. Mimari örnekler temsili görselleştirmelerdir.
- **Düzenleyin.** [Film editöründe](docs/film.tr.md) bir klibi kesip ses ve kadrajı değiştirin. Çıktı seçenekleri iş akışına göre MP4, WebM veya MOV’dur. Tarayıcıda kayıt gerçek zamanlıdır. Kesin kare sayısı için tam Studio’yu kullanın.
- **Çekimi planlayın.** [Oyunculu sahneler](docs/performance.md) ayrı model, donanım veya izinli kaynak çekim gerektirebilir. Aşağıdaki istekle üretimden önce eksikleri görün.

> Motion Foundry ile yalnızca yerel çalış. 10 saniyelik filmimi beş eşit plana ayır. Aynı karakterleri kullan. Önce oyuncuların, sesin, ağız hareketlerinin ve bilgisayarımın her plana yetip yetmediğini göster. Eksikleri bildir. Model indirme.

## Erişim ve güven

[Herkese açık önizleme 1.6.0](https://github.com/musakorler/motion-foundry/releases/tag/v1.6.0) yerel kullanım içindir. Bulut kredisi, model hesabı veya hizmet aboneliği içermez. Kurulum internet kullanır. Yerel ses sentezi ve sahne çizimi kurulumdan sonra çevrimdışı çalışır. Dikte ve harici asistanların kendi veri koşulları geçerlidir.

[İzinler ve MCP seçimi](docs/mcp-discovery.md) · [Gizlilik](docs/legal/privacy.tr.md) · [Erişilebilirlik](docs/accessibility.md) · [Güvenlik bildirimi](SECURITY.md) · [Lisans](LICENSE.md) · [Bileşenler](docs/notices.md) · [Katkı](CONTRIBUTING.md)

## English

Motion Foundry is a local video studio for animation, editing and motion graphics. [Try the single-file editor](https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/Motion-Foundry.html), [install Studio](docs/setup.md) or choose a command above for your assistant. The four guide voices are synthetic. Review pronunciation and timing before publishing.

[User handbook](docs/handbook.md) · [Chat setup](docs/assistants.md) · [Voice and caption workflows](docs/sound.md) · [Development](docs/develop.md) · [Privacy and use](docs/legal/overview.md)
