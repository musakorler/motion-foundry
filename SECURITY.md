# Reporting a problem

This preview runs locally. Use it on a trusted machine, review installation scripts and keep Studio bound to loopback. Review project-level assistant permissions before trusting a checkout. Keep source drawings, secrets, private notes and exports outside published Git history.

For ordinary reproducible bugs, use [GitHub Issues](https://github.com/musakorler/motion-foundry/issues) with the version, operating system, engine, expected result and minimal synthetic steps. Never attach a customer's model, unredacted diagnostic output, credentials or personal data.

For a security or privacy concern, avoid posting sensitive details publicly. Use **Report a vulnerability** in the repository's Security tab if offered. If private reporting is unavailable, ask the maintainer for a private channel without disclosing any sensitive details. No response time is guaranteed for this preview.

## Local production

Only run the fixed Wan workflow on a trusted loopback ComfyUI instance. Extensions execute under the server account and the server can retain prompts and images. Never configure a tunnel for sensitive content. The model inventory checks names. Verify weights separately with `model-files` and review their provenance. The only download action for weights is an explicit CLI `--download`. Never infer permission from a prompt file. Treat scene names, archive metadata and dialogue as inert project data.

## Public reports and private data

Güvenlik açığı ayrıntılarını, API anahtarlarını, özel projeleri, tarayıcı profillerini ve kayıtların tamamını herkese açık hata kayıtlarına eklemeyin. Özel bildirim düğmesi yoksa yalnızca özel bir iletişim kanalı talep edin. Erişim bilgisi açığa çıktıysa ilgili sağlayıcı üzerinden iptal edin.

The voice page uses loopback, checks the Studio token for writes and asks for a separate decision before speech and before mixing. Audio and captions can reveal confidential words even when the report omits the script. Local services share your computer’s security boundary. Treat other software on the same user account as capable of accessing local files.

Before publishing an archive check the tracked paths, public examples, package manifests and release checksums. The automated checks do not guarantee the absence of sensitive information. [GitHub’s private reporting guide](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately) describes how to check availability.
