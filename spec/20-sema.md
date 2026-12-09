# 20 — Veri şeması

Yürürlükteki şema PostgreSQL; kaynağı numaralı göçlerdir
(`shared/migrations/*.sql`, çalıştırma sırası: `spec/80-veritabani.md`).

> **Bu dosya bugünkü Python şemasını anlatır ve yürürlüktedir.** Rust portuyla
> (faz 0.2) gelecek hedef şema ayrı dosyada: `spec/21-sema-v2.md`. Orada
> `events` → `chats`/`messages`/`activity` bölünüyor, `attachments` polimorfik
> sahipliği düşüyor ve `items` sütunları yeniden adlandırılıyor. Bu dosyadaki
> göç dosyası adları (`001_sema.sql`, `002_takimlar_eylemler.sql`, …) eski
> Türkçe adlar — depo 2026-09-09'da İngilizceye çevrildi, güncel adlar için
> `shared/migrations/` dizinine bak.

## Bugün ne var, ne yok

| Tablo | Durum |
|---|---|
| `users`, `nodes`, `items`, `item_participants`, `events` | **kurulu** |
| `items.arama` (tsvector + GIN) | **kurulu** — `001_sema.sql` içinde üretilmiş sütun |
| `teams`, `team_members` (§2a) | **kurulu** — `002_takimlar_eylemler.sql` |
| `actions` (§3a) | **kurulu** — `002_takimlar_eylemler.sql` |
| `events.subject_type = 'team'` (§2a, §5) | **kurulu** — `003_takim_duvari.sql`; ekran `/ekipler` |
| `change_requests` | yok — kazanım ağacı ekranıyla gelecek |
| `notifications`, `notification_prefs`, `mutes` | yok — mobil bildirimler bugün `events`'ten türetiliyor |
| `push_subscriptions` | yok — `spec/40-push.md` |
| `attachments` (§3b) | **kurulu** — `009_attachments.sql`; karar aşağıda §"Açık noktalar" madde 1 |
| `item_cards` (§3c) | **kurulu** — `012_cards_pillar_pins.sql`; kayıt gövdesine yapıştırılan bloklar |
| `user_pins` | **kurulu** — `012_cards_pillar_pins.sql`; kişi başına sol ray sabitleri |

Kurulu tablolardaki farklar: `items`'a `dms` eklendi; okunabilir kısa kod sütunu
(`BUT-1042`) **henüz yok** — arama bugün başlık/açıklama üzerinden çalışıyor.

`items.pillar` (TEXT) **düşürüldü** (spec/72 §8): serbest metindi, `EDITABLE`'da
olmadığı için arayüzden hiç set edilemiyordu ve üretimde 0 farklı değer taşıyordu
— ölü sütun.

**Pillar ↔ kayıt bağı karara bağlandı** (`012_cards_pillar_pins.sql`):
`items.pillar_node_id uuid references nodes(id) on delete set null`. Pillar'ın
*tanımı* ağaçta kalır (`node_type='pillar'`, tek kaynak); kayıtla bağı
**ortogonaldir** — pillar kaydın atası olmak zorunda değil. "Bütçe Onayı" kaydı
hiyerarşide `Malzeme Temini` altında durur ama `SN` pillar'ına sayılabilir.
Yazım varyasyonu yok (FK), boş kırılım yok; pivot ekranı pillar'ı gerçek bir
boyut olarak sayabilir. Süzme `shared/filters.PillarFilter`.

---

## 1. Kullanıcılar ve yetki

```sql
create table users (
  id           uuid primary key default gen_random_uuid(),
  email        text unique not null,          -- Google girişinden gelir
  name         text not null,
  avatar_url   text,
  color        text,                          -- arayüzdeki renk rozeti
  is_admin     boolean not null default false,-- tüm hiyerarşide yetkili
  is_editor    boolean not null default false,-- kendi kapsamında yapıyı DEĞİŞTİREBİLİR
  scope_node_id uuid references nodes(id) on delete set null,
  created_at   timestamptz not null default now()
);
```

**Yetki modeli iki katmanlı — karıştırma:**

| Katman | Ne verir | Nereden gelir |
|---|---|---|
| Kart yetkisi | durum/atama/öncelik değiştirme, yorum | `scope_node_id` alt ağacında olmak **veya** karta dahil edilmiş olmak |
| Yapısal yetki | düğüm ekle/adlandır/taşı/sil, talep onaylama | `is_admin`, ya da `is_editor` + düğüm kapsam alt ağacında |

`is_editor` olmayan biri yine de değişiklik yapar — ama değişiklik "beklemede" damgası alır (bkz. §4).

---

## 2. Hiyerarşi

```sql
create table nodes (
  id           uuid primary key default gen_random_uuid(),
  parent_id    uuid references nodes(id) on delete cascade,
  name         text not null,
  node_type    text not null,                 -- ENUM (spec/72): cell, machine, pillar,
                                               -- team, task, step, operational, generic
  is_active    boolean not null default true,  -- pasiflestirme (spec/72 §6); silme DEGIL
  sort_order   int  not null default 0,
  pending_cr_id uuid,                         -- onay bekleyen değişiklik (§4)
  pending_delete boolean not null default false,
  created_by   uuid references users(id),
  created_at   timestamptz not null default now()
);
create index on nodes(parent_id);
```

Derinlik sınırsız. **Tür artık serbest metin değil, kodda tanımlı enum** —
`spec/72-node-turleri.md`. Sebep: tür davranış taşıyor (team → Ekipler kartı,
pillar → kendi sayfası), ve kod adını bilmediği bir şeye davranış bağlayamaz.
Örnekler (node'lar) veritabanında ve kullanıcı tarafından yönetilir; **tür**
kodda, yeni tür = kod değişikliği + göç.

`is_active`: yapı **silinerek değil pasifleştirilerek** yönetilir. Anlamsızlaşan
bir pillar ya da kapanan bir takım silinmez — geçmiş kayıtlar (`items`,
`events`, takım duvarı) yerinde kalır, node yalnız ileriye dönük kaybolur.
Sert silme yalnız iki kademede: bağımlısı olmayan ("virgin") node'u o dalda
düzenleyebilen siler; bağımlısı olanı silmek `hard_delete_nodes` kapsamı
ister (spec/72 §6).

**Alt ağaç sorgusu** (yetki kontrolü ve hata sayımı bunun üstünde döner):

```sql
with recursive alt as (
  select id from nodes where id = $1
  union all
  select n.id from nodes n join alt a on n.parent_id = a.id
)
select id from alt;
```

> **Performans notu:** ağaç birkaç yüz düğümü geçerse her istekte recursive CTE pahalıya gelir.
> O noktada `path ltree` sütunu ekleyip `path <@ 'kok.dal'` ile sorgula. Şimdilik gerek yok,
> ama sütunu baştan koymak sonradan migration'dan ucuz.

**Döngü koruması:** taşıma işleminde hedef, taşınan düğümün alt ağacında olamaz. Uygulama katmanında kontrol et; istersen trigger ile de garantiye al.

---

## 2a. Ekipler

Kaynak uyarlamasıyla geldi (`spec/60-kaynak-uyarlama.md` 2.5). Takım, hiyerarşiden
ayrı bir varlık: `nodes` işin *nerede* olduğunu, `teams` işi *kimin sahiplendiğini*
tutar. Bir takım istenirse ağaçtaki bir düğüme bağlanır (`node_id`), zorunlu değil.

```sql
create table teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,                              -- takımın görev alanı, ekipler ekranında görünür
  node_id     uuid not null unique                    -- PROJEKSIYON: kimlik node'da
              references nodes(id) on delete cascade,   -- (spec/72 §5)
  color       text,
  created_at  timestamptz not null default now()
);

create table team_members (
  team_id  uuid references teams(id) on delete cascade,
  user_id  uuid references users(id) on delete cascade,
  role     text not null default 'uye' check (role in ('lider','mentor','uye')),
  added_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
```

**Atama modeli (bağlayıcı, bkz. `spec/10-kararlar.md`):** kayıt **takıma**
tanımlanır (`items.team_id`), eylem **kişiye** atanır (`actions.assignee_id`).
Eylemi ilk gören üstlenir ya da lider/mentor dağıtır. "Ekibe atanan görev kimin
sorunu" belirsizliği eylem seviyesinde çözülür; kayıt seviyesinde sahip takımdır.

**Takım sohbeti:** `events.subject_type` `'team'` değerini kazanır (§5) — kart
akışıyla aynı tablo, aynı bileşen. Ayrı mesajlaşma altyapısı kurulmaz.

**Yetkiye etkisi:** kart yetkisinin üçüncü yolu — kartın `team_id`'si kullanıcının
üyesi olduğu bir takımsa kart yetkisi vardır (kapsam ve katılımcılığa ek).
`can_edit_item` bu kontrolle genişler; yapıya (`nodes`) sızmaz.

---

## 3. Kartlar (hata / görev)

```sql
create table items (
  id          uuid primary key default gen_random_uuid(),
  node_id     uuid not null references nodes(id) on delete cascade,
  kind        text not null check (kind in ('hata','gorev')),
  title       text not null,
  description text,
  status      text not null default 'acik'
              check (status in ('acik','devam','beklemede','kapandi')),
  priority    text not null default 'orta'
              check (priority in ('kritik','yuksek','orta','dusuk')),
  team_id     uuid references teams(id) on delete set null,  -- kaydın sahibi takım (§2a)
  assignee_id uuid references users(id) on delete set null,  -- kaydı üstlenen kişi; kişi ataması asıl eylemde (§3a)
  created_by  uuid not null references users(id),
  due_date    date,
  escalated   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on items(node_id);
create index on items(assignee_id) where status <> 'kapandi';

-- karta dahil olanlar: mail forward mantığı
create table item_participants (
  item_id  uuid references items(id) on delete cascade,
  user_id  uuid references users(id) on delete cascade,
  added_by uuid references users(id),
  added_at timestamptz not null default now(),
  primary key (item_id, user_id)
);
```

**Kritik kural:** `item_participants`'ta olan kişi, kartın düğümü kendi kapsamı dışında olsa bile o kartta tam yetkilidir. Yetki karta özeldir, kapsama sızmaz — diğer kartlarda hâlâ salt okunur.

**Sabit sınıflandırma alanları (öneri):** kaynak sistemdeki form cevaplarının
bizde karşılığı form-builder değil (`spec/60-kaynak-uyarlama.md` §4), az sayıda
sabit sütundur: `recurring boolean not null default false` (tekrar eden mi) ve
`origin_team_id uuid references teams(id)` (sorun hangi takımdan kaynaklanıyor —
kök neden kırılımının en ucuz hali). Ekran ihtiyacı netleşince eklenir.

---

## 3a. Eylemler

Kaynak uyarlamasının en önemli şema kararı (`spec/60-kaynak-uyarlama.md` §1):
kayıt "ne oldu"yu, eylem "kim ne yapacak"ı tutar. Bir kayda 0..n eylem bağlanır.

```sql
create table actions (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references items(id) on delete cascade,
  title       text not null,
  assignee_id uuid references users(id) on delete set null,  -- null = takım havuzunda, üstlenen bekliyor
  status      text not null default 'acik'
              check (status in ('acik','devam','kapandi','iptal')),
  due_date    date,
  created_by  uuid not null references users(id),
  resolved_by uuid references users(id),
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);
create index on actions(item_id);
create index on actions(assignee_id) where status in ('acik','devam');
```

Kurallar:

- **Kayıt, açık eylemi varken kapanamaz.** Uygulama katmanında kontrol; kapanış
  denemesi açık eylemleri listeleyen bir hata döndürür.
- Eylem olayları (açıldı, atandı, üstlenildi, kapandı) **kartın** `events`
  akışına sistem olayı olarak düşer; eylemin ayrı akışı yoktur. Eylem üstünde
  konuşma gerekiyorsa kartta konuşulur.
- Eylem yetkisi kart yetkisinden türer: kartı düzenleyebilen eylem açar/kapar;
  atanan kişi kendi eylemini her durumda güncelleyebilir (katılımcı sayılır).
- `beklemede` durumu bilerek yok: bekleyen iş kartın durumudur, eylemin değil.
- Görev tablosundaki "Görevlerim" hazır görünümü (`person=me`: sahibi ya da açık eylemi bende) ve mobil `/eylemler` bu
  tablodan okur; `items.due_date` kayıt-seviyesi son tarih olarak kalır.

---

## 3b. Medya ekleri

Kaynak uyarlamasındaki açık nokta 1 karara bağlandı (bkz. sonundaki not).
Sözleşme dosyası (bu özelliğin donduğu arayüz) commit geçmişinde durur;
şema aşağıdaki gibi kuruldu (`009_attachments.sql`):

```sql
create table attachments (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references events(id) on delete cascade,
  uploader_id   uuid references users(id) on delete set null,
  mime          text not null
                check (mime in ('image/jpeg','image/png','image/webp','image/gif')),
  byte_size     bigint not null check (byte_size > 0),
  width         integer,
  height        integer,
  original_name text,
  storage_key   text not null unique,
  thumb_key     text,
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz,
  deleted_by    uuid references users(id) on delete set null
);
create index on attachments(event_id);
```

Kurallar:

- Ek, kartın değil **olayın** (`events`) altına asılır — bir mesaj bir eke
  sahip olur. Şema birden çok eki destekler (FK tekil değil), ama arayüz ve
  rotalar **tek dosya** ile sınırlı; genişletmek gerekirse şema değişmez.
- `storage_key`/`thumb_key` **göreli** yol (`"2026/09/<uuid>.jpg"`). Mutlak
  yol ne veritabanında ne şablonda görünür — kök `config.MEDIA_ROOT`'tan gelir.
- Silme **yumuşak**: `deleted_at`/`deleted_by` yazılır, `events` satırı ve
  metni kalır, balon "(görsel silindi)" gösterir. Blob'lar gerçekten silinir
  (`shared/media.remove`); veritabanı satırı iz olarak durur.
- `events.body not null` kısıtı **değişmedi** — yalnız görselli bir mesajda
  `body = ''` yazılır, boş metin yasak değil.

**Karar (2026-09-10, daha önce açık nokta):**

| Soru | Karar |
|---|---|
| Saklama süresi | **Kalıcı.** Otomatik silme/arşivleme yok; yazar veya admin elle siler. |
| Depolama | Düz POSIX dizin (`config.MEDIA_ROOT`), Pi'de SATA disk üzerinde bind mount — uygulama SMB **konuşmaz**. Samba açılırsa aynı dizini yalnızca **salt okunur** yeniden dışarı verir (`deploy/nix-ekiptakip-media.nix`, kapalı). |
| Dosya sayısı | Kart/duvar mesajı başına **tam bir** görsel. |
| Boyut ve tip | **10 MB**, yalnızca JPEG/PNG/WebP/GIF. |
| İşleme | Pillow: EXIF-uyumlu döndürme sonrası yeniden kodlama + EXIF temizleme + küçük resim (WebP). |

Kılavuzlar görünümü ve kart ek kutusu artık bu karara bağlı **değil**
(`spec/60-kaynak-uyarlama.md` §2.4, §2.7 güncellendi); ek kutusu yazıldı,
`dosyalar` modülü ise ayrı bir iş olarak bekliyor (bkz. `TODO.md`).

Not: dosya yükleme açıldığı için README'deki "yükleme yok = o saldırı yüzeyi
yok" satırı düştü — yerine gelen savunmalar (tip beyaz listesi, magic-byte
koklama, yeniden kodlama, 10 MB tavan, kimlik doğrulamalı servis, `nosniff`)
`README.md` "Bilgi güvenliği" bölümünde yazılı.

---

## 4. Değişiklik talepleri

Değişiklik **anında uygulanır**, talep sadece "kesinleşti mi" sorusunu tutar.

```sql
create table change_requests (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null check (kind in ('ekle','adlandir','tasi','sil')),
  node_id    uuid references nodes(id) on delete cascade,  -- etkilenen düğüm (ekle'de yeni düğüm)
  parent_id  uuid references nodes(id) on delete set null, -- ekle: hangi düğümün altına
  payload    jsonb not null default '{}',   -- yeni ad/tür/hedef üst
  prev_state jsonb,                          -- RET DURUMUNDA GERİ DÖNÜLECEK HAL
  status     text not null default 'acik'
             check (status in ('acik','onaylandi','reddedildi','geri_cekildi','iptal')),
  opened_by  uuid not null references users(id),
  decided_by uuid references users(id),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index on change_requests(status) where status = 'acik';
```

`prev_state` bu tasarımın kalbi. Ret geldiğinde:

| kind | Ret ne yapar |
|---|---|
| ekle | düğümü sil — **ama üzerine yazılmış kartları üst düğüme taşı**, silme. Alt düğümleri de üste bağla. |
| adlandir | `prev_state`'ten ad ve türü geri yaz |
| tasi | `prev_state.parent_id`'ye geri taşı |
| sil | `pending_delete = false` yap, veri zaten duruyor |

Onay geldiğinde: `ekle/adlandir/tasi` için sadece `pending_cr_id`'yi temizle (değişiklik zaten yerinde). `sil` için gerçekten sil.

**Tekillik:** bir düğümde aynı anda tek açık talep. `create unique index on change_requests(node_id) where status='acik';`

---

## 5. Olay akışı (kart içi sohbet)

Kartın da talebin de içinde aynı yapıda bir akış var — tek tabloda topla.
Takım sohbeti (§2a) da aynı tabloda: `subject_type='team'`, `subject_id=teams.id`.

```sql
create table events (
  id           uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('item','change_request','team')),
  subject_id   uuid not null,
  event_type   text not null check (event_type in ('mesaj','sistem')),
  author_id    uuid references users(id),   -- sistem olaylarında da kim tetikledi
  body         text not null,
  created_at   timestamptz not null default now()
);
create index on events(subject_type, subject_id, created_at);
```

Sistem olayları ("Selin durumu Kapandı yaptı", "Barış escale etti") ve insan mesajları aynı akışta, kronolojik. Kartın tarihçesi ile konuşması ayrılmıyor — prototipteki en sevdiğim davranış buydu.

---

## 6. Bildirimler

```sql
create table notifications (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  kind         text not null,   -- atama|escale|ekleme|devir|mesaj|degisim|onay|karar
  body         text not null,
  item_id      uuid references items(id) on delete cascade,
  cr_id        uuid references change_requests(id) on delete cascade,
  actor_id     uuid references users(id),
  route        text not null check (route in ('aninda','ozet')),
  read_at      timestamptz,
  delivered_at timestamptz,     -- push/mail çıktığı an; null = henüz gitmedi
  created_at   timestamptz not null default now()
);
create index on notifications(user_id, read_at, created_at desc);
```

**Yönlendirme kuralı** (`route` yazılırken hesaplanır):

- `aninda` sayılan türler: `atama, escale, ekleme, devir, onay, karar` — sana doğrudan yönelik olanlar
- geri kalanı (`mesaj, degisim`) → `ozet`
- kullanıcının modu `hepsi_aninda` ise hepsi anında, `sadece_ozet` ise hepsi özet

`delivered_at` alanı ayrı duruyor çünkü **bildirim merkezi tek gerçek kaynak**. Push düşse, mail gitmese bile kayıt burada. Kullanıcı uygulamayı açınca hiçbir şey kaçırmıyor.

```sql
create table notification_prefs (
  user_id     uuid primary key references users(id) on delete cascade,
  mode        text not null default 'akilli'
              check (mode in ('akilli','hepsi_aninda','sadece_ozet')),
  quiet_start time,     -- ör. 22:00
  quiet_end   time,     -- ör. 08:00
  push_on     boolean not null default true,
  email_on    boolean not null default true,
  digest_hour int not null default 9
);

create table mutes (
  user_id     uuid references users(id) on delete cascade,
  target_type text not null check (target_type in ('item','node')),
  target_id   uuid not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);
```

Susturma kontrolü: kart susturulmuş mu, **ya da** kartın düğümünün atalarından biri susturulmuş mu. Ata kontrolü §2'deki recursive sorgunun tersi yönde.

Sessiz saatlerde `aninda` bildirimler yazılır ama gönderilmez; sabah özete katılır.

---

## 7. Push abonelikleri

```sql
create table push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now(),
  last_ok_at  timestamptz,
  fail_count  int not null default 0
);
```

Bir kullanıcının birden fazla aboneliği olur (telefon + dizüstü) — hepsine gönder.

**Ölü abonelik:** push servisi `404`/`410` dönerse satırı sil. Başka hatalarda `fail_count` artır, belli sayıyı geçince sil. Bu adım atlanırsa sunucu ölü adreslere gönderim yapmaya devam eder.

---

## 3c. Kart blokları (`item_cards`)

Kayıt gövdesine yapıştırılan **yeniden kullanılabilir bloklar** — kaynak
sistemdeki (figure3) "hatayı doğuran formun kartları kayda yapışık gelir"
kalıbının bizdeki karşılığı. Hedeflenen son hâl kartlardan kurulu özel bir
kayıt açma formu; bu tur yalnızca bloğun kendisini kuruyor.

```sql
create table item_cards (
  id         uuid primary key default gen_random_uuid(),
  item_id    uuid not null references items(id) on delete cascade,
  card_type  text not null check (card_type in ('media','meeting')),
  title      text,
  data       jsonb not null default '{}'::jsonb,
  sort_order integer not null default 0,
  created_by uuid not null references users(id),
  created_at timestamptz not null default now()
);
```

- **Tür kodda** (`shared/cards.py` `CARD_TYPES`), örnek veritabanında —
  `NODE_TYPES` ve `SCOPES` ile birebir aynı kalıp. Tür davranış taşır.
- **`data jsonb`**: türe özel alanlar. Ayrı tablo açılmadı çünkü türler
  arasındaki tek ortak şey kimlik ve sıra; "toplantı" ile "medya"nın ortak
  sütunu yok. Sorgulanacak bir alan çıkarsa o zaman sütuna terfi eder.
  Yazarken **beyaz liste** uygulanır (`cards.FIELDS`): tanımsız anahtar girmez.
- **Medya kartının ekleri karta asılır**: `attachments.owner_type='card'`,
  `owner_id = item_cards.id` (göç 012 CHECK'i genişletti). `'item'` olsaydı
  aynı kayıttaki iki medya bloğu ayırt edilemezdi.
- Uçlar iki yüzde de ortak (`app.py`): `POST /item/{id}/card`,
  `PATCH|DELETE /card/{id}`, `POST /card/{id}/media`.

## 3d. Sohbette anma (@kişi / @all / @here / @team)

**Yeni tablo YOK.** Anma, mesajın gövdesinden (`events.body`) okunur ve kime
gideceği her seferinde kaynağından hesaplanır (`shared/mentions.py`). İkinci
bir gerçek olsaydı, karttan çıkan biri eski anma satırı yüzünden pinglenmeye
devam ederdi.

Her sohbetin bir **katılımcı kümesi** var: kart sohbetinde `item_participants`,
takım duvarında `team_members`. Grup anmaları bu kümenin **dışına çıkmaz**:
`@all` kümenin tamamı, `@here` kümeden son 10 dakikada görülenler
(`users.last_seen_at`), `@team` kartın takımının üyeleri ∩ küme. `@kişi` ayrı
bir şeydir — açık niyet: kart sohbetinde adı yazılan kişi kümeye **alınır**,
sonra pinglenir (katılımcı eklemenin başka yolu yok). Kümenin büyümesi için
mesaj yazan ve atanan kişiler kendiliğinden katılımcı olur.

Bildirim TEK olaydan doğar (`spec/40-push.md`): mesajın kendi `events` satırı
hem uygulama içi bildirimi hem push'u besler.

---

## 8. Kimlik

Google girişi `users.email` üzerinden eşleşir. Ayrı bir `identities` tablosu şimdilik gereksiz — tek sağlayıcı var. İkinci bir giriş yöntemi eklenirse o zaman ayrılır.

Oturumları veritabanında tutmak yerine imzalı çerez kullan; bu ölçekte tablo gereksiz.

---

## Açık noktalar (karar bekliyor)

1. **Karta dosya eklenmesi:** ✅ karara bağlandı, kuruldu (§3b). Kalıcı ev
   (Pi) SATA diskini bind mount olarak kullanır, `attachments` tablosu dosya
   meta'sını tutar (`009_attachments.sql`). Saklama **kalıcı** — otomatik
   silme/arşivleme yok, yazar veya admin elle siler. Mesaj başına tam bir
   görsel, 10 MB, yalnızca JPEG/PNG/WebP/GIF. Kılavuzlar görünümü ve kart ek
   kutusu (`spec/60-kaynak-uyarlama.md` 2.4, 2.7) artık bu kararın üstünde
   duruyor; 2.7 (`dosyalar` modülü) hâlâ yazılmadı ama artık **belirsiz bir
   soruya değil**, ayrı bir yapım işine bağlı bekliyor.
   Not: dosya yükleme açıldığı için README'deki "yükleme yok = o saldırı
   yüzeyi yok" satırı düştü; yerine gelen savunmalar ve kapı (Access) şartı
   `README.md` "Bilgi güvenliği" bölümünde güncel.
2. **Hata ilişkileri:** "Sevkiyat gecikmesi, bütçe onayından kaynaklanıyor" bağını tutan
   `item_links` tablosu — kök neden analizini zincir halinde göstermeyi sağlar.
   (`items.origin_team_id` bunun ucuz ön hali — §3.)
3. **Silme politikası:** şu an `on delete cascade`; düğüm silinince kartları da gidiyor.
   Arşivleme (`deleted_at`) tercih edilirse ekip arşivi ekranı da bunun üstüne oturur.
4. **Okunabilir kayıt kodu** (`BUT-1042`): insanlar konuşmada ve e-postada kullanıyor.
   Önek ilk düğümden türer, sayı global artar, kayıt taşınsa bile kod değişmez.
   Kaynak çözümlemesiyle **öne çekildi** (`spec/60-kaynak-uyarlama.md` §1 madde 6):
   kaynakta numara tablonun ilk kolonu ve tüm konuşmaların ortak dili.
5. **Rutinler / WDS panosu:** 🚧 tekrarlayan görev tanımı (`routines`: başlık,
   sorumlu takım/kişi, periyot) + haftalık tamamlama işareti. WDS panosunun
   matris görünümü buna oturur; ilk sürüm rutinsiz açılabilir
   (`spec/60-kaynak-uyarlama.md` 2.9).
6. **Düğüm KPI'ları:** 🚧 "ölçülebilir çıktısı olan her şey makinedir" soyutlaması
   (`spec/60-kaynak-uyarlama.md` 2.6). Düğüme hedef/gerçekleşen KPI bağlamak
   istenirse ayrı tablo; ihtiyaç netleşmeden açılmaz.
