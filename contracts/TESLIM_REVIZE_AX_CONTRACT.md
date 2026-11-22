# Teslim Revize AX: Tür ve Pile Adımında "+" Başlıkta Sabit — Contract

**Tarih:** 2026-11-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AW bitti (`315c034`). AAB 18 / 1.0.17 Play'e yüklenmedi; bu tur AYNI sürümde yeniden derlenecek (sürümü PM yönetir). **Migration yok. Paket yok. Veri modeli değişmez.** Kod `mobile/` altında.

Tek alt görev, tek commit (`Teslim AX: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi (2026-11-22): tür sayısı artınca "+ Yeni Tür" (AW2'de listenin altında tam genişlik) yine aşağı kayar; katalog adımındaki gibi "+" ikonu olsun, sabit yerde dursun. Pile adımı da aynı (sahibi onayı). Çip görünümleri DEĞİŞMEZ.

## Sorun
`src/screens/measurement/components/PricingModal.tsx`: açık adım `stepList` içinde başlık (`AppText` `SECTION_TITLE_CLASS`, `stepTitles[step]`) + gövde. `variantBody` ve `pleatBody` gövdelerinin sonunda tam genişlik kesikli "+ Yeni Tür" / "+ Yeni Pile" düğmesi var; liste uzadıkça düğme aşağı iner.

## Karar — KİLİTLİ
1. **Tür** ve **Pile** adımı AÇIKKEN başlık satırı `flex-row items-center justify-between`: solda bugünkü başlık metni, **sağda kare "+" düğmesi**. Düğme katalog adımındaki "Yeni …" ikon düğmesiyle aynı: `rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg`, `MaterialIcons name="add"`, `text-primary`, kare `TOUCH.buttonMin` (katalog adımındaki ölçü ve ikon boyu, sabit piksel yok). `accessibilityLabel` bugünkü gibi `"Yeni Tür"` / `"Yeni Pile"`. Basınca bugünkü formu açar (`setVariantFormOpen(true)` / `setPleatFormOpen(true)`).
2. Gövdelerin sonundaki tam genişlik "+ Yeni Tür" ve "+ Yeni Pile" düğmeleri **kalkar**.
3. **Salt okunur** (`readOnly`): "+" düğmesi görünmez (Tür'de bugünkü kural; Pile'da da aynı kural uygulanır, bugün Pile düğmesi `readOnly`'de de görünüyorsa bu tur gizlenir ve rapora yazılır).
4. **Katalog adımı başlığı ve katlı adımlar (`CollapsedStep`) değişmez.** "+" yalnız açık Tür/Pile adımının başlığında.
5. Çip görünümü, sarma düzeni, seçim davranışı, Tür altındaki "Tür farkı katalog fiyatına eklenir." açıklaması, Pile'da hiç pile yokken davranış (çip satırı yok) değişmez. Hiç tür/pile yokken gövde boş kalabilir; açıklama metni (Tür) durur. Boş durumda "+"nın başlıkta görünmesi yeterli.
6. Başlık satırının yüksekliği "+" yüzünden büyür (`TOUCH.buttonMin`); kabul. Başlık metni dikey ortalanır.

## Uygulama
- Başlık + isteğe bağlı sağ eylem için küçük yerel bileşen ya da `stepList` içinde adım tipine göre koşul; dev mevcut desene göre seçer. Eylem tanımı adım başına (`stepActions: Partial<Record<PricingStep, { label: string; onPress: () => void }>>` gibi), katalog adımında yok.
- Katalog adımındaki ikon düğmenin sınıfları tekrar yazılmasın: mümkünse ortak küçük bileşene (`AddIconButton` gibi, aynı dosyada) çıkar ve katalog adımı da onu kullansın; davranış ve görünüm birebir aynı kalmalı.

## Testler
Saf mantık değişmiyor; mevcut testler geçer. Görünüm PM'in emülatör doğrulamasında.

## Kabul (PM emülatörde, release APK, AW sürümü üstüne)
- Jaluzi → Fiyat → Tür adımı: başlık "2 · TÜR" solda, "+" sağda; altta tam genişlik düğme yok; "+" Yeni Tür formunu açar.
- Tül/fon → Pile adımı: aynı düzen, "+" Yeni Pile formunu açar.
- Katalog adımı (arama + "+" + düzenle) görünümü aynı.
- Kilitli siparişte Tür/Pile başlığında "+" yok.

## Rapor
Commit hash, değişen dosyalar, test sayısı (önce → sonra), ortak düğme çıkarıldı mı, `readOnly` Pile davranışında değişiklik oldu mu, contract dışı gözlem.
