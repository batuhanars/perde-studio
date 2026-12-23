# Teslim Revize BM — Katlama perde (yeni ürün türü) — 2026-12-23

**Durum:** BİTTİ 2026-12-23. Görsel referans: `TESLIM_REVIZE_BM_taslak_A.png`.
**Kapsam:** yeni mekanik tür `katlama` (görünen ad "Katlama"): `shared/`, tablet, panel, yerel migration v30, bulut migration'ı. Paket yok. 12-22 perdeci listesinin son maddesi; bitince tek AAB (1.0.22 / kod 23).

## 1. Sahibi kararları (12-23)
- **Mekanik** grubunda, `PRODUCT_TYPES`ta `plise`den hemen sonra. En × boy ölçülür, cama takılır. Pile yok, çift bölme yok (`pairId`/`pairPart` hep `null`).
- Seçenekler yalnız: **Perde rengi + Çalışma Şekli + yön** (`driveRows`, zebradaki gibi). Çıta, jumbo kasa, lazer, tür/varyant YOK. Zincir var (`hasChain` = true); motor kalemi diğer mekaniklerdeki mevcut yolla açılır.
- Katalog: `mechanical`. Birim serbest, varsayılan ve öneri storla aynı (m² = en × boy).
- **`minMechanicalM2` katlamaya UYGULANMAZ** (`minimumQuantity` → `null`): perdeci böyle bir kural söylemedi. Yuvarlama ayarı diğer mekaniklerdeki gibi.
- Çizim: taslak A (§3).
- Açık: katlama kumaşı Mekanik kataloğundan mı, Kumaş'tan mı? Sahibi perdeciye soracak; cevap gelene kadar Mekanik.

## 2. Tür (shared)
`KatlamaLayer` + `KatlamaOptions { color: string | null; drive: DriveOptions }`; tip birleşimleri, `OPTIONED_TYPES`, `COLORED_TYPES`, varsayılan/ayrıştır/karşılaştır/özet/form, fiyat dalları, `rows.ts`.
- `switch`lerde `default`a düşen yerler TypeScript hatası VERMEZ; elle bakılır. Bilinen tuzak: `rowToLayer`da mekanik `default` → `tul_stor` (katlama satırı tül stor okunur). `'zebra'` ve `'jaluzi'` geçen her yer gözden geçirilir.
- Çizim sırası, yerleşim ve rozet mekaniklerle aynı yoldan; rozet stor ailesi rengi (yeni renk yok).

## 3. Çizim (`shared/drawing/layerDetails.ts`, Skia + SVG aynı `DrawOp`)
Kutu zemini/kenarı `boxBase` varsayılanı (`storFill`/`storBorder`), renk seçiliyse dolgu o renk. Oranlar adlandırılmış sabit:
- Ana bölüm kutu yüksekliğinin **%84'ü**, 4 eşit kat. Etek kalan %16, 3 eşit kıvrım.
- Her katın ve kıvrımın alt %45'inde gölge: üç eşit dolu şerit, opaklık 0,06 / 0,12 / 0,20 (gradyan yok: PDF ve Skia aynı çıksın).
- Kat ve kıvrım sınırlarında 1,2 dp yatay çizgi, opaklık 0,6 (kutunun alt kenarına çizilmez).
- **Koyu renk:** dolgu renginin WCAG göreli parlaklığı < 0,25 ise çizgi beyaz, gölge siyah ve opaklığı × 1,5; değilse ikisi de `storBorder` rengi.
- `DrawOp`un `rect` ve `line`ına isteğe bağlı `opacity` eklenir; `batchDrawOps` farklı opaklıktaki çizgileri birleştirmez; `DetailOps` ve `detailOpsSvg` okur. Opaklık verilmeyen işlemlerin SVG çıktısı bayt bayt AYNI kalır (mevcut testler değişmeden geçer).
- Motor silindiri `motorCylinder`, zincir `chainShape`: ikisi de mevcut yol.

## 4. Yerel migration v30
`product_layers` CHECK'lerine `katlama` eklenir: tip listesi, `segment_id` listesi, `chain_side` listesi. SQLite CHECK değiştiremez, tablo yeniden kurulur (v27 deseni: `defer_foreign_keys`, geçici tablo, çocuktan ebeveyne boşalt, ebeveynden çocuğa doldur).
- `product_layers`a bağlı tablolar korunur: `rustik_attachments`, `layer_addons`, `layer_prices` ve `layer_addons`a bağlı `addon_prices`. `sync_*` sütunları ve silinmiş satırlar dahil her satır aynen döner, indeksler yeniden kurulur.
- Yayınlanmış v1–v29 metinlerine dokunulmaz. `CLOUD_SCHEMA_VERSION` aynı commit'te **30**.
- Test: dolu v29 → v30, altı tablonun satır sayısı ve içeriği birebir; `katlama` + `segment_id` + `chain_side` yazılır; bilinmeyen tür hâlâ reddedilir; v29 yedek geri yüklenir.

## 5. Bulut migration'ı `20261225000000_katlama.sql`
`public.product_layers`ın aynı üç CHECK'i `katlama` ile yenilenir (kısıt adları uzakta doğrulanır, tahmin edilmez). Yalnız genişletir, mevcut satırlar etkilenmez. `product_variants.product_type` DEĞİŞMEZ (katlamada tür yok). `min_client_schema` bu dosyada YÜKSELMEZ. pgTAP: katlama satırı kabul, bilinmeyen tür ret.

## 6. Panel
Panel katlamayı tam gösterir, ölçü/seçenek/fiyat/PDF düzenler. Ama **Ürün Ekle'de "Katlama" düğmesi gizli** gelir: tek sabit (`PANEL_HIDDEN_PRODUCT_TYPES`), gerekçesi yorumda. Eski sürüm tabletin SQLite CHECK'i `katlama` satırını kabul etmez; panelden eklenen satır o tablette senkronu durdurur.

## 7. Yayın sırası (PM)
1. Uzak yedek → bulut migration'ı (geri alınan deneme, sonra `db push`). Tablet sürümünden ÖNCE.
2. Kod push (panel düğmesi gizli) → AAB 1.0.22 / kod 23 → Play (sahibi).
3. Perdecinin tableti güncellendiği `client_devices`tan görülünce ayrı küçük tur (**BM2**): panel düğmesi açılır + `min_client_schema` 30.
Kalan risk: aynı firmada iki tablet varsa ve biri eskiyse, 2 ile 3 arasında yeni tabletten eklenen katlama eskisinin senkronunu durdurur; güncelleyince düzelmesi beklenir, kabul 7'de denenir.

## 8. Dev kontrolleri
mobile tsc + jest, panel typecheck + test, pgTAP (yerel çalışmıyorsa raporda söylenir). Kurallar: push yok, uzak veritabanı yok, emülatör/Gradle yok, paket yok, satır sonları korunur.
Commit'ler: `Teslim BM-1: katlama turu (shared + v30)` · `Teslim BM-2: katlama cizimi` · `Teslim BM-3: bulut kisitlari + panel`.
Rapor: commit'ler, test sayıları, `default` dalından geçen yerlerin listesi, contract dışı gözlemler.

## 9. Kabul (PM, emülatör release APK + panel)
1. v29 verili uygulamanın üstüne kurulum: işler, fiyatlar, ekler, Rustik bağları aynen; force-stop → aç yine aynı.
2. Ürün Ekle → Mekanik → Katlama; cama yerleşir, ölçü girilir, en az m² uygulanmaz (0,5 m² → 0,5).
3. Çizim taslak A ile aynı: renksiz, krem, antrasit, siyah, dar cam; yanında stor ve zebra varken ayırt edilir.
4. Zincirli sol/sağ ve motorlu çizim; motor kalemi eklenir.
5. Teklif ve imalat föyü PDF'inde çizim tuvalle aynı, satırda ad ve ölçü doğru.
6. Senkron: tabletten eklenen katlama panelde görünür ve düzenlenir; panelde Ürün Ekle'de düğme yok.
7. Eski sürüm (1.0.21) tablete katlama satırı inerse ne olduğu gözlenir, güncelleyince senkronun düzeldiği doğrulanır.
8. Rapor ekranında "Katlama" türü; Sipariş Geç föyünde satırı.

## 10. Kabul sonucu (2026-12-23)
8/8 geçti (emülatör release APK 1.0.22 / kod 23 + panel).
- Eski sürüm (1.0.19 ile denendi) katlama satırı inince "Gönderilemedi, tekrar denenecek" gösterir, yerel veri yerinde kalır, yeni kayıt inmez; 1.0.22 kurulunca senkron kendiliğinden düzelir.
- pgTAP (`katlama.test.sql`) çalıştırılmadı (Docker kapalı); kısıtlar canlıda geri alınan denemeyle doğrulandı.
- BM-4: Ürün Ekle Mekanik grubu 4+3 iki satır.
- Kalan (BM2): perdecinin tableti 1.0.22 olunca panelde Katlama düğmesi açılır, `min_client_schema` 30.
