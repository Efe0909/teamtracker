# Uygunluk ve talep edilebilir saatler

## Stand örneği

“Stand 10:00–16:00, 60 dakika aralık, her aralıkta en az 3 kişi”. Ayrı görev planı, aynı Takvim'de görev saatleri katmanı. Bu, bütün ürünün haftalık kadansını vardiya yönetimine çevirmeyen isteğe bağlı etkinlik lojistiğidir; eski haftalık kadans kararına bu istisna kullanıcı isteğiyle eklenmiştir.

Plan tanımı: başlık, resource (stand), team/event bağlantısı, başlangıç+bitiş, period, minimum capacity, isteğe bağlı maximum capacity, kayıt son tarihi, saat dilimi. Slotlar `[start + N×period, min(end, start+(N+1)×period))`; end exclusive. Son kısmi slot varsayılan yasak veya açık onayla ayrı süre. Capacity zaman aralığına göre override olabilir. Skill/lead requirement sonraki opsiyoneldir.

Kullanıcı kendi satırında uygunluğu boyar: **Uygun / Tercih ederim / Uygun değil**. Cevap yok `unknown`; uygun kabul edilmez. Mouse drag yalnız aynı kişinin satırında; touch tek cell toggle + “Aralık seç”; keyboard native button toggle. Ekran okuyucu her hücrede kişi, slot, state okur. Kullanıcının başkalarının uygunluğunu değiştirmesi özel düzenleyici yetki ve audit ister. Kişisel Google busy yalnız kişinin kararına yardımcıdır; önceden paylaşılan izin olmadan otomatik uygunluğu değiştirmez.

## İki katman

**Uygunluk bildirmek** ve **görev üstlenmek** farklıdır. Kullanıcı “Bu saati üstlen” ile kapasite dahilinde pending claim yapabilir. Planner claim'i lock olarak kabul ederse atama sabitlenir; locked sayısı min capacity'yi aşarsa oversubscription görünür. Algoritma availability dışı kişi atamaz. Bu defter prototipinde uygunluk toggle + öneri var; gerçek atomic claim endpoint taslaktır.

## Kısıtlar

Sert: uygun veya preferred olma; aynı kişi eş zamanlı iki resource'ta atanamaz; absence/busy rules policy uygulanır; maximum hours, maximum consecutive slots, minimum rest, locked assignment, role minimum ve slot maximum. Minimum capacity karşılanamıyorsa otomatik uygunsuz atama yapılmaz; açık sonuç verilir. Minimum kapasite hedefi optimizasyonun ilk amacı, hard global feasibility varsa tam çözüm gerekir.

Yumuşak: tercih edilen saatler; kişi yükünü eligible availability oranına göre adil dağıtma; contiguous görevlerle gereksiz gidip gelmeyi azaltma; önceki planla istikrar; aynı kişiyi sürekli zor saate atamama. Adalet toplam saat üzerinden, değişik slot sürelerine göre hesaplanır. Opt-in saat üst sınırı aşılmaz. Aynı input aynı tie-break sonucu verir.

## Algoritma taslağı

Üretim için binary assignment `x[user,slot]` önerilir. Çakışan bütün resource slotları birlikte çözülür. İlk lexicographic amaç unfilled person-minutes minimize; sonra preference penalties, normalized load imbalance ve changes minimize. Kapasite yetersizse feasible partial plan + shortfalls ve reasons. Min-cost flow temel model (user capacity→eligible slot→slot demand) max-hours ve temel fairness'i çözer; consecutive/rest ve overlapping resource constraints için MILP/CP-SAT değerlendirilir. Solver seçimi ayrı teknik araştırmadır; yeni runtime bağımlılığı şimdi kurulmaz.

Prototip **greedy** örnektir: scarcity sıralaması, least-load ve tercih tie-break; kişi başına en çok üç saat; unknown/unavailable yok. Feasible atama döndürür ama global optimum/tam kapsama garantisi vermez. Açığı değiştirilmiş availability ile yeniden denemek mümkündür. UI “Öneri” der, “En iyi plan” demez. Üretimde timeout/solver unavailable için aynı heuristic fallback label'ı görünür.

## İncele ve yayımla

Öneri hiçbir görevi hemen kesinleştirmez. Planner kapsamı, açık slotları, kişi toplamlarını ve gerekçeyi görür. Manual override sadece eligibility/conflict kuralları içinde, açıklamayla. Yayım confirmation: “6 aralık, 18 kişi-saat, 1 açık”. Açık plan yayımlanabilir mi policy gerekir; önerilen default açık plan yayın engeli, yetkili istisna ve gerekçe. Prototip açık planın yayımlanmasını engeller.

API `POST /api/staffing/plans/:id/proposals` input_version + immutable candidate snapshot; `publish` compare-and-swap. Availability değişmişse 409, eski öneri yayınlanmaz; proposed revision yeniden üretilebilir. Transaction plan row lock, revalidate all assignments, overlap exclusion veya conflict lock, publish revision ve notification outbox aynı commit. Retry idempotency key aynı yayımı tekrarlamaz. Bildirim gönderimi commit sonrası. Swap isteği iki kişi+planner onayına göre; invalid yeni kişi ataması olmaz.

Claims: slot row/advisory lock + active claims sayısı + max capacity transaction içinde. Önce say sonra ayrı insert race'i yasak. Bir kullanıcı bir slot için unique active claim. Busy overlap timestamptz range ile; aynı anda bağımsız plan yayımı için kullanıcı-resource conflict serialization gerekir.

## Kabul örnekleri

- 2 eligible kişi, capacity=3: 1 açık; unavailable kişi atanmaz.
- Max 2 saat olan kişinin 3. slotu atanmaz.
- Aynı kişinin iki standda eş zamanlı görevi reddedilir.
- Lock availability'den çıkmışsa çözüm bunu “kilit çelişkisi” olarak bildirir.
- Plan önerisi sonrası availability değişirse publish 409.
- Aynı slot son yerini iki kişi claim ederse yalnız biri kabul edilir.
- Seri tekrarındaki bir tarih iptal edilirse yalnız o occurrence staffing'i iptal olur.
- Uygunluk export kişisel busy başlıklarını içermez; kulüp görünümü yalnız paylaşılmış uygunluk görür.
