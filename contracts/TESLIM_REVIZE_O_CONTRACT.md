> **BEKLEMEDE (2026-11-04):** uygulanmadı. Sahibi perdeciye soruyor (malzeme ne zaman belli, metale motor takılır mı, fiyat başka neye bağlı). Yarım iş `git stash`te: "Revize O yarim is".

# Teslim Revize O: Jaluzi Malzeme ve Ölçüsü Katalogda — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize N. **Migration yok.** Kod `mobile/` altında.

Tek commit (`Teslim O: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz.** Satır sonlarını koru. Arayüz metni tam Türkçe.

## 1. Gerekçe (sahibi kararı, 2026-11-04)
Revize isteği önce "çizimi mi, parayı mı etkiliyor" diye gruplanır. Sınırlı bir liste olması bilgiyi hazır seçenek yapmaz.

| Bilgi etkisi | Yeri |
|---|---|
| Yalnız çizim | Ölçü ekranında hazır seçenek |
| Yalnız para | Perdecinin tanımladığı veri: katalog, ayar |
| İkisi | Seçenek ölçü ekranında, para ek kalemde |
| Hiçbiri | Elle yazı |

Jaluzi **malzeme** ve **ölçü/tür** çizimi değiştirmez, fiyatı değiştirir. Üstelik K turundan beri katalog kaydı da bunu taşıyor ("Ahşap 25 mm"), bilgi iki yerde ve çelişebilir. Tek yeri katalog olur.

## 2. Kararlar — KİLİTLİ
1. **Arayüz:** `ProductOptionsContent.tsx` `JaluziRows`ta **Malzeme** ve **Ölçü/Tür** bölümleri kalkar. Kalanlar aynı sırada: çalışma şekli (güç, yön), Kurdele, Kurdele Rengi, Zıgıl.
2. **Çalışma şekli artık malzemeye bağlı değil:** `driveChoices` jaluzide her zaman `manual, reducer, automation, motor`. Metal ve kumaş sınırları kalkar (perdeci işini biliyor, seçim bilgidir). Stor, zebra, dikey stor değişmez.
3. **Zincir:** `driveAllowsChain` ve zincir yönü davranışı değişmez. Çalışma şekli seçilmemiş ya da manuelse zincir var.
4. **Zıgıl kalır.** Çizimi etkilemiyor ama parayla ilgisi bilinmiyor, perdeciye sorulacak; dokunma.
5. **Saklı veri korunur:** `JaluziOptions.material`, `variant` ve okuma, yazma, doğrulama kodu (`readOptions`, `normalizeOptions`, `jaluziVariants`, `mergeOptions`) kalır. Eski kayıttaki değer silinmez. Arayüz bu alanları hiç yamalamaz.
6. **Belge ve özet:** `optionsSummary` aynen kalır. Saklı değeri olan eski kayıt basmaya devam eder, yenilerde alan boş olduğu için basılmaz.
7. **Yeni jaluzi:** `material` ve `variant` `null` doğar (bugünkü varsayılan), motor ek kalemi (L6) bugünkü gibi çalışır.
8. **Yorumlar:** dosya başı kural yorumları ve `JaluziOptions` alanlarına "yalnız eski kayıtlar; yeni giriş katalogda (Revize O)" notu; `driveChoices` JSDoc'u yeni kuralla güncellenir.

**Yok:** katalog formu, seçici, migration, başka ürün, Zıgıl kararı, `mergeOptions`teki malzeme kolunun temizliği.

## 3. Testler
1. `driveChoices`: jaluzi malzemesiz, metal, ahşap, kumaşta hep dört seçenek; stor, zebra, dikey stor eski listede.
2. `normalizeOptions`: metal + motor artık korunur (eskiden silinirdi). Malzemeye uymayan `variant` temizliği eskisi gibi.
3. Eski kayıt: `material: 'wood', variant: '25 mm'` içeren JSON okunur, korunur, yazınca aynı kalır, özette basılır.
4. Malzemesiz jaluzide motor seçilince ek kalem satırı açılır (eskiden malzemesiz jaluzide seçenek yoktu).
5. Malzemeye dayanan mevcut testleri yeni karara göre güncelle, gerekçesiz silme.

## 4. PM doğrulaması (dev yapmaz)
Release APK. Yeni jaluzi: Malzeme ve Ölçü yok, dört çalışma şekli hemen görünür; Motor → güç → yön, tuvalde silindir, ek kalem satırı; Manuel → zincir yönü. Eski #4 jaluzi (Ahşap · Motor): bozulmadan açılır, özet aynı. Force-stop sonrası seçimler durur.

## 5. Dev notları
(Dev buraya yazar: contract'tan sapma, karşılaşılan durum, açık gözlem.)
