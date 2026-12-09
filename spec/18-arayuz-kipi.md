# 18 — Arayüz kipi: basit / gelişmiş

**Karar** · 2026-12-06 · kod: `frontend/src/lib/uiMode.tsx`

Ara sıra giren alt takım üyesi (spec/17 personası) günlük işi görür: durum, sorumlu,
tarih, sohbet. Takım, pillar, tür, erişim, konu ağacı ve ek filtreler gelişmiş
kullanıcının. Ayarlar › Görünüm › Arayüz: **Basit** (varsayılan) / **Gelişmiş**.

## Kararlar

1. **Tek bileşen, bayrak okur.** Modül başına iki sürüm YOK: iki kopya ayrışır, her
   düzeltme iki kez yazılır. Bileşen `useAdvanced()` okur, ayrıntıyı `{adv && …}` ile
   gizler. Bir ekranın basit hali gerçekten başka bir ekran olursa o gün ayrı bileşen
   yazılır; bugün hiçbiri öyle değil.
2. **Kip görünümdür, yetki değil.** İki eksen ayrı kalır:
   - *Rol* (`allowed`, kapsamlar): kişi bunu **yapabilir mi** — sunucu karar verir.
   - *Kip* (`useAdvanced`): kişi bunu **görmek istiyor mu** — yalnız ön yüz.
   Gizlenen alan API'de aynen durur, rota kapanmaz (⌘K ve bağlantı çalışır). Basit kip
   hiçbir şeyi güvenli kılmaz; yetkiyi kip ile kapatma.
3. **Arka uç yok.** API yükü iki kipte aynı. Tercih `localStorage`'da (`ekiptakip.ui.mode`),
   tema ve kenar çubuğu gibi cihaza özel. Sunucuya ancak şunlardan biri gerçekten
   istenince taşınır: (a) tercih cihazlar arası izlesin, (b) yönetici kurum varsayılanı
   koysun ya da kipi zorlasın. O gün: `users.ui_mode` (null = kurum varsayılanı), `/api/me`
   döner, `useUiModePref` onu okur — bileşenler değişmez.
4. **Yüz seçer.** Masaüstü (`Dashboard.tsx`) `UiModeProvider` kurar. Sağlayıcısız yüz
   (mobil `app.` — zaten sade ayrı yüz — ve testler) **gelişmiş** görür; ortak bileşen
   (`features/record/fields.tsx`) mobilde değişmez.
5. **Değer taşıyan filtre gizlenmez.** Basit kipte gizli bir filtre cipi dolu gelirse
   (paylaşılan bağlantıda `team=`), cip görünür kalır: `adv || active`. Gizli filtre
   listeyi sessizce daraltmasın.

## Yeni modül nasıl katılır

- Ekran içi: `const adv = useAdvanced();` ve ayrıntıyı koşula bağla. Hepsi bu.
- Modülün tamamı gelişmişse: `modules.ts`'te `advanced: true` → basit kipte kenar
  çubuğundan çıkar (kişinin seçimi silinmez, gelişmişe dönünce geri gelir).
- Varsayılan basit: yeni alan eklerken "ara sıra giren buna ihtiyaç duyar mı?" sor;
  duymazsa `adv` arkasına koy.

## Bugün uygulanan (referans)

| Ekran | Basit kipte |
|---|---|
| Kenar çubuğu | Pillar'lar, Veri yönetimi ve bütün widget'lar (etkinlik takvimi dahil) yok |
| Ayarlar | Kenar çubuğu bölümü ve "Yerleşimi sıfırla" yok |
| Panolar | Modüller listesi ve "Yakında" yok; sayaçlar, son hareket, sabitlenenler kalır |
| Görevler | Öncelik/Konu/Takım/Tür/Pillar filtreleri ve Öncelik/Konu/Takım sütunları yok; hazır görünüm: Hepsi, Görevlerim, Geciken |
| Kayıt detayı | Takım, Pillar, Erişim, Tür satırları, konum çubuğu ve "Top / son hareket" satırı yok |
| Yeni kayıt | Takım, Erişim ("Herkese açık"), Pillar ve kart blokları yok |
| Etkinlik listesi | Tür/Önem/Sorumlu filtreleri ve Önem/Katılım sütunları yok (Durum + tarih + arama); hazır görünüm: Yaklaşan, Etkinliklerim, Geçmiş |
| Etkinlik detayı | Konum yolu ve "Özellikler" katlaması yok (hep açık); Tür ve Önem satırları yok |
| Satın alım widget'ı | Excel ve Pano/Liste anahtarı yok |

Ayrım önemli: **kip kapısı** yalnız basitte gizler; **herkese düzeltme** iki kipte
birden değişir ve `adv` arkasına konmaz (karışırsa gelişmiş kullanıcı kötü hali görür).

Herkese düzeltme (kip değil):
- Yeni kaydın varsayılan türü Görev, sorumlusu açan kişi; Eylemler/Kartlar boş metni yok.
- Biçim araç çubuğu (`MarkdownField`) sabit değil: metin seçilince seçimin üstünde, sağ
  tıkta imleçte açılır; Escape ya da odak kaybıyla kapanır.
- Alt sınır sayacı (`CharCount`) yalnız yazılmış ve sınırın altındayken görünür.
- "Kalite kontrolü kapalı" iç durum metni kullanıcıya gösterilmez.
- "En çok bağlanan kayıtlar" paneli boşken çizilmez.
- Satın alım widget'ı boşken tek "Satın alım ekle" düğmesine iner; `manage_purchases`
  yetkisi olmayan boş widget'ı hiç görmez (rol ekseni, kip değil).
- Yönetim ekranı rol ekseninde kalır (`manage_users`/`manage_llm`); kip ona dokunmaz.

## Açık

- **Konu satırı (kayıt detayı):** basitte gizlensin mi — Efe'nin onayını bekliyor; bugün görünür.
