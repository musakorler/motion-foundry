# Bir videodan kesitler seçip farklı oranlarda teslim etmek

[Kurguya ses ve altyazı ekle](finish.md) · [Bulut GPU ile klip hazırla](cloud.md)

[English](film.md) · [Kurulum](setup.md) · [Belgesel çekim kılavuzu](cinema.tr.md) · [Sahneler](stories.tr.md)

Studio açıkken [Video düzenle](http://127.0.0.1:4318/film) sayfasına gidin. Bağlantı noktasını değiştirdiyseniz Studio adresinin sonuna `/film` ekleyin. Üstte **TR** görünüyorsa Türkçeye geçmek için tıklayın.

## İlk deneme

1. **Video seç** ile düzenleme izniniz olan dosyayı açın veya videoyu pencereye sürükleyin. Denemek için kurulum klasöründeki [sessiz Yellowstone örneğini](../examples/winter/plain.mp4) kullanabilirsiniz. [Görüntünün kaynağı ve kullanım bilgisi](../examples/winter/README.md) ayrıca verilmiştir.
2. Beyaz oynatma çizgisini başlangıca getirin ve **I** tuşuna basın. Bitişi **O** ile işaretleyin. **Giriş** ve **Çıkış** kutularına saniye de yazabilirsiniz. Örnekte 1 ile 5 arasını seçin, **Hız** değerini 1× bırakın ve **Seçimi oynat** düğmesine basın. **Sıfırla** yalnızca kesim aralığını sıfırlar.
3. **En boy oranı → 16:9** ve **Kadraj → Sığdır** seçin. **Belgesel** görünümünü deneyin. Başlık alanına “Yellowstone · Kış” yazın. **Kaynağı göster** ile kırpma, hız ve rengi karşılaştırın. Karşılaştırma seçili düzenlemeleri kaldırmaz.
4. **Teslim → MP4 · H.264** ve **Boyut → 720** seçin. Tahmini süre dört saniye, çıktı 1280 × 720 piksel olmalıdır. **Dışa aktar ↗** düğmesine basın ve kontrol tamamlanana kadar pencereyi açık tutun.
5. **Sonucu izle ↗** ile kaydedilmiş dosyayı kontrol edin. **Dosyayı indir ↓** tarayıcıya bir kopya verir. Ana sayfadaki [Çıktılar](http://127.0.0.1:4318/) bölümünden de teslimlere erişebilirsiniz. MOV dosyasını uyumlu bir kurgu uygulamasında açın.

## Aynı kayıttan birden fazla kesit

Video açıldığında **Kurgu listesi** ve **Çıktı oranları** kapalıdır. Tek kesit ve tek dosya için bunları açmanız gerekmez. Bir plan birden fazla kesit veya oran içerirse ilgili bölüm kendiliğinden açılır.

1. Örnek videoda **Giriş** ve **Çıkış** değerlerini 1 ve 2 yapın. **Kurgu listesi** bölümünü açıp **+ Kesit ekle** düğmesine basın. 3–5 saniye aralığını da aynı şekilde ekleyin.
2. **Kurgu listesi** içindeki ↑ ve ↓ ile sırayı değiştirin. **Kurguyu oynat** iki kesiti listedeki sırayla gösterir. 1× hızda toplam süre üç saniyedir. Tarayıcı kesit değiştirirken kısa bir duraklama olabilir.
3. **Seçimi oynat** yalnızca giriş ve çıkış arasını gösterir. Liste doluyken yalnızca listedeki kesitler aktarılır. Bir satırın zamanına tıklamak aralığı seçime kopyalar. Düzeltmek için yeni aralığı ekleyin, eski satırı × ile kaldırın ve yenisini istediğiniz sıraya taşıyın. Listeyi boşaltınca geçerli tek seçim aktarılır.

Her kesit en az 0,25 saniye olmalıdır. Bir dosyadan en fazla 12 kesit ve toplam 600 saniye kaynak görüntü kullanabilirsiniz. Kaynak sesi varsa kesitlerle birlikte taşınır. Hız tüm kesitler için ortaktır. Başlık bir kez görünür. Kararma yalnızca kurgunun başına ve sonuna uygulanır. Planlanan kesitler dosyaya sığmıyorsa doğru videoyu seçin veya **Planın kesitlerini kaldır** ile yeniden başlayın.

**Kesit sürelerini video araçlarında aç ↗** düğmesi (`#handoff`), yerel `/video-tools` sayfasını yeni sekmede açar. Sekmenin `sessionStorage` alanına yalnızca kaynak giriş ve çıkış saniyeleri ile varsa seçtiğiniz ana oran yazılır. **Kaynak** seçildiğinde oran gönderilmez. Video, dosya adı, başlık, hız, odak ve diğer çıktı oranları düzenleyicide kalır. Araçta süreleri ve oranı yeniden kontrol edin.

## Tek kurgudan yatay, dikey ve kare çıktı

**En boy oranı** ile önizlemeyi 16:9 yapın. **Çıktı oranları** bölümünü açıp 9:16 ve 1:1 işaretleyin. **Boyut → 1080** ile 1920 × 1080, 1080 × 1920 ve 1080 × 1080 boyutlarında üç dosya hazırlanır. Önizleme oranı her zaman seçilidir. İşaretli başka bir oranı **En boy oranı** menüsünden seçerek kadrajını kontrol edebilirsiniz. Bölümü kapatınca seçimler korunur.

**Kırparak doldur** ile **Yatay odak** ve **Dikey odak** ayarları görünür. %0 sol veya üst kenarı, %100 sağ veya alt kenarı korur. **Ortala** her iki ayarı %50'ye döndürür. Sadece kırpılan yöndeki ayar etkilidir. Tüm oranlar aynı odağı ve dosya türünü kullanır. Bir oran farklı odak gerektiriyorsa ayrı aktarın. İşlem bitince her dosyayı kendi bağlantısından indirin.

## Düzenleme kararları

| Karar | Uygulamanın yaptığı |
| --- | --- |
| Giriş | Bir defada tek MP4, WebM veya MOV, en çok 512 MiB. Tarayıcı ve yerel FFmpeg aynı kodlamayı okuyabilmelidir. [Dosya uzantısı](https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers) tek başına uyumluluk sağlamaz. |
| Süre ve hız | Kaynaktan 0,25–600 saniye seçin. 0,5× süreyi iki katına çıkarır. 1,5× ve 2× hızlandırır. 1× doğal hızı korur. Süre en yakın tam kareye yuvarlanır. Düşük hızda kare tekrarı görülebilir. |
| Kadraj | Kaynak oranı, 16:9, 9:16, 1:1, 4:5 veya 2.39:1. **Sığdır** görüntünün tamamını korur ve gerekirse siyah kenarlık ekler. **Kırparak doldur** seçtiğiniz odağa göre kırpar. Yüzler veya kaynak görüntüye gömülü yazılar kenarda kalıyorsa **Sığdır** kullanın. |
| Boyut | **Kaynak** görüntülenen kısa kenarı esas alır. 720, 1080 ve 2160 kısa kenar hedefleridir. Örneğin 9:16 ve 1080 ile 1080 × 1920 elde edilir. Boyutlar çift sayıya yuvarlanır. Uzun kenar en çok 3840, kısa kenar 2160 pikseldir. Büyütme kayıp ayrıntıyı geri getirmez. |
| Kare hızı | **Kaynak** ile çekimin ortalaması 1–60 fps aralığında kullanılır. Gerekirse teslim hızını seçin. Dönüşüm sırasında kareler yinelenebilir veya atlanabilir. Kesit, kaynak ve teslim hızında en az bir kare içerecek uzunlukta olmalıdır. |
| Altyazı | İlk kanaldaki düz metin mov_text, WebVTT veya SubRip altyazıları kesitlerin sırasına ve hızına göre zamanlanır. Film, dosyaya eklediği altyazıları tekrar okuyup doğrular ve SRT ile WebVTT kopyaları kaydeder. Aktarılmayan kanallarla ilgili uyarıları inceleyin. |
| Renk | **Doğal** ek renk efekti uygulamaz. **Belgesel** kontrastı hafif yükseltip doygunluğu azaltır. **Sıcak** ve **Soğuk** renk dengesini kaydırır. **Mono** siyah beyaz ve yüksek kontrastlıdır. Önizleme yaklaşık sonuç verir. |
| Başlık ve kararma | En çok 80 karakterlik başlık ilk dört çıktı saniyesinde sol altta görünür. Kısa kesitte başlık kliple birlikte biter. Kararma seçeneği başta ve sonda görüntü ile mevcut sese en çok 0,4 saniyelik geçiş uygular. |
| Ses | İlk ses kanal grubunu stereo 48 kHz olarak işler. **Sessiz** veya %0 ses izini çıkarır. %100 düzey çarpanı 1'dir. %200 kazancı iki katına çıkarır ve kırpılmaya yol açabilir. Ses bulunmayan kayıtta yeni ses üretilmez. |

**Çoklu sahne** için [Sahneler](stories.tr.md) editöründe görüntüleri katmanlara yerleştirin. Oradaki kısa klipler sessiz döner. Özgün konuşmayı ve ortam sesini korumak için **Video düzenle** akışını kullanın.

## Hangi dosyayı göndermeli?

| Teslim | Görüntü ve varsa ses | Kullanım |
| --- | --- | --- |
| MP4 | H.264 · AAC stereo | Genel izleme ve web paylaşımı. [YouTube yükleme önerilerini](https://support.google.com/youtube/answer/1722171?hl=tr) yayın öncesi kontrol edin. |
| WebM | VP9 · Opus stereo | Bu biçimi destekleyen web oynatıcıları |
| MOV | ProRes 422 · 10 bit 4:2:2 · 24 bit PCM stereo | [Kurguya aktarım](https://ffmpeg.org/ffmpeg-codecs.html#ProRes). Daha fazla disk alanı gerekir. Sekiz bitlik kaynaktan on bitlik kodlama yapıldığında çekimin özgün renk bilgisi artmaz. |

### Çıktıyı kontrol edin

1280 × 720 kayıtta **9:16 → Kırparak doldur** yaklaşık 404 × 720 piksellik alanı alıp 720 × 1280 boyutuna büyütür. Sonuçta kullanılan kaynak alanını ve büyütme uyarısını inceleyin. 16:9 oranında 4K ve 60 fps seçildiğinde 3840 × 2160 piksel ve 60 fps elde edilir. Görüntü ve hareket ayrıntısı ilk çekimle sınırlıdır.

Düz metin altyazılarda 20 dakika içinde en fazla 600 zaman aralığı kullanılabilir. Her aralık en çok iki satır ve toplam 240 karakter içerebilir. Aralıklar çakışmamalıdır. Çıktı klasöründeki altyazı dosyalarını kontrol edin ve videoyu altyazı gösterimi açıkken izleyin.

Rapor, girdi ve çıktı dosyalarının özet değerlerini, ölçülen kare hızını, kullanılan görüntü alanını ve uyarıları kaydeder. Dışarıdan yüklenen bir dosyanın yapay olarak üretilip üretilmediği bilinmiyorsa raporda `synthetic: null` görünür. Mevcut kaynak bilgisini korumak için sonraki kurgularda doğrulanmış çıktı kimliğini kullanın.

### Profesyonel kontrolde nelere bakmalı?

- **Görüntü.** SDR çekim kullanın. Belirlenen HDR veya geniş renk gamlı kaynakları önce renk yönetimli bir araçta uygun SDR sürümüne dönüştürün. Girdi sınırı kenar başına 8192 piksel ve toplam 36 megapikseldir. Varsayılan ayarda kaynağın ortalama kare hızı 1–60 fps aralığında sabitlenir. Değişken hızlı kayıtlarda hareketi ve dudak eşzamanını inceleyin.
- **Ses.** Dengeleme açıksa [FFmpeg loudnorm](https://ffmpeg.org/ffmpeg-filters.html#loudnorm) son kazanç ve kararma öncesinde −16 LUFS ve −2 dBTP değerlerini hedefler. Ölçüm uygunsa iki geçiş kullanılır. Dosyada ölçülen tümleşik ses yüksekliğini ve gerçek tepe düzeyini kontrol edin. Çok kısa veya sessiz bölümlerde ölçüm bulunmayabilir. [EBU R 128](https://tech.ebu.ch/publications/r128) ortalama program ses yüksekliği için −23 LUFS önerir. Yayıncıya teslimde kendi şartnamesine göre son miks ve kontrol yapın.
- **İçerik.** Kaydedilmiş videoyu baştan sona izleyin. Başlığın doğruluğunu, konuşmanın anlamını, ilk ve son sözcükleri, renkleri ve kaynak izinlerini inceleyin. Belgeselde hız değişikliğini açıkça belirtin. Teknik kontrol yayın onayı sağlamaz.

**Depolama ve gizlilik.** Önizleme tarayıcıdadır. Dışa aktarımda kaynak yerel Studio sunucusuna kopyalanır. Normal işlem sonunda geçici kopya kaldırılır. Asıl dosya korunur. Her sonuç ayrı bir `exports/<kimlik>/` klasöründe saklanır. `movie.mp4`, `movie.webm` veya `movie.mov` dosyasının yanında başlığı, ayarları ve teknik ölçümleri içeren `report.json` bulunur. Yalnızca incelediğiniz teslim dosyasını paylaşın. [Verileri yönetme](legal/privacy.tr.md)

## Cihaza göre kodlama ve arşiv

**Teslim** bölümünde işlemci ve belleğe göre ayarlamayı açtığınızda FFmpeg'in kullanacağı iş parçacığı sayısı hesaplanır. Görüntü boyutu ve kalite hedefi korunur. Ayarı seçmeden önce [yerel işlemci testini](benchmark.md) çalıştırabilirsiniz. [Cihaz ve bulut](production-options.md) bölümünden bilgisayarınızdaki seçenekleri inceleyebilirsiniz.

Sohbetten `edit_export` ile bir arşiv videosunda tekrar kurgu yapabilirsiniz. Kaynak doğrulanmış, en fazla 1200 saniyelik (20 dakika) ve 512 MiB sınırında bir SDR MP4 olmalıdır. [Örnek ayarlar](film.md#re-edit-a-verified-export) iki kesiti ters sırayla alır ve 30 fps hızında 9:16 ve 1:1 oranlarında iki dosya oluşturur. Kaynak hızını kullanmak için `fps` alanını kaldırın. Belirli bir hız için 1 ile 60 arasında bir sayı girin.
