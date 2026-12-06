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
| Kayıt detayı | Takım, Pillar, Erişim, Tür satırları, konu yolu ve "Top / son hareket" satırı yok; üst çubukta yalnız "Görevler" geri bağlantısı |

İki kipte birden: yeni kaydın varsayılan türü Görev; Eylemler/Kartlar boş metni kalktı.

## Sırada (aynı kalıpla)

- **Yeni kayıt penceresi:** Takım, Pillar, "Herkese açık", kart blokları gizli; sorumlu
  varsayılan açan kişi; biçim araç çubuğu yalnız sağ tık menüsünden.
- **Etkinlikler:** hazır görünüm yalnız Yaklaşan + Bu hafta; Havuz, Etkinliklerim,
  "En çok bağlanan kayıtlar", Tür/Önem/Durum filtreleri, Katılım/Önem sütunları gizli.
- **Konu satırı (kayıt detayı):** basitte gizlensin mi — Efe'nin onayını bekliyor; bugün görünür.
- Yönetim ekranı rol ekseninde kalır (zaten `manage_users`/`manage_llm`); kip ona dokunmaz.
