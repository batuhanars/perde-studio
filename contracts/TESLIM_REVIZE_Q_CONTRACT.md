# Teslim Revize Q: Jaluzi Katalogda, Motor Gücü Kalkar, Dosya Adı Sırası — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize P. **Revize O'nun yerine geçer** (`archive/TESLIM_REVIZE_O_CONTRACT.md`). **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim Q1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Arayüz metni tam Türkçe.

Çalışma ağacında Revize O'nun commit edilmemiş yarım değişiklikleri var (`productOptions.ts`, testi, `ProductOptionsContent.tsx`). Oku, uygunsa kullan, uymayanı bu contract'a göre düzelt.

## 1. Kural (sahibi kararı, 2026-11-04)
**Bilgi bu pencerenin yapılışını mı anlatıyor, satılan ürünün kimliğini mi?**
Yön, çalışma şekli, zıgıl, bordür: bu pencereye özel, **ölçü ekranı**. Ahşap 25 mm, Picasso, şarjlı motor: her müşteride aynı ürün, **katalog**. Fiyatlı bir şey için hazır fiyat yok; tutarı perdeci girer.

## 2. Kararlar — KİLİTLİ

### Q1 · Jaluzi malzeme ve ölçüsü katalogda
1. `JaluziRows`ta **Malzeme** ve **Ölçü/Tür** kalkar. Kalanlar sırayla: çalışma şekli, yön, Kurdele, Kurdele Rengi, Zıgıl.
2. `driveChoices` jaluzide her zaman `manual, reducer, automation, motor`, malzemeden bağımsız. Stor, zebra, dikey stor değişmez (`manual, motor`; stor motoru kalır).
3. `driveAllowsChain` ve zincir yönü davranışı değişmez.
4. **Saklı veri korunur:** `material`, `variant` ve okuma, yazma, doğrulama kodu kalır, eski kayıt silinmez. `optionsSummary` aynen. Arayüz bu alanları yamalamaz. `mergeOptions`teki malzeme kolu temizlenmez. Yeni jaluzide ikisi `null` doğar.
5. Yorumlar: `JaluziOptions` alanlarına "yalnız eski kayıtlar; yeni giriş katalogda (Revize Q)", `driveChoices` JSDoc'u güncellenir.

### Q2 · Motor gücü seçenekten kalkar
1. `DriveRows`ta **Motor Gücü** bölümü kalkar, bütün tiplerde. Çalışma şekli ve yön durur.
2. Saklı `drive.power` korunur: `DriveOptions`, `readDrive`, `normalizeDrive`, `driveParts` değişmez. Eski kayıtta özet "Motor · Şarjlı" basmaya devam eder, yeni kayıtta basmaz.
3. `driveAddonName`: güç yoksa "Motor" / "Otomasyon". Mevcut davranış; test ekle. Ek kalem satırı motor ve otomasyonda bugünkü gibi kendiliğinden açılır, tutar elle.
4. Otomasyon ve redüktör kalır. Otomasyonun yön seçimi kalır.

### Q3 · Dosya adında müşteri içi sıra
1. Sipariş, müşterinin siparişleri içinde `number`a göre sıralanır, arşivliler dahil. İlk sipariş soneksiz, sonraki `-2`, `-3`: `sozlesme-ayse-yilmaz.pdf`, `sozlesme-ayse-yilmaz-2.pdf`. Teklif ve föy aynı kural.
2. Saf yardımcı: `customerOrderSequence(orders, order): number` (`domain/order.ts`). Biçim tek noktada kalır (`lib/fileName.ts` `pdfFileName(prefix, customerName, sequence?)`).
3. Müşteri adı yoksa ya da "—" ise sonek eklenmez (`teklif.pdf`).
4. Sipariş silinirse sıra kayabilir, kabul.

### Q4 · Eski siparişte aksesuar etiketi
1. Eski siparişte (`discountIncludesItems === false`) hem `discount` hem `discountPercent` `null` ise etiket **"Aksesuar"**, "(iskonto dışı)" yazmaz. Tutar zaten aynıdır.
2. İskontosu olan eski siparişte etiket aynen kalır, hesap değişmez. Yeni siparişte değişiklik yok.
3. `MONEY_LABELS` kullanan her yer aynı kuralla: özet tablosu, `AccessoryGroup`, tutar kartı, teklif ve föy. Tek saf yardımcıdan okunur. Anlık görüntüler değişmez. Satır sırası ve hesap aynen.

## 3. Testler
1. `driveChoices`: jaluzi malzemesiz, metal, ahşap, kumaşta dört seçenek; diğerleri eski liste.
2. `normalizeOptions`: metal + motor korunur; malzemeye uymayan `variant` temizliği aynı.
3. Eski kayıt: `material: 'wood', variant: '25 mm', drive.power: 'rechargeable'` okunur, yazınca aynı, özette basılır.
4. Malzemesiz jaluzide motor: ek kalem "Motor", yön seçilebilir, güçsüz.
5. `customerOrderSequence`: tek sipariş 1; üç siparişte 1-2-3; arşivli sayılır; başka müşteri etkilemez.
6. Dosya adları: `-2`, soneksiz ilk, adsızda sonek yok, sözleşme + teklif + föy.
7. Aksesuar etiketi: yeni, eski iskontosuz, eski tutar iskontolu, eski yüzde iskontolu; tutarlar değişmez.
8. Mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 4. PM doğrulaması (dev yapmaz)
Release APK. Yeni jaluzi: Malzeme, Ölçü, Motor Gücü yok; Motor, yön, silindir, ek kalem "Motor"; Manuel zincir yönü. Stor ve dikey storda Motor Gücü yok. #4 eski jaluzi bozulmuyor. #1 etiketi "Aksesuar"; yeni siparişte de aksesuar + iskonto. İkinci siparişin dosya adı `-2`. Föy PDF'ine bakılır (Revize P'de açılmamıştı). Force-stop.

## 5. Dev notları
- Q1 ve Q2 tek commit'te (`Teslim Q1`): Q2 yalnız `DriveRows`tan Motor Gücü bölümünü kaldırdığı için ayrıştırılmadı. Yarım kalmış çalışma ağacı değişiklikleri contract'a uyuyordu; yalnız "Revize O" yorumları "Revize Q" yapıldı.
- Q2: `needsPower` ve `driveAddonName` değişmedi; ek kalem testi `syncDriveAddon` üzerinden `productOptions.test.ts`te.
- Q3: `OrderDocumentInput.sequence?` (varsayılan 1); `contractFileName`, `documentFileName`, `shareContractDocument`/`printContractDocument` sona `sequence` alır. `DocumentButtons` ve `ContractScreen` sırayı `measurementStore.orders`tan (arşivliler dahil) `customerOrderSequence` ile hesaplar.
- Q4: `accessoriesLabel(order)` (`orderSummary.ts`) tek kaynak; `orderMoneyRows` (özet tablosu, tutar kartı, teklif, föy) ve `AccessoryGroup` (prop `discountIncludesItems` yerine `label`) buradan okur. Kaydedilmiş sözleşme anlık görüntüleri değişmez.
- Cihazda doğrulanmadı (PM işi).
