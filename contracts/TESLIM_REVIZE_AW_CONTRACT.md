# Teslim Revize AW: Katalogdan Seçilen Kalem Özet Kipi + Tür Adımı Düzeni — Contract

**Tarih:** 2026-11-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AV bitti (`b1dd2bc`, AAB 18 / 1.0.17 henüz Play'e yüklenmedi; bu tur AYNI sürümde yeniden derlenecek, sürümü PM yönetir). **Migration yok. Paket yok. Veri modeli değişmez.** Kod `mobile/` altında.

İki alt görev, her biri ayrı commit (`Teslim AW1: ...`, `Teslim AW2: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi (2026-11-22, kendi testinden). Sahibi onayı aynı gün: birim fiyat düzenlenebilir kalır, "Elle Gir" olur, tür adımı pile adımı düzenine geçer.

## AW1 — Katalogdan seçilen kalem: özet kipi

### Sorun
`src/components/shared/LineItemFormBox.tsx` (iki kullanıcısı: Sipariş Özeti aksesuar formu `AccessoryFormBox`, fiyat penceresi ek kalem formu `LayerCalcCard`). "Katalogdan Seç" sonrası form dört alanla geri geliyor (Ad, Birim, Miktar, Birim Fiyat); ad, birim ve fiyat dolu, yalnız Miktar boş. Perdecinin tek işi miktarı yazmak ama dört alan görüyor.

### Karar — KİLİTLİ
1. **Yalnız yeni kalemde** (`initial === null`) ve katalogdan seçilmişken (`fromCatalog === true`) form **özet kipine** geçer:
   - En üstte **seçilen kayıt kartı**: ad (`fabricLabel`, bugünkü `draft.name`), katalog birim fiyatı + birim (ör. `150 TL / mt`; katalog fiyatı yoksa yalnız birim). Kartın sağında iki metin düğme: **`Değiştir`** (katalog seçiciyi yeniden açar; yeni seçim kartı ve alanları yeniler, Miktar korunur) ve **`Elle Gir`** (özet kipinden çıkar, `fromCatalog = false`; Ad/Birim/Birim Fiyat seçilen kaydın değerleriyle DOLU kalır, Miktar korunur; bugünkü dört alanlı form + "Kataloğa da kaydet" görünür).
   - Kart görünümü fiyat penceresindeki seçili katalog adımı kartının dilinde (`✓ … · Değiştir`, `PricingModal`deki adım başlığı). Önce o bileşeni ara; ortak bir parça çıkarmak mümkünse kullan, değilse aynı sınıfları izle. Yeni görsel dil uydurma.
   - **Ad ve Birim alanları gizlenir** (kartta yazılı). "Katalogdan Seç" düğmesi özet kipinde gizlenir (yerini kartın `Değiştir`'i alır).
   - **Miktar** (`Miktar (<birim>)`) ve **Birim Fiyat (TL)** görünür. Birim Fiyat katalogdan dolu gelir ve **düzenlenebilir** (pazarlık; perde fiyat penceresindeki kuralla aynı). Fiyatı düzeltmek özet kipini bozmaz.
   - Seçim yapılınca **Miktar alanı odak alır** (klavye açılır). Mevcut `useFieldChain` deseniyle; odak gecikmesi gerekirse projedeki mevcut desen.
   - "Kataloğa da kaydet" özet kipinde görünmez (bugünkü gibi).
2. **Katalogdan seçilmeden** (elle giriş) form bugünkü gibi: Katalogdan Seç + dört alan + Kataloğa da kaydet. Değişmez.
3. **Kayıtlı kalemi düzenleme** (`initial !== null`): bugünkü dört alanlı form, değişmez. Kalemin katalogdan geldiği saklanmaz, veri modeli değişmez.
4. Kaydet davranışı ve kaydedilen veri değişmez: `name` = kayıt etiketi, `unit` kayıttan, `unitPrice` alandaki (düzeltilmiş olabilir) değer, `quantity` alandaki değer. Kaydet geçerlilik kuralı (`buildOrderItemInput`) aynı. `markFabricUsed` bugünkü gibi seçimde.
5. Kipler arası geçişte form kapanmaz, girilen Miktar kaybolmaz.

### Testler
Projede bileşen render testi altyapısı yok (AV2 raporu). Kip kararını saf yardımcıya çıkar (ör. `lineItemFormMode(initial, fromCatalog): 'summary' | 'full'`) ve test et; `Değiştir` ile yeni kayıt seçiminde miktarın korunduğunu, `Elle Gir` sonrası değerlerin dolu kaldığını mümkünse saf durum fonksiyonu/reducer üzerinden sına. Kaydedilen girdinin (elle düzeltilmiş fiyat dahil) bugünkü `buildOrderItemInput` sonucu ile aynı olduğu test edilir. Görünüm PM'in emülatör doğrulamasında.

## AW2 — Tür adımı: pile adımı düzeni

### Sorun
`PricingModal.tsx` `variantBody`: tür çipleri tek satırlık yatay `ScrollView`'da, "+ Yeni Tür" listenin sonunda; birkaç tür olunca düğme görünmüyor, kaydırmak gerekiyor.

### Karar — KİLİTLİ
6. Tür adımı **pile adımının (`pleatBody`) düzenine** geçer: yatay `ScrollView` kalkar, çipler `flex-row flex-wrap` ile alt satıra kayar; **"+ Yeni Tür"** çiplerin ALTINDA, tam genişlikte, pile adımındaki "+ Yeni Pile" düğmesiyle aynı stil ve yükseklikte. Salt okunurda (`readOnly`) düğme bugünkü gibi yok.
7. Çiplerin içeriği (ad + `variantDiffText`), seçme/kaldırma davranışı, `stepAfterSelect`, alt açıklama "Tür farkı katalog fiyatına eklenir." değişmez. Çip genişliği: pile adımındaki `minWidth`/`flexGrow` kalıbı; iki satırlı çip içeriği sığmalı (sabit piksel yok, kural 7).
8. Katalog adımındaki "Son Kullanılanlar" yatay listesi bu turda **değişmez**.

### Testler
Saf mantık değişmiyor; mevcut testler geçer. Görünüm PM'in emülatör doğrulamasında.

## Kabul (PM emülatörde, release APK, 1.0.17 üstüne)
- Sipariş Özeti → Aksesuar → + Kalem Ekle → Katalogdan Seç → bir kayıt: kart görünür, Ad/Birim yok, Miktar odakta, Birim Fiyat dolu. Fiyat değiştir + miktar yaz + Kaydet → satır düzeltilmiş fiyatla.
- Aynı akışta `Değiştir` → başka kayıt: kart ve fiyat yenilenir, yazılmış miktar durur. `Elle Gir` → dört alan dolu, ad düzeltilip kaydedilebilir.
- Fiyat penceresi → + Ek Kalem → aynı davranış (yan ürün kataloğu).
- Elle giriş ve kayıtlı kalemi Düzenle: bugünkü form.
- Jaluzi fiyat penceresi → Tür adımı: çipler sarar, "+ Yeni Tür" kaydırmadan görünür; seçim/kaldırma aynı. Kilitli siparişte düğme yok.

## Rapor
Her commit hash, değişen dosyalar, test sayısı (önce → sonra), yeniden kullanılan bileşen/sınıflar (seçili kart, pile düğmesi), contract dışı gözlem.
