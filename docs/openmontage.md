# OpenMontage ile kurgu planlama

[OpenMontage](https://github.com/OpenMontageInc/OpenMontage) ayrı bir projedir. Motion Foundry, açık isteğiniz üzerine onunla kullanabileceğiniz kısa bir kurgu notu hazırlar. Dosya göndermez, harici yazılım kurmaz ve OpenMontage çalıştırmaz.

## Sohbette deneme

> OpenMontage için 6 saniyelik, 24 fps bir belgesel planla. 0–3s kıyı, 3–6s deniz. Sadece kurgu notunu göster.

`plan_brief` yanıtında `toolPlan.openMontage.preview` alanını inceleyin. Komut satırında aynı örneği `plan.json` olarak kaydedip `node src/cli.js brief plan.json` çalıştırabilirsiniz.

```json
{"language":"tr","mode":"ai","prompt":"OpenMontage için 6 saniyelik 24 fps belgesel. 0–3s kıyı. 3–6s deniz."}
```

Örnek, `documentary-montage` akışını ve `[[0,72],[72,144]]` kare aralıklarını önerir. Son kare numarası aralığa dahil değildir. Yalnızca `preview` içeriğini kontrol edip onayınızdan sonra ayrı bir OpenMontage sohbetine yapıştırın. Tüm plan özel metin içerebilir. Konuyu ve kullanım izniniz olan görüntüleri ayrıca seçin. Aktarılan not bir düzenleme önerisidir. OpenMontage proje dosyası veya üretilmiş video içermez.

## İsteğe bağlı yerel kontrol

Güvendiğiniz ayrı bir OpenMontage kurulumunuz varsa asistanı başlatmadan önce `MOTION_OPENMONTAGE_DIR` ortam değişkenine deponun mutlak yolunu verin. Adı belirtilmediğinde yalnızca eşleşen belgesel, podcast, kısa klip ve yerelleştirme işlerinde öneri çıkar. Yalnızca yerel çalışma, açık ret veya doğrulanmamış iddia durumunda öneri kapalıdır.

- `not_configured` bir klasör belirtilmediğini, `unverified` ilgili tanımın doğrulanamadığını gösterir. Kurulum için ayrıca onay gerekir. Standart kurulum ses araçları içerebilir.
- `matched` yalnızca ilgili YAML dosyasının SHA-256 özetinin [incelenen sürümle](https://github.com/OpenMontageInc/OpenMontage/tree/690db8771e3c8ee62ca1fdf5dd92f2a39721d0af/pipeline_defs) eşleştiğini gösterir. Satır sonları LF olarak karşılaştırılır. Çalışma ortamı, erişim izinleri, modeller ve ücretler ayrıca kontrol edilmelidir.
- Dublaj planı yalnızca zamanlama taşır. Kaynak metni, çeviriyi, konuşmacı iznini ve duyduğunuz son kaydı [ses kılavuzuna](sound.md) göre kontrol edin. Kullanıcının ayrıca onaylamadığı kayıt eklenmez.

## English reference

Use `plan_brief` to prepare a timing note for a separate OpenMontage conversation. Review just `toolPlan.openMontage.preview`. Ask before manually sharing this subset. Local production consent never authorizes transfer. No software, model or voice is installed and no external agent is launched. Output is a plain planning note. Never paste the entire response.

The supported pipeline names are `localization-dub`, `documentary-montage`, `podcast-repurpose`, `clip-factory`, `screen-demo`, `cinematic` and `animation`. Set `MOTION_OPENMONTAGE_DIR` to a trusted absolute checkout path for an optional manifest check. A matching file establishes neither runtime readiness nor media quality. Review upstream terms and dependencies separately.
