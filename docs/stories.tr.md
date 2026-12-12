# Sahneler ile aynı evrende bölüm üretmek

[English](stories.md) · [Kurulum](setup.md) · [Kullanım kılavuzu](handbook.tr.md) · [Veri ve gizlilik](legal/privacy.tr.md)

Studio'da **Sahneler ↗** seçin. Yerel sunucu varsayılan bağlantı noktasında çalışıyorsa [editörü açabilirsiniz](http://127.0.0.1:4318/stories). **Bölümler** altında *İlk sinyal* ve *Yakın temas* örneklerini oynatın. İki bölüm de Kepler gözlemevini, Mira'yı ve Piko'yu kullanır. Konum, kadraj ve zamanlama değişir.

![Kepler bölümünün zaman çizelgesi](stories.png)

## İlk bölümünüz

1. **+ Yeni** ile mevcut bir evrende yeni bir zaman çizelgesi açın veya kendi evreninizi oluşturun. Evrene ad verin. Karakterlerin ayırt edici özelliklerini ve mekânın kurallarını notlara yazın. Bu notları siz ve izin verdiğiniz asistan okuyabilirsiniz.
2. İzinli PNG, JPEG veya WebP görsellerinizi ekleyin. Her birine **Karakter**, **Mekân** veya **Nesne** rolü verin. Durağan çizim için tek kare kullanın. Yürüme döngüsü için eşit genişlikte kareleri tek yatay şeritte birleştirin. Örneğin 2.048 × 512 piksellik dört karelik bir şeritte her kare 512 × 512 pikseldir. Saniyede 8 kare seçerseniz döngü yarım saniye sürer.
3. **Varlık ekle** ile mekânı, sonra karakteri yerleştirin. Başlık, dikdörtgen veya elips ekleyebilirsiniz. **Katmanlar** listesinden seçim yapın. Ön ve arka sırasını oklarla düzenleyin. Mekân, kutusunu doldururken kenarlardan kırpılabilir.
4. Karakteri 0. saniyede sola sürükleyin. Oynatma çizgisini 2. saniyeye taşıyıp karakteri sağa sürükleyin. İki konum arasında hareket oluşur. **Anahtar kareler** bölümünde ölçek, dönüş ve opaklığı da değiştirebilirsiniz. Yumuşak hareket için **Yumuşak**, sabit hız için **Doğrusal**, anlık değişim için **Sabit** seçin.
5. Bir kesme için ilk mekânın bitişini ve ikinci mekânın başlangıcını aynı saniyeye ayarlayın. Karakter katmanını iki mekân boyunca açık bırakın. Bölüm başlığına tıklayıp boyutları, kare hızını, sesi ve süreyi ayarlayın. Süre değişikliği zaman çizelgesini orantılı biçimde yeniden zamanlar.
6. **Kaydet** ile sürümü saklayın. **MP4** ile videoyu oluşturun. Sonucu izleyin ve yazıları, ses seviyesini, kesmeleri, karakter ile mekân devamlılığını kontrol edin. Dışa aktarma paylaşım yapmaz.

## Sonraki bölüm ve sürüm kilidi

| Amacınız | İşlem |
| --- | --- |
| Aynı ekiple yeni bölüm | **Çoğalt** ile yeni bölüm kimliği oluşturun. Aynı evren kilidi korunur. |
| Eski bir kurguyu düzeltmek | **Bölümler** içinden kayıtlı sürümü açın. Değiştirip kaydedince önceki sürüm de kalır. |
| Yeni bir karakter eklemek | İkinci çubuktaki kilitli evren adına tıklayın. **+ Yeni sürüm** ile evreni genişletin ve ayrı bölümde çalışın. |
| Başka bilgisayara geçmek | Her gerekli bölüm sürümünü **Yedekle** ile indirin. Diğer kurulumda **Aç** ile `.mfstory.json` dosyasını içe alın. Yerleşik çizimler aynı çizim kodunu gerektirir. |

En az iki sürüm kaydettikten sonra **Bölümler → Devamlılık kontrolü** yolunu izleyin. Referans ile sonraki sürümü seçin. Rapor ortak, çıkarılmış ve eklenmiş kaynakları gösterir. Tamamen saydam, kadraj dışında veya başka bir katmanın arkasında kalan kaynaklar da sayılır. İki evrenin kilitleri farklıysa aynı isimdeki karakterler otomatik eşleştirilmez. Sonucu gözle kontrol edin.

**Video katmanları.** Görsellerin yanına MP4 veya WebM ekleyebilirsiniz. Klip, katman başlangıcında devreye girer ve kendi sesi olmadan döngüye girer. Her evrende en çok üç klip kullanılabilir. Klip başına üst sınırlar 120 saniye, 12 MiB, her kenarda 4.096 piksel ve 8,3 megapikseldir. 16 MiB toplam sınırına hem görseller hem klipler dahildir. Tarayıcınızın ve yerel Chrome'un kodlamayı desteklemesi gerekir. Kaynak ses evren dosyalarında ve yedeklerde korunur. İsteğe bağlı müzik dışa aktarım sırasında üretilir.

Evrenin SHA-256 özeti klipleri, kaynak görselleri, adları, notları, kare ayarlarını ve varsa yerleşik çizim kodunu kapsar. Üretim öncesinde ve teslimden önce bölüm ile evren doğrulanır. Uyuşmazlıkta özgün dosyaları güvenilir yedeğinizden geri yükleyin. Kilidi silmeyin. Bu kontrol aynı kaynakları korur. Yeni çizimlerin benzerliğini, öykü tutarlılığını veya farklı bilgisayarlarda piksel eşitliğini garanti etmez.

**Yedek gizlidir.** Kullanılmayanlar dahil tüm evren varlıkları ve notları içerir. Yalnızca videoyu teslim edecekseniz `exports/` içinden incelediğiniz `movie.mp4` dosyasını seçin. Yerel arşivi geri yüklemek için `projects/worlds/` ile `projects/stories/` klasörlerini birlikte koruyun.

## Sınırlar ve asistan kullanımı

- Bir evrende en çok 24 varlık, görsel başına 5 MiB ve 16 megapiksel, toplam 16 MiB ve 48 megapiksel. Her kenar en çok 8.192 piksel. Yatay şeritler 1–32 kare, hız 1–30 kare/sn.
- Bölüm başına 1–60 katman, katman başına 1–100 anahtar kare. Süre 3–120 tam saniye. Hız 24, 25, 30 veya 60 kare/sn. Her kenar 320–3.840 arasında çift sayı, toplam en fazla 8.294.400 piksel.
- Bu katmanlı 2B editör metin, şekil ve çizimleri canlandırır. Serbest metinden otomatik video üretimi sunmaz. [Günlük üretim sırası](series.md) ayrı çalışır.
- [Yerel MCP bağlantısıyla](assistants.md) `list_stories`, `read_world`, `read_story`, `save_story`, `compare_stories` ve `render_story` kullanılabilir. Evren okuması görsel baytlarını ve dosya yollarını göndermez. Evren notları, bölüm metinleri ve üretim sonucundaki yerel çıktı yolu asistana görünebilir.

Kurulum klasöründe ilk örneği kaydedip MP4 üretmek ve sürümleri listelemek için aşağıdaki komutları kullanın.

```sh
npm run mf -- story-demo 1
npm run mf -- stories
```

Bir sürümü yeniden üretmek için `npm run mf -- story-render ID REVISION` komutundaki iki alanı listede görünen bölüm kimliği ve 64 karakterlik tam sürüm özetiyle değiştirin.
