# Küçük teslimlerle uygulama planı

Bu plan bir uygulama izni değildir. Bu branch yalnız tasarım teslim eder. Her dilim için ayrı Stele task, claim ve mevcut kod/karar doğrulaması gerekir.

| Dilim | Sonuç | Doğrulama |
|---|---|---|
| A — Kontrol grameri | Button/Picker/Menu/Dialog export'ları korunur; ortak ölçüler, focus, ConfirmDialog, ListState | Contract TS typecheck, keyboard/Escape/focus, nested popover, mobile 320px, pending/error |
| B — Görev ve profil | Aktif varsayılanı, görünür Hepsi; ProfilePage + completion route; AccountMenu ortak | URL reload/share/reset/status precedence; cancelled; profile rename scope; phone validation; dirty leave |
| C — Ortak feature | RecordContent/Meta/NotificationList/ChatPanel; kaynak listesine dönüş | İki host layout; unread snapshot + failed fetch; restricted record; chat permissions |
| D — Maliye V1 | Yetkili global malzeme liste/detail + rapor | Orphan material, price null, sponsor, duplicate team join, purchased lock, export permissions |
| E — Takvim projeksiyonu | Records/events/meeting cards/checkpoints; scope/layer toggle; agenda mobile | Date-only zone, permission intersection, dedupe, undated pool, event end missing |
| F — Takvim girdileri | Calendar entries, team invites, bounded recurrence/exceptions, export | This/series/future, month end, DST, RSVP, PNG pagination, typed XLSX |
| G — Hatırlatma | Server jobs, recipient preferences, retry/idempotency | Source moved/cancelled, repeated jobs, expired lease, offset vs absolute, snooze |
| H — Uygunluk | Availability → suggestion → review → atomic publish/claim | Shortfall, fairness, locks, overlap, stale proposal, two simultaneous claims |
| I — Google | Ayrı consent; app-created calendar publish; busy import; sonra conflict-safe two-way | Pagination, 410, watch renewal, revoked token, loop prevention, hidden title leak |

## Tasarım incelemesinde cevaplanacaklar

- Maliye V1 satın alma incelemesi mi, gerçek nakit hareketi takibi de gerekiyor mu?
- Kulüp takvimine kim ekleyebilir? Takım toplantısı için team lead yetkisi nerede saklanacak?
- Doğum günü varsayılanı ekip görünürlüğünü koruyor mu, opt-in mi olmalı?
- Atama tercihi: eşit saat mi, uygunluk oranına göre yük mü? Max ardışık saat kaç?
- Bir plan eksik kapasiteyle yayınlanabilir mi? Varsayılan öneri hayır.
- Google başlangıcı tek yön ayrı takvim mi? Öneri evet; iki yön daha sonra.
- Tatil kaynağı hangi ülke/bölgeyi kapsar? Örnek veriler gerçek tatil diye gösterilmez.

## Geçişte korunacaklar

Mevcut auth/CSRF/host ayrımı, record-local access, event twin invariant, checkpoint approval, purchased lock, material total-price semantics ve DB-determined scopes korunur. Yeni UI aynı API sınırlarını kullanır. Yeni layout eski route linklerini kırmaz. Kullanıcının sidebar order, collapsed cards ve table width tercihleri kaybolmaz; gerekiyorsa versioned preference migration kullanılır.

## Eskiz önceliği

Görev, profil ve ortak kontrol grameri hemen incelenebilir. Maliye V1 mevcut domain'le yakın; Takvim source projection ondan sonra düşük riskli temel. Recurrence, scheduler ve staffing ayrı veri/işlem sorumluluklarıdır. Bunları tek büyük frontend component'e gizleme.
