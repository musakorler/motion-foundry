# Motion Foundry ile altı video projesi

[English](use-cases.md) · [Ana sayfa](../README.md) · [İlk videonuz](first.tr.md) · [Studio kurulumu](setup.md)

Elinizde yalnızca bir fikir varsa odadaki ışık örneğiyle başlayın. Kendi çekiminiz varsa ürün tanıtımını, çizimleriniz varsa animasyon serisini deneyin. Aşağıdaki örnekler Motion Foundry 1.6.1 içindir.

## 1. Mimari animasyon · Gölge nereye düşer?

[Tanıtım ekranında](promo.md) **Kayıtlı projeyi aç** ile [architecture.json](../examples/architecture.json) dosyasını seçin. 16 saniyelik proje, güneşin odadaki izini ve rüzgârın bir binanın çevresinde nasıl yön değiştirdiğini 2B ve 3B olarak gösterir.

> Gün ışığı ve rüzgâr sahnelerini hem 2B hem 3B üretip karşılaştır.

2B çizimde pencerenin zemine düşen gölgesini takip edin. 3B görünümde aynı anda masanın üzerine bakın. HyperFrames ve GSAP hareketi zamanlar. Three.js, 3B sahneleri çizer. Görüntüler temsilidir. Gerçek bir binanın performansını anlatırken doğrulanmış analiz sonuçlarını kullanın.

Kat planınız varsa [örnek DXF](../examples/footprint.dxf) ile katların ayrılıp birleştiği bir [3B bina kütlesi](cad.tr.md) de oluşturabilirsiniz.

## 2. Kurumsal tanıtım · Bir ürünün yolculuğu

Kendi ürün çekiminizden tek bir hareket seçin. Örneğin filmi bir pencere kolunun döndüğü yakın planla açın. Üzerine “Tek hareketle nasıl kilitlenir?” yazın. Sonraki sahnede kol ile mandal arasındaki bağlantıyı [hareketli bir şemayla](promo.md) gösterin. Gerçek mekanizmanın ayrıntıları için ürün çizimi veya özel model gerekir.

## 3. Veri görselleştirme · Bir malzemenin çevresel etkisi

Bir çevresel ürün beyanındaki (EPD) tek bir göstergeyi seçin. Aynı beyan birimine ait yaşam döngüsü aşamalarını [çubuk grafikte](promo.md) gösterin. Birimi başlığa, belge adını ve tarihini kapanışa yazın. Her çubuğu kaynak tabloyla karşılaştırın. Motion Foundry verdiğiniz sayıları çizer. Yaşam döngüsü analizi (LCA) hesabını ayrıca yapmanız gerekir.

## 4. Yazılım demosu · Bir işlemi dikey videoda anlatın

Ekran kaydını örnek verilerle hazırlayın.

[Video düzenleyicide](film.tr.md) ilk tıklamadan hemen önce **I**, sonuç göründükten sonra **O** tuşuna basın. 9:16 kadrajda hem düğmenin hem sonucun okunabildiğini kontrol edin. Gerekirse görüntüyü kadraja sığdırın. [Zaman kodlu altyazıyı](sound.md) SRT veya WebVTT olarak ayrı kaydedin.

## 5. Eğitici çizgi film · Kaybolan gölge

Bir kuş, gölgesi ve bir sokak için üç ayrı çizim hazırlayın.

[Sahneler](stories.tr.md) içinde üçünü ayrı katmanlara yerleştirin. Kuş ilerlerken gölgenin boyunu kısaltın. İlk bölümü kaydedip **Çoğalt** ile ikinci bölümü oluşturun. Bu kez “Öğleden sonra ne değişti?” sorusunu sorun.

Evren kilidi iki bölümde aynı çizimlerin kullanılmasını sağlar. **Devamlılık kontrolü** ile kaynakları karşılaştırın. Yeni bir modelin ürettiği görüntülerde karakterin görünümünü ayrıca gözden geçirin.

## 6. Kısa belgesel · Şehir uyanmadan

Önce [sohbette çekim planı](sohbet.md) hazırlayın. Ardından kullanma izniniz olan görüntüleri ve ortam seslerini derleyin.

> 10 saniyelik filmi beş eşit plana ayır. 0–2 s Boş iskele. 2–4 s İlk vapur. 4–6 s Açılan kepenk. 6–8 s Islak kaldırım. 8–10 s Gün doğumu.

24 kare/saniyede her plan iki saniye, yani 48 karedir. [Kurguda](film.tr.md) vapur düdüğünü ve kepenk sesini dinleyin. [Belgesel rehberi](cinema.tr.md) ile görüntülerin kaynağını ve olay sırasını kontrol edin. Eksik görüntüleri çekim listenize ekleyin.

---

Müşteri projelerinde [önizleme lisansını](../LICENSE.md), [bileşen koşullarını](notices.md) ve medya izinlerini kontrol edin. Özel çizimleri, müşteri verilerini ve ham kayıtları herkese açık hata bildirimlerine eklemeyin.
