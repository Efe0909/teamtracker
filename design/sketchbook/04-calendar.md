# Takvim — aynı zaman ekseni, ayrı kaynaklar

## Görünüm

Masaüstü hafta varsayılanı; Ay/Hafta/Ajanda. Mobil Ajanda; gün seçici + tek günün listesi. Kişisel/Kulüp kapsamı ve takım seçimi her görünümde üstte. Katmanlar: kayıt son tarihleri, eylemler/checkpoint'ler (isteğe bağlı), etkinlikler, takım toplantıları, takvim girdileri, hatırlatmalar, tatiller, doğum günleri, görev saatleri, Google kişisel meşguliyet. Her katman show/hide. Sadece presentation ayarıdır; yetki vermez veya kaynakları değiştirmez.

Kişisel: sahibi/katılımcısı olduğum işler ve üyelik toplantıları, özel girdiler, kendi hatırlatmalarım. Kulüp: yalnız kullanıcının görme yetkisine sahip kulüp/takım girdileri. “Kulüp” tüm gizli kayıtları açmaz. Kişisel girdiler kulüp kapsamında hiçbir başlık/sayı/busy sızıntısı yapmaz. Takım filtresi kulüp görünümünü daraltır. Kaynak renkleri sabit; ikon ve tür metni de vardır. Tarihsiz işler “Tarihsiz” çekmecesinde durur; bugüne konmaz. Aynı etkinlik ve ikiz kayıt iki kaynak açılmışken dedupe gösterimi açık işaretle yapılır; kayıt son tarihi etkinlik tarihinden farklıysa ikisi ayrı görünür.

Her girdide başlık, kaynak türü, saat/tüm gün, kapsam; mini detail: katılım, yer, reminder, kaynak linki. Tam detay URL'li sayfa. Drag/reschedule v1 yok; sonraki fazda izin, recurrence scope ve conflict önizlemesiyle. Haftada çakışan girdiler yan yana lane; güne göre scroll değil zaman ekseni; dar ekranda agenda alternatifi.

## Oluşturma

Boş hücre veya Yeni: **Toplantı / Takvim girdisi / Kayıt / Etkinlik / Hatırlatma / Görev saatleri**. Önseçili gün/saat ve scope taşınır. Kısa form: başlık, başlangıç/bitiş, takım/kişisel/kulüp, tekrar ve hatırlatma. “Ayrıntılı oluştur” kalıcı sayfaya geçer; draft korunur.

Kayıt oluşturma mevcut NewRecordForm ve server kalite kurallarını kullanır; due_date gün hassasiyetindedir. Takvim saat girdisini kayıt due_date'e zorla dönüştürme. Etkinlik mevcut event akışı, can_edit ve ikiz kayıtla oluşur. Takım toplantısı hafif calendar_entry + attendee response olabilir; her toplantıya zorla event checkpoint/satın alma şablonu kurulmaz. Kullanıcı “Etkinlik olarak planla” seçerse ayrı mevcut events nesnesi oluşturur. Toplantı katılımcıları üyelikten snapshot alınır; ileride üye olmanın eski toplantıya otomatik davet anlamı yoktur. Yeni toplantı kaydı/card ile bağlıysa erişim kesişimi uygulanır.

## Zaman ve tekrar

Europe/Istanbul kulüp varsayılanı; kişisel tercihte IANA zone. Timed entry için start/end timestamptz + tzid; recurrence için yerel duvar saati DTSTART ayrıca korunur. All-day için start_date/end_date (bitiş exclusive), saat yok. Tarihi tek UTC gece yarısına çevirip başka timezone'da önceki güne kaydırma.

İlk recurrence destek kümesi: daily, weekly (birden çok weekday), monthly (ayın günü veya n'inci weekday), interval, count/until. Kullanıcı özeti: “Her salı 19:00 · 8 tekrar”. RFC 5545 RRULE/EXDATE semantiği; sınırlı form dışındaki imported rule salt okunur veya ayrıntılı edit. 31'i olmayan ayda skip, “ayın son günü” ayrı seçim; 29 Şubat doğum günü varsayılanı yalnız 29 Şubat, alternatif 28 Şubat kullanıcı tercihi olabilir. DST non-existent local time için uyarı ve next-valid politikası; ambiguous time için offset seçimi. Kulüp bugünkü zone'da DST yaşamasa da Google import için gerekir.

Edit seçenekleri: **Bu tekrar / Bu ve sonrası / Tüm seri**. Instance kimliği original local start'tır; moved instance yeni kimlik kazanmaz. Cancel tek instance tombstone; tüm seri cancel bir endpoint. Bu ve sonrası series split; eski past instances ve audit korunur. Infinite seri her occurrence için sonsuz satır üretmez; bounded range query + exception lookup. Reminder ve Google mapping için materialized occurrence bounded rolling window olabilir. Cache ikincildir, canonical source değildir.

## Hatırlatmalar

İncelenen mevcut kart türleri media/meeting/pool/poll; ayrı reminder card veya scheduler yok (`api/cards.rs::TYPES`). Kullanıcının “hatırlatma kartına benzer” isteği yeni yetenek olarak tasarlandı. Mevcut meeting kartı `when` ve katılım cevaplarına sahip; bu veri kopyalanmadan Takvim'e projected olabilir.

Reminder owner kullanıcıdır; calendar entry, record, card veya event'e FK bağlantısı ya da bağımsız personal reminder. Offset (15 dk önce, 1 gün önce) veya absolute timestamp. Alıcı açıkça seçilir; ekip adına bildirim göndermek yönetim yetkisi ister. Kanal mevcut notification preferences'e uyar (in-app/push/email destekleniyorsa). Zamanı geçmiş oluşturma “hemen hatırlat / hatırlatma yok” seçimi verir; sessiz geçmiş job oluşmaz.

Worker delivery uniqueness `(reminder_id, occurrence_key, recipient_id, channel)`; retry/backoff, due index, lease ve bounded retries. Kaynak iptal olunca pending deliveries cancel; recurrence değişince eski jobs superseded. Sent delivery tekrar gönderilmez. Snooze kişisel reminder override'dır. Browser açık kalmak zorunda değildir. Notification scheduler deployment ayrı bağımlılıktır; prototip bildirim göndermez.

## Tatiller ve doğum günleri

Tatiller country/region/year + source/version + all-day aralık. Ürün veri kaynağı seçilmedi; eskizde yalnız **Örnek tatil** kullanılır. Kaynak güncellik tarihi görünür, yarım gün tatil ayrı timed not olabilir. Doğum günleri users.birth_day/month'tan türetilir; doğum yılı/yaş export'a girmez. Yeni `birthday_visibility` önerisi me/team/club/hidden; varsayılan mevcut ekip görünürlüğünü bilinçli migration ile koru. Katmanı gösterme gizlilik tercihini aşmaz. Harici Google'a doğum günü export ayrıca opt-in.

## Google Calendar entegrasyon taslağı

Google girişinin olması Calendar yetkisi olduğu anlamına gelmez. Ayrı bağlantı ekranı, ayrı incremental OAuth consent ve revocation. Önerilen fazlar:

1. **ICS indirme/kişisel abonelik** (token'lı feed erişim ve revoke gerektirir) — OAuth olmadan tek yön.
2. **Uygulamanın oluşturduğu ayrı Google takvimine tek yön publish** — `calendar.app.created` scope değerlendirmesi; seçilmiş kişisel/kulüp kaynaklar, üyeler ayrı ayrı opt-in. Başlık gizliliği export policy'den geçer.
3. **Google kişisel busy import** — uygun read/freebusy scope; kulübe yalnız meşgul blokları, özel başlık yok.
4. **İki yön edit** — yalnız uygulama kaynaklı entry; provider mapping, etag/version conflict ve kullanıcı çözümü. Kayıt due date/event domain kaynaklarına Google'dan otomatik write yapılmaz.

OAuth refresh token server-side encrypted; cookie/localStorage'a koyma. `calendar_connections` user-owned, selected calendars ve mode; `external_event_links` `(connection, calendar_id, provider_event_id)`, source/occurrence, iCalUID, etag, last_synced_version. Bir club publish connector ancak atanmış account owner/role ile; kullanıcı consent'inden kulüp admin yetkisi türetilmez.

Incremental sync her calendar için token; pagination tamamlanınca nextSyncToken kaydet. 410 token invalid ise scoped cache reset ve full resync; local canonical girdileri silme. Push yalnız değişiklik sinyalidir; event payload değildir. Per-calendar watch renew, channel validation ve fetch delta. Scheduled polling fallback. Outbox idempotency + exponential retry, expired credentials yeniden bağlan CTA. İçe aktarılan event geri aynı provider'a yeni event olarak export edilmez; origin ve mapping döngüyü engeller. Disconnect gelecekteki sync'i keser; kullanıcı açıkça isterse uygulama tarafından oluşturulan external kopyaları kaldırır.

Kaynaklar (13 Ekim 2026'da kontrol edildi): [Scopes](https://developers.google.com/workspace/calendar/api/auth), [Recurring events](https://developers.google.com/workspace/calendar/api/guides/recurringevents), [Incremental sync](https://developers.google.com/workspace/calendar/api/guides/sync), [Push notifications](https://developers.google.com/workspace/calendar/api/guides/push). API davranışları bu kaynaklara dayanır; ürünün hangi scope/fazı alacağı tasarım önerisidir.

## PNG / Excel / ICS

Export dialog: tarih aralığı, personal/club scope, katmanlar, timezone ve dahil edilecek bilgiler; çıktıda bu bilgiler üstbilgiye yazılır. PNG server veya browser controlled renderer ile grid/agenda capture; fontlar hazır, overlay/control gizli, çok sayfa/tile kırılımı; geniş ayı ekran görüntüsündeki scrollbar'dan kesme. Excel typed datetime + timezone column, all-day flag, occurrence/source id, status; plaintext user strings ve formül güvenliği. ICS calendar ownership/UID/recurrence/exception mapping korunur. Export yalnız view permissions; hidden katman varsayılan dahil edilmez. URL'ye özel token/telefon/Google özel başlığı yazma. PNG'deki gizli kişisel bilgileri kulüp paylaşımında yeniden kontrol et.

Prototip export kapsamını önizler ve örnek CSV verir; gerçek PNG/Excel/ICS uygulaması teslim edilmedi.
