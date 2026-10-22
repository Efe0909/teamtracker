# 87 — `Logged<T>`: alan olaylarını taşıyan Writer monad

**Durum: uygulandı (temel)** (2026-10-22). `crate::log`, kalıcı veriyolu ve
teams/pillars örnek dönüşümü hazır; diğer domain yazmaları kademeli dönüştürülür.
KNOW-424 kararı, KNOW-397'nin halka tampon taslağının yerine kalıcı yazımı seçti.
İzleyici/KPI/MCP tüketicileri henüz yok; tek abone `domain_events` yazıcısı.

## 1. İş

Backend eylemleri tipli **alan olayı** (`DomainEvent`) üretsin; olaylar commit sonrası
`domain_events` tablosuna kalıcı yazılsın. Gelecekteki tüketenler:

- **İzleyiciler (watcher)** — oturumda canlı sayaç, özet satır kalıcı (KNOW-397 §2).
- **MCP** — olayları ek bilgi kaynağı olarak ayrık Rust sözleşmeleriyle okur (salt okunur,
  KNOW-396).

Logger "MCP ne yaptı" kaydı **değildir**. Olaylar diske yazılır (KNOW-424).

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
6. **Olay alan düzeyindedir, HTTP düzeyinde değil.** `(Provider, Added)`,
   `(Material, Changed { field: "state" })`; "POST /api/…" değil. Sayfa yükleme, yeniden çekme, okuma olay üretmez.
7. **Olay kişisel veri taşımaz.** Kimlikler (`Uuid`) ve izleyici koşullarının ihtiyaç duyduğu
   alan değerleri (`material.type`, `pillar_id`…) evet; telefon, e-posta, serbest metin gövdesi
   hayır. `Attr`: `None`, `Bool(bool)`, `Int(i64)`, `Id(Uuid)`, `Tag(String)`,
   `Withheld`. `Tag` yalnız kapalı, kişisel olmayan enum değerleri içindir; kullanıcı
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
/// 001–029 göçlerindeki iş tabloları başına bir kol (69). Serde adı SABİT: izleyiciler DB'de bu adla saklanır,
/// Rust tipi yeniden adlandırılınca bozulmaz.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Entity { Record, Action, Card, Node, Team, TeamMember, Participant, TeamNode,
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
    pub id: Uuid,                        // varlığın kendi kimliği
    pub refs: Vec<(Role, Entity, Uuid)>, // diğer işlenenler
    pub change: Option<Change>,          // yalnız Changed
}

/// Alan geçişi. Değer yalnız küçük/enum (§2.7): durum, bayrak, kimlik.
pub struct Change { pub field: &'static str, pub from: Attr, pub to: Attr }
```

Bu sözlük yeni değil: `activity.verb` bugün `node_created`, `team_renamed`,
`member_added`, `action_changed`, `field_changed`, `role_deleted`, `poll_closed` yazıyor —
hepsi varlık_fiil. Enum'lar onu biçimlendirir.

### 4.1 Birden çok nesneli fiil

1. **Eyleyen olayda yok** — zarfta (`Envelope.actor`). "Deniz Ali'yi kayda ekledi" →
   olay yalnız "Ali → kayıt".
2. **İlişki kendisi varlıktır.** İki nesneli her fiilin DB'de bir bağlantı tablosu var
   (`record_participants`, `team_members`, `team_nodes`, `card_attachments`,
   `event_teams`…); o satır varlıktır:
   `(Participant, Added, refs: [(Of, Record, x), (With, User, ali)])`.
3. **Konum yetmediğinde rol:** `(Node, Moved, id: a, refs: [(From, Node, b), (To, Node, c)])`,
   `(Card, Merged, id: a, refs: [(To, Card, b)])`.
   İlişki satırının kendi UUID’si yoksa `id` ana nesnenin kimliğidir; diğer uç
   `refs` içindedir. Örneğin TeamNode kimliği team UUID, diğer uç Node referansıdır.
4. **Toplu eylem = nesne başına bir olay.** 5 kişi birden eklendi → 5 olay; sayaçlar doğru sayar.

Alan eylemleri CRUD değilse `Changed` ile:

| Alan dili | Olay |
|---|---|
| tedarikçi seçildi | `(Material, Changed { field: "chosen_provider_id", to })` |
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
  unbounded kuyruk DB yavaşken belleği büyütür; saklama/budama yok, tablo büyür.
  Bu, atomik outbox değildir; aynı-transaction outbox kararı reddedildi (KNOW-424).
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
#[allow(clippy::disallowed_methods)] // üst fonksiyon (Material, Changed chosen_provider_id) yayıyor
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

1. Her domain yazma fonksiyonu `Result<Logged<T>>` döner; salt okumalar dönmez.
   Üst fonksiyon transaction açar/commit eder, transaction alan yardımcı commit etmez.
   Handler commit'ten sonra `emit(&st, &me, via, out)` çağırır. Yetki/okuma çağrıları
   olduğu gibi kalır. Hata yolunda olay yayınlanmaz.
2. Yazılan iş satırı başına olay: insert `Added`, açık delete `Deleted`; patch'te
   yalnız gerçekten DEĞİŞEN her kolon için ayrı `Changed`. Aynı değer/idempotent
   bağlantı olayı yoktur. Başlangıç kolonları Added olayında tek tek tekrarlanmaz.
3. Küçük değerlerde gerçek `from/to`: durum/enum `Tag`, bayrak `Bool`, sayı `Int`,
   kimlik `Id`, boş küçük değer `None`. Ad, e-posta, telefon, açıklama, renk gibi
   serbest girdiler saklanmaz: `from: Withheld, to: Withheld`. Alan adı statik İngilizce.
4. İlişki satırı varlıktır: `(TeamNode, Added, id: team,
   refs: [(Of, Team, team), (With, Node, node)])`. Kendi UUID’si yoksa ana nesne
   kimliği kullanılır (§4.1); toplu işlemde nesne başına olay üretilir.
5. Silmede FK/trigger ile kaskad silinen çocuk satırlar için olay YOK; yalnız açıkça
   silinen kökler. Pillar silmede iki açık DELETE olduğundan Pillar, ardından Team;
   otomatik silinen Chat ve bağlantılar için olay yoktur. FK SET NULL yan etkileri
   de ayrı Changed üretmez. Yeni team'de açık Chat INSERT'i Chat Added üretir.
6. Olay sırası yazmaların yürütme sırasıdır; aynı patch içindeki kolon sırası SQL
   SET sırasıdır. Pillar patch önce pillar kolonları, sonra özel team kolonları,
   sonra banner yazar. Özel team eski değerleri ayrıca kilitlenip karşılaştırılır:
   team'in description/color alanları bağımsız değişmiş olabilir.
7. `activity`/duvar yazımı olay DEĞİL: zaten kalıcı insan günlüğü. Telemetri, giden
   kuyruk ve günlük tabloları Entity kataloğundan hariçtir: activity, security_events,
   mail_outbox, llm_calls, llm_call_bodies, llm_usage_daily, user_activity,
   schema_migrations; domain_events de kendini günlüğe yazmaz.
8. `into_inner` clippy ile yasaktır; `main.rs` crate düzeyinde disallowed_methods'ı
   deny eder, clippy.toml yolu tanımlar. Clippy yerel tanımları paket adıyla
   çözdüğünden `crate::…` yanında `ekiptakip::log::Logged::into_inner` de kayıtlıdır.
   Geçici çağrı ile kapının derlemeyi düşürdüğü doğrulandı; çağrı kaldırıldı. İstisna gerekçeli allow gerektirir.

Temel testleri DB'sizdir: monad yasaları/değer/olay sırası, async hata yolu,
kurucular ve serileştirme kataloğu. Gerçek Postgres göçü ve check_api.sh'ye eklenen
kalıcı olay sayısı kontrolü bütünleşme ortamında çalıştırılır.
