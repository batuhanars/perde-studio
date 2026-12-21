# Web D10a: Ayarlar — firma bilgileri, logo, Bildirimler + süresi dolmuş hesapta ayar yazımı — Contract

**Tarih:** 2026-12-21 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-21). D10a-1 `492308a` + D10a-2 `c1dd1cf` + D10a-3 `8b15e94` + düzeltme `9a10157`. PM: migration uzakta, pgTAP uzakta 11/11 (geri alınan işlemde, iz yok). Canlı panel (Arslan Perde), DB okumasıyla: adres, logo (324x174 PNG, 13294 karakter), hatırlatma günü yazıldı; boş ad uyarısı + Kaydet pasif. Salt okunur provası (bitiş geçmişe alındı, sonra 2027-03-02'ye geri): ilk denemede panel ayar yazmayı kapatıyordu (§4.4 tarifi `isActive` yanlıştı) → `9a10157` ile `owner && status.active`; tekrar: gün 5 yazıldı, katalogda yazma düğmesi yok. Release APK (1.0.21 kod 22, HEAD) Perde_Tablet: adres, logo, 5 gün indi; tablette adres + logo silindi → buluta gitti (tablet `setShopInfo` regresyonu yok). PDF'te logo ayrıca denenmedi (aynı data URI biçimi, PDF kodu değişmedi). Test sonrası Arslan Perde: adres/logo boş, hatırlatma 5 gün.
**Kaynak:** Panel sırası (`panel-sira-2026-12-20`): D9 → **D10 Ayarlar** → canlı izleme A+B → dilim 3. Beyin fırtınası 2026-12-21, kararlar vault `perde-app-faz2-tasarim.md` §9.10 "D10 Ayarlar". D10b (Pile Türleri, Türler, Kumaş Payı + miktar + çizim, Sözleşme Metni) ayrı contract.

Dev push etmez, uzağa uygulamaz (migration dahil: `db push` PM'in). **Tablet davranışı değişmez** (yalnız saf mantık shared'e taşınır, §3). Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

**Mock zorunlu:** elle denemeler yalnız `VITE_USE_MOCKS=true` ile, bayrak komut satırında (`.env.local`'de `false`). Tarayıcıda istek `supabase.co`'ya gidiyorsa hemen durdur.

---

## 0. Amaç

Tabletteki Ayarlar ekranının (`mobile/src/screens/settings/`) panel karşılığının ilk yarısı: üstte **firma kartı** (ad, adres, telefon, vergi dairesi, vergi no, logo) ve **Bildirimler** sekmesi (teslim hatırlatma günü). Ayrıca sahibi kararı: **abonelik süresi dolmuş (salt okunur) hesapta panelden ayarlar yazılabilir.**

## 1. PM'in koddan doğruladıkları (yeniden araştırma gerekmez)

- Firma ayarları bulutta tek satır: `company_settings` (`name` not null, `phone`, `address`, `tax_office`, `tax_number`, `logo` data URI ≤ 262144 karakter, `delivery_reminder_days` ≥ 0, …). Yerel `shop_settings` ↔ bulut eşlemesi hazır: `shared/sync/mapping.ts` (`toCloudSettings`, `company_settings` yükü).
- Sunucu `company_settings` yazımını `sync_push`tan kabul eder, **yalnız yönetici** (`app.is_owner()`); `name` boşsa mevcut ad korunur (`supabase/migrations/20261218000000_web_d2.sql` ~97).
- Panel yazım yolu: `useCompanyWrite` (`buildPushPayloadFromRows` → `sync_push`). Yönetici + salt okunur kapısı: `useOwnerWrite` (`role === 'owner' && isActive && usage.status !== 'read_only'`).
- **Abonelik kapısı bugün bütün yükü reddediyor:** `sync_push` başında `if not app.company_writable(v_company) then raise exception 'Abonelik süresi dolmuş'` (web_d2.sql:76). Bu turda daraltılır (§2).
- Tablet firma bilgisi kuralı: `catalogStore.setShopInfo` (`mobile/src/store/catalogStore.ts:334`): alanlar `normalizeOptionalText` (kırp, boş → `null`), logo yalnız `isLogoDataUri` ise, aynı değerde no-op.
- Tablet logo hattı: `mobile/src/documents/logoPicker.ts` (uzun kenar 600 px, büyütme yok, PNG, boş kenar kırpma, `data:image/png;base64,`). Saf parçalar: `mobile/src/lib/logoSize.ts` (`LOGO_MAX_EDGE`, `logoResizeTarget`), `mobile/src/lib/logoTrim.ts` (`logoTrimBounds`). **Tablette 262144 sınırı denetlenmiyor**; panel denetler (§4.3).
- Bildirim: `shared/domain/deliveryReminders.ts` (`isValidReminderDays`); tablet `NotificationsCard.tsx`. Bildirimin kendisi tablette çalar (yerel bildirim); panel yalnız günü yazar.
- Panel PDF'i logoyu `company_settings`ten zaten basıyor (`panel/src/lib/orderDocument.ts`).

## 2. Sunucu: ayar tabloları abonelik kapısından muaf

Yeni migration (yalnız `sync_push` create or replace; **en son tanımı** temel al, `20261219000000_client_devices.sql` dahil sonrakileri kontrol et; imza, yetki ve kalan davranış aynı). Sürüm kapısı yükselmez.

- Muaf küme: `company_settings` (yükteki ayrı anahtar) + `tables` içinde yalnız `pleat_types`, `product_variants`, `variant_prices`, `contract_clauses`.
- Kural: `company_writable` false ise **yük yalnız muaf kümeden oluşuyorsa** devam edilir; muaf olmayan herhangi bir tablo (boş olmayan dizi) varsa bugünkü gibi hiçbir satır yazılmadan `'Abonelik süresi dolmuş'`. Katalog (`fabrics`, `fabric_prices`) muaf **değil** (ayar değil, sahibi kararı "iş ayarları").
- Yönetici kuralı değişmez (muafiyet yetki vermez, yalnız abonelik kapısını açar).
- `company_id` null ("Hesap aktif değil", pasif kullanıcı) kapısı değişmez.
- pgTAP / SQL testi (projedeki mevcut test desenine göre): (a) salt okunur firmada yalnız `company_settings` yükü kabul; (b) salt okunur firmada `company_settings` + `customers` yükü reddedilir, ayar da yazılmaz; (c) salt okunur firmada `pleat_types` kabul; (d) aktif firmada davranış aynı; (e) yönetici olmayan üye salt okunur firmada `company_settings` → `permission` reddi.

## 3. Shared: tek kural tek yerde

- `logoSize.ts` + `logoTrim.ts` (+ testleri) `shared/lib/`e taşınır; tablet import yolları güncellenir, davranış aynı.
- Firma bilgisi yazım kuralı saf fonksiyona alınır (ör. `applyShopInfo(current, input)` → yeni `ShopSettings` ya da `null` = değişiklik yok; ad ve dosya dev'in, D8'deki `catalogWrite` gibi). Tablet `setShopInfo` onu çağırır; mevcut `catalogStore` testleri değişmeden geçer.
- Logo boyut denetimi: `LOGO_MAX_DATA_URI_LENGTH = 262144` ve `isLogoWithinLimit(dataUri)` shared'de. Tablet bu turda kullanmaz (tablet değişmez; ileride).

## 4. Panel

Rota `/settings` (İngilizce URL), sekme sorgu parametresiyle (`/settings?tab=notifications`). Sol menüde "Ayarlar" (yeri dev önerir, raporda yazar; `admin/settings` sistem yöneticisinindir, karıştırma). Sayfa görünürlüğü: firmadaki herkes görür; yazma §4.4.

1. **Yerleşim tabletle aynı:** üstte firma kartı (her sekmede görünür), altında sekme şeridi. Bu turda tek sekme **Bildirimler**; D10b diğerlerini tablet sırasıyla (Pile Türleri, Türler, Kumaş Payı, Sözleşme Metni, Bildirimler) ekleyecek, sekme listesi tek dizi olsun (tabletteki `SETTINGS_TABS` deseni). Hesap sekmesi yok (panelde `/account` var).
2. **Firma kartı:** tabletteki `ShopInfoCard` görünümü (ad, adres, telefon, vergi dairesi/no, logo önizlemesi; eksik bilgi notu varsa aynı metin). "Düzenle" → panelin sheet deseni (D2/D8 formları), alanlar tabletteki `ShopInfoFormBox` ile aynı etiketler. Telefon panelin mevcut telefon biçimlendirmesiyle (`panel/src/lib/phone.ts`), yoksa tabletle aynı serbest metin; dev raporda yazar.
   - **Firma adı boş kaydedilmez** (PM kararı): sunucu boş adı yok sayar, sessizce eski ad kalırdı. Formda "Firma adı boş olamaz.".
   - Hata formun içinde, girilenler kaybolmaz (`useWriteError` deseni).
3. **Logo:** "Logo Ekle" / "Logoyu Değiştir" / "Logoyu Kaldır" (tablet etiketleri). Dosya seçimi (`image/png, image/jpeg, image/webp`), tarayıcıda: çöz → `logoResizeTarget` ile uzun kenar 600 px (büyütme yok) → canvas'tan RGBA → `logoTrimBounds` ile kırp (başarısızsa kırpılmamış) → PNG data URI. Sonuç `isLogoWithinLimit` değilse kaydedilmez, formda "Logo çok büyük. Daha küçük bir görsel seçin." Çözülemeyen dosya: "Logo yüklenemedi." Logo formun parçası: Kaydet'e kadar yazılmaz.
4. **Yazma kapısı:** yeni `useSettingsWrite` (ya da `useOwnerWrite`a seçenek; dev seçer): `role === 'owner' && status.active` (`canWriteSettings`, `lib/account.ts`; pasif üye engellenir) — **süre dolması / `read_only` engellemez** (§2). *(2026-12-21 canlı doğrulamada düzeltildi: önceki metindeki `isActive` süresi dolmuş hesapta da false döndüğü için yazmayı kapatıyordu.)* Yönetici olmayan üyede Düzenle ve Bildirimler girişi gizli/pasif (D8 kuralı). Katalog ve kayıt işlemlerinin kapısı **değişmez**.
5. **Bildirimler sekmesi:** tabletteki `NotificationsCard` metni ve kuralı (gün sayısı, boş = kapalı ya da tablet neyse; `isValidReminderDays`; geçersizde tabletteki uyarı). Bildirim izni düğmesi panelde **yok**. Kartın altında not: "Hatırlatma bildirimi tablette gösterilir." Kaydetme biçimi (anında / Kaydet düğmesi) tabletle aynı.
6. Salt okunur hesapta panelin genel şeridi zaten var; Ayarlar sayfasına ek uyarı yazılmaz.

## 5. Kapsam dışı

- Pile, türler, pay, miktar kuralları, çizim ayarı, sözleşme maddeleri: D10b.
- Tablette logo boyut denetimi, tablette salt okunurken ayar düzenleme (tablet değişmez; Ayarlar salt okunurda dondurulmuş kalır).
- Şehir (`city`) alanı (tablette yok).
- Canlı izleme (ayrı tur).

## 6. Testler / doğrulama (dev)

1. Mobile `npx tsc --noEmit` + `npx jest` (tablet testleri değişmeden geçer). Panel `npm run build` + `npm run lint` (+ panelde test koşucusu varsa testleri).
2. Jest (shared): `applyShopInfo` (kırpma, boş → `null`, aynı değer no-op, logo data URI değilse `null`), `isLogoWithinLimit` sınırda (262144 geçer, 262145 geçmez); taşınan logo testleri aynen geçer.
3. Panel: satıra çevirme testi (firma kartı kaydı tek `company_settings` girdisi üretir, diğer ayar alanları korunur).
4. SQL testi §2 (a)–(e); dev yerel Supabase'de koşabiliyorsa koşar, koşamıyorsa raporda yazar (PM koşar).
5. Mock modda elle: firma kartı görünür; düzenle → kaydet → kartta yeni değer; boş ad → formda uyarı; logo ekle (büyük JPEG → 600 px PNG, kırpılmış), kaldır; çok büyük sonuç → uyarı; Bildirimler günü değiştir; **salt okunur mock hesapta** Düzenle ve Bildirimler yazılabilir, katalogda yazma düğmeleri yine yok; yönetici olmayan mock üyede yazma yok; ≈1024 px genişlikte taşma yok.

## 7. Alt görevler (ayrı commit)

- **D10a-1** sunucu: migration + SQL testi.
- **D10a-2** shared: logo dosyaları taşınır, `applyShopInfo`, logo sınırı; tablet onları kullanır.
- **D10a-3** panel: rota, menü, sayfa, firma kartı + form + logo, Bildirimler, yazma kapısı.

Rapor: commit'ler, test sayıları, menü yeri, telefon biçimi kararı, contract'tan sapmalar.

## 8. PM doğrulaması

1. Migration uzağa (`db push`), SQL testi uzakta ya da DB okumasıyla §2 (a)–(e).
2. Canlı panel (D2 Test firması), DB okumasıyla: firma kartı düzenle → `company_settings` değişti; logo yükle → `logo` data URI, uzunluk ≤ 262144; panel PDF'inde logo görünür.
3. Test firmasını salt okunura alıp (yönetici panelinden ya da DB'den, sonra geri alınır): Ayarlar yazılır, katalog/sipariş yazılmaz.
4. Güncel release APK'da tablet senkrondan sonra yeni firma bilgisi ve logoyu Ayarlar'da ve PDF'te gösterir; hatırlatma günü tablete iner.
5. Sonra push.
