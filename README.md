![Motion Foundry · Solstice sahnesinde gün batımı, beton pavyon ve su yansımaları](docs/motion-foundry.jpg)

# Motion Foundry

**[Studio 1.9.0 sürümünü indir](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Motion-Foundry-v1.9.0.zip)**  ·  [Tek dosyayla dene](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Motion-Foundry.html)  ·  [Colab’da aç](https://colab.research.google.com/github/musakorler/motion-foundry/blob/v1.9.0/examples/cloud-video.ipynb)  ·  [MCP kurulumu](docs/sohbet.md)  ·  [English](docs/README.en.md)

**1.9 ile gelenler** · FFmpeg ve FFprobe 9.1, Blender 5.3.1 ve Wan 2.2 desteği. [Kurulum](docs/setup.md) · [Yerel modeller](docs/local-production.md) · [GPU defteri](docs/cloud.md) · [Ana dalın kaynak kodu](https://github.com/musakorler/motion-foundry/archive/refs/heads/main.zip)

Çekimlerinizi kurgulayın, 2B ve 3B sahneler oluşturun, kendi sesinizle anlatın. Motion Foundry bilgisayarınızda çalışır. Bir model veya bulut hesabı bağlamadan başlayabilirsiniz.

[Solstice örnek videosu · 8 sn](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Solstice.mp4) · **[1.9.0 sürüm notları](https://github.com/musakorler/motion-foundry/releases/tag/v1.9.0)**  ·  [İlk videonuz](docs/first.tr.md)  ·  [Altı örnek proje](docs/use-cases.tr.md)  ·  [Kılavuz](docs/handbook.tr.md)  ·  [Dosya özetleri](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/SHA256SUMS.txt)

**Studio ile deneyin** · [Türkçe istem örnekleri](docs/briefs.md) · [Çekim kaynaklarını karşılaştırın](docs/shot-options.md) · [Yerel ses ve altyazı taslakları](docs/speech.md) · [Cihazınızda hız testi](docs/benchmark.md)

[![Afterfall · Kemerler arasında hareket eden bir kürenin üç çekimli 3B animasyonu](docs/afterfall.jpg)](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Afterfall.mp4)

**Afterfall** · [4 saniyelik filmi izleyin](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Afterfall.mp4) · [Düzenlenebilir sahne](examples/afterfall.json) · [Kamera, ışık ve fizik ayarları](docs/cinematic.md#afterfall--kamera-malzeme-ve-hareket) · [Yetenekler ve sınırlar](docs/quality.md)

## Nereden başlamak istersiniz?

| Elinizde ne var? | Studio’da ne yapabilirsiniz? |
| --- | --- |
| **Bir fikir** | **Otomatik** alanına fikri, süreyi ve sınırlarınızı yazın. Planı gözden geçirin. [Yapay zekâ seçenekleri](docs/providers.md) |
| **Bir video** | [Kurgu listesine](docs/film.tr.md) kesitler ekleyin. Kadrajı seçip yatay, dikey ve kare sürümleri birlikte alın. |
| **Bir ses kaydı veya SRT** | [Ses ve altyazı](docs/finish.md) ekranında anlatımı yerleştirin, efektleri zamanlayın ve açılıp kapanabilen altyazılar ekleyin. |
| **Bir çizim ya da model** | [Kamerayı hareket ettirin](docs/camera.md), [ışık ve yüzeyleri karşılaştırın](docs/realism-scene.md) veya [DXF planını](docs/cad.tr.md) üç boyuta taşıyın. |
| **Bir karakter veya hikâye** | Karakterleri ve mekânı saklayıp [ikinci bölümü oluşturun](docs/stories.tr.md). [Oyunculu film akışını inceleyin](docs/performance.md). |

## İlk beş plan

> Motion Foundry ile yalnızca yerel çalış. “Şehir Uyanmadan” adlı 10 saniyelik kısa filmi beş eşit plana ayır. 0–2 s Boş iskele. 2–4 s İlk vapur. 4–6 s Açılan kepenk. 6–8 s Islak kaldırım. 8–10 s Gün doğumu.

Studio’da **Planı göster** ile çekim sürelerini inceleyin. İzinli MP4 dosyalarını çekimlere atayın ve yerelde birleştirin. Anlatım veya altyazı eklemek için **Çıktılar → Ses ve altyazı** yolunu izleyin.

| [Kamera ve gün ışığı](examples/camera.json) | [Blender’da kıyı pavyonu](docs/blender-pavilion.md) |
| --- | --- |
| ![Gün ışığının odadaki hareketini gösteren 3B tanıtım](docs/daylight-shot.jpg) | ![Cycles ile çizilen kemerler ve gün batımı](docs/pavilion-shot.jpg) |
| 2B çizimden 3B modele geçin. [Tanıtım kılavuzu](docs/promo.md) | Kamera, yüzeyler ve ışıklar düzenlenebilir. [Sahne ayarları](examples/pavilion-blend.json) |

## Kurulum

**Tarayıcı.** [Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Motion-Foundry.html) dosyasını indirip Chrome veya Safari’de açın. Başlığı ve kadrajı değiştirin. Kayıt sırasında sekmeyi önde tutun. Tarayıcı desteğine göre 3–15 saniyelik MP4 veya WebM alabilirsiniz.

**Tam Studio.** [ZIP’i](https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/Motion-Foundry-v1.9.0.zip) çıkarıp `SETUP.html` dosyasını açın. Windows’ta `Install.cmd -Base` kullanabilirsiniz. Node.js 22.19 veya üzeri ve npm kuruluysa kaynak klasöründe çalıştırın.

```sh
npm ci
npm run setup
npm start
```

[Mac ve Windows kurulumu](docs/setup.md) · [Donanım ve GPU](docs/production-options.md) · [Yerel modeller](docs/local-production.md) · [Studio görünümü](docs/welcome.png)

## GPU ve bağlı araçlar

**Bulut GPU** ekranında tek bir çekim için [Colab, Kaggle, Runpod veya Jupyter defteri](docs/cloud.md) hazırlayın. İstem ve ayarları denetleyin. Defteri seçtiğiniz ortamda çalıştırıp MP4’ü Studio’ya geri alın. GPU erişimi, ücretsiz kota, depolama ve ücretler hesaba bağlıdır.

[10 video projesi](docs/video-tools.md) için kurgu dosyaları ve notlar hazırlayabilirsiniz. HyperFrames Studio içinde çalışır. [OpenMontage aktarımını](docs/openmontage.md) ve diğer harici araçların destek düzeyini kılavuzda inceleyin.

<details>
<summary><strong>Codex, Claude Code ve Google Antigravity ile kurulum</strong></summary>

Node.js 22.19 veya üzeri, npm ve ilgili istemci gerekir. Yalnızca seçtiğiniz komutu çalıştırın. Kurulum bağımlılıkları indirir, bir test MP4’ü oluşturur ve kullanıcı profilinize bir beceri ve MCP sunucusu ekler. [Mevcut kurulumu güncelleme](docs/sohbet.md)

**Codex**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz codex
```

**Claude Code**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz claude
```

**[Google Antigravity CLI](docs/antigravity.md)**

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.9.0/mf.tgz agy
```

Yeni sohbette Codex için `$motion-foundry`, Claude Code ve Antigravity için `/motion-foundry` yazıp fikrinizi ekleyin. [MCP istemcileri](docs/assistants.md) · [Araç seçimi](docs/mcp-discovery.md) · [Onaylar](docs/tool-review.md)

</details>

## Kullanım ve katkı

Bu sürümde [yerel kullanım lisansı](LICENSE.md) geçerlidir. Kullandığınız materyallerin izinlerini, [bileşen koşullarını](docs/notices.md) ve [veri akışını](docs/legal/privacy.tr.md) kontrol edin.

[Geliştirme](docs/develop.md) · [Katkı](CONTRIBUTING.md) · [Erişilebilirlik](docs/accessibility.md) · [Güvenlik bildirimi](SECURITY.md)
