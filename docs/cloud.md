# Bulut GPU ile kısa çekim üretimi

[Örnek defteri incele](../examples/cloud-video.ipynb) · [Google Colab’da aç](https://colab.research.google.com/github/musakorler/motion-foundry/blob/v1.8.0/examples/cloud-video.ipynb) · [Cihaz seçenekleri](production-options.md) · [English](#english)

Studio bilgisayarınızda tek çekimlik bir Jupyter defteri oluşturur. İndirmek için hesap gerekmez. Defter, çalıştırdığınız ortamda [Wan 2.1](https://github.com/Wan-Video/Wan2.1) veya [Wan 2.2](https://github.com/Wan-Video/Wan2.2) ile metinden sessiz video üretmek için hazırlanır. Önce bir saniye deneyin. Klipler 1–5 saniye sürer. Wan 2.2 5B saniyede 24, diğer modeller 16 kare üretir. Python 3.11+ ve CUDA destekli PyTorch 2.6+ gerekir. Sonucu indirip yerelde kurgulayabilirsiniz.

Planınızda 5 saniyeyi aşan bir çekim varsa defteri indirmeden önce Studio’da çekimi bölün veya süreyi destekleyen bir araç seçin. Örneğin 10 saniyelik bir çekimi 0–5 ve 5–10 saniye olarak planlayın. Her parçayı ayrı üretin ve kesim yerindeki hareketi kontrol edin.

| Model | Yatay MP4 | Dikey MP4 | Defterin kontrol ettiği boş alan |
| --- | --- | --- | --- |
| [Wan 2.2 5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers) | 1280 × 720 | 720 × 1280 | 20 GiB GPU belleği, 35 GiB disk |
| [Wan 2.2 A14B](https://huggingface.co/Wan-AI/Wan2.2-T2V-A14B-Diffusers) | 1280 × 720 | 720 × 1280 | 40 GiB GPU belleği, 85 GiB disk |
| [Wan 2.1 1.3B](https://huggingface.co/Wan-AI/Wan2.1-T2V-1.3B-Diffusers) | 854 × 480 | 480 × 854 | 10 GiB GPU belleği, 20 GiB disk |
| [Wan 2.1 14B](https://huggingface.co/Wan-AI/Wan2.1-T2V-14B-Diffusers) | 1280 × 720 | 720 × 1280 | 36 GiB GPU belleği, 52 GiB disk |

Wan 2.2 5B, 1280 × 704 görüntüye iki yanda veya üstte ve altta sekizer piksel siyah kenar ekler. A14B iki ayrı model ağırlığı kullanır. Wan 2.1 1.3B modelinde kısa kenar 480 pikseldir. 832 × 480 veya dikey eşdeğeri orantılı büyütülür ve merkezden kırpılır. 14B modelinde 720p doğal üretim boyutudur. Kontrol eşikleri uygulama tercihidir. Yeterli sistem belleği, uyumlu sürücüler ve çalışma süresi de gerekir. Bir üst çözünürlükte dışa aktarmak modele yeni ayrıntı eklemez.

## Bir defter nasıl çalıştırılır?

1. **Bulut GPU** ekranını açın. Bir ortam ve model seçin. Kamera hareketini, konuyu ve ışığı kısa bir metinle tarif edin. İsterseniz [örnekteki](../examples/cloud-video.json) İngilizce metni kullanın. Çekim planından ilerliyorsanız yalnızca seçtiğiniz çekimin metnini kontrol edin.
2. **Defteri indir** ile `.ipynb` dosyasını alın. Dosya, metninizi kodlanmış olarak içerir. Bu metin herkesçe okunabilir. Anahtar, görüntü, ses ve müşteri bilgisi eklemeyin. **Yalnız yerel** tercihiniz varsa defteri bir dış hizmete yüklemeyin.
3. GPU ve depolama ücretlerini hesabınızdan kontrol edin. Ücretsiz kota garanti edilmez. Defteri çalıştırmadan önce bile kiralık makine ücret yazabilir. [Colab](https://research.google.com/colaboratory/faq.html) veya [Kaggle](https://www.kaggle.com/docs/notebooks) için GPU ve internet erişimini kontrol edin. [Runpod](https://docs.runpod.io/pods/connect-to-a-pod) ya da kendi [JupyterLab](https://jupyterlab.readthedocs.io/en/stable/user/files.html) ortamınızda CUDA destekli PyTorch gerekir.
4. Defteri özel bir Python oturumunda açın. İlk kod hücresi GPU’yu, boş disk alanını ve istemi gösterir. Diğer hücreleri sırayla okuyun. Kuruluma izin vermek için `INSTALL`, ağırlıkları Hugging Face’ten indirmek için `DOWNLOAD`, GPU üretimini başlatmak için `RENDER` yazın. Uygun bellek yoksa küçük modeli seçin veya oturumu kapatın.
5. Son hücre H.264 kodlamasını ve çözülen kare sayısını kontrol eder. Colab indirme sunar. Kaggle’da `/kaggle/working`, diğer ortamlarda çalışma klasörüne bakın. Çıktıyı aldıktan sonra kullanılan kaynakları durdurun. Gereksiz depolamayı ve paylaşım izinlerini hesabınızdan kontrol edin.
6. Studio’da **MP4 ekle** veya [Video düzenle](film.tr.md) ile içe aktarın. [Ses ve altyazı](finish.md) eklemeden önce görüntü bütünlüğünü ve zamanlamayı izleyin.

## English

Create a notebook in **Cloud GPU**. Select Colab, Kaggle, Runpod or Jupyter and a short prompt. Review the file and host costs before uploading. Only the prompt and settings travel with the code. Base64 offers no privacy. Use a private, internet-enabled Python 3.11+ kernel with CUDA PyTorch 2.6+. Run preflight first, then review and authorize package installation, model download and GPU inference separately. The final cell writes and decodes a silent MP4. Download the result, stop the runtime and import your file into Studio.

Wan 2.2 5B runs at 24 fps and pads 1280 × 704 to 1280 × 720. A14B uses two experts for 1280 × 720 at 16 fps. The Wan 2.1 1.3B preset scales and center-crops a native 832 × 480 frame to 854 × 480. The 14B preset generates 1280 × 720. Portrait swaps the dimensions. Each clip lasts 1–5 seconds. Both Wan 2.1 presets use 16 fps. For a longer shot, split it in the storyboard before downloading or choose a tool that supports the duration. A 10-second shot can use two five-second notebooks. Check motion continuity at the cut. The application uses estimated memory thresholds. Actual requirements depend on the model, runtime and device. The release tests simulate CUDA and model inference and run the actual encoder. They cannot confirm your provider access, costs or output quality.

```sh
node src/cli.js cloud-notebook examples/cloud-video.json > shot.ipynb
```

For MCP use `cloud_notebook` with the same settings. Save the `notebook` object as JSON using the suggested filename. [Diffusers implementation](https://huggingface.co/docs/diffusers/en/api/pipelines/wan) · [Assistant setup](assistants.md)
