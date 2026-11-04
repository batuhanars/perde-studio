# Teslim Revize U: Motor Tipi, Anahtar Konumu, PDF Ölçü Etiketi — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize T. **Migration yok** (seçenekler JSON). Kod `mobile/` altında.

Her iş ayrı commit (`Teslim U1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe.

**Bu turda YOK:** perde türü modülü (perdeci cevabı bekleniyor), fiyat hesabı, asset.

## 1. Kararlar — KİLİTLİ

### U1 · Motor tipi (sahibi kararı, Revize Q2'nin bu kısmını geri alır)
Otomasyon ayrı çalışma şekli değil, motorun alt seçeneğidir. Motorun tipi çizimi ve fiyatı değiştirmez, ama perdeci, atölye ve müşteri bilmeli.
1. **`driveChoices`:** jaluzi `manual, reducer, motor`; stor ve dikey stor `manual, motor`; zebra `[]`.
2. **`MotorPower`** `'rechargeable' | 'electric' | 'automation'`. `OPTION_LABELS.power`: Şarjlı, Elektrikli, Otomasyon.
3. **`DriveRows`:** Motor seçiliyken çalışma şeklinin altında **"Motor Tipi"** üç düğme, sonra "Motor Yönü". Seçili düğmeye tekrar dokununca boşalır. Zorunlu değil. Yalnız motorda görünür.
4. **Eski kayıt:** `readDrive` `kind: 'automation'` okursa `kind: 'motor'`, `power: 'automation'` yapar, yönü korur. Eski güç bilgisi otomasyon lehine düşer, kabul. Eski `drive` kaynaklı ek kalemin adı olduğu gibi kalır.
5. **`needsPower`, `needsSide`, `driveAddonName`, `driveParts`** yeni kurala göre sadeleşir. Motor ek kalemi adı `Motor · Şarjlı` / `Motor · Otomasyon`; tip değişince `syncDriveAddon` adı günceller, tutar korunur. Çizim: motor silindiri aynen.
6. Özet ve belge satırı: `Motor · Otomasyon · Sağ`.

### U2 · Seçenekler modalında anahtar başlığın yanında
`ProductOptionsContent` `SwitchRow`: anahtar satırın en sağına itilmez, başlığın hemen yanında durur (`justify-between` yerine küçük boşluk). Dokunma alanı küçülmez. Kurdele, Lazer Kesim, Toplama gibi bütün kullanımlar. Başka ekrandaki anahtarlara dokunma.

### U3 · PDF'te dar kutuda ölçü
Emülatör bulgusu: tuvalde "JALUZİ / 100 × 200" görünürken, PDF'te aynı kutu yalnız "JALUZİ" basıyor; "TÜL / 120 × ?" sığıyor. PDF ölçeğinde genişlik yetmiyor. Dar kutuda ölçü düşmesin: PDF'te ölçü satırı daha küçük yazı boyutuyla sığdırılır (adlı sabit, alt sınır okunur kalsın, 7 hane + boşluklu `100 × 200` tipik kutuda sığsın). Yine sığmazsa mevcut dikey yerleşim. Karar `productCanvasLabel` hattında kalır, PDF'e özel ölçek parametresiyle; tuval davranışı değişmez.

## 2. Testler
1. `driveChoices` yeni listeler; `automation` artık listede yok.
2. `readDrive`: eski `automation` → `motor` + `power: 'automation'`, yön korunur; gidiş-dönüş sabit.
3. Motor Tipi yalnız motorda; manuelde ve redüktörde `power` `null` (normalize).
4. Ek kalem adı ve tip değişimi; tutar korunur; Manuel'e dönünce satır bugünkü gibi davranır.
5. Özet metni üç tipte.
6. `SwitchRow` yerleşimi uygunsa render testiyle, değilse §3'e yaz.
7. PDF SVG: dar kutuda `100 × 200` basılır; tuval kararı değişmez.
8. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 3. Dev notları
(Dev buraya yazar: contract'tan sapma, karşılaşılan durum, açık gözlem.)

- **U1:** `DriveKind` artık `manual | reducer | motor` (otomasyon türden kalktı); `MotorPower` + `automation`. `readDrive` eski `kind: 'automation'`ı motor + Otomasyon yapar. `layerDetails.motorCylinder` yalnız `motor`a bakar (otomasyon da motor). Eski ek kalem adı olduğu gibi kalır; yeniden eşitleme yalnız tür/güç değişince olur (mevcut davranış).
- **U2:** Yalnız `SwitchRow` (`justify-between` -> `gap-3`). Satır Pressable'ı tam genişlikte kaldı, dokunma alanı küçülmedi. Render testi yazılmadı (projede bileşen render altyapısı yok), cihazda PM görecek.
- **U3:** `productCanvasLabel` 4. parametre `{ shrunkMeasureScale }` aldı; yalnız PDF verir (`PDF_MEASURE_SCALE = 0.75`). Sıra: tek satır, normal iki satır, küçültülmüş iki satır (yalnız PDF), dikey, yalnız ad. `CanvasLabel.measureScale` ölçü satırının yazı boyunu taşır. `layerLabelSvg` iki satır kararını artık `label.text` ile yeniden ölçmez (küçültülmüş satır `text` ile ölçülemez). 7 hane `100 × 200` gerçek PDF kutusunda sığıyor mu, PM cihazda/PDF'te görsün.
