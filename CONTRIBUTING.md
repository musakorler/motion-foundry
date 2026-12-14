# Katkıda bulunma · Contributing

Bir hata için [kayıt açın](https://github.com/musakorler/motion-foundry/issues/new/choose). Güvenlik ve gizlilik bulguları için [özel bildirim yönergelerini](SECURITY.md) izleyin. Gerçek projeler yerine sorunu gösteren küçük, yapay bir örnek hazırlayın. Başka kişilere ait kayıtları veya erişim bilgilerini paylaşmayın.

## Before opening a pull request

1. Read the [local-use license](LICENSE.md) and [development notes](docs/develop.md). Include only work you have permission to share. State any third-party sources and applicable terms.
2. Use a clean folder, install the locked dependencies with `npm ci`, then run `npm run setup` and `npm test`. Run the relevant smoke tests. For a UI change check Turkish and English, keyboard navigation, reduced motion and narrow screens. See [accessibility](docs/accessibility.md).
3. Rebuild the single-file editor with `npm run build:portable` when its sources change. Confirm it works without a server with `npm run smoke:portable`.
4. Inspect the staged diff and filenames. Exclude project data, personal paths, real recordings, credentials, configuration and diagnostic logs. Describe which operating systems and clients you actually tested. Keep interactions respectful and discuss the change itself.

Issues and pull requests are public. Do not request private correspondence, payment information or access tokens in a public thread.
