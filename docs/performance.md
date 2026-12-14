# Oyunculu film üretimi ve motor seçimi

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English](#performance-projects) · [Sesler](voice-cast.md) · [Dudak hareketi](lip-sync.md) · [Sağlayıcılar](providers.md)

## İlk kullanım

Codex veya Claude Code'a metninizi, kullanım izniniz olan PNG referanslarını ve aşağıdaki isteği verin.

> Motion Foundry ile otomatik modda çalış. Özgün metnimi koru. Her oyuncuya ve her çekime referans ata. Kamera dışında konuşanları işaretle. Çekimleri, süreleri ve varsa buluta gidecek dosyaları göster. Onay almadan hiçbir şey gönderme.

Asistan, bilgisayarda ayrı bir proje klasörü oluşturur. Örnek şema aşağıda. Proje ve görsellerinizi Git klasörü dışında tutun. Dosyalara komut, anahtar veya onay gömmeyin. Anahtarınızı sohbete yazmayın.

| Seçim | Çalışma biçimi |
|---|---|
| Otomatik | Önce kullanılabilir yerel araçları ve izinli çekimleri inceler. Yeterli değilse uygun bulut seçeneğini ve eksikleri gösterir. |
| Yerel | Harici video sağlayıcısına istek göndermez. Gereksinimler karşılanmıyorsa durur. |
| Bulut | Kullanıcı kendi sağlayıcı hesabını kullanır. Metin, dosya listesi, süre ve ücret bağlantısı onaydan önce gösterilir. |
| Studio arşivi | Seçilen yerel MP4 dosyalarını birleştirir. |

**Studio** içinde Yapay zekâ ile üret → Planı göster bölümünü açın. Uygun kısa, sessiz planlar için yerel ComfyUI ve Wan, izinli MP4 veya desteklenen bulut modellerinden birini seçin. PNG referanslarıyla Seedance kullanırken 4–15 saniyelik bir hikâyeyi tek istekte üretebilirsiniz. Tek istek seçeneğinde düzenlenen ortak metin gönderilir. Süresi ayrı ayrı yukarı yuvarlanan çekimlerin ücretini kontrol edin. Yerel üretim hatasında bulut çağrısı yapılmaz. Tek dosyalık START.html yerel planlama içindir.

**Sohbette** asistan, kurulumun yazdırdığı CLI yolu ile aşağıdaki komutları çalıştırabilir. Komut örnekleri kaynak klasörünü esas alır. Çalışan bir MCP sürecinde yeni araçların görünmesi için yeni oturum gerekebilir.

```sh
node src/cli.js performance-status
node src/cli.js performance "/proje/film.mfperformance.json"
node src/cli.js performance "/proje/film.mfperformance.json" --mode local
node src/cli.js performance "/proje/film.mfperformance.json" --audit "/proje/deneme.mp4"
```

Kendi Terminal pencerenizde `--interactive` kullanırsanız anahtar girişini gizler, ücretli gönderimden önce bir kez daha sorar. Yerel modda da üretimden önce onay ister. Bulut anahtarı olmayan bir projede Enter ile çıkın. Bu bağlantı kişinin kendi [fal anahtarını](https://fal.ai/dashboard/keys) ve uygun hesap erişimini gerektirir. ChatGPT ve Claude aboneliği pakete bulut kredisi sağlamaz.

```sh
node src/cli.js performance "/proje/film.mfperformance.json" --interactive
```

Bulut önerisi yalnızca **gönderim taslağıdır**. CLI, kaynak metinle birlikte çekim yönergelerini ve sıralı PNG dosyalarını gönderir. Ham ses kayıtlarını göndermez. [Fiyat](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video) ve [koşulları](https://fal.ai/legal/terms-of-service) inceleyin. Sağlayıcı, talebi reddedebilir. Bu durumda hesabınızı kontrol edin. Gönderimden sonra bağlantı kesilirse yeni ücretli deneme otomatik başlamaz.

## Yerel oyuncu ve ses akışı

1. İzinli oyuncu çekimi varsa her plana `clip` ekleyin. Kaynak sesin kullanılacağı çekimlerde `sound` alanına `location` yazın. Dosyalar seçilen sürelerle birebir eşleşmeli. Bu yol model gerektirmez.
2. Üretilecek her çekim 1–5 saniye olmalı. [Wan VACE](https://huggingface.co/docs/diffusers/api/pipelines/wan#diffusers.WanVACEPipeline) bağlantısı kurulu ve güvenilir bir CUDA ortamı, PyTorch, Diffusers, Transformers, Accelerate, SentencePiece, Pillow, safetensors ve yerel bir [Diffusers model dizini](https://huggingface.co/Wan-AI/Wan2.1-VACE-1.3B-diffusers) bekler. `MOTION_VACE_PYTHON` ve `MOTION_VACE_MODEL` tam yollarını yalnızca bilgisayar sahibi ayarlar. Kaynak görseller kimlik ve sahne bilgisi verir. Yeni kareler gürültüden üretilir. Kaynak boyutu 832 × 480 veya dikey karşılığı ve hız 16 fps'dir. 1080p veya 4K kurguya ölçekleme yeni ayrıntı sağlamaz.
3. `sound` alanı `cast` ise önce [voice-cast](voice-cast.md) ile ayrı, izinli Türkçe kayıtları veya önceden kurulmuş farklı Piper modellerini işleyin. Replik, konuşmacı, görünürlük ve kareler filmle tam eşleşmelidir. Kadraj dışında konuşma için `visible: false` kullanın. Aynı planda görünen tek konuşmacının kuru sesi [LatentSync](lip-sync.md) ile işlenir. Birden fazla yüz görünen konuşmaları ayrı planlara bölün. Ses içermeyen filmde `silent` ve boş replik dizisi kullanın.
4. `--render` yalnızca yerel üretim yapar. Üretim yapılmış çekimler, girdileri ve dosya özeti değişmemişse kaldığı yerden kullanılır. `attempts: 2` yerelde hareketsiz veya boş bir üretim için bir defa farklı tohumla yeniden dener. Bulut ve izinli çekimlerde otomatik tekrar yoktur.

```sh
node src/cli.js voice-cast "/proje/ses.json"
node src/cli.js performance "/proje/film.mfperformance.json" --mode local --dialogue ID --render
```

### Çekim sınırları ve siyah kapanış

24 fps örneğinde 1,25–2,75 saniye arasındaki çekim 30. kareden başlar ve 66. kareden hemen önce biter. Kare numaraları sıfırdan başlar. Repliğin ve ses dosyasının süresini bu aralığa göre ayarlayın. Modelin çalıştığı kare hızı ve sağlayıcının ücretlendirdiği süre farklı olabilir.

Son çekime açıkça “Son karede siyaha kes” yazarsanız oyunculu film denetimi tek bir siyah son kare bekler. Denetim kare eklemez. Diğer boş kareler hata sayılır. Konuşmalı bir çekimde dudak senkronu için kesmeden önceki hareketli görüntüyü kullanın. Son karenin sesini ayrıca dinleyin.

## Performance projects

A 1.25–2.75 second shot at 24 fps spans frames 30 through 65 inclusive. Use the planned frame interval for speech and editing even when generation requires additional time. In the performance workflow, an explicit instruction to cut to black on the final frame requires one verified black frame at the very end. This check does not insert the cut or certify silence.

The chat skill can build this private file from the original AI brief, cleared images and shot list. Supply real SHA-256 values for each PNG using `shasum -a 256 actor.png` or the equivalent. File names refer to regular files next to this manifest. Use at most 9 PNGs of 6 MiB each, 16 MiB total for cloud. A numbered reference is one-based. A line's first frame is zero-based, with an exclusive end. All shots use the frame rate of the brief.

```json
{
  "id":"arrival",
  "brief":{"mode":"ai","world":"none","language":"en","prompt":"A 4-second film. 0–2s The courier steps into view. 2–4s She turns to speak.","duration":4,"resolution":"720p","aspect":"16:9","fps":24},
  "world":"Hillside road at dawn, amber light from the east.",
  "references":[{"file":"ada.png","sha256":"<64 hexadecimal characters>"}],
  "actors":[{"id":"ada","look":"Adult courier with dark curly hair and a blue coat.","reference":1}],
  "shots":[
    {"index":1,"reference":1,"actors":["ada"],"direction":"35 mm wide, walk from left to right.","expect":"person","seed":117},
    {"index":2,"reference":1,"actors":["ada"],"direction":"50 mm close, a single face turns toward the lens.","expect":"face","seed":118}
  ],
  "sound":"cast",
  "lines":[{"actor":"ada","text":"Merhaba!","startFrame":58,"endFrame":83,"visible":true}],
  "attempts":2
}
```

- Keep the returned `world` hash as `worldLock` in sequels. It binds the location text, ordered cast, descriptions and character PNG hashes. It is an input lock. Verify the actual faces, movement, contact and speech on screen. For a hug set `expect` to `contact`.
- For cleared moving footage use `"clip":{"file":"take.mp4","sha256":"<digest>"}` on a shot. Local footage and attached audio exports prevent substitution by a cloud prompt. A cloud project uses native sound. It cannot take an attached voice mix. With approved video and location sound, the fully local path works without a neural video model.
- In a trusted CUDA environment configure host paths as listed above and in the voice and lip guides. Optional checkpoints, model licenses, keys and usage credits are separate. The readiness probe checks files and GPU visibility. A real test is needed for memory fit, accuracy and voice quality.
- `performance file.json --mode auto` checks local production before offering a cloud draft. Use `--mode local` to exclude cloud or `--mode cloud` for an explicit cloud draft. The short-film CLI uses a single [Seedance reference request](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api), 4–15 s, 720p or 1080p, with synchronized sound requested. Longer edits can use separate Studio clips. Requests may be rejected due to content, regional, file or account limits.
- Run `--interactive` in your own terminal for a masked session key and approval. Alternatively set `MOTION_FAL_KEY` outside chat, preview, review every selected image, prompt, duration, price and sharing rights. After explicit approval only, repeat the same command with `--send-and-pay TOKEN` using the returned single-use code. It expires in 15 minutes. A changed project, mode or billing key requires a new review. The local MCP server cannot submit paid requests. Never paste a key in chat.
- Verify the MP4, audio, shot reports and source details inside the returned directory. The tool flags flat frames and missing performers where Apple Vision is available. A sampled detection can be wrong. Without supported Vision tools the result requires manual visual review. A technically valid MP4 never receives automatic creative approval. An interrupted provider request may have been billed. Inspect provider activity before retrying. A saved provider clip can be reused without payment.
