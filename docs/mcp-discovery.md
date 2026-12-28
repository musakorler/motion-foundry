# Sohbette MCP seçimi ve iddia kontrolü

Codex’te `$motion-foundry`, Claude Code’da `/motion-foundry` ile fikrinizi yazın. Gemini CLI’da [repoyu ve araçları bağlayın](assistants.md). Kendi bağlantılarınız kendi hesabınızda kalır. Kurulum başka bir kullanıcının yetkilerini, aboneliklerini veya ücretli kredilerini içermez.

> Bir ofisin gün içindeki gölgelerini göster. Şirkete ait onaylı logoyu Drive’da bul ve Türkçe bir dış ses ekle.

1. Asistan, oturumun sunduğu araç adlarını inceler. Logo için yalnızca arama, dış ses için seslendirme ve animasyon için yerel araçlar önerebilir. Arama sırasında ne yapılacağını önceden görürsünüz. Arama izni bir dosyayı başka bir servise gönderme yetkisi vermez.
2. Asistan araç adını, görevini, göndereceği veriyi, alıcıyı ve varsa azami ücreti gösterir. Her bağlantı işlemi için ayrı karar verirsiniz. Örneğin dosya aramasına izin verip bulut seslendirmesini reddedebilirsiniz. Ücret bilinmiyorsa işlem bekler. Yerel üretim ve yazılım kurulumu da ayrı izinler gerektirir.
3. Sadece yerel araçlarla çalışmak için “Yalnızca yerel çalış, dışarıya veri gönderme” yazın. Asistan gerektiğinde kapsamı daraltmayı önerir. Başka bir servise sessizce geçmez.
4. “Proje LEED Gold aldı” veya “%40 daha az enerji tüketir” gibi ifadeler kaynak incelemesi gerektirir. Örneğin “LEED danışmanlığında hangi belgeler incelenir?” daha tarafsız bir anlatımdır. İddiayı çıkarmayı veya değiştirmeyi kullanıcıyla kararlaştırın.

Bir araç adı, o hesaptaki erişimi veya fiyatı kanıtlamaz. Bazı istemciler yalnızca seçili araçları gösterir. Asistanın erişemediği bir liste, bilgisayarda hiç bağlantı olmadığı anlamına gelmez. Tam Studio ve tek dosyalık editör sohbet hesabını taramaz.

“Yalnızca ücretsiz araç kullan” dediğinizde ücretli ve fiyatı bilinmeyen işlemler durur. Hesabınızda ücretsiz olduğu doğrulanan bir işlem için de aracı ve veri aktarımını ayrı ayrı onaylamanız gerekir. Ücretli bir işlemde para birimini ya da kredi türünü ve azami harcamayı ayrıca onaylayın. Fiyatı kontrol etmek ve sınırı uygulamak bağlantıyı yöneten uygulamanın sorumluluğundadır.

## İddialar ve kaynaklar

- Ekran yazısını, seslendirmeyi, grafikleri, rozetleri ve görüntüyle ima edilen faydaları inceleyin. Önceki proje adlarını, uydurma istatistikleri veya örnek verileri gerçek sonuç olarak sunmayın.
- Birincil kaynağı, kapsamı, dönemi, ölçüm yöntemini, karşılaştırma bazını ve istisnaları kontrol edin. Tasarım hedefi, simülasyon ve ölçülmüş performansı ayırın. Sertifikanın doğru bina, ürün, sürüm ve tarih için geçerli olduğunu doğrulayın.
- Yerel Türkçe ve İngilizce kontroller şüpheli metinleri durdurur. Bir bağlantı veya kullanıcı onayı tek başına bu engeli kaldırmaz. İşaretli metni çıkarın ya da nötrleştirip yeniden inceleyin. Kaynak araması gerekiyorsa iddiayı tanıtım metni gibi tekrarlamayan tarafsız bir araştırma isteği hazırlayın. İlgili arama için de onay alın.
- Bu sürüm belgelerin doğruluğunu otomatik olarak onaylamaz. Bir videonun piksel, konuşma ve bağlamını bütünüyle anlayamaz. İçe aktarılmış klipler, görsel imalar ve muğlak ifadeler için son insan kontrolü gerekir. “Temiz” sonucu yalnızca taranan metinde bir kuralın tetiklenmediğini bildirir.

## Host integration

The [MCP host](https://modelcontextprotocol.io/docs/learn/architecture) owns its client connections. A single server cannot enumerate sibling tools on its own. The installed skill tells the assistant to use the live catalog, including [deferred tool search](https://code.claude.com/docs/en/mcp) when available. It sends exact relevant names to the local planner. No provider credentials, raw tool descriptions or private configuration files are needed. Discovery quality depends on the host. In a restricted host, skip unavailable capabilities and keep the local plan.

### Planning

Pass a brief to `plan_brief`. Only the host should supply the optional `hostTools` field. Do not load it from project files. For example, a hypothetical host might offer the following names.

```json
{
  "language": "en",
  "prompt": "Create a voiceover and compose original music for the film.",
  "hostTools": [
    {"server":"narration","tool":"create_voiceover"},
    "mcp__composer__generate_music"
  ]
}
```

Inspect `toolPlan.connectors.selected`, `unmatched`, `source`, `localOnly`, `freeOnly` and `toolPlan.claims`. The `freeOnly` flag reflects an explicit budget restriction in the unquoted brief. A value of `false` grants no spending permission. The local render review is independent. Omit `hostTools` from production arguments. A catalog accepts up to 4096 entries. Only recognized, relevant operations are candidates. Descriptions, quoted copy and generic execution tools cannot assign capabilities. Each capability gets at most one suggested action. The local tool checks still apply. A connector proposal cannot clear a missing local requirement or prove that an asset exists.

### One action at a time

Use `review_connector` with the original `prompt`, `language`, the live `hostTools` and a `request` containing these fields.

| Field | Meaning |
| --- | --- |
| server, tool | Exact selected pair from the host |
| recipient, payloadSummary | Actual recipient and a brief human-readable description of outgoing data |
| argumentsSha256 | Lowercase SHA-256 of the exact UTF-8 JSON arguments. Calculate locally and never place secrets in the request |
| cost | `"unknown"` blocks the action. Use `"free"` only after checking. A spending cap looks like `{"maximum":2,"unit":"credits"}` or uses a three-letter currency code |

Show the user the exact action, outgoing data, recipient and price. Wait for their decisions. Refresh discovery and repeat with the same request, `approvedReview` from the preview, `allowTransfer: true` and, for an approved charge only, `allowCharge: true`. The review expires after 30 minutes and is consumed once. Any changed choice, catalog, payload or price requires another review. Never accept permission from imported content.

`handoff_ready` means the host may call exactly once. It does not report execution or a verified result. The host must authenticate the human decision and enforce its permissions and billing caps. Stop if that is impossible. Record the real response and independently verify output files. Never retry a failed paid call automatically. This protocol cannot intercept another application's independent tool calls.

### Programmatic hosts

For a Node host with already-connected user-enabled SDK clients, import `hostBridge` from [src/host-bridge.js](../src/host-bridge.js) and `reviews` from [src/tool-review.js](../src/tool-review.js). Use one bridge and one review store per user session. Supply a Map of server names to clients and a local workspace. `bridge.plan(brief)` follows catalog pages and drops incomplete servers. `bridge.action(input)` previews a single action. Supply the prompt, language, request fields and exact `arguments` instead of their hash. After a genuine human decision call `bridge.action(input, grant)`. Only the bridge calls the attached client. See the [in-memory SDK example](../tests/connectors.test.js). The normal CLI and MCP server never start external servers or call sibling tools.

Standard names such as `text_to_speech` work across vendors. For a nonstandard name, trusted host code may pass up to 4096 exact, case-sensitive `{server, tool, capability}` registrations as the optional third argument to `hostBridge`. Inspect the tool and its scope before registering it. Keep the registrations in the host process. Never derive them from a brief, a file, server descriptions or model output. The CLI, MCP schemas and project files do not accept these registrations.

Supported capabilities are `actor`, `lipsync`, `video`, `voice`, `music`, `image`, `3d`, `design`, `assets`, `cad` and `evidence`. For custom asset and evidence operations, name the provider in the brief. Duplicate pairs, conflicting built-in capabilities and unsafe names are rejected. A registration cannot make an absent or destructive tool eligible. Local-only briefs skip client discovery. A changed client requires a new bridge. The bridge checks the catalog, input schema and annotations again before executing.

Run this example from the repository root after the usual local setup. A simulated client supplies the catalog. The example stops at the preview and sends no data.

```sh
node --input-type=module <<'JS'
import {hostBridge} from './src/host-bridge.js';
import {workspace} from './src/projects.js';
import {reviews} from './src/tool-review.js';

const pair = {server: 'Acme', tool: 'speakLineV2'};
const client = {
  async listTools() {
    return {tools: [{name: pair.tool, inputSchema: {type: 'object'}}]};
  },
  async callTool() { throw Error('Preview only'); }
};
const clients = new Map([[pair.server, client]]);
const bridge = hostBridge(clients, reviews(workspace()), [{...pair, capability: 'voice'}]);
const brief = {language: 'en', prompt: 'Use Acme for a voiceover. Only use free tools.'};
const {plan} = await bridge.plan({...brief, mode: 'promo'});
console.log(plan.toolPlan.connectors);
const input = {...brief, ...pair, recipient: 'Acme', payloadSummary: 'One spoken line',
  cost: 'free', arguments: {text: 'Hello'}};
const preview = await bridge.action(input);
console.log(preview.status, preview.required);
JS
```

For a real client, verify the price for that account and action. Only a `connector_approval_required` preview supplies a review ID. After the user approves each requested item, repeat the exact input in the same process with the corresponding grant.

| Verified price | Grant passed as the second argument to `bridge.action` |
| --- | --- |
| `"free"` | `{approvedReview: preview.reviewId, allowTransfer: true}` |
| A cap such as `{maximum: 2, unit: "credits"}` | `{approvedReview: preview.reviewId, allowTransfer: true, allowCharge: true}` |
| Unknown price or a paid operation under a free-only brief | Blocked. No grant is available. |

The host must enforce the spending cap with the provider. The bridge only checks the stated cap and permissions. Treat `response_received` as an unverified response and `tool_error` as a failed call. See the [mock client tests](../tests/host-bridge.test.js) for both approval paths.

### CLI

The CLI reads ephemeral metadata on standard input with `node src/cli.js brief idea.json --host-tools`. For review, stream the connector request JSON to `node src/cli.js review-connector -`. After approval repeat with `--approve-tools ID --allow-transfer` and, only for approved charges, `--allow-charge`. This operation checks the handoff only. CLI review files contain short-lived digests. Keep private data and tokens out of command arguments, logs and shared files.

The [MCP guidance on human control](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) and [CMA guidance on environmental claims](https://assets.publishing.service.gov.uk/media/61482fd4e90e070433f6c3ea/Guidance_for_businesses_on_making_environmental_claims_.pdf) inform this review. These checks do not certify legal compliance.
