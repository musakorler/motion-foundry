# Motion Foundry

## 1.5.0 · Fikrinizi anlatın, araç seçimini ve iddiaları inceleyin

Sohbet asistanı oturumda görünen MCP araçlarını inceler. Önerdiği her dış işlem için alıcıyı, veriyi ve varsa ücreti gösterir. Onay vermeden işlem başlamaz. Kanıt gerektiren çevre ve performans iddiaları işaretlenirse üretim durur. [MCP seçimi ve iddia kontrolü](docs/mcp-discovery.md)

The assistant checks live, host-visible tools for your brief. Review each connector action, data transfer and cost before proceeding. Flagged copy needs a fresh review. [Host integration and limitations](docs/mcp-discovery.md#host-integration)

> $motion-foundry Bir mimari eskiz ofis binasına dönüşsün. Güneşin içeri girmesini ve rüzgârın cepheyi dolaşmasını göster.

Sohbette veya Studio’da **Otomatik** seçeneğiyle başlayın. Önerilen araçların ne yapacağını ve bilgisayarınızda hangilerinin hazır olduğunu inceleyin. Üretim için onay verin. Eksik bileşenlerin indirilmesi, dışarıya veri aktarımı ve ücretli işlemler için ayrı izin gerekir. [Onay adımları ve örnekler](docs/tool-review.md)

**Gün ışığını ve rüzgârı 2B ve 3B karşılaştırın.** Studio veya sohbet asistanıyla [örnek projeyi](examples/architecture.json) açın. Ofis kesitinde gölgelerin, kule çevresinde hava akışının nasıl değiştiğini izleyin. Three.js, GSAP ve HyperFrames bilgisayarınızda çalışır. Bu sahneler temsili anlatım içindir.

Tek dosyalı editörde 3–15 arasında tam saniye seçin. Geçersiz süre önceki ayarlarınızı korur. Studio, üretimden önce seçilen MP4 kaynaklarını denetler. 121 saniyeyi aşan kaynakları önce Film’de kırpın.

[Windows’ta ZIP ile kurulum](docs/sohbet.md#windows) · [Windows setup and troubleshooting](docs/setup.md#windows) · [Otomatik testler](https://github.com/musakorler/motion-foundry/actions/workflows/windows-ffmpeg.yml)

**[Kare hassasiyetinde kurgu](docs/local-production.md)** · Örneğin 5 saniyelik bir filmde 1,25, 2,75 ve 4,00 saniyede kesme yapabilirsiniz. 24 fps seçtiğinizde dört çekim sırasıyla 30, 36, 30 ve 24 kare sürer. Asistan konuşma ve dudak senkronu gereksinimlerini çekim bazında gösterir. Fotogerçekçi oyunculuk için uygun model veya kullanım izniniz olan video gerekir.

[Frame-accurate editing](docs/local-production.md) supports fractional shot boundaries and checks dialogue per shot. Review the frame ranges and any rounding warnings before generating clips.

### HyperFrames ile tanıtım

Studio’daki [Tanıtım](docs/promo.md) sekmesi konuyu, sahne metinlerini, ekran oranını ve süreyi kullanarak bir kurgu önerir. Önizlemede çizimleri, hareket hızını ve renkleri düzenleyebilirsiniz. Bir grafik için değerleri belirtin. Gerçek bir konum veya ürün görüntüsü gerekiyorsa izinli yerel MP4'ü seçin.

Gün ışığı ve rüzgâr için **Mimari sahne** alanında Otomatik, 2B veya 3B seçin. [Dört sahnelik karşılaştırmayı](examples/architecture.json) Studio’da **Kayıtlı projeyi aç** ile deneyebilirsiniz. 3B önizleme WebGL 2 gerektirir. Çizimler temsilidir.

Kurulu kaynak kopyasında `npm start -- --promo` komutuyla Studio’yu açın. Sohbetten kullanmak için aşağıdaki kurulum komutunu seçin. [Kurulum ve güncelleme kılavuzu](docs/sohbet.md)

[English · HyperFrames promos](docs/promo.md#extending-the-local-workflow) · [Install or upgrade](docs/assistants.md)

## Codex ve Claude Code ile sohbetten video üret

Kendi bilgisayarında **Codex** veya **Claude Code** aç. Aşağıdaki satırlardan yalnızca kullandığın asistana ait olanı **sohbete** yapıştır. Asistanın komut çalıştırabilmesi ve [Node.js 24 LTS ile npm](https://nodejs.org/en/download) gerekir. İzin istenirse yükleyeceğin paketi ve kapsamı incele.

**Codex**
```text
Şu komutu çalıştırıp Motion Foundry’yi Codex kullanıcıma kur. Oluşan MP4 dosyasını göster. npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/mf.tgz codex
```

**Claude Code**
```text
Şu komutu çalıştırıp Motion Foundry’yi Claude Code kullanıcıma kur. Oluşan MP4 dosyasını göster. npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/mf.tgz claude
```

**0.7.0, 0.8.0, 1.0.0, 1.1.0, 1.2.0, 1.2.1, 1.3.0 veya 1.2.0-dev.1 kullanıyorsan** üretimleri durdur, projelerini yedekle ve yukarıdaki komutun sonuna `--upgrade` ekle. [Güncelleme ayrıntıları](docs/sohbet.md)

**Oyunculu film üretimi** · [Otomatik, yerel ve bulut üretimi](docs/performance.md) · [Ayrı Türkçe sesler](docs/voice-cast.md) · [Dudak senkronu](docs/lip-sync.md)

> Motion Foundry ile metnimi ve görsellerimi kullanarak çekim planını oluştur. Bilgisayarımı kontrol et. Yerel üretim uygunsa orada çalış. Bulut gerekiyorsa önce dosyaları ve ücretli işlem sayısını göster. Ben onaylamadan gönderme.

Otomatik mod, yerel kaynakları denetler. Bulut üretimi için her kullanıcı kendi sağlayıcı hesabını kullanır. Model dosyaları ve bulut kredileri pakete dahil değildir.

**Yerel üretim** · [Çekim kontrolü ve yerel video modelleri](docs/local-production.md) · [3B oyuncu](docs/actors.md) · [Türkçe ses](docs/dialogue.md) · [Kare inceleme](docs/vision.md)

> Motion Foundry ile yalnızca yerel çalış. 10 saniyelik filmimi beş eşit plana ayır. Aynı karakterleri kullan. Önce oyuncuların, sesin, ağız hareketlerinin ve bilgisayarımın her plana yetip yetmediğini göster. Eksikleri bildir. Model indirme.

Sohbet kurulumu model ağırlıkları içermez. Uyumlu GLB karakterlerinin hareketlerini yönetebilir ve Türkçe bir deneme sesiyle ağız şekillerini eşleyebilirsiniz. Fotoğraftan gerçek insan performansı veya kusursuz senkron vaat etmiyoruz. Kaynak klasöründe, yüklü bir Türkçe sesle `npm run demo:actor` komutunu deneyin.

**3B üretim** · [Kamera, ışık, hareket, ses ve tek çekim düzeltme](docs/cinematic.md) · [Karakter ve proje arşivi](docs/production-archive.md)

> Motion Foundry ile Tidal Clock örneğinden 6 saniyelik sesli 3B önizleme üret. Üç çekimi kontrol et. İkinci çekime 55 mm lens uygula, yalnız o çekimi yenile ve ilk sesi koruyarak ayrı bir MP4 oluştur.

Sonra kendi dilinde bir istek yaz.

> Motion Foundry ile Mira sağa ilerlerken kamera yavaşça yaklaşsın. Başlık “İlk Sinyal”. 6 saniye, 9:16, 24 fps. MP4 üret ve dosyayı göster.

Kurulum bir **kişisel beceri** ve bir **yerel MCP sunucusu** ekler. Seçilen asistan farklı projelerden bu bilgisayardaki aynı arşive erişebilir. İlk çalıştırma üç saniyelik örnek video oluşturur. Hesabın diğer cihazlarına kendiliğinden kurulmaz. Gerektiğinde yeni sohbet aç veya asistanı yeniden başlat. Kurulumun yazdırdığı CLI aynı oturumda kullanılabilir.

**Film production** · [Automatic routing and reference projects](docs/performance.md#performance-projects) · [Turkish voice casts](docs/voice-cast.md) · [Local lip sync](docs/lip-sync.md) · [Local preflight, routing and optional ComfyUI](docs/local-production.md#local-production) · [Digital actors](docs/actors.md) · [Guide speech](docs/dialogue.md) · [Frame review](docs/vision.md)

The assistant install does not bundle model weights. Use an authorized rig and review the acting and estimated mouth movements in a short test. An installed Turkish voice and `npm run demo:actor` produce a four-second animated character demo in a source checkout.

**3D workflows** · [Author original 3D scenes and repair a shot](docs/cinematic.md#local-3d-production) · [Archive and reuse GLB models](docs/production-archive.md) · [Upgrade an existing installation](docs/assistants.md#upgrade-an-existing-installation)

**English** · In local Codex or Claude Code, ask the assistant to run the corresponding `npx` command below. It installs the selected user's skill and local MCP tools, checks them and renders a three-second sample. Your assistant may request permission. [Read the installation, recovery and removal guide](docs/assistants.md) · [Türkçe kurulum ve kaldırma](docs/sohbet.md).

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/mf.tgz codex
```
```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/mf.tgz claude
```

## Tarayıcı seçenekleri · Browser editors

**[Kurulumsuz dene · Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/Motion-Foundry.html)**　·　[Türkçe ilk adımlar](docs/first.tr.md)　·　[English guide](docs/first.md)　·　[Full Studio ZIP](https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/Motion-Foundry-v1.5.0.zip)

**İlk videon için** yukarıdaki HTML dosyasını indir ve bilgisayarında güncel Chrome veya Safari ile aç. **Başlık** alanını değiştir, **Videoyu oluştur** düğmesine bas, sekmeyi açık tut ve **Videoyu indir** ile kaydet. ZIP indirdiysen aynı araç **START.html** içinde. Mac’te `.command` dosyası açman veya güvenlik ayarlarını değiştirmen gerekmiyor.

**Try the editor in one file.** [Download Motion-Foundry.html](https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/Motion-Foundry.html), open it in your desktop browser and choose **EN**. Edit the title, play a scene or add a photo. Choose **Create video**, keep the tab visible and select **Download video**. No installation, server, sign-in or cloud key required.

**Çok sahneli film planla** ile 32.000 karaktere ve 120 saniyeye kadar bir senaryo gir. [Altı sahnelik örneği dene](docs/first.tr.md). **Planı indir** ile kaydet ve tam Studio’da **Yapay zekâ → Kaydedilmiş planı aç** ile istemleri gözden geçir. Klipleri bulutta üretmek veya kendi MP4 çıktılarını birleştirmek için tam Studio’yu kullan. [Model, veri ve ücret bilgileri](docs/providers.md).

![Motion Foundry Start with a live preview of Kepler](docs/start.png)

| | Start · tek dosya | Studio · yerel kurulum |
| --- | --- | --- |
| İlk adım / Start | [HTML dosyasını indir](https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/Motion-Foundry.html) | [ZIP’i indir](https://github.com/musakorler/motion-foundry/releases/download/v1.5.0/Motion-Foundry-v1.5.0.zip) → **SETUP.html** |
| İçerik / Media | Kepler, PNG, JPEG, WebP | Custom casts, timelines, footage, CAD, Three.js, HyperFrames |
| Plan / Storyboard | 3–120 s · 32,000 characters · JSON | Editable shots, timing, continuity and assembly |
| Çıktı / Export | 3–15 s · MP4 or WebM depending on browser | MP4, WebM and ProRes MOV |
| Devam et / Continue | **Projeyi kaydet** → **Proje aç** | **Sahneler → Aç** · **Stories → Open** |

Choose **Plan a multi-shot film → Save plan** to keep a timed brief and edited prompts. In Studio choose **Generate with AI → Open saved plan**. Review each imported shot and select local clips or references again. Keep this JSON private if the brief is confidential.

Start records in real time. Frame rate and duration may vary with browser performance. Save the project **before closing the tab**. Its `.mfstory.json` file embeds your image. Open it in Studio for frame-by-frame rendering. Studio edits and custom worlds stay in Studio.

## Install Studio · Tam stüdyo

Extract the ZIP to a local folder. Open **SETUP.html** for instructions. Install [Node.js 24 LTS with npm](https://nodejs.org/en/download), open Terminal in that folder and run the same command on Mac, Windows or Linux.

```sh
node scripts/launch.mjs
```

The first run downloads local dependencies and checks the installation. Run the command again to reopen Studio. Use the URL printed in Terminal if the browser does not open. For the optional advanced toolkit, review [component terms](docs/notices.md) and run `node scripts/launch.mjs --full`. Assistant setup is separate.

[Full setup and troubleshooting](docs/setup.md) · [Connect an assistant](docs/assistants.md) · [Series automation](docs/series.md) · [Engine notes](docs/advanced.md) · [Terms](docs/legal/overview.md)

![Full Motion Foundry Studio welcome page in Turkish](docs/welcome.png)

## Working in Studio

- **Direct a scene** with a Turkish or English brief. Select a world or a saved cut, preview the plan, then adjust the layers. The parser applies supported edits to existing artwork. Reuse the same world version across prompts. Dictation is optional and your browser may process speech online.
- **Edit a video** with your own footage. [Trim, reframe, adjust speed, grade, mix audio and add a title](docs/film.md). Download MP4, WebM or ProRes MOV. **Exports** also converts prior renders and keeps the original.
- **Try a documentary** with the included [Yellowstone footage](examples/winter/README.md) from NPS / Neal Herbert. [Watch the 15-second example](https://github.com/musakorler/motion-foundry/releases/download/v0.4.0/Motion-Foundry-Yellowstone.mp4). Check the [field guide](docs/cinema.md) for dated camera, interview, sound, ethics and delivery notes.
- **Generate with AI → Preview plan** builds a local shot list with camera, light, sound, effects and cut cues. Choose existing MP4 exports or opt into a paid batch on [Gemini Omni, Wan 2.6 or Seedance 2.0](docs/providers.md). Each new clip may be billed separately. Check eligibility, price and permissions first. The final cut runs locally at 24, 25, 30 or 60 fps. 4K delivery uses upscaling. Review identity, physical motion and factual accuracy yourself.

**Türkçe** · [İlk kurulum ve deneme](docs/first.tr.md) · [Kendi videonu düzenle](docs/film.tr.md) · [Belgesel çekim rehberi](docs/cinema.tr.md)

## Create a series with your own cast

**[Sahneler ve karakter devamlılığı](docs/stories.tr.md) · [Stories guide](docs/stories.md)**

Open **Stories ↗**. Start a new world with local illustrations, horizontal sprite strips and short MP4 or WebM clips. Stack characters, locations, shapes and type. Drag a layer on the canvas, move the playhead and drag again to animate. Set timing, easing, rotation, scale and opacity, then render a local MP4.

Try the two original Kepler episodes in **Episodes**. Duplicate an episode to keep its world. Each edit saves as a separate revision. When at least two revisions have been saved, **Episodes → Compare continuity** shows the exact sources shared, added and removed. The renderer checks the pinned source and episode hashes before and after rendering. This checks file identity. Review the plot, framing and appearance of new poses yourself.

The layered editor uses Canvas 2D with a local browser and FFmpeg. Clips loop silently. MP4 export can include a synthesized score. The existing daily profile queue runs separately. No prompt-to-video model is bundled.

## Make a motion graphic

1. Choose **Motion graphics**. Select **+** to copy a profile. Change type, colors and text under **Design**, camera and tempo under **Motion**, and dimensions and timing under **Output**. Save creative preferences in **Profile**.
2. Drag the playhead or press Space. Export MP4, review the result and save a rating. A past motion profile can be loaded into the editor. For CAD, reopen the saved plan in the CAD view.

For manual npm setup see [Installation and recovery](docs/setup.md). Test an actual MP4 with `npm run smoke`. For direct rendering use `npm run render -- stack` or `npm run render -- my-project.json`.

## What you can make

![Motion Foundry profile editor](docs/studio.png)

| Control | Included |
| --- | --- |
| Scene | Orbit • articulated rings, Stack • exploded layers, Wave • travelling field |
| Movement | Isometric, front, overhead or dolly camera. Smooth, kinetic or minimal motion, intensity and repeatable seed |
| Format | Portrait, square, landscape or custom even dimensions, 320–3840 per side and at most 8,294,400 pixels |
| Timing | 3–120 whole seconds at 24, 25, 30 or 60 fps |
| Sound | Local synthesized stereo score or silent export |
| Engines | Three.js live preview and render, editable HyperFrames composition, optional Remotion renderer and native Blender scene |
| Workflow | Profiles, notes, take history, feedback, series queue, technical QA and a portable project schema |

The profile editor starts with three procedural scene families. The separate Stories editor accepts your own artwork and footage. For a completely new subject, a coding assistant can implement a new scene using the [extension guide](docs/develop.md). The app does not generate arbitrary footage from text. Brand identity currently uses text, palette and a built-in graphic mark. Preview is silent. Blender has a separate lighting and geometry pass.

## Animate a building plan

Choose **CAD ↗** in Studio. Start with the synthetic L-shaped plan or open an authorised DXF. Check the scale, enter the storey count and floor height, then save a metric GLB model or a six-second MP4. The model repeats one exterior outline. The experimental **MFEXPORT** command for ZWCAD has been checked structurally and still needs a live ZWCAD test. Manual DXF export works separately. There is no automatic DWG-to-BIM conversion.

[CAD guide](docs/cad.md) · [ZWCAD ve bina modelleme](docs/cad.tr.md) · [Example drawing](examples/footprint.dxf) · [ZWCAD LISP source](adapters/zwcad/MFEXPORT.lsp)

![Building preview in the local Studio](docs/cad.png)

## Use with chat

- For one assistant across local projects, use the installation at the top of this page. To limit access to a single checkout, use the [project-only setup](docs/assistants.md#local-tools) instead. Avoid duplicate registrations.
- In ChatGPT, Claude or Gemini with no local tool access, share a sanitized [sample profile](templates/orbit.json) and the [brief](examples/agent-prompt.md). Import the returned JSON in Studio. Your computer renders it.
- This checkout includes a local stdio server and a development plugin manifest. It does not silently install into chat accounts or connect to a public endpoint.

## A production library on your machine

| Path | Purpose |
| --- | --- |
| `templates/` | Reusable starter identities |
| `engines/` | Deterministic drawing, typography, 3D and rendering adapters |
| `examples/` | Assistant prompt, camera recipes, series queue and schema |
| `studio/` and `src/` | Browser, local API, MCP tools, CLI and quality checks |
| `projects/` | Private profiles, daily queue, locked worlds and story revisions |
| `exports/<take>/` | Video and report. Profile exports also include a cover and project data. |
| `.motion/` | Machine-specific tools and runtime state |

Generated files and connection settings are ignored by Git. Keep backups of personal work. Video and audio are checked technically. Human review remains essential for storytelling and claims.

## Public preview 1.5.0

Describe a video in your own words. Chat and Studio suggest a tool combination and check local prerequisites. Review the tools before production. Downloads, uploads and charges need separate approval. [How tool review works](docs/tool-review.md#english)

Compare 2D and 3D daylight and wind using the [four-shot brief](examples/architecture.json) in Studio or chat. Three.js, GSAP and HyperFrames run locally. The illustrations show shadow movement and airflow around a tower. They do not provide engineering measurements. [Editing guide](docs/promo.md#extending-the-local-workflow)

Individuals and organizations can download, run and customize this software locally to make their own videos. See the [local-use license](LICENSE.md) for the scope. Redistribution, resale of the software and hosted service rights are outside this permission. Separate terms apply to third-party tools. No account or checkout is required for this preview.

[Usage and privacy](docs/legal/overview.md) · [Component notices](docs/notices.md) · [Reporting a problem](SECURITY.md)

[Kullanım koşulları](docs/legal/terms.tr.md) · [Gizlilik ve silme](docs/legal/privacy.tr.md) · [Ticari sürüm için açık kararlar](docs/legal/release.tr.md)
