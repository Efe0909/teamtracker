# 87 — `Logged<T>`: alan olaylarını taşıyan Writer monad

**Durum: uygulandı (temel)** (2026-10-22). `crate::log`, kalıcı veriyolu ve
teams/pillars örnek dönüşümü hazır; diğer domain yazmaları kademeli dönüştürülür.
KNOW-424 kararı, KNOW-397'nin halka tampon taslağının yerine kalıcı yazımı seçti.
KNOW-427 saklamayı 48 saatle, budama aralığını 12 saatle sınırlar.
İzleyici/KPI/MCP tüketicileri henüz yok; tek abone `domain_events` yazıcısı.

## 1. İş

Backend eylemleri tipli **alan olayı** (`DomainEvent`) üretsin; olaylar commit sonrası
`domain_events` tablosuna kalıcı yazılsın. Gelecekteki tüketenler:

- **İzleyiciler (watcher)** — oturumda canlı sayaç, özet satır kalıcı (KNOW-397 §2).
- **MCP** — olayları ek bilgi kaynağı olarak ayrık Rust sözleşmeleriyle okur (salt okunur,
  KNOW-396).

Logger "MCP ne yaptı" kaydı **değildir**. Olaylar diske yazılır (KNOW-424);
kalıcılık yeniden başlatmaya dayanmasıdır, saklama 48 saatle sınırlıdır (KNOW-427).

`Logged<T>` bu olayları üreten fonksiyonların dönüş tipi: değer + o değeri üretirken olan
olaylar. Biriktirici değil — her fonksiyon kendi anlamlı işinin olaylarını döner, `bind`
anlamlı işleri birleştirir.

## 2. Değişmezler

Kod incelemesi bu listeye karşı yapılır. Biri bozuluyorsa değişiklik spec'i de değiştirir.

1. **Alan fonksiyonu yayınlamaz.** Olay üretir, döner. Veriyolunu (`EventBus`) yalnız kenar
   (handler) görür.
2. **Veritabanı değişikliğinin olayı `commit` başarılı olduktan SONRA yayınlanır.** Geri
   alınan yazma sayılmaz. Domain kendi transaction’ını açar ve commit eder; handler
   `Result<Logged<T>>` sonucunu aldıktan sonra `emit` eder. Aynı-transaction outbox yok.
3. **Bellek içi değişikliğin olayı değişiklik olduğu anda yayınlanabilir** (zaten kesin).
   Aynı handler'da DB yazması da varsa bellek değişikliği commit'ten sonra yapılır; yoksa
   commit düşünce bellek değişmiş ama olay düşmüş olur.
4. **Olay sırası yürütme sırasıdır.** `bind` sırayı korur.
5. **`into_inner` olay düşürür ve yasaklıdır** (§6). Her istisna `#[allow]` + gerekçe taşır.
6. **Olay servis düzeyindedir.** Domain şemayı bilmez; veri erişimi
   `db/<alan>.rs` arayüzünden geçer. `Entity` tabloların aynası değildir;
   `Change.field` servis girdi/yama tipindeki alan adıdır (ör. `TeamPatch.name` →
   `"name"`), SQL kolonu değildir. `UserOp::Avatar` alanı `"avatar"`,
   `MaterialPatch.chosen` alanı `"chosen"` olur; depolamadaki alan adları türetilmez.
   Olay domain fonksiyonunun anlamlı işini anlatır;
   DAL’ın kaç satır yazdığı olay sayısını belirlemez. HTTP düzeyi de değildir: `(Provider, Added)`,
   `(Material, Changed { field: "state" })`; "POST /api/…" değil. Sayfa yükleme, yeniden çekme, okuma olay üretmez.
7. **Olay kişisel veri taşımaz.** Kimlikler (`Uuid`) ve izleyici koşullarının ihtiyaç duyduğu
   alan değerleri (`material.type`, `pillar_id`…) evet; telefon, e-posta, serbest metin gövdesi
   hayır. `Attr`: `None`, `Bool(bool)`, `Int(i64)`, `Id(Uuid)`, `Tag(String)`,
   `Withheld`. `DomainEvent.key` UUID’siz servis nesnesinin kod sabiti anahtarıdır
   (ör. LLM feature adı); serbest metin veya kişisel veri içermez. `Tag` yalnız
   kapalı, kişisel olmayan enum değerleri içindir; kullanıcı
   girdisi değildir. Serbest metin değişiminde iki uç da `Withheld` olur; değer
   saklanmaz (null ↔ metin geçişinde de). Metin gerekiyorsa okuyan taraf kimlikten çeker — okuma anındaki yetkiyle.
8. **`DomainEvent` dışarı çıkmaz.** MCP ve ön yüz olayı değil, tipli projeksiyonu görür
   (KNOW-397 §3).
9. **Olay metin değil, komuttur.** İşlem kodu `(Entity, Verb)`, işlenenler `id` + `refs` +
   `change`. Cümleyi her tüketici kenarda kendisi kurar (§4.3).

## 3. Tip

```rust
/// Değer + onu üretirken olan alan olayları.
#[must_use = "olaylar yayınlanmadan düşer: bind, into_parts ya da gerekçeli into_inner"]
pub struct Logged<T> {
    value: T,
    events: Vec<DomainEvent>,
}

impl<T> Logged<T> {
    /// Olaysız değer (monad `pure`).
    pub fn pure(value: T) -> Self;
    /// Değer + tek olay — alan fonksiyonlarının olağan dönüşü.
    pub fn new(value: T, event: DomainEvent) -> Self;
    /// Olay ekle (zincirleme).
    pub fn with(self, event: DomainEvent) -> Self;

    /// Değeri dönüştür, olaylar aynen.
    pub fn map<U>(self, f: impl FnOnce(T) -> U) -> Logged<U>;
    /// Monad bind: f'in olayları bizimkilerin ARDINA eklenir.
    pub fn bind<U>(self, f: impl FnOnce(T) -> Logged<U>) -> Logged<U>;
    /// Async ve hata dönebilen bind. f hata dönerse bütün olaylar düşer
    /// (DB tarafında transaction da geri alınıyor — §2.2).
    pub async fn bind_async<U, E>(
        self, f: impl AsyncFnOnce(T) -> Result<Logged<U>, E>,
    ) -> Result<Logged<U>, E>;

    /// Kenar: değer ve yayınlanacak olaylar.
    pub fn into_parts(self) -> (T, Vec<DomainEvent>);
    /// Olayları DÜŞÜRÜR. clippy ile yasak (§6).
    pub fn into_inner(self) -> T;
}
```

- `AsyncFnOnce` Rust 1.85'ten beri kararlı; kapanış `&mut tx` ödünç alabiliyor.
- Hata yolu monad içinde değil, dışında: `Result<Logged<T>, AppError>`. `?` hatanın bind'ı.
  `Logged<Result<…>>` kullanılmaz.
- Okuma fonksiyonları `Logged` dönmez.

### Monad yasaları

`pure(a).bind(f) == f(a)`, `m.bind(pure) == m`,
`m.bind(f).bind(g) == m.bind(|x| f(x).bind(g))` — değer ve **olay sırası** dahil. Birim
testi bu üçünü olay sırasıyla birlikte doğrular (§7).

## 4. `DomainEvent`

Olay bir **komut satırı** gibidir: işlem kodu `(Entity, Verb)`, işlenenler kimlikler.
Olay başına tip ya da sabit tanımlanmaz; iki küçük enum'un çarpımı olay kataloğudur.

```rust
/// Servisin adlandirdigi alan kavramlari (39). Serde adi SABIT: tuketiciler bu adla saklar,
/// Rust tipi yeniden adlandırılınca bozulmaz.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Entity { Record, Action, Card, Node, Team, Member, Participant, TeamNode,
                  Event, Material, Provider, Role, User, … }

/// Az ve genel (~6–8). Yeni fiil yalnız `Changed { field }` gerçekten okunmaz
/// olduğunda eklenir; derleyici ele alınmayan her yeri gösterir.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Verb { Added, Changed, Deleted, Disabled, Moved, Closed, Merged }

/// Bir işlenenin olaydaki rolü — konumla tahmin edilmez.
pub enum Role { Of, From, To, With }

pub struct DomainEvent {
    pub entity: Entity,
    pub verb: Verb,
    pub id: Uuid,                        // servisin bildiği kimlik; UUID’sizse nil
    pub key: Option<String>,             // yalnız kod sabiti servis anahtarı
    pub refs: Vec<(Role, Entity, Uuid)>, // diğer işlenenler
    pub change: Option<Change>,          // yalnız Changed
}

/// Alan geçişi. Değer yalnız küçük/enum (§2.7): durum, bayrak, kimlik.
pub struct Change { pub field: &'static str, pub from: Attr, pub to: Attr }
```

Katalog servis yazma fonksiyonları, girdi/çıktı tipleri ve hata kodlarından çıkarılır;
şema taraması gerekçe değildir. Servis bağımsız nesne olarak adlandırıp kimliğiyle
çalışıyorsa Entity olur. Aynı fiziksel depolamayı kullanan servis kavramları ayrılabilir;
bir kavram çok sayıda depolama işlemi gerektirebilir.

39 kavramın servis dayanakları:

| Kavramlar | Servis sözleşmesi / örnek |
|---|---|
| User, Role, ScopeGrant | admin `NewUser`, `UserOp::GrantScope`, `RoleIn`; `user_exists`, `role_exists` |
| Node | nodes `NewNode`, `NodePatch`, create/patch/delete |
| Team, Pillar, TeamNode | teams `NewTeam`, `TeamPatch`, `PillarPatch`, link_node/unlink_node |
| Member | home `MemberIn`, set_member/drop_member; team ve user kimlikleri |
| Record, Action | records `NewRecord`, `RecordPatch`, `NewAction`, `ActionPatch` |
| Participant, JoinRequest | records add/remove_participant, join/cancel_join/decide_join; events put/remove_participant |
| Card | cards `CardIn`, signup/vote/attach; kartın türüne göre anlamlı alan değişimleri |
| Chat, Message | chats authorize_read/feed/post, `NewMessage`, `Posted.id`; Chat referans hedefidir, iç oluşturma olay değildir |
| Attachment | attachments upload/delete/add_tag/remove_tag; `AttachView` |
| Event, Checkpoint, CheckpointRequest, Widget | events `NewEvent`, `EventPatch`, `NewCheckpoint`, `CheckpointPatch`, `NewRequest`, `NewWidget`; `checkpoint_state` |
| Material, Provider | events `NewMaterial`, `MaterialPatch`, `NewProvider`, `ProviderPatch`, `PurchasedPatch`; purchasing `OfferIn` aynı Provider teklif kavramıdır |
| MaterialSuggestion | events/context/materials reject_suggestion/decide; ayrı öneri kimliği |
| Vendor | purchasing `VendorIn`, `VendorPatch`; `vendor_exists`, `vendor_merged` |
| Invoice, ReimbursementClaim | finance `InvoiceIn`, `DecisionIn`, `ClaimIn`, `ClaimPatch`; `claim_exists` |
| LedgerEntry, LedgerCheck | finance `EntryIn`, `ReverseIn`, `CheckIn`, `PayoutIn`; `already_reversed` |
| RecurringExpense | recurring `RecurringIn`, `RecurringPatch`; bağımsız gider kimliği |
| FinancePeriod, BudgetLine | budget `PeriodIn`, `LineIn`; `period_overlap`, servis dönem/kategori/etkinlik kimlikleri |
| BankAccount | bank_accounts `NewAccount`, `AccountPatch`; `invalid_iban`, `too_many_accounts` |
| MailTemplate | templates `TemplateIn`, replace/delete; `template_exists` |
| LlmProfile, LlmLimit | llm `NewProfileIn`, `ProfileIn`, `LimitIn`; profil/limit kimliği, `llm_profile_in_use` |
| QualityConfig, LlmConfig | quality put/reset, llm put/reset; global servis ayarları |
| LlmTask, LlmPrompt | llm `TaskIn`, `PromptIn`, `ActiveIn`; görev/feature kodu, `llm_prompt_invalid` |

Tag, CardOrder, StorageVolume, FxRate, ek bağlantıları ve OTF alt kayıtları bağımsız
Entity değildir. Eylem ataması `ActionPatch.owner_ids` alan değişimidir;
ActionAssignee olayı değildir. Etkinliğe takım ekleme servisinin adlandırdığı
`teams` ilişkisi Event Changed olarak ve Team referansıyla anlatılır; EventTeam
depolama kavramı eklenmez. Örneğin `records::set_card_order` → Record Changed `ids` (`CardOrder.ids`),
`attachments::add_tag` → Attachment Changed `tags` (servisin `AttachView.tags` ilişkisi), `cards::attach` → Card Changed
`attachment_ids`; yama/girdi sözleşmesinin adı kullanılır. `otf::Input` etkinlik
kimliği üzerinden çalışır; form alanları Event üzerinde servis alanlarıdır,
EventOtfItem/Contact/Outcome gibi iç kayıt olayları türetilmez. Fatura kalemleri ve
ekleri de `InvoiceIn` alanlarıdır; tek başına depolama kimliği Entity gerekçesi değildir.

**UUID’siz servis kimliği:** QualityConfig/LlmConfig tekilleri `id = Uuid::nil()`,
`key = None` kullanır. LlmTask/LlmPrompt nesnelerinde `id = Uuid::nil()`,
`key = Some(feature)` olur; `.keyed("material_suggestions")` kurucusu yalnız
`&'static str` kabul eder. Görev sözleşmesinden doğrulanmış kod sabiti alınır,
HTTP girdisi doğrudan anahtar olmaz. V5 UUID veya tablo kimliği türetilmez.
İstem sürümü ayrı Entity değildir: LlmPrompt + görev anahtarı, sürüm ise servis
alanıdır. `domain_events.key text` nullable olarak bu anahtarı saklar.

### 4.1 Birden çok nesneli fiil

1. **Eyleyen olayda yok** — zarfta (`Envelope.actor`). "Deniz Ali'yi kayda ekledi" →
   olay yalnız "Ali → kayıt".
2. **Servisin adlandırdığı ilişki bir olaydır.** Üye ekleme, katılımcı ekleme ve
   takımı düğüme bağlama servis işlemleridir; bağlantı tablosunun satırını anlatmaz:
   `(Participant, Added, id: record, refs: [(Of, Record, record), (With, User, user)])`.
   Üyelik `Member`, takım-düğüm bağı `TeamNode`; kayıt/etkinlik katılımı `Participant`
   olarak adlandırılır, `Of` referansı bağlamı ayırır.
3. **Kimlikler servisindir.** Bağımsız servis nesnesinin kendi kimliği `id` olur.
   İlişki için ayrı servis kimliği yoksa ana nesnenin bilinen kimliği `id`, diğer
   uçlar `refs` olur. Bağlantı satırının depolama kimliği aranmaz/uydurulmaz.
   `(Node, Moved, id: a, refs: [(From, Node, b), (To, Node, c)])`,
   `(Card, Merged, id: a, refs: [(To, Card, b)])` de aynı ilkeyi kullanır.
4. **Toplu eylem = nesne başına bir olay.** 5 kişi birden eklendi → 5 olay; sayaçlar doğru sayar.

Alan eylemleri CRUD değilse `Changed` ile:

| Alan dili | Olay |
|---|---|
| tedarikçi seçildi | `(Material, Changed { field: "chosen", to })` |
| satın alındı | `(Material, Changed { field: "purchased", to: true })` |
| durum 1 → 2 | `(Material, Changed { field: "state", from: 1, to: 2 })` |

İzleyici editörü bunları okunur adla etiketler; DB'deki izleyici `("material", "changed",
field = "purchased", to = true)` olarak saklanır.

### 4.2 Kod tarafında tüketim

```rust
match (e.entity, e.verb) {
    (Entity::Provider, Verb::Added) => …,
    (Entity::Material, Verb::Changed) if e.field() == Some("purchased") => …,
    _ => {}
}
```

Yazım hatası derleme hatası. Katalog (izleyici editörü, benzersizlik testi) `Entity × Verb`'ten
çıkar; ayrı kayıt gerekmez.

### 4.3 Kenar: cümleyi kurmak

Olay metin taşımaz; her tüketici kendi cümlesini kurar:

| Tüketici | Çıktı |
|---|---|
| kaydedici / UI | "Deniz, Ali'yi kayda ekledi" (Türkçe, `Display` tek yerde) |
| push | kısa başlık + `url` |
| izleyici | metin yok — işlem kodu + işlenen süzgeci |
| MCP | tipli projeksiyon |

Dil, ton ve kanal başına uzunluk kenarda; işlenenler kimlik olduğu için **yetki de kurulum
anında** okuyanın güncel `can_read`'iyle uygulanır (`realtime.rs`'teki "olay veri taşımaz"
kuralının aynısı).

**Ad çözümü:** cümle kurulurken ad kimlikten çekilir — sonradan yeniden adlandırılan varlık
yeni adıyla, silinen "(silinmiş)" görünür. `activity` etiketleri bu yüzden kopyalıyor (001).
**Açık risk:** kalıcı olaylar etiket anlık görüntüsü taşımıyor. Yeniden adlandırma ve
silme geçmişteki okunur etiketi kaybettirir. Anlık görüntü eklemek kişisel veri
değişmezini etkiler; ayrı karar gerekir, bugün otomatik eklenmez.

### 4.4 Zarf

**Kim, hangi kanaldan, ne zaman** olayda DEĞİL, kenarda zarflanır — alan fonksiyonu
bunları bilmek zorunda kalmasın:

```rust
pub struct Envelope {
    pub actor: Uuid,                  // CurrentUser
    pub via: Via,                     // Web | Mobile | System (MCP salt okunur: üretmez)
    pub at: DateTime<Utc>,
    pub events: Vec<DomainEvent>,
}
```

## 5. Kenar: yayın

```rust
// Domain fonksiyonu kendi transaction'ını commit etmiş olarak döner.
let out = teams::create_team(&st, &me, body).await?;
let value = emit(&st, &me, via, out);
```

- `api::common::emit<T>(&AppState, &User, Via, Logged<T>) -> T`, `into_parts` ile
  ayırır ve `Envelope { actor, via, at: Utc::now(), events }` yayınlar.
- `Via` axum parts extractor: Host ilk etiketi `app` ise `Mobile`, aksi `Web`.
  İç işler açıkça `System` verir; `crate::log` içindedir.
- `EventBus::new(PgPool) -> EventBus`, `publish(&self, Envelope) -> ()` senkron,
  beklemeden unbounded mpsc'ye yollar. Boş olay listesi kuyruğa girmez.
- Tek arka plan abonesi zarf başına tek toplu INSERT yapar; tüm satırlar aynı
  `envelope_id` ve sıfırdan başlayan `seq` taşır. actor FK değildir. İndeksler:
  `(at)`, `(entity, verb, at)`, `(entity_id)`; göç `030_domain_events.sql` donuktur.
- Yazma hatası `tracing::error!` üretir; HTTP sonucunu değiştirmez ve yeniden denenmez.
  **Açık riskler:** commit ile kuyruk/yazıcı arasındaki çöküş olay kaybettirir;
  unbounded kuyruk DB yavaşken belleği büyütür.
  Bu, atomik outbox değildir; aynı-transaction outbox kararı reddedildi (KNOW-424).
- Saklama kararı KNOW-427: `RETENTION_HOURS = 48`, `PRUNE_EVERY_HOURS = 12`.
  `log::run_prune(PgPool)` main'den arka plan görevi olarak başlar; ilk tik hemen,
  sonra 12 saatte bir DB saatiyle `at < now() - interval '48 hours'` kayıtlarını siler.
  Tam sınırdaki kayıt (`at == kesme`) kalır; `(at)` indeksi kullanılır. Silinen sayı
  `tracing::info!`, hata `tracing::error!` olur; hata sonraki tikte yeniden denenir,
  HTTP isteğini etkilemez. Kesme anının saf hesabı birim testiyle doğrulanır.
  Geçmiş kayan 48 saatlik penceredir, kalıcı denetim izi değildir; tüketiciler bunu
  bilmelidir. Fiziksel budama 12 saat aralıklı olduğundan süresi dolmuş satırlar bir
  sonraki tike kadar durabilir; tüketici 48 saat sınırını okurken de uygular.
- SIGTERM/ctrl-c `with_graceful_shutdown` ile yeni HTTP kabulünü durdurur, sürmekte
  olan istekleri bekler; ardından `EventBus::flush(&self).await` önceki zarfların
  yazma denemelerini bekler. Zorla öldürme/SIGKILL için garanti yok. DB kesintisinde
  flush başarı garantisi vermez, yalnız denemelerin tamamlanmasını bekler.
- Bellek değişimi varsa DB commit sonrası yapılır; domain yayın yapmaz. Transaction
  alan yardımcılarına açıkça geçer, `Logged` transaction'ı sarmaz.

## 6. Bileşim ve `into_inner` kapısı

Her yazma fonksiyonu `Logged` döner; çağıran seçer:

| Çağıran | Kullanım |
|---|---|
| Handler | `bind` / `bind_async` ile birleştirir, `into_parts` ile yayınlar |
| Üst düzey alan fonksiyonu | alttakinin olayını kendi olayıyla **değiştirir**: "satır güncellendi" yerine "tedarikçi seçildi" → alttakinde gerekçeli `into_inner` |
| Test | serbest |

`into_inner` olayı **sessizce** düşürür — "log unutuldu" hatasının ta kendisi. `#[must_use]`
yakalamaz (çağrı kullanım sayılır). Kapı clippy'de:

```toml
# backend/clippy.toml
disallowed-methods = [
  { path = "crate::log::Logged::into_inner", reason = "olay düşer; bind ya da into_parts" },
  { path = "ekiptakip::log::Logged::into_inner", reason = "olay düşer; bind ya da into_parts" },
]
```

```rust
#[allow(clippy::disallowed_methods)] // üst fonksiyon (Material, Changed chosen) yayıyor
let row = set_chosen(&mut tx, material, p).await?.into_inner();
```

`cargo clippy --all-targets` zaten derlemeyi düşürüyor (CLAUDE.md); yeni `into_inner`
kazara giremez, her istisna grep'lenebilir.

## 7. Denetim

- `log.rs` içinde birim testi: monad yasaları, olay sırası, `bind_async` hata yolunda
  olayların düştüğü.
- Sonraki domain dönüşümleriyle bütünleşme ortamında hedef (sağlayıcı ekle/seç,
  malzeme durumu) handler testi: commit'ten sonra
  veriyoluna beklenen olay dizisi düşüyor; geri alınan istekte hiçbir şey düşmüyor.

## 8. Alınmayacaklar

- **Transaction'da biriktirici** (`Tx { events }` + `tx.emit`). Değerlendirildi, reddedildi:
  monad değer + olay taşır, olaylar fonksiyonun dönüşünde görünür kalır.
- **MCP denetim izi.** Kapsam dışı, düşürülmedi: MCP yazma araçları gelirse `via = Mcp`
  kanalı için ayrı yetki/sözleşme kararı gerekir (KNOW-396, KNOW-397).
- **HTTP istek düzeyi loglama.** Gürültü; kaydedici editörü çöple dolar.
- **Metin mesajlı makro** (`#[message = "did {x} to {y}"]`). İzleyici metni ayrıştırmak
  zorunda kalır, serbest metin §2.7'yi deler. Okunur cümle §4.3'te kenarda.
- **Olay başına tip/sabit** (`PROVIDER_ADDED`). `Entity × Verb` çarpımı yeter.
- **`#[logged(Verb)]` öznitelik makrosu — şimdi değil.** Taslak: iş tipi
  `impl Entity for Provider { const KIND; fn id() }` verir, makro varlığı ve kimliği dönüş
  tipinden alır, yalnız `Ok`'ta yayar, imzayı gizlemez (`Result<Logged<T>>` elle yazılır).
  Bedel: ayrı `proc-macro` crate'i + `syn`/`quote`, makro çıktısına işaret eden hatalar.
  Açık `Logged::new(v, ev)` tek satır; 20–30 yazma fonksiyonundan sonra kalıp acıtırsa eklenir.
- **Her yere birden geçiş.** `Logged` teams örneğiyle başlar; hedef her domain yazma
  fonksiyonudur, diğer alanlar sonraki işlerde dönüştürülür.

## 9. Kararlar

1. İlk KPI bu temelin kapsamında değil; bugün tüketici yok. Alan olayları gelecekte
   bu üç ayrı ölçümü de mümkün kılar; aynı anlamda sayılmazlar.
2. Modül adı `crate::log`; `tracing` uygulamanın teknik günlüğüdür.
3. `Via::Mobile` ayrıdır, Host ilk etiketinden çıkarılır; `Web` ve `System` de vardır.

## 10. Domain dönüşümü kuralları

Sonraki dönüşümler bu sözleşmeyi korur (`teams.rs` çalışan örnek):

1. Her anlamlı domain yazma işlemi `Result<Logged<T>>` döner; salt okumalar dönmez.
   Üst fonksiyon transaction açar/commit eder, transaction alan yardımcı commit etmez.
   Handler commit'ten sonra `emit(&st, &me, via, out)` çağırır. Yetki/okuma çağrıları
   olduğu gibi kalır. Hata yolunda olay yayınlanmaz. Domain veri erişimini
   `db/<alan>.rs` üzerinden yapar; SQL ve şema bilgisi olay kurmaya gerekçe olmaz.
2. Olay sayısı DAL’ın etkilediği satırlardan çıkarılmaz. Servis fonksiyonunun anlamlı
   işi anlatılır: oluşturma `Added`, servis kökünü silme `Deleted`; yama yalnız servisin
   gerçekten değiştirdiği alanlar için `Changed`. Aynı değer/idempotent işlem olay
   üretmez. İç kopyalama, sayaç/damga yenileme ve alt kayıt senkronizasyonu ek olay
   değildir. Toplu işlemde anlamlı servis nesnesi başına olay üretilir.
3. `Change.field` servis yama/girdi tipindeki statik İngilizce alan adıdır:
   `TeamPatch.name` → `"name"`, `PillarPatch.banner_id` → `"banner_id"`.
   `MaterialPatch.chosen` → `"chosen"`. SQL SET sırası veya fiziksel kolon adı
   sözleşme değildir. Küçük değerlerde gerçek
   `from/to`: kapalı enum `Tag`, bayrak `Bool`, sayı `Int`, kimlik `Id`, boş küçük
   değer `None`. Ad, e-posta, telefon, açıklama, renk gibi serbest girdilerde
   `from: Withheld, to: Withheld`; null ↔ metin geçişinde de değer yazılmaz.
4. Servis ilişkisi örneği: `link_node` → `(TeamNode, Added, id: team,
   refs: [(Of, Team, team), (With, Node, node)])`; `unlink_node` → Deleted.
   İlişkinin ayrı servis kimliği yoksa bilinen ana nesne kimliği kullanılır (§4.1).
   Bir bağlantı tablosu bulunması tek başına Entity veya olay gerekçesi değildir.
5. Kaskad silinen çocuklar için olay YOK; yalnız servisin sildiği kök. DAL ister
   bir DELETE, ister birden çok açık DELETE kullansın bu kural değişmez. Aynı
   ilke oluşturma ve yamadaki iç alt nesne yazmalarına da uygulanır.
   Örneğin `create_team` yalnız Team Added; `create_pillar` yalnız Pillar Added;
   `patch_pillar` yalnız gerçekten değişen PillarPatch alanları için Pillar Changed
   (banner_id dahil); `delete_pillar` yalnız Pillar Deleted üretir. Özel Team/Chat
   oluşturma, özel Team senkronu ve temizliği iç ayrıntıdır. Doğrudan team işlemleri
   ise Team servis olayı üretir. İç yardımcı `insert_team` bu yüzden olaysız
   Logged döner; anlamlı servis olayı çağıran create_team/create_pillar'da kurulur.
6. Olay sırası servisteki anlamlı işlemlerin yürütme sırasıdır; `bind` korur.
   Yamada alanlar servis sözleşmesinin kararlı sırasında üretilir, SQL sırası izlenmez.
7. `activity`/duvar yazımı, güvenlik olayları, mail kuyruğu, LLM çağrı kaydı ve
   presence servis olayı değildir. Bu liste tablo dışlama kuralı değil, anlam
   ayrımını gösteren ipucudur: güvenlik kaydı yazan rol değişimi yine Role servis
   olayıdır, kendi iç kaydını ayrı servis olayı yapmaz. Entity kataloğu tablolardan
   değil §4’teki servis kavramlarından çıkarılır; domain_events kendini günlüğe yazmaz.
8. `into_inner` clippy ile yasaktır; `main.rs` crate düzeyinde disallowed_methods'ı
   deny eder, clippy.toml yolu tanımlar. Clippy yerel tanımları paket adıyla
   çözdüğünden `crate::…` yanında `ekiptakip::log::Logged::into_inner` de kayıtlıdır.
   Geçici çağrı ile kapının derlemeyi düşürdüğü doğrulandı; çağrı kaldırıldı.
   Üst servis iç yardımcının olayını anlamlı servis olayıyla değiştiriyorsa gerekçeli
   allow mümkündür; genelde iç yardımcı olaysız `Logged::pure` döner, servis olayı
   üst anlamlı işlemde kurulur.

Temel testleri DB'sizdir: monad yasaları/değer/olay sırası, async hata yolu,
kurucular ve servis kavramlarının serileştirme kataloğu. Gerçek Postgres göçü ve
check_api.sh'deki kalıcı servis olayı sayısı kontrolü bütünleşme ortamında çalıştırılır.
