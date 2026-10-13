# Maliye — satın alma incelemesinden başlayan modül

## Mevcut kaynak

Kaynaklar: `backend/migrations/010_events.sql`, `018_purchases_v2.sql`, `019_budget_overage.sql`, `025_material_suggestions.sql`; `backend/src/api/events.rs` (`card_price`, `set_purchased`, `require_unpurchased`, `export_row`); `backend/src/purchases_xlsx.rs`; `frontend/src/surfaces/dashboard/eventModel.ts`, `Purchases.tsx`, `MaterialDetail.tsx`.

| Tablo | Var olan anlam | Tasarımda kullanım |
|---|---|---|
| `materials` | Kalem kimliği, adet, tür, öncelik, süreç state 0..3, sponsor, owned, chosen_provider, delivered, purchased, budget, overage, origin | Maliye ana liste kaynağı |
| `event_materials` | material_id PK; her kalem en fazla bir etkinliğe bağlı, bağ etkinlik silinirse kaybolabilir | LEFT JOIN; bağsız kalemleri saklama |
| `material_providers` | Kalemin teklifleri; contact/name, toplam price, arrival_date | Seçilen teklif ve alternatif karşılaştırma |
| `overage_base` | Zamanlı kademe sınırı | Mevcut backend'in tarihli aşım hesabını kullan |
| `events`, `event_teams` | Etkinlik ve takım bağlamı | Bağlam filtreleri; M:N team join toplamları çoğaltmamalı |
| `material_suggestions` | Öneri kabul/red izi; satın alındı kopyalanmaz | Analiz ikincil; satın alma KPI'sına pending öneri ekleme |

Teklif `price` kalemin **toplam tutarıdır**, birim fiyat değil; örneğin 10 adet için 500 ₺ → birim 50 ₺. Toplamda bir daha qty ile çarpma. Bütçe de kalem toplamıdır. `card_price` seçili sponsor için parasal fiyat döndürmez, seçili sağlayıcının fiyatını kullanır, seçim yoksa en ucuz fiyatı tahmin olarak alır. UI bu üç anlamı ayırır: **Seçilen teklif / En düşük teklif (seçim yok) / Ayni sponsor**. Sponsorun gerçek ekonomik değeri veya ödeme sıfırmış gibi varsayılmaz.

`purchased=true` nakit ödendi veya muhasebeleşti anlamına gelmez. V1 etiket: **Satın alındı olarak incelendi**. Onay state=3 ile satın alma incelemesi, teslim ve ödeme birbirinden farklıdır. Bugün gerçek ödeme hareketi tablosu yoktur; “Toplam gider” ve “Bakiye” gibi rakamlar uydurulmaz.

## Sayfalar

`/finance` varsayılan: **İnceleme bekleyen** (state=3, not owned, not purchased). Diğer görünümler: Tüm kalemler, Satın alınanlar, Teslim bekleyen, Bağsız kalemler. Başlık altında “Seçili teklif toplamı” ve “Fiyatı eksik N kalem”; bilinmeyen tutar toplamdan sessizce kaybolmaz. Ayni sponsor ayrı adet/tutarı bilinmeyen özetle gösterilir. Varsayılan bütçe bilgisi varsa yalnız aynı alt kümeye ait bütçeyle kıyaslanır.

Filtreler: oluşturulma / satın alma inceleme / etkinlik tarihi (hangi tarih ekseni seçildiği görünür), etkinlik, takım, tür, öncelik, aşım, sponsor, fiyat eksik, bağsız. Arama material.name/notes; contact telefon bilgisi genel search export'a sızmaz. Tarih aralığı yarı açık; ay sonu UTC'de değil Europe/Istanbul gün sınırlarıyla hesaplanır.

Satır: kalem+adet, bağlam, seçilen teklif, bütçe/aşım metni, tedarik durumu, satın alma incelemesi, teslim. Tıklama `/finance/materials/:id` kalıcı sayfasını açar. Desktop iki sütun: teklif karşılaştırma ve süreç; mobile tek sütun. Form bölüm başına explicit Save. Finansal karar autosave/blur'a bırakılmaz.

Detayda “Satın alındı olarak işaretle” yalnız `review_purchases`. Onay metni değişecek kilitleri açıklar. Başarıda inceleyen kişi/zaman ve kilit görünür. Mevcut API geri alma destekliyorsa ayrı açık onayla; desteklemeyen gerçek ödemenin geri alınması gibi anlatma. Bütçe `manage_budgets`; tedarik `manage_purchases`; teslim mevcut kurala uyar. Sponsor seçimini inceleme tamamlanmadan açıkça göster.

## Yetki ve sorgu taslağı

Bugün genel Maliye liste/detail uçları yok; etkinlik widget'ı uçları bağsız kalem için çalışmayabilir. `set_purchased` yalnız global review scope kontrolüyle çalışan mevcut uçtur. V1 önerisi yeni `view_finance` scope + `review_purchases`/`manage_budgets` kapsamının açık görünüm yetkisi; yönetim kullanıcıya bunu ayrı vermeli. Bu henüz onaylanmış scope değildir. Etkinliğe erişim otomatik bütün kulübün satın almalarına erişim vermez. Bağsız kalem detayları maliye yetkisiyle açılır.

`GET /api/finance/materials`: server filter + cursor/page, aggregate aynı filtre ve yetki predicate'ini paylaşır. `LEFT JOIN event_materials` kullan; event_teams filtresinde EXISTS tercih et. Her material_id bir kez toplanır. Seçilen provider'a composite FK koruması zaten var. Minimum offer seçilen fiyat gibi etiketlenmez. `GET /api/finance/materials/:id` purchased kilit ve can_* flag'leri döndürür. Mevcut write uçları mümkün olduğunca kullanılır; widget bağlamından bağımsız yeni yazma yolu aynı domain validation'dan geçer.

Export: Excel server tarafından aynı filtre/snapshot/yetkiyle üretilir. Mevcut purchases_xlsx exporter etkinlik bağlamlıdır; global rapor onun veri mapping ve para biçimini yeniden kullanır, yeni endpoint ister. Tarih ekseni, timezone, para birimi varsayımı ve fiyatı eksik kalemler çıktı üstünde yer alır. Büyük export job'a dönüşür. Formül injection için serbest metin hücreleri plain-string yazılır.

## Sonraki gerçek maliye modeli

Kullanıcı gerçek muhasebe isterse ayrı faz: accounts, finance_transactions, transaction_lines veya küçük nakit hareketi ledger; payment_material_allocations, receipts, sponsors/contributions, budget_periods. Para numeric, ISO currency, posted_at ve occurred_on farklı. Ledger hareketi düzeltme/reversal ile; silme yok. Kullanıcı onayı olmadan mevcut purchased verisinden ödeme tutarı geriye doldurulmaz. Geçmiş teklifler değiştirilse de inceleme snapshot'ı korunması için `purchase_reviews` düşünülür. Bu defter v1 için ödeme muhasebesi dayatmaz.

## Kabul senaryoları

Bağsız kalem listede görünür. İki takımlı etkinlikte toplam iki kat olmaz. 10×500 örneğinde toplam 500, birim 50 olur. Ayni sponsor nakit gider değildir. Fiyat eksik kalem görünür kalır. Yetkisiz inceleme API'de reddedilir. Satın alınmış kalemde teklif değiştirme purchased_locked verir ve taslak silinmez. Excel ekrandaki aynı filtreyi yansıtır. Örnek ekrandaki tutarlar yalnız demo verisidir.
