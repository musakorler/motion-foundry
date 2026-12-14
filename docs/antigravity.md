# Google Antigravity CLI · agy

Bu isteğe bağlı entegrasyon, Motion Foundry’yi Antigravity sohbetinde kullanılabilir hale getirir. Yalnızca Antigravity kullanıyorsanız seçin. Codex veya Claude Code kurulumu için `agy` gerekmez.

## Türkçe kurulum

1. [Google Antigravity](https://antigravity.google/) üzerinden edindiğiniz resmi CLI’ı kullanın. Terminalde `agy --help` ile kontrol edin. Motion Foundry bu istemciyi indirmez ve Google hesabınıza giriş yapmaz.
2. [Kurulum gereksinimlerini](setup.md) inceleyin. Aşağıdaki komut yerel araçları kurar, örnek MP4 üretir ve kullanıcı düzeyinde bir beceri ile MCP sunucusu kaydeder. Bu ayarlar aynı kullanıcıya ait tüm projelerde ve Antigravity uygulamasında görülebilir.

```sh
npx --yes https://github.com/musakorler/motion-foundry/releases/download/v1.6.0/mf.tgz agy
```

3. Yeni bir Antigravity sohbeti açın. Açık oturumda becerileri yenilemek için `/skills reload` kullanabilirsiniz. `/mcp` içinde `motion-foundry` bağlantısını ve araçları kontrol edin. Örnek istek aşağıdadır.

> /motion-foundry Bir avluya sabah ışığı düşsün. Altı saniyelik yatay bir video istiyorum. Yalnızca yerel çalış. Önce planı göster.

Önceden kurulmuş, değiştirilmemiş bir GitHub sürümünüz varsa çalışan render işlemlerini bitirin ve yukarıdaki komutun sonuna `--upgrade` ekleyin. Farklı bir istemci için aynı sürümü daha önce kurduysanız yeni istemciyi seçmeniz yeterlidir.

## English setup

Use the command above with an existing, trusted `agy` executable on PATH and the [standard prerequisites](setup.md). The installer checks the local app and demo, installs a global skill, and asks the official CLI to register a local stdio server. Start a fresh Antigravity CLI session, inspect `/mcp` and try `/motion-foundry Plan a six-second daylight study using only local tools. Show the plan first.`

### What changes

- The skill lives at `~/.gemini/config/skills/motion-foundry/SKILL.md`. The [global skill location](https://antigravity.google/docs/skills/) is shared with the Antigravity App and takes precedence over a skill with the same name in `~/.agents/skills`.
- The [global MCP configuration](https://antigravity.google/docs/mcp/?tab=cli) lives at `~/.gemini/config/mcp_config.json`. Registration uses `agy mcp add motion-foundry -- <absolute-node-path> <absolute-mcp-entry>` with literal arguments. The installer checks the resulting entry. It leaves the workspace MCP file untouched. Close other configuration editors while registering.
- A missing CLI, unreadable settings, a disabled registration or a name collision stops registration. Inspect the named entry locally. Keep other servers and credentials private. The installer does not enable a disabled server. If the local skill was installed before a registration error, correct the underlying problem and retry. File checks do not prove an active client connection.
- The CLI is a separate assistant. Review its data policy and permissions before sharing prompts, attachments or private projects. Local rendering concerns the renderer. Your chat provider can still process messages. See [tool approval and data transfer](mcp-discovery.md).

To disconnect, inspect `agy mcp list` and run `agy mcp remove motion-foundry` only for this installation. Move the named global skill directory outside the skills folder and reload skills. Other clients may share the underlying Motion Foundry installation and your projects. Keep that folder intact.

The installer tests use an isolated simulated CLI. They check argument handling, config collisions and persistence without signing into a Google account. Verify the live connection in your own client.
