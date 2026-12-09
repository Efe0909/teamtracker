# İçindekiler

| Dosya | Ne |
|---|---|
| `README.md` | spec yazım kalıbı (rapor + iskelet kuralları) |
| `10-kararlar.md` | mimari kararlar ve gerekçeleri — bağlayıcı |
| `15-sinirlar.md` | Rust = yalnız JSON API (kimlik dahil), React ön yüz statik; kimlik dikişi, API kuralları — **karar** |
| `16-on-yuz.md` | Python arayüzünün önceliklendirilmiş eleştirisi, React yapısı (rota, biçim, veri, klasör), ucuz yetenekler — **öneri** |
| `17-kayit-kesif.md` | kayıt ekranı keşfi: admin / üye / ara sıra giren proto-personaları, empati + yolculuk, içgörüler — **keşif** |
| `18-arayuz-kipi.md` | basit/gelişmiş arayüz: tek bileşen + `useAdvanced()`, kip ≠ yetki, arka uç yok, yeni modül nasıl katılır — **karar** |
| `90-geri-tasima.md` | Python'dan geri taşıma döngüsü (çıkarım → uygulama → test), gerilemeler ve özellik envanteri — **yürüyor** |
| `20-sema.md` | veri şeması; bugün ne kurulu, ne bekliyor |
| `21-sema-v2.md` | Rust portunun hedef şeması: `events` bölünmesi, ek sahipliği, kart blobu — **tasarım** |
| `30-mobil.md` | mobil site çözümlemesi (kaynak ekranlardan uyarlama) |
| `31-mobil-parite.md` | mobil arayüz paritesi ve geliştirme planı (`app.` yüzü) — **taslak** |
| `40-push.md` | web push: hazır olan, eksik olan, denemeden çıkan dersler |
| `50-yapi.md` | repo yapısı, iki site ayrımı, ayrık veritabanı yolu |
| `60-kaynak-uyarlama.md` | kaynak panoların çözümlemesi |
| `61-arastirma-sentezi.md` | araştırma sentezi |
| `70-guvenlik.md` | tehdit modeli, kimlik, yetki, CSRF, sırlar, denetim izi |
| `71-yonetim-paneli.md` | admin ekranı: kullanıcı/scope/rol yönetimi, kilitlenme koruması |
| `72-node-turleri.md` | node_type enum + tür projeksiyonları (teams/pillar), yaşam döngüsü — **tasarım** |
| `73-etkinlik.md` | etkinlik planlama: liste + etkinlik sayfası, ilişkisel widget'lar, tür şablonu, satın alımlar, OTF — **uygulandı** |
| `74-referans-veri.md` | operational kökler (`key`), shape (leaf/list/tree), attrs, kök başına slot şeması, etkinlik türleri düğüm olarak, paylaşılan tree seçici — **tasarım** (72'nin kök kurallarını geçersiz kılar) |
| `75-yetki.md` | yetki modeli: katmanlar, scope sözlüğü, 97 uçluk matris, kararlar (K1-K5) ve kapanan açıklar (A1-A5), 2026-10-03 — **uygulandı** |
| `76-bilgi-yogunlugu.md` | metin alt sınırları, OpenRouter kalite denetimi, override izi, dış servis kill switch'i ve kapanış notu — **uygulandı** |
| `79-llm-yuku.md` | LLM'e giden etkinlik JSON'u: kişisel/kurumsal veri içermeyen yük, değişmezler, temizleyici (`redact`), malzeme önerisi; §11 Yönetim › Veri işleme ve LLM (çağrı kaydı, maliyet, model ayarı, dolar limiti, istem sürümleri, `manage_llm`) — **uygulandı** |
| `81-maliye.md` | Maliye: iki para (SEB alacağı + kulüp kasası), fatura formu ve onayı (fatura yalnız kaleme bağlı, bölünmüş), SEB iade dosyaları, değişmez kasa defteri (ters kayıt), dönem/kategori/etkinlik bütçesi, malzemeler, etkinlikten bağımsız 3 sütunlu duvar, tedarikçiler, mail şablonları, kur sabitleme — **tasarım** (göç 030) |
| `82-profil.md` | global profil ve ayarlar sayfası (pencere yerine): profilim, hesap numaralarım (IBAN), bildirimler, görünüm, gizlilik ve veri — **tasarım** (göç 029) |
| `83-belge-ekleri.md` | ekler: PDF/OOXML/metin aileleri, makro ve eski Office reddi, amaç başına sınır (varsayılan 10 MB), indirme sunumu, fatura/kasa eklerinin kilidi — **tasarım** (göç 028) |
| `84-birlestirme.md` | serbest metin mükerrerleri: normalize anahtar, aday (sözcük kümesi + trigram + embedding), yumuşak ve geri alınabilir birleştirme, günlük — **tasarım** (göç 030; tedarikçi dolgusu uygulandı) |
| `85-embedding.md` | `embeddings` LLM profil türü (OpenRouter, OpenAI uyumlu), pgvector açılışta, eskime denetimli dizinleme, karma anlamsal arama; spec/79 değişmezleri — **tasarım** (göç 032) |
| `86-baglantilar-graf.md` | `@[ad](record:id)` / `@[ad](event:id)` bağlantıları, `links` tablosu, geri bağlantılar, Obsidian tarzı graf (kayıt + etkinlik + ağaç) — **tasarım** (göç 031) |
| `87-logged.md` | `Logged<T>` Writer monad: alan olayları (`DomainEvent`), `bind`/`bind_async`, commit sonrası yayın, `into_inner` clippy kapısı; izleyici/KPI ve MCP penceresinin temeli — **tasarım** |
| `60-kaynak-uyarlama.md` | kaynak panoların çözümlemesi: veri hattı, ekran ekran uyarlama, alınmayacaklar |
| `61-arastirma-sentezi.md` | IWS ve ekip araçları kaynak taraması — bizim ölçeğe uyan/uymayan pratikler |
| `referans/` | kaynak arayüz dosyaları (`spec/referans/layout-a.html`) |
| `../reference/` | kaynak ekranların temizlenmiş HTML taslakları (ham fotoğraflar git dışı) |
| `iskelet/` | ekran iskeletleri (statik HTML taslak) |
| `gorseller/` | ham ekran görüntüleri — git'e girmez |

# Ekran listesi

Kaynak sistemden uyarlanacak ekranlar. Sıra, `app.py` içindeki `MODULES` kaydıyla aynı.

| # | Ekran | Modül (slug) | Görsel | Rapor | İskelet | Durum |
|---|---|---|---|---|---|---|
| — | Görev Yöneticisi | `gorevler` | var (git'te değil) | `referans/layout-a.html`, `60` 2.2 | — | **yazıldı** — v2 düzeni `60` 2.2 |
| 30 | Mobil site (cep) | `app.<alan>` | var (git'te değil) | `spec/30-mobil.md` | — | **yazıldı** |
| 31 | Mobil parite & plan | `app.<alan>` | yok | `spec/31-mobil-parite.md` | — | **taslak** |
| 60 | Kart eylem şeridi | (`gorevler` kartı) | var (git'te değil) | `60-kaynak-uyarlama.md` 2.4 | — | **yazıldı** — sıradaki iş |
| 60 | Ekipler | `ekipler` | var (git'te değil) | `60-kaynak-uyarlama.md` 2.5 | — | **yazıldı** — liste + takım sayfası + duvar |
| | Kazanım Ağacı | `kazanim-agaci` | var (git'te değil) | `60-kaynak-uyarlama.md` 2.6 | | bekliyor |
| | Pivot & Veri Analizi | `pivot` | var (git'te değil) | `60-kaynak-uyarlama.md` 2.3 | | bekliyor |
| | Takvim | `takvim` | | | | bekliyor |
| 73 | Etkinlik Planlama | `/events` | eskiz (git'te değil) | `73-etkinlik.md` | — | **yazıldı** — PR bekliyor (`claude/events-backend`) |
| 81 | Maliye | `/finance` | eskiz (artifact, git'te değil) | `81-maliye.md` | — | **tasarım** |
| 82 | Profil ve ayarlar | `/profile` | eskiz (artifact, git'te değil) | `82-profil.md` | — | **tasarım** |
| 86 | Graf | `/graph` | yok | `86-baglantilar-graf.md` | — | **tasarım** |
| | Görev Tanımları & Şemalar | `tanimlar` | | `60-kaynak-uyarlama.md` 2.8 | | bekliyor |
| | Ekip Arşivi | `arsiv` | | | | bekliyor |
| | Dosyalar / NAS | `dosyalar` | var (git'te değil) | `60-kaynak-uyarlama.md` 2.7 | | bekliyor — karar verildi (`20-sema.md` §3b), modül henüz yazılmadı |
| | WDS panosu | `wds` | var (git'te değil) | `60-kaynak-uyarlama.md` 2.9 | | 🚧 rutin kararına bağlı |
| | Yönetim Paneli | `admin` | yok — kaynakta karşılığı yok | `71-yonetim-paneli.md` | `iskelet/admin.html` | **yazıldı** |

## Akış haritası

İki site birbirine bağlantı vermez (`spec/50-yapi.md`).

```
dashboard.<alan>/            ana sayfa (modül seçimi)
├─ /gorevler                 tablo + kart + sohbet
├─ /ekipler                  takım listesi
│  └─ /ekipler/{id}          üyeler + roller + açık kayıtlar + takım duvarı
└─ /{modül}                  iskele sayfa (kazanım ağacı, pivot, takvim, …)

app.<alan>/                  yapılacaklar   ← ana ekrana eklenen uygulama
├─ /ara                      tam metin arama (tsvector)
├─ /eylemler                 son tarihli açık kayıtlar
├─ /bildirimler              kartlarımdaki hareketler
├─ /kayit/{id}               sohbet + alan şeridi
└─ /yeni                     yeni kayıt

(mobil site kendi alan adında, kökte — yol öneki yoktur)
```

Kalan ekranlar geldikçe doldurulur.
