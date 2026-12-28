# Cihaz ve bulut

[Bulut GPU çalışma defteri](cloud.md) · [Ses ve altyazı](finish.md)

Ana ekrandaki **Cihaz ve bulut** düğmesi o anda kullanılabilen yerel araçları, işlemciyi, belleği ve boş disk alanını gösterir. Model denetimi yalnızca bilgisayarınızdaki ComfyUI bağlantısına bakar. Bu sayfayı açmak video üretmez, bir hesapta oturum açmaz ve dışarıya dosya göndermez. Kapatınca seçili çalışma biçiminiz korunur.

| İhtiyacınız | Nereden başlayabilirsiniz? |
| --- | --- |
| Elinizde çekim var | **Video düzenle** ile görüntü ve sesi birlikte kesin. Tek dosyayla başlayın. Ayrı boyutlar için **Çıktı oranları** bölümünü açın. |
| Elinizde grafik, metin veya çizim var | **Tanıtım**, **Sahne kur**, **Motion grafik** ya da **CAD modeli** seçin. Kamera ve ışık değişiklikleri seçtiğiniz sahneye uygulanır. |
| Yalnız cihaz üzerinde çalışmak istiyorsunuz | Yapay zekâ planında **Yalnız yerel** seçin. Uygun model yoksa izinli bir MP4 ekleyin. Buluta bağlanmak gerekmez. |
| Ek ücret istemiyorsunuz | **Ücretsiz** seçeneğiyle yerel üretim ve kendi klipleriniz arasında seçim yapın. Dilerseniz yalnızca seçtiğiniz çekimin metnini indirip ücretsiz kotasını doğruladığınız bir araçta kullanın. MP4'ü ilgili çekime ekleyin. |
| Onaylı bir bulut hesabınız var | [Desteklenen modeller](providers.md) için kaynakları, süreyi, maliyeti ve kullanım koşullarını inceleyin. Her ücretli üretim ayrıca onaylanır. |
| Sohbete bağlı bir araç kullanıyorsunuz | [MCP bağlantısı](mcp-discovery.md) ile etkin araçları, gidecek veriyi ve maliyeti doğrulayın. Farklı işlem adları kullanan sağlayıcılar için oturumu yöneten uygulama bir yetenek eşlemesi tanımlayabilir. |
| Kurguyu başka uygulamada sürdüreceksiniz | [Video araçları](video-tools.md) ile kesitleri seçtiğiniz projeye uygun dosyaya veya çalışma notuna aktarın. |

## Cihazın kaynaklarını kullanma

**Video düzenle** ekranındaki isteğe bağlı işlemci ayarı, FFmpeg'in kodlama, filtreleme ve kaynak okuma iş parçacıklarını kullanılabilir işlemci sayısına, kurulu belleğe, çıktı boyutuna ve kesit sayısına göre sınırlar. Birden fazla oran seçtiğinizde dosyalar sırayla hazırlanır. Seçili çözünürlük, kare hızı ve kalite hedefi korunur. Gerçek süreyi görmek için kendi çekiminizden kısa bir kesitle deneyin.

[Grafik hızlandırma](gpu.md) uygun 3B sahnelerde ilk kareyi sınar. [Yerel yapay zekâ](local-production.md) için dosya adlarının ve donanımın uygun görünmesi tek başına üretim kanıtı değildir. Birden fazla model uygunsa Yapay zekâ planındaki **Yerel model** alanından seçim yapın.

## CLI and MCP

Use `node src/cli.js capacity` or call `production_options` with `{}`. Both report logical CPU availability, memory and disk in MiB, the local runtime inventory, the 1080p thread estimate, loopback AI candidates and the built-in cloud adapter limits. No provider call or price lookup is made. The reported engines indicate local component detection. Use `npm run doctor` and a representative render to verify your setup.

For a verified library MP4, `edit_export` accepts optional `settings.adaptive: true`. The report returns `qa.threads`. The original profile remains the default. For the [3D lighting study](realism-scene.md) request `accelerate: true`. One-shot approvals bind the chosen settings. Review any changes again.

Keep the requested source and creative intent when combining tools. A studio sample is only appropriate when the user requests that sample. A model selected by a chat host requires a separate check of the active client, data, recipient and charge. A locally generated edit or a tool response does not establish external delivery.
