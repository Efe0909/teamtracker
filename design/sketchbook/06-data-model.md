# Veri modeli — uygulanmayan öneri

Bu belge migration değildir. Mevcut tabloların adları değiştirilmez. SQL alan isimleri İngilizcedir. Öneriler canlı DB'de çalıştırılmadı; şema mevcut migration dosyalarından okundu.

## Kaynak projeksiyonu

Takvim her şeyi tek mutable event tablosuna kopyalamaz. `records.due_date`, `actions.due_date`, `events.date/start_time`, `event_checkpoints.offset_days/due_date` ve `cards` meeting.when canonical kaynak olarak kalır. `GET /api/calendar?from=&to=&scope=&layers=&team=` normalized occurrence DTO döndürür:

```ts
type CalendarItem = {
  source: "record" | "action" | "event" | "checkpoint" | "meeting_card" |
    "calendar_entry" | "reminder" | "holiday" | "birthday" | "staffing";
  sourceId: string; occurrenceKey: string;
  title: string; start: string; end: string | null; allDay: boolean;
  timeZone: string; scope: "personal" | "team" | "club";
  canEdit: boolean; canOpenSource: boolean; version: number;
};
```

DTO permission-filtered; UI host-local source href üretir. Calendar projection için DB yeni polymorphic FK şart değil. Aynı event ikizini presentation dedupe et; canonical dates birleşmez. events'te genel end timestamp yok; `event_otf.end_time` form özelidir. Event interval end için ayrı `event_schedule` veya events schedule kolonları gerekiyor; başlangıç+1 saat uydurma.

## Önerilen tablolar

| Tablo | Alanlar / constraints | Sahiplik |
|---|---|---|
| `calendar_entries` | id, title, description, kind(meeting/block), owner_id FK, visibility(personal/team/club), team_id nullable FK, time_zone, start_at/end_at nullable, start_date/end_date nullable, recurrence_rule, recurrence_local_start, version, status(active/cancelled), created_by/at, updated_at. CHECK timed XOR all-day; end>start; visibility=team iff team_id present. | Kullanıcı, takım veya kulüp yetkisi |
| `calendar_entry_attendees` | entry_id/user_id PK, response(pending/accepted/declined/tentative), invited_at, responded_at | Davet snapshot'ı |
| `calendar_entry_sources` | entry_id PK, record_id/card_id/event_id nullable FK, num_nonnulls=1 | Opsiyonel bağlantı; linked kaynak erişimiyle intersection |
| `calendar_entry_exceptions` | entry_id + original_occurrence_key UNIQUE, cancelled, override_start/end veya all-day dates, override_title, version | Recurrence instance; original key immutable |
| `calendar_preferences` | user_id PK, default_view, time_zone, layer_flags, scope, birthday export preference, version | Presentation; ACL değil |
| `event_schedule` | event_id PK FK, end_at veya end_date, time_zone, version | Mevcut event API transaction'ıyla senkron; date/start_time canonical |
| `reminders` | id, owner_id, entry_id/record_id/card_id/event_id nullable FK, title (standalone), offset_minutes XOR remind_at, status, version | FK'lerden en fazla biri; standalone title gerekli |
| `reminder_recipients` | reminder_id/user_id/channel PK | Başka kullanıcıya gönderim ayrıca yetkili |
| `reminder_deliveries` | id, reminder_id, occurrence_key, recipient_id, channel, due_at, status, attempts, lease_until, sent_at, error_code; UNIQUE(reminder_id, occurrence_key, recipient_id, channel) | Worker idempotency |
| `holiday_days` | country, region, date, end_date, label, source, source_version; composite unique | Kaynak yönetimi; local fake data yok |
| `calendar_connections` | id, user_id, provider, account_key, encrypted refresh credential ref, status, created_at | Kullanıcı consent'i |
| `calendar_connection_calendars` | connection_id/calendar_id PK, mode, next_sync_token, watch_channel_id, watch_resource_id, watch_expires_at | Her calendar ayrı cursor/watch |
| `external_event_links` | connection_id/calendar_id/provider_event_id UNIQUE; entry_id/source_ref, occurrence_key, etag, iCalUID, local_version, synced_at | Döngü/dedupe kontrolü |
| `calendar_sync_jobs` | idempotency key, connection, operation, source version, status, retry_at, attempts | Outbox; secrets payload'da yok |
| `staffing_plans` | id, title, event_id nullable, team_id, starts_at, ends_at, time_zone, period_minutes, min_capacity, max_capacity, deadline_at, version, status | Team planner scope |
| `staffing_slots` | id, plan_id, starts_at, ends_at, min_capacity, max_capacity; UNIQUE(plan_id,starts_at), end>start | Slot bounded generation |
| `staffing_plan_members` | plan_id/user_id PK, max_minutes, max_consecutive_minutes, minimum_rest_minutes, eligibility_role, invited_at | Plan katılımcıları ve kişi kısıtları |
| `staffing_availability` | slot_id/user_id PK, state(available/preferred/unavailable), updated_at, version | Unknown = row absent |
| `staffing_proposals` | id, plan_id, input_version, algorithm/version, result_status, created_at, published_at | Immutable proposal snapshot |
| `staffing_assignments` | proposal_id/slot_id/user_id UNIQUE, state, locked, reason; canonical range cache if needed | Publish revision |
| `staffing_claims` | id, slot_id, user_id, status(pending/accepted/released), created_at; active unique | Atomic max-capacity gate |

Normal reminders linked source FK deletion policy: cancel before source delete or FK SET NULL + immutable minimal source label snapshot, never accidentally become standalone scheduled reminder. Entry sources foreign keys use explicit cancellation/retention policy; DELETE cascade could otherwise erase schedule silently. Historical published assignments retained/cancelled rather than deleted for audit. User removal redacts identities per retention policy; FK and anonymization require project security design.

## Index ve invariants

Timed queries `(start_at,end_at)` overlap; GiST `tstzrange(start_at,end_at,'[)')` for assigned busy intervals. All-day dates use daterange. Visibility+owner/team btree predicate indexes; due queued reminder partial index; source foreign-key indexes; cursor pagination stable id tie-break. Recurrence query limits date span and expanded occurrences; RRULE string validated by tested library, not handwritten parser.

No cross-resource overlapping published assignment for one user: global user time range exclusion (btree_gist user_id equality + range overlap) on canonical active assignments, or transactional global serialization plus verified constraint. Proposed assignments not global busy until published; duplicate repeated source cannot reserve twice. Multiple overlapping same-source meetings conflict policy is user-defined; personal calendar overlaps can be allowed, staffing conflicts cannot.

All-day/timed override fields must preserve exclusive ends and XOR constraints. Membership and permission checks happen at read/write/export. Personal Google event titles never join club endpoints. Birthday dates derive users fields; proposed `birthday_visibility` and settings require privacy migration.

## Maliye ekleri (sonraki faz)

V1 global read query mevcut materials'ı kullanır. Currency bugün yok; TRY gösterimi mevcut ürün varsayımıdır, explicit currency migration olmadan karışık currency toplamı yapılmaz. `purchase_reviews(id,material_id,reviewer_id,reviewed_at,decision,selected_provider_snapshot,total_snapshot,currency,notes)` audit/snapshot ihtiyacı doğarsa eklenir. `material_documents` attachments ile bağlanabilir; receipt dosyası payment gerçekleşti anlamına gelmez. Gerçek ledger gerekiyorsa `finance_accounts`, `finance_transactions`, `finance_transaction_lines`, `payment_material_allocations`; mevcut purchased işaretlerinden bunlara uydurma backfill yok.

## Migration sırası ve geri dönüş

1. UI polish + task default: DB migration gerekmez; mevcut done filter kullanılır.
2. Finance read API + scoped view: yeni scope kararı, indexes ölçümle; existing material writes korunur.
3. Profile route: mevcut users fields; birthday visibility sonraki explicit migration.
4. Calendar projection: mevcut sources + nullable event end schedule; missing end görünür.
5. Calendar entries + attendees + preference + exception: yeni tablolar, bounded recurrence.
6. Reminder worker + outbox: özellik flag; deployment worker açılmadan “bildirim gönderilecek” vaadi yok.
7. Staffing tables + solver proposal/publish; explicit rights.
8. Google OAuth/connection/mapping; opt-in, ayrı credentials.

Şema dosyası numaraları uygulanma zamanında belirlenir; bu defter `026_...` migration üretmez. Mevcut migrations yeniden adlandırılmaz. Yeni nullable kolon önce backfill gerekmeyen uyumlu deploy; daha sonra domain validation ve constraint. Code rollback yeni tabloları silmek zorunda değildir; recurring/reminder worker pause + jobs inspect yapılır. Her migration önce disposable DB'de invariant ve eski veri fixture'larıyla sınanır.
