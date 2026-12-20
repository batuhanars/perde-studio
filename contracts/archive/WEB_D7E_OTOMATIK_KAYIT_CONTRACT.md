# Web D7e: Ölçü ekranı tablet gibi — otomatik kayıt + oda başına geri al — Contract

**Tarih:** 2026-12-20 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-20). D7e1 `42e651a` + D7e2 `045f195`. PM doğrulaması: mobile tsc temiz, jest 2851/2851 (16 test ölü kodla silindi), PDF anlık görüntüleri aynı, panel build + lint temiz. Canlı panel gerçek sunucuda, DB okumasıyla: pencere sil → birkaç sn içinde pencere + 3 parça deleted=true; Ctrl+Z → aynı kimliklerle deleted=false, seçim geri gelen pencerede (D7 kusuru 1 düzeldi); değer gir + Tab sonrası oda kartına ilk tıklama odayı değiştirdi (kusur 2 düzeldi); oda değişiminden sonra geri al çalıştı ve DB'ye yazıldı; Kaydet/sorular yok. Tablet senkron provası (§8.2) YAPILAMADI: emülatörde 1.0.19 kurulu (tutuş desteği yok); panel tutuşu varken tabletten silme sunucuca doğru reddedildi ("Bu siparişi … düzenliyor"). Güncel APK ile geri alınan pencerenin tablete inmesi 1.0.22 derlemesi provasına kaldı. Sahibi kararı (2026-12-20): DB yükü ve "geri al lazım mı" soruldu, değişiklik yok; perdeciye tablette geri al kullanımı sorulacak. Sahibi push onayı verdi.
**Kaynak:** 2026-12-20 sahibi, D7'yi canlıda gördükten sonra: "Kaydet ve ileri/geri al sistemi mantıklı mı, tablette kaydet yok." PM düzeltmesi: açık Kaydet'in ana gerekçesi ("panelde geri al = sunucuda silinmiş kaydı diriltme riski") abartılıydı. Sunucu `push` silinmiş satırı `deleted = false` ile sıradan bir güncelleme olarak kabul eder (`supabase/migrations/20261218000000_web_d2.sql`, kısmi UPDATE yolu), tablet geri alı da senkronda zaten böyle çalışır, düzenleme tutuşu eşzamanlı düzenlemeyi engeller. Sahibi seçeneği B onayladı: **Kaydet yok, otomatik kayıt; geri al / ileri al oda başına kalır** (tablet modeli). Önceki: `archive/WEB_D7_KAYDET_ETKILESIM_CONTRACT.md`.

Dev push etmez, uzağa uygulamaz. **Sunucu değişikliği yok. Tablet değişmez.** Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

**Mock zorunlu:** elle denemeler yalnız `VITE_USE_MOCKS=true` ile. Dev sunucusunu başlatırken bayrağı komut satırında ver (`.env.local`'de `false` yazıyor); tarayıcıda istekler `supabase.co`'ya gidiyorsa hemen durdur. D7'de bu atlandı ve gerçek sunucuya yazım gitti.

---

## 0. Amaç

Panel ölçü ekranı tablet ölçü ekranıyla aynı mantıkta çalışır: her değişiklik kendiliğinden kaydedilir (D4a'daki tek sıra yazma kuyruğu), geri al / ileri al seçili odada çalışır ve geri alınan değişiklik de kendiliğinden kaydedilir.

## 1. Kalanlar (D7'den)
- Oda başına geçmiş (`shared/domain/editHistory.ts`, sınır `HISTORY_LIMIT` 50), düğmeler (Geri Al · İleri Al) ve kısayollar (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y; yazı kutusunun içindeyken tarayıcıya bırakılır).
- **Oda geçmişi oda değişince silinmez** (tablet `historyByRoom` gibi): Salon'a dönünce Salon'un geçmişi durur. Sayfadan çıkınca geçmiş biter.
- Oda listesi işleri (Oda Ekle / Sil / Adını Değiştir) geri al'a girmez (D7 kuralı); şimdi onlar da otomatik kayıtla gider.
- Hızlı menü, pencere sürükleme (bırakınca tek adım), tablet görünümlü ürün kartları, karanlık tema (§2d: tuval temadan bağımsız). Değişmez.

## 2. Kalkanlar
- Kaydet düğmesi ve Ctrl+S (Ctrl+S artık uygulamada bir şey yapmaz; tarayıcının davranışına bırakılır).
- "Bu odada kaydedilmemiş değişiklik var" göstergesi ve oda kartındaki işaret.
- Odadan çıkış sorusu (Kaydet / Kaydetmeden Geç / Vazgeç).
- Tarayıcı yedeği, Geri Yükle şeridi, Çıkış Yap'ta yedek silme. Çıkış Yap'ta eski D7 anahtarlarını (`perde.editBackup.*`) bir kez temizleyen satır kalır (kullanıcıların tarayıcısında kalmış olabilir), başka iz kalmaz.
- Tutuş dönüşündeki "Bu oda siz yokken başka bir cihazda değişti" penceresi.
- Bunlara ait ve artık kullanılmayan shared kod (`roomSave`, `editBackup`, yazma kuyruğunun el modu) testleriyle **silinir** (ölü kod bırakılmaz). Dev silmeden önce başka kullanan olmadığını doğrular, raporda listeler.

## 3. Geri dönen davranış (D4a)
- Yazma kuyruğu otomatik: düzenleme taslağa girer, kuyruk farkı yazar. Üst şeritte D4a kayıt durumu: Kaydediliyor / Kaydedildi / **Kaydedilemedi + Tekrar Dene**.
- Düzenlemeyi Bitir ve geri oku: bekleyen yazmayı bekler (D4a yolu), sonra tutuşu bırakır.
- Tarayıcının yerli "değişiklikler kaydedilmemiş olabilir" uyarısı **yalnız** yazma yoldayken ya da başarısızken çıkar (bugünkü `beforeunload` + `dirty`). Tarayıcı penceresi özelleştirilemez; amaç onu nadir kılmak.
- Tutuş düşerse salt okunur (D4a); bekleyen yazma varsa `holdLostText` söyler, Devam Et D4a'daki gibi yeniden dener.

## 4. Geri al otomatik kayıtla
- Geri al / ileri al, odanın anlık görüntüsünü taslağa uygular; kuyruk farkı sıradan bir düzenleme gibi yazar. Ayrı bir yol yok.
- **Silmeyi geri al:** silinmiş pencere (ve altındaki parçalar, ürün katmanları, ekler, notlar: ne silindiyse) `deleted = false` ile geri yazılır. `orderChangeRows` bunu üretiyor mu jest ile sabitlenir: "pencere sil → yazıldı → geri al" farkı, silinen her satır için `deleted: false` (ve aynı kimlik) içerir; yeni kimlikle kopya üretmez.
- Kuyruk `failed` iken geri al çalışır, taslağa girer; Tekrar Dene sonuncuyu yazar (D4a kuralı).
- Salt okunurda geri al yok.

## 5. D7'den kalan iki kusur
1. Silmeyi geri alınca seçim **geri gelen pencereye** döner (anlık görüntüdeki `selectedWindowId`); bugün Pencere 1'e gidiyor.
2. Bir değer girip Tab'dan sonra oda kartına ilk tıklama bir kez yok sayıldı (PM, canlı). Sorudan kaynaklandıysa soru kalkınca biter; dev mock'ta dener, sürüyorsa nedeni bulup düzeltir, raporda yazar.

## 6. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` (tablet testleri değişmeden geçer, PDF anlık görüntüleri aynı). Panel `npm run build` + `npm run lint`.
2. Jest: §4 silmeyi geri al farkı; oda geçmişi oda değişiminde korunur; geri al otomatik yazmayı tetikler (kuyruk testi); seçim geri gelir.
3. Mock modda elle: değer değiştir → Kaydedildi; Ctrl+Z → değer döner, Kaydedildi; pencere sil → Ctrl+Z → pencere ve ürünleri geri; Salon → Oda 1 → Salon, geri al hâlâ etkin; oda geçişinde soru yok.

## 7. Alt görevler (ayrı commit)
- **D7e1** shared: ölü kodu sil, §4 testleri, seçim düzeltmesi (shared tarafıysa).
- **D7e2** panel: Kaydet modelini kaldır, otomatik kayıt + oda başına geri al, §5.

## 8. PM doğrulaması
1. Canlı panel (D2 Test), DB okumasıyla: değişiklik birkaç saniyede DB'de; pencere sil → DB'de `deleted = true` → Ctrl+Z → DB'de pencere ve çocukları `deleted = false`, aynı kimlikler.
2. Aynı geri alınmış pencere tablette senkrondan sonra görünür (emülatör, release APK; tablet kodu değişmediği için bu senkron uyumu provası).
3. Oda geçişinde soru yok; Düzenlemeyi Bitir yazmayı bekler; karanlık tema bozulmadı.
4. Sonra push.
