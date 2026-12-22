# Ürüne tasarım gözüyle bakış

Bu inceleme kaynak koduna ve kullanıcının görev ekranı görüntüsüne dayanır. Çalışan uygulamanın tüm ekranları görülmedi. Bulgular davranış ve düzen önerisidir; kullanıcı araştırmasının yerine geçmez.

## Ana sorun: bileşenden önce anlam

Temel token ve ortak feature katmanı zaten var. Tutarsızlık çoğunlukla yüzlerin aynı veriyi farklı bir sırayla sunması, aynı kontrolün farklı anlamlar taşıması ve uzun işlerin kısa overlay'lere sıkışmasıdır. Yeni bir UI kütüphanesi bu sorunları tek başına çözmez.

| Alan / kaynak | Gözlem | Öneri | Öncelik |
|---|---|---|---|
| `surfaces/dashboard/Tasks.tsx` | Hepsi varsayılan; altı boş kesikli filtre çipi ana içeriği yarışa sokuyor. | Aktif varsayılanı; görünüm şeridi + yalnız etkin filtreler + tek Filtre ekle. Tamamlananlar açıkça ulaşılır. | P0 |
| `features/profile/ProfileDialog.tsx` | Fotoğraf, telefon, doğum tarihi ve ayrı ad yetkisi tek modal formda. Eksik telefon kapatmayı yutuyor. | `/profile` sayfası, bölüm bazlı düzenleme; telefon eksikse açıklamalı tamamla sayfası, engelli kapatma simgesi yok. | P0 |
| `surfaces/dashboard/MaterialDetail.tsx` | Teklif düzenleme, bütçe, süreç, sponsor ve silme aynı dialog'da; bazı alanlar blur'da yazılır. | URL'li kalem sayfası; teklif karşılaştırma ana içerik, maliye incelemesi ayrı bölüm; kaydetme politikası görünür. | P1 |
| `Dashboard.tsx` / `MobileApp.tsx` | Hesap menüsü ve tema seçenekleri iki kopya. Bildirim/Bildirimler metni farklı. | Ortak AccountMenu, Destination/Badge dili; yüz bazlı navigasyon korunur. | P0 |
| `app/MobileApp.tsx::FabMenu` | Arama Ekle altında. | Mobil üst çubukta bağımsız Arama; + yalnız oluşturma ve fotoğraf. | P1 |
| `app/RecordPage.tsx::ChatSheet` | Rozet toplam mesaj sayısıdır; okunmamış gibi algılanabilir. | “Sohbet · 12 mesaj” açık adı; okunmamış damgası eklenmeden okunmamış rozeti gösterme. | P0 |
| `app/MobileApp.tsx::TopBar` | `history.length` uygulama içi geçmiş garantisi değildir. | Bağlama dönüş bağlantısı; uygulama geçmişi yoksa kaydın kaynak listesi. | P1 |
| `app/pages.tsx::NotificationsPage` | Hata dalı yok; ilk istek başarısızsa Loading kalabilir. Masaüstünde hata var. | Ortak ListState: loading/error/empty/filtered-empty/stale. Tekrar dene ve eski veriyi koru. | P0 |
| `dashboard/RecordPage.tsx` / `app/RecordPage.tsx` | Ortak bölümler tekrar birleştiriliyor; sohbet masaüstünde yan sütun, mobilde fullscreen. | RecordContent + ChatPanel; layout surface'e ait. | P1 |
| `dashboard/Events.tsx` | Filtre sayısı tüm etkinlikleri gösteren başlık sayısından farklı; mini takvim ayrı ray. | Başlıkta sonuç sayısı; tarihsiz havuz ayrı sekme; Takvim tek zaman görünümü. | P1 |
| `dashboard/Home.tsx` | Sayaç, son hareket ve modüller birlikte. Gündem ve gezinme karışıyor. | “Bugün / Bu hafta” yapılabilir işler, yaklaşan buluşma, sorumluluk ve bekleyen kararlar; modüller sidebar'da. | P2 |
| `dashboard/Teams.tsx`, `app/RecordPage.tsx::TeamPage` | Mobilde üyeler/konular açık kayıtların önünde katlanır bölümler. Masaüstü widget düzeni baskın. | Takım kimliği → açık işler → sıradaki toplantı → sohbet; üyeler/konular ikincil sekme. | P1 |
| `dashboard/People.tsx` | Kişi kartları aynı ağırlıkta; iletişim bilgisi ve rol yığını. | Aranabilir kişi listesi; tek kimlik/rol satırı, kişi ayrıntısı; doğum yılı gösterilmez. | P2 |
| `dashboard/DataTree.tsx` | Ağaç satırında yapı türü, uyarı, takım ve düzenleme anlamları yoğun. | Seçili düğüm inspector; uyarı metni + düzeltme eylemi; yapısal düzenleme ile gezinmeyi ayır. | P2 |
| `dashboard/Admin.tsx`, `features/record/Cards.tsx` | `window.confirm` kullanımları ortak Radix görünümüyle farklı. | Etkiyi açıklayan ConfirmDialog; geri alınabilir işlerde undo, pahalı işlemlerde açık onay. | P1 |
| `dashboard/AdminLlm*.tsx` | Teknik model/limit bilgisi son kullanıcı alanlarıyla aynı shell içinde. | Yönetim grubunda ayrı bilgi hiyerarşisi; profile/task ayrımı korunur; maliyet ve değişiklik önizlemesi. | P2 |

## Sayfa grameri

Her sayfa şu soruları sırayla cevaplar: Neredeyim? Hangi kapsamdayım? Şimdi ne yapabilirim? Neler ilgimi bekliyor? Ayrıntı nerede?

Üst alan: breadcrumb veya geri bağlantısı, tek h1, kapsam ve sonuç sayısı, en fazla bir ana eylem. Altında görünüm seçimi ve arama. Sonra yalnız etkin filtreler. İçerikte tek yüzey, çizgiyle ayrılmış satırlar. Tarih ve sayılarda tabular/mono metin. Bağlantı metni anlamsız “Aç” yerine nesnenin adıdır.

## Gezinme önerisi

Masaüstü: **Gündem, Görevler, Takvim, Etkinlikler, Takımlar, Maliye**; Bildirimler hesap yakınında erişilebilir; Ekip ikincil; Veri yönetimi ve Yönetim ayrı yetkili grup. Takımların üyelik kısayolları korunur. Sidebar yeniden sıralaması kullanıcı tercihidir; bunu yok etme.

Mobil: **Eylemler, Takımlar, +, Konuşmalar, Bildirimler** korunur. Takvim Takımlar/eylemler gündeminden ve aramadan erişilir; Maliye yetkili hesap menüsünden ve ilgili kalemden erişilir. Şişen yedili tab bar önerilmez. Mobil Takvim agenda varsayılanına sahiptir. Mobil Maliye masaüstü tablosunu küçültmez; satırda kalem, inceleme, tutar ve bağlamı sunar.

Detay açılınca kaynak görünüm, filtre ve scroll korunur. Paylaşılan doğrudan URL de anlamlı fallback verir. app/dashboard host ayrımı ve birbirine link vermeme kararı korunur (KNOW-153). Ürün birliği, aynı cihazda host geçişi gerektirmez.

## Tasarım ölçütleri

- Aynı sayfada üç farklı ana eylem görünmez.
- Durum rengi tek başına anlam taşımaz; metin ve ikon vardır.
- Başarı, hata ve bekleme durumları boyut değiştirip kontrolü sıçratmaz.
- Boş veri, filtrede sonuç yok ve yükleme hatası ayrı gösterilir.
- Kilitli alanın gerekçesi görünür; yetkisiz eylem API'de de reddedilir.
- Mobil alanlar 44px hedefler ve 16px input yazısı kullanır; safe-area ve klavye hesaba katılır.
- Kaydetme biçimi bölüm başına tutarlıdır; blur save ile toplu Save aynı formda gizlice karışmaz.
- Uzun ayrıntılar URL'li sayfa; kısa seçimler bağlam içinde kalır.
