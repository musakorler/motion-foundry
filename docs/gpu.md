# Yerel 3B çizimde grafik işlemcisi seçimi

Varsayılan Three.js dışa aktarımı Chrome içinde SwiftShader ile çalışır. Bilgisayarın kendi grafik sürücüsünü denemek isterseniz yalnızca o oturum için `MOTION_GPU=auto` kullanın. Seçim Three.js sahnelerine, 3B bina kütlesine, sinema çekimlerine ve [ışık ve malzeme sahnesine](realism-scene.md) uygulanır. Canvas hikâyeleri, Blender, yerel yapay zekâ modelleri ve FFmpeg kodlayıcıları kendi ayarlarını korur.

Tek bir çıktı için Studio’daki **3B ışık ve malzeme** ekranında **Dışa aktarırken GPU hızlandırmayı dene** seçeneğini işaretleyin. CLI ve MCP üzerinden aynı sahne için `accelerate` değerini `true` olarak ayarlayabilirsiniz. Bu sahnenin `report.json` dosyasındaki `qa.backend` alanı seçilen yöntemi gösterir.

**macOS ve Linux** için proje klasöründe çalıştırın.

```sh
MOTION_GPU=auto npm start
```

**Windows** için aşağıdaki PowerShell komutu ayarı yalnızca alt süreçte kullanır.

```powershell
cmd.exe /d /c "set MOTION_GPU=auto&& npm start"
```

Önizleme açık tarayıcınızda, üretim ise ayrı bir yerel Chrome oturumunda çalışır. Üretim sekmesinde WebGL 2 ile renk yazılıp geri okunur. Işık ve malzeme sahnesi için kayan noktalı görüntü tamponu da kontrol edilir. Seçilen sahnenin ilk karesi oluşturulup okunur. Başlatma veya ilk kare denemesi başarısız olursa program yeni bir oturumda bir kez SwiftShader ile dener. Kodlama başladıktan sonra işi otomatik olarak yeniden başlatmaz.

`Chrome auto` tarayıcının seçtiği yolu gösterir. `hardware-reported` tarayıcının tanınan bir grafik sürücüsü bildirdiği, `software` yazılım tabanlı çizim kullanıldığı, `unverified` sürücü türünün belirlenemediği anlamına gelir. Ham aygıt adı rapora yazılmaz. Hız, donanım ve sahneye göre değişir. Kısa bir denemede görüntüyü ve süreyi karşılaştırın. Farklı sürücüler renk, kenar yumuşatma ve gölgelerde küçük farklar oluşturabilir.

## Developer use

The Three.js adapter accepts `preferGPU: true` to let Chrome choose a graphics backend. An omitted preference follows `MOTION_GPU=auto`. An explicit `false` requests SwiftShader. The default software path does no extra frame rendering. With auto selection the first validated JPEG is sent directly to FFmpeg so the cinema framing counters advance only once.

Use the optional `onBackend(info)` callback to inspect the selected route. `requested` is `auto` or `swiftshader`, `selected` is `chrome-auto` or `swiftshader`, and `device` is `hardware-reported`, `software` or `unverified`. The `fallback` field records `launch`, `webgl2`, `float-buffer`, `readback` or `first-frame` if selection falls back to a fresh software session. Otherwise it is null. This is driver information, with no throughput guarantee.

Run `node --test tests/gpu.test.js` for deterministic startup and fallback checks. Run `node tests/gpu-smoke.js` after base setup for a local 48-frame render, decode and backend report. A second check disables WebGL on one temporary launch and verifies a fresh SwiftShader session. Each run uses temporary local files.
