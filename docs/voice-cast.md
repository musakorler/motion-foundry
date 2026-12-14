# Türkçe rollerde ayrı sesler ve çekim bazında diyalog

[Üretim araçlarını onaylama · Review tools before rendering](tool-review.md)

[English](#local-voice-cast) · [Tek sesli prova](dialogue.md) · [Dudak eşleme](lip-sync.md)

`voice-cast` her karakteri tek bir ses kaynağına bağlar. Her rol için izinli bir oyuncu kaydı veya bu bilgisayarda hazır bir Türkçe Piper modeli seçin. Bir ses eksikse işlem durur. Aynı sesi kalınlaştırıp başka bir rol için kullanmaz. Mac’in tek bir Türkçe sistem sesi olsa bile iki oyuncunun ayrı WAV kayıtlarıyla çalışabilirsiniz.

## Kayıtlarla çalışmak

`deniz.wav` ve `efe.wav` adında iki kuru kayıt hazırlayın. Her kayıtta yalnızca ilgili konuşmacı duyulmalı. Müzik, yankı ve ortam sesini ayrı tutun. Örnek, dört saniyelik bir sahne ve her biri en çok iki saniye süren iki replik içindir. Kayıtlarla aynı klasörde `roller.json` dosyasını oluşturun.

```json
{
  "id": "karsilasma",
  "fps": 24,
  "frames": 96,
  "lines": [
    {"actor":"deniz", "speaker":"oyuncu-a", "text":"Buradayım!", "startFrame":0, "endFrame":48, "wav":"deniz.wav", "visible":false},
    {"actor":"efe", "speaker":"oyuncu-b", "text":"Seni bekledim.", "startFrame":48, "endFrame":96, "wav":"efe.wav"}
  ]
}
```

```sh
node src/cli.js voice-cast "/klasör/roller.json"
```

- `actor` sahnedeki karakter kimliğidir. `speaker` her kaydın kime ait olduğunu bildiren sabit ve kişisel bilgi içermeyen bir etikettir. Her ikisinde de küçük İngilizce harfle başlayan, rakam ve kısa çizgi içerebilen en fazla 40 karakter kullanın.
- `startFrame` ilk kareyi, `endFrame` bir sonraki aralığın başlangıcını gösterir. Sayım sıfırdan başlar. Ayrılan süre aşılırsa kaydı kendiniz düzenleyin veya aralığı değiştirin. Otomatik kesme, hızlandırma ve perde değişimi yapılmaz.
- `visible` varsayılan olarak `true` değerindedir. Kadraj dışı repliklere `false` verin. Bu replikler stereo mikste duyulur. Tek kişilik ses kanalında ve ağız hareketlerinde yer almaz. Bir cümlenin yalnızca bir kısmı görünüyorsa cümleyi o noktada iki ayrı kayda bölün.
- Gerekirse üst düzeye `"room":"ortam.wav"` ile `"roomGain":0.15` ekleyin. Dosya başına üst sınır 64 MiB, toplamda 256 MiB. WAV dosyaları JSON’un yanında olmalı. Dizin ve bağlantı kabul edilmez. İki rol için aynı kuru ses verisi veya aynı konuşmacı etiketi kullanılamaz. Yazılım beyan edilen kimliği biyometrik olarak doğrulamaz. Farklı dosyaları dinleyerek seslerin gerçekten ayrı olduğunu kontrol edin.

### Ölçülmüş sesbirimi zamanları

Kayıttaki sesbirimlerini elle veya güvendiğiniz yerel bir hizalama aracıyla ölçtüyseniz ilgili `wav` satırına `phonemes` ekleyebilirsiniz. Değerler, o kaydın başlangıcından itibaren **48 kHz’e çevrilmiş tek kanallı ses örnekleriyle** ifade edilir. Örneğin 100 ms tam 4.800 örnektir. Aşağıdaki örnek 200 ms’lik “bu” sözcüğü içindir.

```json
[
  {"phone":"b", "startSample":0, "endSample":2400},
  {"phone":"u", "startSample":2400, "endSample":9600}
]
```

Bir Türkçe sesbirimini `a`, `ç`, `ı`, `ş`, `ü` gibi tek harfle yazın. `ğ` için önceki ünlünün gerçek süresini kullanın. `sil` ve boşluklar ağız hareketini kapatır. Aralıklar sıralı ve çakışmasız olmalı. Son örnek hariçtir. Bir kareye iki sesbirimi denk gelirse daha uzun örtüşen seçilir. En fazla 600 aralık kabul edilir. `timing` değeri, zamanlar sağlandıysa `supplied`, yazım ve ses düzeyinden yaklaşık hesaplandıysa `estimated` olur. Ağız hareketlerini gerçek çekimle karşılaştırın.

## Yüklü bir Piper modeliyle çalışmak

Model ve uygulama indirilmez. Güvendiğiniz yerel çalıştırılabilir Piper dosyasının mutlak yolunu `MOTION_PIPER_BIN`, Türkçe modelleri içeren yerel klasörün mutlak yolunu `MOTION_PIPER_DIR` olarak ayarlayın. Asistanı bu ayarlarla başlatın. Çalıştırılabilir dosyanın `--model`, `--config`, `--output_file` seçeneklerini ve standart girdiden UTF-8 metin almayı desteklemesi gerekir. Her sesin `<ad>.onnx` ve `<ad>.onnx.json` dosyaları olmalı. Yalnız tek konuşmacılı Türkçe modeller kabul edilir. Dosya adını harfle başlatın, devamında harf, rakam, `_` veya `-` kullanın. Sembolik bağlantı yerine gerçek dosya yolu verin.

```sh
node src/cli.js voice-cast
```

Listede görünen `voice` değerini kullanın. Bir satırda `speaker` ve `wav` alanlarını kaldırıp `"voice":"ses-a"` ekleyin. İkinci karakter için farklı bir model seçin. Aynı model dosyasının yeniden adlandırılmış kopyaları tek ses sayılır. Liste ilk 32 uygun dosya adını tarar. Bir modelin listelenmesi başarılı ses üretimi anlamına gelmez. Dağıtımdan önce kullanılan sesin koşullarını, kayıt izinlerini, yaşı, vurguyu ve telaffuzu değerlendirin.

Devam bölümlerinde aynı modeli korumak için onayladığınız sesin raporundaki `modelSha256` ve `configSha256` alanlarını yeni bölümdeki ilgili `voice` satırına kopyalayın. Dosya değişirse işlem durur. Bu kontrol oyunculuk ve tonlamanın her üretimde aynı olacağını garanti etmez.

Sohbet araçları `voice_cast_status` ve `render_voice_cast` yalnızca tanımlı yerel ses adlarıyla çalışır. `wav`, `room` ve özel dosya yollarını yerel komut satırında kullanın. Özel repliklerinizi sohbet sağlayıcısına iletmek istemiyorsanız komut satırını doğrudan çalıştırın.

## Çıktılar

`dialogue.wav` stereo mikstir. `dry-<actor>.wav` her görünür konuşmacıyı ayrı tutan 48 kHz, 16 bit, tek kanallı kayıttır. Bütün kanallar aynı karede başlar ve biter. `cues.json` yüz modeli için ağız hareketlerini içerir. `report.json` ses kaynaklarını, görünürlüğü, zamanlamayı ve özet değerlerini saklar. Replikler rapora açık metin olarak yazılmaz. Kısa cümlelerin özetlerinden tahmin edilebileceğini unutmayın. Proje ve çıktıları özel tutun.

`voice-stem` komutuna üretimden dönen gerçek `id` değerini, karakteri ve çekimin ilk ve bitiş karelerini verin. Örnekte Efe’nin ikinci çekimi için baştaki ve sondaki sessizlikler dahil tam iki saniyelik bir kayıt elde edilir.

```sh
node src/cli.js voice-stem "DİYALOG-KİMLİĞİ" efe 48 96
```

Doğrulanmış bir çıkışın özet değeri değişmişse işlem durur. Seçtiğiniz karakterin görünür konuşması yoksa yeni dosya oluşturulmaz. [Dudak eşleme](lip-sync.md) için karakterin gerçekten göründüğü ve izinli bir hareketli çekim kullanın. Ses kanalı tek başına oyuncu veya konuşan yüz üretmez.

## Local voice cast

Use `node src/cli.js voice-cast path/to/cast.json` with authorized dry takes or host-configured Piper voices. See the two-role JSON above. Use unique speaker identifiers for adjacent WAVs. Replace `wav` and `speaker` with a single `voice` alias for a neural line. Each role keeps one identity. Byte-identical decoded takes and identical model content cannot be shared across roles. Declared speakers and different model hashes still require listening and rights checks. Lines must fit their slots without retiming.

For optional offline synthesis, point `MOTION_PIPER_BIN` to a trusted local absolute executable and `MOTION_PIPER_DIR` to an absolute directory of Turkish single-speaker `<name>.onnx` and `<name>.onnx.json` pairs. The local command must support `--model`, `--config`, `--output_file` and UTF-8 stdin. Use `node src/cli.js voice-cast` or `voice_cast_status` to inspect files. The status does not run inference. No model is bundled or downloaded. The MCP tool `render_voice_cast` accepts only configured voice aliases. Use the local CLI for private recordings and room sound.

Timing uses zero-based half-open frame ranges. A recorded line may supply ordered, nonoverlapping `phonemes` with Turkish letter labels or `sil` and half-open 48 kHz sample positions relative to its own take. Gaps are closed. Omit this field for approximate timing. Each report entry records the SHA-256 of the exact UTF-8 transcript, plus `timing` and `visible`. Set `visible:false` for off-screen lines to retain them only in the stereo mix. `voice-stem DIALOGUE_ID actor firstFrame endFrame` exports a separate checked 48 kHz mono shot WAV. A dry stem or set of mouth cues does not establish successful lip sync. Review speech, performance and identity in the shot.
