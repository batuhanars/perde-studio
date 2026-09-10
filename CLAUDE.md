# Perde App

Perde dükkanları için iPad saha ölçü + arşiv uygulaması. Ustanın kağıda yaptığı parametrik pencere çizimini tablete taşır.

## Tek doğru kaynak

Bütün isterler, kararlar ve gerekçeler burada:

```
%USERPROFILE%\dev\knowledge\projects\perde-app\perde-app-teknik-isterler.md
```

Vault'ta `disiplin` skill'i var (kod standartları). Session başında yükle.

**İşe başlamadan önce oku.** Bu dosya onun özeti değil, sadece sessizce ihlal edilmesi kolay olan kuralların hatırlatıcısı. Çelişki olursa isterler belgesi kazanır.

Yardımcı belgeler aynı klasörde: `perde-app-gorusme-2026-07-24-usta.md` (kağıt anatomisi, terim sözlüğü), `perde-app-tasarim-prompt-tablet.md` (özellikle "KODA GEÇERKEN TAŞINACAK NOTLAR").

## Şu an: Faz 0

Çizim prototipi. **Kalıcılık yok, giriş yok, DB yok, senkron yok, fiyat yok, PDF yok.** Veri RAM'de durur.

Kapsam isterler belgesi §2'de (F0-1 … F0-11). Listede olmayan hiçbir şey eklenmez.

Faz 0 bitince **kod yazmayı bırak.** Sıradaki adım kod değil, tabletle ustaya gidip kronometreli süre testi yapmak. O kapı geçilmeden Faz 1'e başlama.

## Sessizce ihlal edilen kurallar

1. **Boş ölçü `NULL`'dur, `0` değil.** Uygulama boş alana otomatik `?` basar. `not null default 0` yazma, "Sil" tuşu alanı boşaltır, sıfırlamaz.
2. **Ham `Number()` yok.** Türkçe ondalık ayracı virgül, `Number("5,60")` = `NaN`. Tek bir `parseNum(str)` yaz (virgül → nokta, boş → `null`), her yerde onu kullan, testini geç.
3. **Çizimden VERİ çıkar, resim değil.** Serbest vektör editörü değil, **parametrik pencere kurucusu**: şablon kütüphanesi + sayı girişi + otomatik ölçekli render. Usta elle çizmez.
4. **Fiyat motoru yok.** Fiyat = `miktar × birim fiyat`, elle giriş. Kumaş miktarını pileden türetme. Bilinmeyen kural varsa elle giriş bırak, **kural uydurma**.
5. **`supabase-js` sadece senkron modülünde** (Faz 2'de). Başka hiçbir dosyada import edilmez. Ekranlar yerel depoyla konuşur.
6. **Uygulamada ödeme yok.** Satın alma, fiyat, abonelik satın alma ekranı veya ödeme linki yazılmaz (App Store 3.1.3, gerekçe isterler §4b). Abonelik dolunca tek ekran: "Aboneliğiniz doldu, yöneticinizle görüşün".
7. **Piksel sabitli yerleşim yok.** Tasarım iPad ölçüsünde çizildi, hedef Android tablet. Ölçüler oran olarak alınır.
8. **Yeni tasarım turu açma.** Görsel referans `design/` altında. Sayısal kararlar isterler belgesinde ve tasarım notlarında yazılı, göz kararı değer çıkarma.

## Stack

React Native + Expo, TypeScript baştan sona, `@shopify/react-native-skia` (çizim), `expo-sqlite` (Faz 1), `expo-print` (Faz 1 PDF).

**Hedef: Android tablet, yatay.** (Karar 2026-09-09'da değişti; iOS sonra, aynı kod tabanından EAS ile.) Faz 0'da mağaza yok, geliştirme derlemesi cihaza doğrudan kurulur.

**🔴 Esnek yerleşim şart.** Tasarım 1366x1024 iPad yatayına göre çizildi ama hedef Android tablet; en boy oranı ve çözünürlük cihazdan cihaza değişir. Piksel sabitli yerleşim yazma. Üç parçalı düzen (sol oda listesi · orta tuval · sağ özellik paneli) dar ekranda bozulmamalı. Tasarımdaki ölçüleri oran olarak al, sabit değer olarak değil.

## İsimlendirme dili

- **Domain Türkçe, ASCII:** `musteri`, `siparis`, `oda`, `pencere`, `genislik_parcasi`, `urun_katmani`, `kumas`. Ürün ustanın kelime dağarcığı üzerine kurulu (tül, fon, stor, plise, korniş, toplama); İngilizceye çevirme.
- **Teknik kod İngilizce:** `parseNum`, `useOrderDraft`, `SyncQueue`.
- Türkçe karakter kullanma (`genislik`, `olcum`). Kullanıcıya görünen metinler tam Türkçe.
- Aynı kavram iki isimle dolaşmasın (`window` ve `pencere` bir arada olmaz).

## Depo

Private GitHub reposu açıldı ama **şimdilik boş kalacak.** Sahibi söyleyene kadar push yapma. Git init, Expo iskeleti kurulurken yapılabilir.

## Tasarım referansı

`design/` altındaki üç PDF (ustaya gönderilen Genel Bakış çıktıları):

- `perde-olcu-ekranlari.pdf` — çizim tuvali, 11 varyant
- `perde-siparis-ekranlari.pdf` — müşteri, sipariş akışı, hızlı ölçü, sipariş özeti, kilitli sipariş
- `perde-cikti-ekranlari.pdf` — teklif, imalat föyü, sözleşme, imza, kumaş kataloğu, ayarlar

Kaynak Claude Design projesi `iPad Oda Tasarımı` (id `0cfcd5e1-4fa0-48b5-a43a-62bfd41cb0ac`). `.dc.html` dosyaları dışa aktarılabilirse `design/` altına eklenecek; PDF görüntüyü verir, HTML değerleri (font, oran, boyut, renk) verir.

## Contract'lar ve görev takibi

Kod PM/Dev/Contract pattern'i ile yazılıyor (vault: `stack/claude-code/multi-session-pm-dev-contract.md`). PM (Opus) plan yapar ve contract yazar, kod yazmaz; dev session (Sonnet) contract'ı tek doğruluk kaynağı kabul eder.

- **`contracts/`** — faz/sprint contract'ları. Aktif olan: `contracts/FAZ0_CONTRACT.md`. Biten contract silinmez, `contracts/archive/` altına taşınır ("ne anlaşmıştık?" sorusunun cevabı orada durur).
- **`TASK.md`** — canlı ilerleme, kökte kalır. Dev kutu işaretler, **yeni madde açmaz** (o scope creep, PM'in işi).

Dev session contract dışına çıkma ihtiyacı duyarsa durur, PM'e döner. Mimari karar dev session'da verilmez.

## Çalışma sırası (Faz 0)

1. Expo + TypeScript + Skia iskeleti, iPad yatay hedefli. Simülatörde boş ekran çalışsın.
2. **Önce veri tipleri** (isterler §5 hiyerarşisi, `null` semantiği dahil), sonra ekran. Ekran state'i tiplerden türesin, tersi değil.
3. `parseNum` + toplam hesaplama + satır içi toplama ("180+5"), testleriyle.
4. Tuval: şablon pencere → genişlik parçaları → parça başına yükseklik → ölçekli render → `?` → ürün katmanı.
5. Dur. Süre testi.
