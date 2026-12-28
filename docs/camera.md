# Sahneye özel kamera hareketi

**Tanıtım → Kayıtlı projeyi aç** ile [Gün ışığı](../examples/camera.json) örneğini seçin. İlk üç saniyede 2B çizim zemine yaklaşır. İkinci planda kamera 3B modelin etrafında dönerken uzaklaşır. Örnek sessizdir ve 24 fps hızında 144 kare sürer.

1. Plandaki bir çizim veya modelde **Kamera hareketini ayarla** seçeneğini açın. Başlangıç ayarı %100’den %120’ye yaklaşır.
2. **İlk kare** ve **Son kare** ile iki ucu kontrol edin. Sürgüyü değiştirince önizleme o kareye gider. Yakınlığı ve kaymayı artırdığınızda çizimin kenarları kırpılabilir. Başlık ve açıklama kendi alanlarında kalır.
3. **Hız eğrisi** için **Yumuşak** seçeneği iki uçta da yavaşlar. **Sabit hız** eşit adımlarla ilerler. **Hızlan** ve **Yavaşla** tek uçta hızı azaltır. Aynı iki kadrajı seçerseniz kamera sabit kalır. Güneş, akış ve diğer sahne hareketleri devam eder.
4. **Projeyi indir** ile ayarları saklayın. **Araçları incele** ile güncellenen planı kontrol edin. Kutuyu kapatırsanız o sahnenin özgün kamera davranışı geri döner.

Kamera ayarları Tanıtım ekranındaki tipografi çizimi, akış, rüzgâr ve gün ışığı sahneleri içindir. Grafik değerleri, kapanış ve çekim katmanları bu ayarları kabul etmez. 3B’den 2B’ye geçince dönüş açısı kaldırılır. 3B önizleme için WebGL 2 gerekir.

## Işık ve renk

**Tanıtım** planında bir 3B gün ışığı veya rüzgâr sahnesi seçin. **Işık ve renk** bölümünden gölgeyi kapatabilir, HDR çevre ışığını, atmosferi, ışık halesini veya renk düzenlemesini açabilirsiniz. Özgün görünümde gölge haritası açık, diğer dört ek ayar kapalıdır. Bu ayarlar başlıkları, diğer sahnelerin rastgelelik değerini ve müziği değiştirmez. Örnek pavyona geçmeniz gerekmez.

## Camera moves in Studio, CLI and MCP

In **Promo → Open saved project**, choose [the daylight example](../examples/camera.json). Enable **Customize camera move** to edit each drawing separately. Use **First frame** and **Last frame** to inspect the endpoints. Save the project to keep edits. The 3D view moves the Three.js camera. In 2D the vector drawing is composed inside a fixed viewport. Titles stay independent.

Use `promo.points[].cameraMove` in a brief and `promo.scenes[].cameraMove` in a project. Run `node src/cli.js brief examples/camera.json` or call `plan_brief` with the example. Review and validate edited projects with `validate_project`. Follow the [usual review process](tool-review.md) before rendering.

| Field | Accepted values |
| --- | --- |
| `from`, `to` | Required poses on the first and last visible frame. Each shot uses its own frame boundaries. |
| `zoom` | Integer from 75 to 175 in each pose. 100 gives the reference view. |
| `x`, `y` | Optional integers from −25 to 25, default 0. Positive values pan right or down as a percentage of the drawing width or height. |
| `orbit` | Optional integer from −30 to 30 degrees about the model, default 0. Supported only for `wind3d` and `daylight3d`. |
| `easing` | Required. Choose `linear`, `smooth`, `ease-in` or `ease-out`. |

Supported scenes are `type`, `flow`, `wind`, `daylight`, `wind3d` and `daylight3d`. Omitting the whole move preserves the original behavior. Camera settings do not affect the seed for other drawings or the score.

For `daylight3d` and `wind3d` only, the optional `environment` object sits alongside `cameraMove`. Keys are boolean. The default is `{"shadowMap":true,"hdri":false,"atmosphere":false,"bloom":false,"grading":false}`. Change only the required keys. The HDR environment uses a generated panorama, the atmosphere uses depth fog and post-processing applies only to the model. A change requires a fresh tool review.
