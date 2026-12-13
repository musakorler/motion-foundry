# Keep a 3D production for the next episode

[Türkçe](#bir-sonraki-bölüm-için-projeyi-sakla)

A production archive preserves a local source folder and an optional finished MP4. It works with original projects built outside the Studio, including character models, scene code, animation files, shaders, music and notes. Archive only material you have permission to use. Make a clean copy containing the files you want to keep. Extract a ZIP into a separate folder first. Remove credentials, private notes and dependencies you do not intend to copy.

## From chat

With an installed assistant that can run local commands, name the folder and the optional video explicitly.

> Archive the project in “Harbor source” as “Harbor 01” with its finished movie “Harbor.mp4”. Verify the archive and show its ID and model paths. Do not run any project scripts.

For a follow-up, keep the **full archive ID** and the exact case-sensitive model path.

> Use list_productions and verify_production for my Harbor 01 archive. Reuse the same pilot.glb in the new scene. Start with a 360p preview. Keep the previous camera rig and worldLock from my approved cinema export.

Path-based import and restore use the CLI. The MCP tools expose the production list and verification by ID. When an assistant cannot access your local files, run these commands from the Motion Foundry directory.

## From a terminal

Replace the sample paths and `ARCHIVE_ID` with your own values. The final argument on the first command is optional.

```sh
node src/cli.js production-import "./Harbor source" "Harbor 01" "./Harbor.mp4"
node src/cli.js productions
node src/cli.js production-show ARCHIVE_ID
node src/cli.js production-verify ARCHIVE_ID
node src/cli.js production-restore ARCHIVE_ID "./Harbor 02"
```

The last command checks the hashes and copies the source files into a **new** directory under an existing parent. The archive retains the optional movie separately. Its path is in `movie.file` and in `history`. Each title, sorted file list, content hash and movie record contributes to the archive ID. Reimporting identical inputs reuses the snapshot. Editing and importing the restored copy gives you another ID. Keep earlier IDs to revisit previous versions.

## Reuse an archived GLB

Get a complete editable scene with `node src/cli.js cinema-example`. Replace a part with a model reference like this, using an ID from `productions` and a path from `production-show`. Keep the part ID used by the camera, or update the camera subject too.

```json
{
  "id": "pilot",
  "shape": "glb",
  "model": { "archive": "ARCHIVE_ID", "path": "Cast/pilot.glb" },
  "keys": [{ "at": 0, "position": [0, 0, 0] }]
}
```

The local renderer accepts self-contained binary glTF 2.0 files up to 32 MiB per model and 48 MiB in total. It checks the file hash, binary ranges, image headers, node graph and geometry budgets before loading. It supports embedded static PNG and JPEG textures and bounded instancing. The first embedded animation plays when present. For best compatibility export uncompressed geometry with embedded images. External paths, data URIs, sparse accessors and unsupported extensions are rejected. Other formats such as multi-file `.gltf` may be archived and restored for editing in their original application.

Keep the archive ID and path stable when using a world lock. The archive pins the model bytes. Camera, pose, scale, light and continuity of action still require review. For a cinema sequel, use `read_cinema` with the **cinema export ID** to recover the approved scene and its `worldLock`. The **archive ID** identifies the source snapshot. It is not a clip ID for assembly.

## Storage and limits

- Snapshots live in `projects/productions/` under the local installation. Copy the whole directory to private backup storage. Save the IDs separately so a restored archive can be verified. Snapshots are not encrypted.
- The importer copies regular files as data and never runs their contents. Treat restored files as untrusted until reviewed. Empty directories, executable permissions, dotfiles, hidden dot-directories, `node_modules` and `__pycache__` are omitted. Symlinks, special files, unsafe names and common private key extensions are rejected. Plain text may still contain secrets.
- A source folder can include up to 4096 files, 512 MiB each, 2 GiB combined. Keep the optional final MP4 outside that folder to avoid storing it twice. It can be up to 512 MiB and one hour, with a single H.264, HEVC, AV1 or VP9 video stream decodable by your FFprobe installation.
- FFprobe checks the movie and counts frames on import. Use `production-verify` to compare every stored file against its SHA-256 digest. Review the actual film for editorial quality, motion and audio sync. Archiving does not publish anything or start a render.

## Bir sonraki bölüm için projeyi sakla

Özgün 3B modelleri, sahne kodunu, sesleri ve notları ayrı bir klasörde topla. ZIP dosyası varsa önce onu aç. Yalnızca saklamak istediğin ve kullanım hakkına sahip olduğun dosyaları seç. Parolaları, anahtarları ve gizli bilgileri çıkar. Asistanın bilgisayarında komut çalıştırabiliyorsa şu isteği kendi klasör ve dosya adlarınla kullan.

> “Liman kaynakları” klasörünü “Liman 01” adıyla ve “Liman.mp4” filmiyle birlikte yerel üretim arşivine kaydet. Dosyaları doğrula, arşiv kimliğini ve model yollarını göster. Projedeki betikleri çalıştırma.

- Yukarıdaki [terminal komutlarında](#from-a-terminal) son MP4 yolu isteğe bağlıdır. `production-show` ayrıntıları, `production-verify` dosya bütünlüğünü gösterir. FFprobe içe aktarımda kareleri sayar. Filmin sanatsal niteliği ve ses uyumu ayrıca değerlendirilir.
- `production-restore` kaynakları henüz var olmayan yeni bir klasöre çıkarır. Ayrı eklediğin MP4 arşivde kalır. Yolunu `movie.file` alanından veya `history` çıktısından bulabilirsin. Yeni kopyayı düzenleyip tekrar arşivlediğinde önceki sürüm korunur.
- Devam filminde model için aynı 64 karakterlik arşiv kimliğini ve aynı dosya yolunu kullan. Onaylanmış sahnenin `worldLock` değerini `read_cinema` ile sinema çıktısı kimliğinden al. Aynı model dosyasını kullanmak ışık, hareket ve kadraj sürekliliğini tek başına garanti etmez.
- Doğrudan sahneye eklemek için gömülü PNG veya JPEG dokulu, sıkıştırılmamış GLB kullan. Sınır model başına 32 MiB, toplam 48 MiB. Diğer biçimleri kaynak olarak saklayıp özgün uygulamasında düzenleyebilirsin.
- `projects/productions/` dizininin tamamını ve arşiv kimliklerini özel bir konuma yedekle. Dosyalar şifrelenmez. Gizli nokta dosyaları ve bağımlılık klasörleri kopyalanmaz. Geri çıkardığın kodu çalıştırmadan önce incele.
