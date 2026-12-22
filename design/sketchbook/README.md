# EkipTakip — Eskiz defteri

13 Ekim 2026 · **Tasarım önerisi. Uygulama değişmedi.**

Başlangıç: [index.html](index.html). Tarayıcıda doğrudan açılır; derleme, ağ veya API gerekmez. Tüm kişiler, tutarlar ve takvim girdileri örnektir. Gerçek tatil takvimi kullanılmaz. Dosyalar yalnız `design/unified-ui-calendar-finance` branch'inde bulunur.

Kalıcı worktree: `/home/Efe/projects/teamtracker-design-sketchbook`. Ana checkout `/home/Efe/projects/teamtracker` temiz bırakıldı. [PNG eskiz galerisi](previews/index.html) masaüstü, mobil, açık/koyu tema ve picker örneklerini birlikte gösterir.

## Defteri gez

1. **Görevler:** Aktif/Hepsi/Tamamlanan görünümü; tek “Filtre ekle”; satır ayrıntısı.
2. **Profil:** sayfa düzeni, bölüm bazlı düzenleme, kaydedilmemiş değişiklik bildirimi.
3. **Takvim:** kişisel/kulüp kapsamı, katmanlar, hafta/ay/ajanda, hızlı oluşturma ve tekrar.
4. **Maliye:** mevcut malzeme modelinden satın alma inceleme kuyruğu ve kalem sayfası.
5. **Uygunluk:** hücreleri işaretle, kapasiteyi değiştir, öneri üret, açığı gör, taslağı yayımla.

   “Bir saati üstlen” örnek talebi ayrıca gösterilir. Talep kesin görev değildir; bu prototipte öneriye otomatik kilitlenmez.
6. **Takım / Kayıt / Bildirimler:** tutarlı ayrıntı, iş önceliği ve bağlama dönüş.
7. **Bileşenler:** düğme, filtre, seçici, açıklama, hata, onay ve overlay örnekleri.

Üstte Açık/Koyu ve Masaüstü/Mobil önizleme bulunur. Dar ekranlar ayrıca gerçek responsive düzen kullanır. Yenileme örnek veriyi sıfırlar. Prototipte oluşturulan girdiler yalnız bellekte yaşar. Google bağlantısı, gerçek bildirim gönderimi, gerçek Excel ve PNG üretimi **uygulanmadı**; dışa aktarım kapsamı önizlenir ve örnek CSV indirilebilir. Uygunluk önerisi gerçek örnek algoritma çalıştırır, fakat üretim solver'ı değildir.

## Okuma sırası

- [Ürün incelemesi](01-product-review.md): kaynak dosyaları, tasarım sorunları ve daha geniş fırsatlar.
- [Bileşen sözleşmeleri](02-components.md): mevcut API'leri koruyan değiştirme planı ve erişilebilirlik.
- [Maliye](03-finance.md): mevcut tablolar, sorgu kapsamı, anlamlar ve sonraki muhasebe sınırı.
- [Takvim](04-calendar.md): görünürlük, kaynak sahipliği, tekrar, hatırlatma, Google ve export.
- [Uygunluk ve atama](05-availability.md): kapasite, adalet, çakışma ve yayımlama.
- [Veri modeli](06-data-model.md): uygulanmayan ilişkisel şema önerisi ve migration sırası.
- [Uygulama planı](07-delivery.md): küçük teslim dilimleri ve kabul senaryoları.
- [Doğrulama](VERIFICATION.md): gerçek kontrol sonuçları ve prototip sınırları.

## Tasarım yönü

Nötr kanvas, tek mor vurgu, ince çizgiler, güçlü başlık hiyerarşisi. Aynı anlam aynı bileşenle gösterilir. Durum rozeti bir kontrol gibi görünmez; filtre düzenlenebilir görünür. İşlemin büyüklüğü yüzeyi belirler: tek değer satır içinde, küçük seçim popover'da, kısa onay dialog'da, uzun iş kalıcı sayfada.

Mevcut `tokens.css`, Inter/JetBrains Mono, Radix ve cmdk korunacak temel olarak kabul edildi. Prototip sistem fontlarıyla çevrimdışı çalışır. Bileşen önerileri React uygulamasına bağlanmış değildir.

## Açık ürün kararları

Maliye görünürlüğü, gerçek ödeme defteri gereksinimi, doğum günü paylaşım tercihi, tatil kaynağı, Google içe aktarma kapsamı ve atama adaletinin ağırlıkları uygulamadan önce kesinleştirilmeli. Defter her biri için önerilen başlangıcı belirtir; bu öneriler sessizce canlı ürün kararı yapılmaz.
