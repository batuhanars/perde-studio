# Web D10b: Ayarlar — Pile Türleri, Türler, Kumaş Payı, Sözleşme Metni — Contract

**Tarih:** 2026-12-21 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-21). D10b-1 `f394d69` + D10b-2 `2651727` + D10b-3 `954b040`. Dev: mobile tsc temiz, jest 2919/2919, panel build + lint temiz; tür farkı siparişe kopyalanıyor (`shared/domain/layerAddons.ts:165-215`, `syncVariantAddon` tür değişmedikçe dokunmaz). Sapmalar (onaylı, tabletle bire bir): pile listesi en yeni üstte; sayı ayarında geçersiz girişe Türkçe uyarı. PM canlı panel (Arslan Perde), DB okumasıyla: pile "×2,5", jaluzi türü 150,75 m² (`product_variants` + `variant_prices`), plise Slim 80 adet (aynı satır), pay 20, plise min 1,5, mekanik min 0 → uyarı + kayıt yok, boşaltma NULL, sözleşme maddesi. Release APK (HEAD) Perde_Tablet: hepsi tablete indi; tabletten madde sil, pile kaldır, jaluzi türü kaldır (`archived_at`), Slim m² + ücretsiz, pay ve plise min boşalt → buluta gitti (store refactor regresyonu yok). Test sonrası Arslan Perde ayarları ilk hâlinde (sayılar NULL, eklenenler arşivli, Slim satırı ücretsiz m²). Not: panel sayı alanlarının erişilebilir adı "—" (etiket bağlı değil), cila turuna.
**Kaynak:** D10a'nın devamı (`contracts/archive/WEB_D10A_AYARLAR_FIRMA_CONTRACT.md`). Beyin fırtınası 2026-12-21, sahibi PM önerisini onayladı: **tabletle bire bir**, panelde fazlası yok (sürükleyerek sıralama vb. görsel cila turuna).

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok** (D10a'da ayar tabloları abonelik kapısından muaf; yönetici kuralı `sync_push`ta: `pleat_types`, `product_variants`, `variant_prices`, `contract_clauses` yalnız `app.is_owner()`). **Tablet davranışı değişmez** (yalnız store mantığı shared'e taşınır, §2). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

**Mock zorunlu:** elle denemeler yalnız `VITE_USE_MOCKS=true` ile, bayrak komut satırında. Tarayıcıda istek `supabase.co`'ya giderse hemen durdur.

---

## 0. Amaç

Panel `/settings` sayfasına (D10a: firma kartı + Bildirimler) tabletteki kalan dört sekme eklenir, **tablet sırasıyla**: Pile Türleri · Türler · Kumaş Payı · Sözleşme Metni · Bildirimler (`mobile/src/screens/settings/settingsTabList.ts`; Hesap yok). Varsayılan sekme tabletle aynı (`pleat`).

## 1. PM'in koddan doğruladıkları

- Tablet store eylemleri: `mobile/src/store/catalogStore.ts` 182–330 (`addPleatType`, `updatePleatType`, `archivePleatType`, `addProductVariant`, `updateProductVariant`, `setPliseKindPrice`, `archiveProductVariant`, `addContractClause`, `updateContractClause`, `removeContractClause`, `setFabricAllowance`, `setRule` ile `setMinPliseM2`/`setMinMechanicalM2`/`setQuantityRoundStep`/`setRibbonSpacingCm`).
- Doğrulayıcılar zaten shared'de: `validatePleatType`, `validateProductVariant`, `findPliseKindVariant` (`shared/domain/catalog.ts`). `parseNum` `shared/domain/measurement.ts`.
- Sıra kuralı: yeni kayıt `sortIndex` = en büyük mevcut (arşivliler dahil) + 1, boşluk doldurulmaz. Silme/kaldırma = `archivedAt`, idempotent.
- Tablet kart kuralları (metinleri oradan al): `PleatTypesCard`/`PleatTypeFormBox`, `VariantTypesCard` (AN/13: Jaluzi | Plise seçimi, satır Ad · Birim · Tutar, kayıt odak kaybında ve birim seçilince, geçersizde hata satırın altında; plisede liste koddan, perdeci yalnız birim + tutar), `AllowanceCard`, `QuantityRulesCard` (boş = kural yok, 0/negatif reddedilir; "ayar değişince mevcut satırların miktarı değişmez"), `DrawingSettingsCard` (jaluzi kurdele aralığı, yalnız çizim), `ContractClausesCard`/`ContractClauseFormBox` (numaralı, sıra değiştirme yok, sil onayı "Madde N sözleşme metninden kalkar. Sonraki maddelerin numarası kayar.").
- İmzalı sözleşme anlık kopya: `order_contracts.snapshot` (madde değişikliği imzalıları değiştirmez).
- Panel yazım yolu `useCompanyWrite`; ayar kapısı `useSettingsWrite` (`canWriteSettings`: `owner && status.active`, salt okunur engellemez). Ayar alanları için `shared/sync/settingsWrite.ts` (`settingsWriteEntries`, yalnız değişen sütunlar).

## 2. Shared: yazım kuralı tek yerde (D8 `catalogWrite` deseni)

Store'daki ekle/düzenle/kaldır mantığı saf fonksiyonlara alınır (ad ve dosya dev'in), sonuç ayrımlı döner (`{ ok: false, reason }`) ki panel doğru metni göstersin:
- pile türü: oluştur / düzenle / arşivle;
- ürün türü (variant): oluştur / düzenle / plise tür fiyatı (`setPliseKindPrice` mantığı) / arşivle;
- sözleşme maddesi: oluştur / düzenle / arşivle;
- sayı ayarları: kumaş payı (≥ 0 ya da `null`), kurallar (> 0 ya da `null`), aynı değer no-op.

Tablet `catalogStore` bu fonksiyonları çağırır; **mevcut tablet testleri değişmeden geçer**. Panel aynı fonksiyonlardan geçip sonucu satıra çevirir (mevcut `pushPayload`/`mapping` eşlemesi; variant fiyatı `variant_prices`a) ve `useCompanyWrite` ile yazar. Yeni yazım yolu açılmaz.

**Dev doğrular, raporda yazar:** tür farkı (variant fiyatı) siparişe kopyalanıyor mu (katalog fiyatı gibi, `shared/domain/layerCalc.ts` / `layerAddons.ts`)? Kopyalanıyorsa panelde uyarı yok (tablet de yazmaz). Kopyalanmıyorsa **dur, PM'e dön**.

## 3. Panel

1. **Sekme listesi:** D10a'nın tek dizisine dört sekme tablet sırasıyla eklenir; `?tab=` değerleri tabletteki id'ler (`pleat`, `variants`, `allowance`, `contract`, `notifications`).
2. **Pile Türleri:** liste (ad + katsayı, `sortIndex` sırası, arşivliler yok), "+ Pile Türü Ekle", satırda Düzenle · Kaldır. Form panelin sheet deseni; katsayı `parseNum` (virgül). Kaldır onayı (`useConfirm`): "Pile türü kaldırılsın mı?" / "{ad} listeden kalkar. Önceki siparişlerde adı görünmeye devam eder." Boşken tabletteki açıklama metni. Doğrulama hataları formda (mükerrer ad, geçersiz katsayı; metinler tabletteki ya da doğrulayıcının).
3. **Türler:** Jaluzi | Plise seçimi, tablo Ad · Birim · Tutar. Jaluzide satır ekle / adlandır / kaldır (arşiv, onaylı; metin tablettekiyle aynı), plisede ad sabit (koddan), yalnız birim + tutar. Kayıt tabletle aynı anda: tutar/ad alanından çıkınca ve birim seçilince; geçersizde satır altında hata, alan yazıldığı gibi kalır. Tutar boş = ücretsiz (`null`, `0` değil). Kart açıklaması tabletteki metin (tutar katalog fiyatının üstüne eklenen fark).
4. **Kumaş Payı:** üç kart tablet sırasıyla — Kumaş Payı (cm, ≥ 0), Miktar Kuralları (en az plise m², en az mekanik m², yuvarlama adımı; > 0), Çizim Ayarları (jaluzi kurdele aralığı cm; > 0). Boş = kural yok (`null`); "—" gösterimi tabletteki gibi. Giriş metin alanı + `parseNum`; kayıt odak kaybında / Enter'da (D10a Bildirimler deseni), geçersizde uyarı ve kayıt yok. Yazım `settingsWriteEntries` ile yalnız değişen sütun.
5. **Sözleşme Metni:** numaralı maddeler (`sortIndex` sırası), "+ Madde Ekle", satırda Düzenle · Sil. Çok satırlı metin alanı; boş metin kaydedilmez. Sil onayı tabletteki metinle. Sıra değiştirme yok. Boşken tabletteki açıklama.
6. **Yazma kapısı:** hepsi `useSettingsWrite`. Yönetici olmayan üyede liste/değerler görünür, ekle/düzenle/kaldır ve alanlar kapalı.
7. Arşivliler hiçbir yerde görünmez; geri getirme yok.
8. Mock: `mockCompanyDataPush` dört tabloyu ve `variant_prices`ı işler (D10a'da `company_settings` için yapıldığı gibi).

## 4. Kapsam dışı

- Sürükleyerek sıralama, toplu düzenleme, arşivden geri getirme (görsel cila turu).
- Sunucu değişikliği, tablet arayüz değişikliği.
- Canlı izleme, bildirim merkezi (ayrı beyin fırtınası).

## 5. Testler / doğrulama (dev)

1. Mobile `npx tsc --noEmit` + `npx jest` (tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint`.
2. Jest (shared): her saf fonksiyon için ekleme (sıra = en büyük + 1, arşivliler dahil), düzenleme, mükerrer/boş/geçersiz red, arşiv idempotent, plise tür fiyatı (yoksa oluşturur, boş + m² iken oluşturmaz), sayı ayarları (pay 0 kabul, kural 0 red, `null` kabul, aynı değer no-op).
3. Satıra çevirme testi (shared'de, mobile jest altında): pile/variant/madde girdileri doğru tabloya gider, variant fiyatı `variant_prices`a; kaldırma yalnız `archived_at` yazar.
4. Mock modda elle: dört sekme; her listede ekle → düzenle → kaldır; türlerde Jaluzi satırı ekle + tutar, Plise tutar + birim; sayı alanlarında virgüllü değer, boşaltma (`null`), 0'da kural uyarısı; sözleşmede madde ekle/sil (numara kayar); salt okunur mock hesapta yazma açık, yönetici olmayan mock üyede kapalı; ≈1024 px'te taşma yok.

## 6. Alt görevler (ayrı commit)

- **D10b-1** shared: §2 fonksiyonları + testler, tablet store onları kullanır.
- **D10b-2** panel: Pile Türleri, Türler, Sözleşme Metni sekmeleri + mock.
- **D10b-3** panel: Kumaş Payı sekmesi (üç kart).

Rapor: commit'ler, test sayıları, tür farkı kopyalama doğrulaması (§2), contract'tan sapmalar, elle denenmeyenler.

## 7. PM doğrulaması

1. Canlı panel (Arslan Perde), DB okumasıyla: pile türü ekle/düzenle/kaldır (`archived_at`); jaluzi türü + tutar (`product_variants` + `variant_prices`); plise tür tutarı; pay/kural/kurdele değerleri ve boşaltma (`null`); sözleşme maddesi ekle/sil.
2. Güncel release APK (Perde_Tablet, açılışta yeniden kur): panelde girilenler tablette ilgili sekmelerde görünür; tablette bir değişiklik panele yansır (store refactor regresyonu yok).
3. Test verisi temizlenir (eklenenler kaldırılır, değerler eski hâline). Sonra push.
