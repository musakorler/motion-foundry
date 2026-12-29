# Ses ve altyazı

[Video düzenle](film.tr.md) · [Ses ölçümü ve kayıtlar](sound.md) · [CLI ve MCP](assistants.md#finish-a-movie) · [English](#english)

**Çıktılar → Ses ve altyazı** ile bir MP4 açın. Yeni bir dosya için önce **Video düzenle** ekranında MP4 kaydedin. Kaynak en fazla 20 dakika ve 512 MiB olmalıdır. Tek görüntü akışlı SDR ve en fazla bir ses akışlı dosyalar desteklenir.

[İsteğe bağlı Whisper ve Piper kurulumu](speech.md) · [Optional local speech drafts](speech.md#english)

## Bir kayıt ekleyin

1. Bir konuşmanın başlayacağı kareye gidin ve **Kayıt ekle** ile kullanma izniniz olan dosyayı seçin. Tarayıcı kaydı okuyabilmelidir. Her kayıt en fazla 121 saniye sürebilir. Daha uzun anlatımı parçalara ayırın. İsteğe bağlı [yerel konuşma araçları](speech.md) ile metinden ses taslağı veya konuşmadan altyazı hazırlayabilirsiniz. Eklemeden önce dinleyin ve metni kontrol edin.
2. Başlangıcı ve kazancı ayarlayın. Kaynakta ortam sesi varsa **Video sesi** ayarını düşürüp kaydı dinleyin. Başka bir kayıt ekleyebilirsiniz.
3. **Ses efekti** ile kısa bir geçiş, tık veya vurgu yerleştirin. Kayıtlar ve efektler birlikte en çok 12 parçadır. Her ses videoya sığmalıdır.
4. Zaman çizgisinde dinleyin. Ses kullanım iznini kontrol edip **Yeni MP4 kaydet** seçin. Kaynak korunur. Ses değiştirildiğinde çıktı stereo AAC, 48 kHz olur. Görüntü yeniden kodlanmaz.

## Altyazı ekleyin

**SRT aç** ile bir UTF-8 dosyası alın veya **Altyazı ekle** ile başlangıç ve bitiş saniyelerini girin. Her bölüm en fazla iki satır ve toplam 240 karakter olabilir. Sade metin kullanın. 600 bölüme kadar zaman sırasını koruyun ve çakışmaları giderin. Yeni metinler önceki altyazı kanalını değiştirir. Yalnızca altyazı eklediğinizde mevcut ses kopyalanır.

Çıktı MP4 içinde seçilebilir bir altyazı kanalı taşır. Oynatıcınız bunu göstermiyorsa SRT veya WebVTT indirin. Altyazıların görüntünün üzerine kalıcı olarak yazılmadığını yayın öncesinde dikkate alın. Tarayıcı önizlemesi ile indirdiğiniz videoyu karşılaştırın.

## English

Choose **Exports → Sound and captions**. Pick a verified SDR MP4 of up to 20 minutes and 512 MiB. Seek, add an authorized voice recording or a sound effect, adjust the start and level, then preview. You can mix twelve recordings and effects in total. Each recording can last up to 121 seconds. Import a UTF-8 SRT or enter up to 600 ordered, non-overlapping cues of one or two lines and 240 characters each. To generate a draft voice or transcript, configure the optional [local speech tools](speech.md) and review the result. Choose **Save new MP4** and review the exported mix.

Picture packets are copied. New audio mixes use 48 kHz stereo AAC. Captions are toggleable MP4 text with separate SRT and WebVTT downloads. Caption-only edits copy existing audio. New cues replace existing subtitle tracks in the edited copy. Audio-only edits preserve them. The browser uses temporary local audio copies. The CLI stores imported WAVs in `.motion/finish-audio`. Read [privacy and retention](legal/overview.md) and [command examples](assistants.md#finish-a-movie).
