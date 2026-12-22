# Doğrulama — 13 Ekim 2026

## Gerçek kontroller

- `node --check sketchbook.js` ve `node --check allocator.js` geçti.
- Chromium + Playwright ile **30 görünüm/genişlik kontrolü** geçti: 10 sayfa × 1440, 390 ve 320px. Sayfa seviyesinde yatay taşma yok. Geniş tablo ve takvim matrisi kendi scroll kabında kalır.
- **7 etkileşim grubu** geçti: görev görünümü/filtre/search/reset; profil draft navigation guard/save; takvim layers/quick-create/private scope/CSV; maliye review confirmation/lock; staffing shortage/edit/proposal/publish/claim; picker no-results/Escape/theme/mobile-frame; allocator eligibility/cap/determinism/validation.
- Test koşusunda browser JavaScript veya console hatası yok.
- [Makine raporu](qa/results.json), [kontrol script'i](qa/browser-check.cjs) ve [PNG galerisi](previews/index.html) bu branch'te saklandı.
- Görev, profil, takvim, mobil uygunluk, anchored picker ve koyu bileşen sayfası PNG'leri görsel olarak incelendi. Zaman kutularında uzun başlıklar bir/two-line ellipsis ve accessible full name ile gösterilir; ayrıntıya tıklanabilir.
- `git diff --check` geçti. Ana checkout'ta değişiklik yok. Branch farkı yalnız `design/sketchbook/` dosyalarıdır.

## Tekrar çalıştır

Prototip doğrudan index.html açılarak kullanılabilir. Kontrol script'i HTTP ile çalıştırıldı:

```bash
cd /home/Efe/projects/teamtracker-design-sketchbook/design/sketchbook
python -m http.server 8765 --bind 127.0.0.1
```

Başka terminalde (Playwright ayrı QA dizinine kurulmuştur; uygulama dependency'si değildir):

```bash
cd /home/Efe/projects/teamtracker-design-sketchbook
PLAYWRIGHT_MODULE=/tmp/ekip-sketch-qa/node_modules/playwright \
  node design/sketchbook/qa/browser-check.cjs
```

`PLAYWRIGHT_MODULE` ortamda bulunan Playwright yoluna göre değişebilir. `CHROMIUM_PATH` ve `SKETCH_URL` opsiyoneldir. Script preview PNG'lerini ve results.json dosyasını yeniler. Uygulama build/test koşulmadı; uygulama kaynakları değişmedi.

## Sınırlar

Bu bir local tasarım prototipidir. Auth, CSRF ve API bağları, gerçek DB verisi, avatar upload, notification scheduling, Google OAuth/sync, gerçek PNG/Excel/ICS export ve üretim solver'ı yok. Recurrence seçimleri tek görünür örneğin özetinde tutulur; seri expansion yapılmaz. Hafta örneği 09:00–21:00 aralığını gösterir; çakışan girdilerin lane yerleşimi taslak belgede anlatılır, prototype otomatik lane çözmez. Ay görünümü yalnız Ekim 2026 örneğidir. Kaynak kayıt kalitesi ve gerçek takım yazma yetkileri üretimde mevcut domain akışına bağlanmalıdır.

Uygunluk önerisi deterministic greedy demo; max-hours/eligibility uygular, global optimum ve cross-resource overlap çözmez. Claim local pending request'tir; accepted-lock üretim akışı belgede vardır. Publish demo yalnız yerel status'tür. CSV örnek veriyi indirir; .xlsx olduğu iddia edilmez. Mobil PNG'ler ilk viewport'u, desktop PNG'ler tam sayfayı gösterir. Testler tam accessibility audit veya gerçek cihaz denemesi değildir.
