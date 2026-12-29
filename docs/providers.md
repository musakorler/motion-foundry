# Optional video providers · İsteğe bağlı video sağlayıcıları

[Colab, Kaggle, Runpod ve Jupyter](cloud.md) · [Ses ve altyazı](finish.md)

[İlk adımlar](first.tr.md) · [First video](first.md) · [Veri akışı](legal/privacy.tr.md) · [Data and terms](legal/overview.md)

## Türkçe

**Ücretsiz yerel deneme** için fikrinizi klavyeyle girip **Planı göster** seçeneğini kullanın. Tek dosyalık sürümde de çekim planı hazırlayabilirsiniz. Ücretli üretim için kurulu Studio veya [oyunculu film komutu](performance.md) ve seçtiğiniz hizmete ait kendi API anahtarınız gerekir. Pakete ortak anahtar, kredi veya abonelik dahil değildir.

### Sağlayıcı ücreti olmadan çalışın

Kurulu Studio’da **Yapay zekâ → Planı göster → Üretim tercihi** bölümünde **Ücretsiz** seçeneğini seçin. “Sadece ücretsiz araçlar kullan” yazarsanız Studio bu tercihle açılır ve o planda bulut seçeneklerini kapatır. **Yalnız yerel** isteği önceliklidir ve dış araçlara aktarım önerisini de gizler. Her iki durumda da Studio sağlayıcı erişimini sorgulamaz ve buluta üretim isteği göndermez.

- Uygun sessiz çekimlerde kendi bilgisayarınızdaki ComfyUI ile Wan kullanabilirsiniz. İki model de uygunsa **Yerel model** listesinden daha az bellek isteyen `wan-1.3b` veya daha büyük `wan-14b` seçilebilir. Modeli değiştirdikten sonra özeti ve onayları yeniden kontrol edin.
- Kendi aracınızı kullanacaksanız **Klip istemini düzenle** ile metni inceleyin. **İstemi indir** yalnız o çekimin son metnini TXT olarak kaydeder. Metin ortak sahne talimatlarını içerebilir. Studio dosyayı hiçbir araca göndermez. Başka bir hizmete kendiniz aktarmadan önce hesabınızdaki ücret ve kota koşullarını, paylaşım hakkınızı ve gizliliği doğrulayın.
- Arşivden bir klip seçin veya **MP4 ekle** ile bilgisayarınızdan en fazla 512 MiB’lık bir dosya alın. Onayınızla dosya yerel Studio’ya aktarılır. FFmpeg ve FFprobe, çekim süresi kadarını baştan alarak yeni bir MP4 kaydeder ve denetler. Asıl dosya korunur. Klip kısa kalırsa daha uzun bir kaynak seçin veya yalnızca o çekim için **Kısa kalırsa son kareyi tut** seçeneğini işaretleyin. **Yerelde birleştir** öncesinde her çekime bir kaynak atayın.

### Ücretli bulut modelleri

| Studio'da seçilen model | Tek klip | Gönderilen metin | Görsel referans | Hesap ve ücret |
| --- | --- | --- | --- | --- |
| [Google Gemini Omni 1.2 Flash](https://aistudio.google.com/docs/omni) | 3–15 tam saniye | En fazla 5.000 karakter | En fazla 6 PNG | [Anahtar](https://aistudio.google.com/apikey) · [Fiyat](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) · [Koşullar](https://aistudio.google.com/docs/terms) |
| [fal üzerinden Wan 2.6](https://fal.ai/models/wan/v2.6/text-to-video/api) | 5, 10 veya 15 saniye | En fazla 1.500 karakter | Yok | [Anahtar](https://fal.ai/dashboard/keys) · [Fiyat](https://fal.ai/models/wan/v2.6/text-to-video) · [Koşullar](https://fal.ai/legal/terms-of-service) |
| [fal üzerinden Seedance 2.0](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api) | 4–15 tam saniye | En fazla 12.000 karakter | 1–9 PNG | [Anahtar](https://fal.ai/dashboard/keys) · [Fiyat](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video) · [Koşullar](https://fal.ai/legal/terms-of-service) |

- **Seedance 2.0** için dosya başına en fazla 6 MiB ve 16 megapiksel, toplam 16 MiB sabit PNG yükü kullanılabilir. Görselleri belirlediğiniz sırayla `@Image1`, `@Image2` şeklinde anın. Bu uygulama yalnızca seçilen resimleri ve son metni gönderir. Görüntüyle birlikte ses üretimi ister. Her repliği, konuşan kişiyi, duyulacak ortam seslerini ve müzik tercihini metinde belirtin. Türkçe telaffuz, yüz tutarlılığı ve dudak uyumunu dinleyerek ve izleyerek kontrol edin.
- **Tek bir 10 saniyelik klip örneği.** Beş görseli sıralayın ve son metinde görsel sırasını belirtin. Örneğin “İlk iki saniyede @Image1 ile tren istasyonunu kur. Ardından @Image2 içindeki yolcuyu @Image3 içindeki perona kadar izle. @Image4 yakın planında yolcu ‘Yetiştim!’ desin. Son iki saniyede @Image5 geniş planına geç. Sadece doğal istasyon sesleri duyulsun.” Ücret onayından önce özette tek istek ve 10 saniye yazdığını doğrulayın. Birden fazla çekim isteği ayrı ücretlendirmeye yol açabilir.
- Uzun senaryoyu tek seferde planlayın. Bir taslak en fazla 32.000 karakter, 120 saniye ve 40 çekim içerebilir. Tek klip sınırı, ortak devamlılık ve yönetmenlik notları eklenmiş **son metin** için geçerlidir. Gerekirse açıklamayı kısaltın veya çekimi bölün. Wan için İngilizce veya Çince metin kullanın. Google İngilizceyi destekliyor, diğer dillerde sonuç değişebilir.
- Wan çekim süresini bir üst desteklenen değere yuvarlar. 7 saniyelik bir sahne için 10 saniye istenebilir ve ücretlendirilebilir. Yerel kurgu fazla 3 saniyeyi keser. Üretim özetinde istenen toplam süreye bakın.
- Aynı karakteri veya mekânı korumaya çalışıyorsanız referans karelerini ve her çekime gönderilecek ortak açıklamayı denetleyin. Google için hareketli olmayan PNG başına sınır 2 MiB ve 16 megapikseldir. Bir klip seçilirse referans olarak ilk karesi kullanılabilir. Evrenin ilk altı görseli önceden seçilebilir. Seçimler her yeni çekime uygulanır. Wan için tüm görsellerin işaretini kaldırın. Referanslar benzerliği destekler. Kurgu öncesi yüz, kostüm, ışık yönü ve yerleşimi inceleyin.
- **16:9 ve 9:16** desteklenir. Studio tüm modeller için varsayılan olarak 720p kaynak ister. Wan ve Seedance ile isteğe bağlı 1080p kaynak da seçebilirsiniz. Kaynak çözünürlüğü sağlayıcı ücretini etkileyebilir. Teslim çözünürlüğü kaynaktan yüksekse FFmpeg bilgisayarda büyütme yapar. Tüm modellerde 4K teslim büyütülmüş olur. Bu işlem çekime yeni doğal ayrıntı katmaz. Kaynak kare hızı dosyada ölçülür. 24, 25, 30 veya 60 FPS tercihi yerel MP4 kurgusuna uygulanır.

### Bağlanın ve kontrol edin

1. Güvendiğiniz bir bilgisayarda kurulu Studio’yu açın. Yerel adresi kontrol edin. **Yapay zekâ → Planı göster** ile planı açıp sağlayıcıyı seçin.
2. Yalnızca o sağlayıcının anahtarını oturum alanına girin. Anahtarı sohbete, proje dosyasına veya isteme yazmayın. Tarayıcının kaydetme teklifini reddedin. Terminalle çalışmayı tercih ediyorsanız [açılış seçeneklerini](#terminal) kullanın.
3. **Erişimi test et** düğmesiyle Studio yalnızca seçilen model için bilgi ister. Metniniz ve görselleriniz bu adımda gönderilmez. Başarılı sonuç ücretli üretim yetkisi, kota veya bakiye garantisi vermez.
4. Yeni istek sayısını, süreleri, son metinleri ve işaretli görselleri inceleyin. Sağlayıcının güncel ücretini kontrol edin. Altı yeni çekim ayrı ayrı ücretlendirilebilir. Aktarım hakkınız varsa ve bu işlemleri istiyorsanız onaylayın.
5. Studio ücretli klipleri sırayla ister. Her birinin sonucu yerelde denetlenir. Hata olursa **yeniden göndermeden önce sağlayıcı hesabındaki işlemleri inceleyin**. **Bu klipten sonra dur** seçeneği sıradaki istekleri durdurur. Gönderilmiş işlem yine ücretlendirilebilir. Tüm sahnelerde kaynak olarak arşivden birer MP4 seçerseniz **Yerelde birleştir** seçeneğiyle anahtarsız çalışabilirsiniz. Uzun klipler kesilir. Bir kareden uzun bir eksikliği son kareyi tutarak kapatmak için ilgili çekimde onayınız gerekir. Sessiz kliplerde ses boşluğu sessizlikle doldurulur.
6. Bitirdiğinizde sekmeyi kapatıp Studio’yu durdurun. Kullandığınız ortam değişkenlerini kaldırın. Anahtarı yanlış yerde paylaştıysanız sağlayıcı hesabınızdan iptal edin.

## English

Type your idea and choose **Preview plan** to work locally. The single-file editor supports planning. Paid generation requires installed Studio or the [performance CLI](performance.md#performance-projects) and your own key for the selected provider. The package includes no shared key, credit or subscription.

### Work without provider charges

In installed Studio, open **Generate with AI → Preview plan → Generation preference** and choose **Free only**. Writing “Only use free tools” selects this mode and removes cloud options for that plan. A **Local only** request takes precedence and also hides the suggestion to use another tool. Neither mode calls cloud providers to check access or generate video.

- Use Wan on your own ComfyUI for eligible silent shots. When both models qualify, **Local model** lets you choose the lighter `wan-1.3b` or larger `wan-14b`. Review the summary and renew approvals after changing models.
- To use your own tool, open **Edit shot prompt** and review the text. **Download prompt** saves just that shot's current text as a TXT file. It may include shared direction. Studio does not send the file anywhere. Before sharing it yourself, verify zero cost and quota on your account, sharing rights and privacy terms.
- Select a clip from Exports or use **Add MP4** for a file up to 512 MiB on your computer. After confirmation, the file goes to local Studio. FFmpeg and FFprobe save and check a new MP4 from the beginning up to the shot length. The original stays intact. For a short clip, choose a longer source or select **Hold last frame if short** for that shot. Choose a source for each shot before using **Assemble locally**.

### Paid cloud models

| Studio adapter | Single clip | Final prompt per shot | Image references | Account and rates |
| --- | --- | --- | --- | --- |
| [Google Gemini Omni 1.2 Flash](https://aistudio.google.com/docs/omni) | 3–15 whole seconds | 5,000 characters | Up to six PNGs | [Key](https://aistudio.google.com/apikey) · [Rates](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) · [Terms](https://aistudio.google.com/docs/terms) |
| [Wan 2.6 via fal](https://fal.ai/models/wan/v2.6/text-to-video/api) | 5, 10 or 15 seconds | 1,500 characters | None | [Key](https://fal.ai/dashboard/keys) · [Rates](https://fal.ai/models/wan/v2.6/text-to-video) · [Terms](https://fal.ai/legal/terms-of-service) |
| [Seedance 2.0 via fal](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api) | 4–15 whole seconds | 12,000 characters | 1–9 PNGs | [Key](https://fal.ai/dashboard/keys) · [Rates](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video) · [Terms](https://fal.ai/legal/terms-of-service) |

For **Seedance 2.0**, select 1–9 still PNGs, up to 6 MiB and 16 megapixels each, 16 MiB total. Reference the selection order with `@Image1`, `@Image2` and so on. The adapter requests native sound. Include speaker assignments, exact dialogue, ambient sound and music preferences in the final prompt. Verify speech, identity and lip sync manually.

For example, a single 10-second clip can request multiple cuts. “Establish the station from @Image1. Follow the traveler from @Image2 onto the platform from @Image3. In the @Image4 closeup, the traveler says ‘Yetiştim!’ in Turkish. Finish on the wide view from @Image5. Station ambience only.” Before approving a single clip, verify that the summary shows exactly one new request and 10 seconds. Separate shot requests can incur separate charges.

1. Select **Generate with AI → Preview plan**. Plan up to 32,000 characters, 120 seconds and 40 shots. Each final shot prompt includes any shared direction and continuity notes. Shorten it or split the shot if needed. Wan rounds up to the next supported duration. For example, a 7-second shot requests 10 billable seconds, with 3 trimmed locally. Check total requested seconds before approval. Write in English or Chinese for Wan. Google fully supports English and results may vary in other languages.
2. On a trusted computer, check the local Studio address. Choose a model and enter only that provider’s key in the session field. Decline password saving. Keep keys out of projects, prompts and chats. Alternatively use the [terminal](#terminal).
3. **Test access** requests metadata for the selected model without sending your storyboard or images. Success does not establish billing, quota or generation permission.
4. Inspect final prompts, shots, total requested seconds, provider rates and selected images. Google accepts still PNGs up to 2 MiB and 16 megapixels each. A video reference can contribute its first frame. Up to six images from the world may be preselected. The same selection applies to each new shot. Deselect all references for Wan. Confirm sharing rights and the batch only when ready. Six new shots can produce six separate charges.
5. Studio requests one new clip at a time and verifies the result locally. **Check provider activity before resubmitting after any failure.** **Stop after this shot** prevents the next submission. A request already sent may incur a charge. To work without a key, choose a verified MP4 from Exports for every shot and select **Assemble locally**. Longer clips are trimmed. Freezing the last picture for more than one frame requires approval per shot. Missing sound becomes silence. Review face, wardrobe, light and setting consistency before publishing.
6. All adapters support 720p in 16:9 or 9:16. Automatic selection may suggest 1080p for a matching reference project. Wan and Seedance can also request 1080p, which can change the provider fee. Studio measures the actual source frame rate. Local MP4 assembly applies 24, 25, 30 or 60 FPS and upscales when the delivery size exceeds the source size. A 4K delivery uses local upscaling. Upscaling cannot add captured detail. Close the tab and stop Studio when finished. Remove any environment keys. Revoke any exposed key at the provider.

## Terminal

Kurulumu tamamladıktan sonra Studio’yu durdurun. Kurulum klasöründe yeni bir terminal açın. Aşağıdaki komutlar anahtarı gizli olarak sorar. fal için tüm `MOTION_GEMINI_KEY` ifadelerini `MOTION_FAL_KEY` ile değiştirin.

After setup, stop Studio and open a fresh terminal in the installation folder. These commands prompt for the key privately. For fal, replace **every** occurrence of `MOTION_GEMINI_KEY` with `MOTION_FAL_KEY`.

**macOS / Linux · Bash**

```sh
bash -c 'read -rsp "API key: " MOTION_GEMINI_KEY && export MOTION_GEMINI_KEY && exec node src/cli.js studio'
```

**Windows · PowerShell**

```powershell
& {
    $env:MOTION_GEMINI_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'API key' -AsSecureString)).Password
    try { node src/cli.js studio } finally { Remove-Item Env:MOTION_GEMINI_KEY -ErrorAction SilentlyContinue }
}
```

## Technical notes

- **Access check.** An explicit [Google model lookup](https://ai.google.dev/api/models) or [fal model pricing lookup](https://fal.ai/docs/platform-apis/v1/models/pricing) uses one authenticated GET. A failed lookup can also mean the metadata service is unavailable.
- **Google.** Studio requests [inline delivery](https://aistudio.google.com/docs/omni#best-practices) with [interaction storage disabled](https://aistudio.google.com/docs/interactions-overview#data-storage-retention). Larger responses can encounter provider payload limits. Google documents higher output resolutions as upscaled. Studio performs any enlargement locally.
- **fal.** Studio uses [one synchronous POST](https://fal.ai/docs/api-reference/inference-api/sync/run-path), requests [no input and output payload history and a one-hour file lifetime](https://docs.fal.ai/model-apis/model-endpoints/storage), then reads the generated video from an approved fal CDN host without forwarding your key. Other logging or processing may occur. Review [fal’s privacy policy](https://fal.ai/legal/privacy-policy).
- **Seedance 2.0 reference-to-video.** The [fal schema](https://fal.ai/models/bytedance/seedance-2.0/reference-to-video/api) accepts several media types and source resolutions. Motion Foundry sends only ordered PNG data URIs, the approved prompt, a fixed duration, aspect and 720p or 1080p resolution. It requests H.264 and native sound. The table above gives application limits. Provider policies and request limits can still reject a draft. The synchronous request can wait up to 15 minutes. The adapter rejects missing, silent or substantially misaligned audio. It records technical status separately from creative approval. No raw images, prompts, provider media URLs or credentials are kept in the provider adapter's local export report.
- **Delivery checks.** Each new result must be a readable MP4 up to 32 MiB for 720p or 64 MiB for 1080p, with one video stream and duration within a quarter second. Source dimensions must be 1280×720 or 1920×1080, reversed for portrait, matching the exact request. These checks do not establish how the provider created the pixels. Studio counts decoded frames. A timeout, unsupported delivery, failed check or storage error can follow a billable request. No automatic retries or fallback to another provider occur.
- **Testing scope.** The automated adapter tests use local fixtures and stubbed HTTP responses. They exercise request formats, validation and media checks without measuring live access, visual quality or price.
