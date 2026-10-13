# Mevcut çağrıları koruyan bileşen tasarımı

Hedef: davranışı değiştirirken tüm call site'ları yeniden yazmak zorunda kalmamak. Taslak kod parçaları sözleşme örneğidir; üretim implementasyonu değildir. İlk geçiş mevcut `ui/ui.tsx` export'larını korur. Sonra feature kompozisyonları taşınır.

## Değiştirme haritası

| Mevcut export / kullanım | Korunan sözleşme | Yeni ortak davranış |
|---|---|---|
| `Button` | native props, variant default/primary/ghost/danger, size sm/md/lg, big | Aynı metrikler; pending'de genişlik korunur; submit yalnız explicit; `big` geriye uyumlu alias. |
| `IconButton` | icon, label, native props; mevcut size ikon boyutudur | Kontrol boyutu ayrı density token; accessible name zorunlu; tooltip ana anlamın yerine geçmez. |
| `Picker<V>` | options, value, onChange, label, look, search, busy, disabled, children | field/chip/prop/bare görünümü aynı selection engine; aria-expanded; arama boşluğu; seçince kapanış ve focus dönüşü. |
| `Dialog` | open, onClose, title, hint, wide, fullScreen, children | Radix korunur; benzersiz title id; sticky eylemler opsiyonel yeni prop; mevcut child footer çalışır. |
| `Popover` / `Menu` | controlled open ve mevcut trigger/align/side sözleşmesi | Ortak z-index, padding, sınır, gölge, collision; mobil picker sheet opt-in, herkese zorla sheet yok. |
| `Tag`, `Status`, `PriorityTag`, `Due` | mevcut domain props | Salt okunur etiket görünümü; interactive chip ile farklı sınır ve affordance. |
| `Segmented` | mevcut options/value/onChange/label | Görünüm seçici native pressed buttons; gerçek panel tab'ı değilse tab role kullanma. |
| `Empty`, `Loading`, toast | mevcut props | ListState bileşimine alınır; gerçek hata retry callback'i kabul eder; undo süresi görünür. |
| `DateField`, `DateTimeField` | mevcut value/onChange sözleşmesi önce korunur | Saat dilimi etiketi, native edit alternatifi, klavyeyle tarih girişi; range ayrı bileşen. |

## Önerilen ek API'ler

```tsx
<FilterBar active={filters} onRemove={remove} onReset={resetToActive}>
  <FilterAdd options={availableFilters} onSelect={addFilter} />
</FilterBar>
<PageHeader title="Maliye" count={visibleCount} context={<ScopePicker />} action={<Button />} />
<Section title="İletişim" action={<EditAction />}><PropertyList /></Section>
<ListState state="error" message="Kayıtlar yüklenemedi" onRetry={refetch} />
<ConfirmDialog open={open} onClose={close} title="Satın alındı olarak işaretle"
  description="Tedarik alanları kilitlenecek." confirmLabel="İşaretle" onConfirm={review} />
<AccountMenu trigger={avatarTrigger} placement="sidebar" />
<RecordContent detail={detail} eventContext={eventContext} />
<ChatPanel chatId={chatId} canPost={canPost} tools={quickAction} />
```

`ui/` görünüm/erişilebilirlik bilir. Domain etiketleri bugün ui.tsx içinde API tiplerine bağlıdır; sonraki düzenlemede `features/record/RecordMeta` veya `ui/domain` yerine açık feature sahipliği tercih edilir. İlk drop-in geçiş bunları kırmaz. `features/` alan kuralları ve API'yi bilir, route href üretimini prop olarak alır. `surfaces/` sayfa, host, navigation ve layout'u bilir.

## Görsel sözleşme

Mevcut renkler tek kaynak `tokens.css`. Yeni prototip kopyası tasarım gösterimidir; üretimde ikinci token dosyası kurulmaz. Yeni semantic token ihtiyacı: `--control-h-compact`, `--control-h-comfortable`, `--focus-ring`, `--overlay-menu`, `--overlay-dialog`, `--overlay-toast`, `--content-max`.

Kontroller: fine pointer 32/36px; coarse pointer en az 44px. Aynı radius 8px. Normal düğme ince solid çizgi; birincil mor; tehlike metin+ikon; ikon düğmesi yalnız görünür anlam veya erişilebilir isimle. FilterChip aktifken “Durum: Devam ediyor ×”; boş filtreler yerine tek `+ Filtre ekle`. Çarpı ayrı button; link/button içinde button nest edilmez. Pasif Tag 24px ve tıklama iması yok. Bir filter group'unda en fazla bir ana eylem.

Typography: masaüstü gövde mevcut 13px; mobil içerik 15px ve input 16px. Başlık 24px; ikincil 18px; metadata 12px. 4/8/12/16/24 aralık ölçeği. İç içe panel yığınları yerine başlık+satır ayrımı. Gölge yalnız overlay'de. Kısaltılan başlık focus/hover ile tam görülebilir; klavye ve touch'da ayrıntı açma yolu vardır.

## Overlay seçimi

| İş | Yüzey | Örnek |
|---|---|---|
| Tek küçük değer | Satır içi picker/input | Sorumlu, durum, son tarih |
| Küçük bağlantılı seçenek | Popover/menu | Filtre ekle, görünüm seç, tekrar özeti |
| Kısa onay | ConfirmDialog | Silme etkisi, satın alma kilidi, atama yayımla |
| Kısa bağlamsal oluşturma | Popover desktop / sheet mobile | Takvimde toplantı adı + saat + takım |
| Uzun form/karşılaştırma | Dedicated page | Profil, malzeme/teklifler, etkinlik, Google ayarları, atama planı |
| İçerik odaklı geçici çalışma | Drawer desktop / fullscreen mobile | Sohbet; ayrıntı preview'dan “Sayfada aç” |

ProfileDialog geriye uyum adaptörü isteğe bağlı geçiştir: menü tıklamasını `/profile`'a taşır; eski deep call'lar `ProfileEditor`'ı kontrollü dialog'da kullanabilir. Eksik profil gate'i ayrı route olur. Kalıcı sayfaya gitmek API yetkisini değiştirmez; ad değişimi hâlâ `edit_user_names` ister.

## Durum ve erişilebilirlik

Loading skeleton'ın şekli son içeriği takip eder. Hata varsa tüm shell kaybolmaz. Stale veri gösterilirken “Güncellenemedi · Tekrar dene” görünür. Server conflict alanın yanında açıklanır; local draft korunur. Empty ve filtered-empty farklı CTA verir. Inline input tek alan Enter save/Escape cancel; çok alanlı form explicit Save, leave guard ve geri dönülebilir taslak kullanır.

Radix focus trap ve portal davranışı korunur. `Dialog` içindeki sabit `dlg-title` yerine `useId`/Radix'in kendi id'si. Menu/Picker klavye, Escape, disabled option, no-results ve seçili seçenek açıklaması. Destructive onay ilk odak güvenli eylemdedir. Nested dialog yerine sayfa içinde teklif düzenleme. Toast hata metni alert, başarı polite; bildirim ekranına da ulaşılabilir. Uygunluk boyama keyboard toggle ve dokunma alternatifi sunar.

## Görev varsayılanı — sorgu kuralı

Mevcut backend `done=false` ile closed/cancelled dışlar (`db/filters.rs`). Aktif görünüm bunu kullanabilir; yeni DB alanı gerekmez. `status=closed` açıkça seçilirse implicit done=false kaldırılır. Explicit çelişkili URL (`done=false&status=closed`) boş liste yerine normalizasyon notuyla çözülür: tekil status kazanır. Hepsi görünümünün URL'si açıkça tanımlanmalı (`done=all` UI sentinel veya typed route view); yok parametre hem Aktif hem Hepsi anlamına gelemez. Öneri `view=all` surface parametresi + API'de done kaldırma. Geçersiz view Aktif'e döner. Temizle Aktif'e döner, arşiv linki Hepsi'ni korur.

Backend `STATUSES` şu an cancelled içermez; tekil iptal filtresi eklemek ayrı backend kabul kriteridir. Tamamlanan görünümü bugün `done=true` ile iki durumu da kapsayabilir. Üretimde default sadece görev sayfası adaptöründe uygulanır; bütün `useRecords({})` çağrılarına global default eklenmez.
