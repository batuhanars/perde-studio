# Teslim Revize W: Belge Önizleme + Tül Rengi — Contract

**Tarih:** 2026-11-04 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize V. **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim W1: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez** (`react-native-pdf` + `react-native-blob-util` PM tarafından eklendi). Satır sonlarını koru. Arayüz metni tam Türkçe. Piksel sabitli yerleşim yok.

Kaynak: sahibi, 2026-11-04: "tül satırının rengi sarı, bu rengi eksik ölçü rengi olarak kullanıyoruz"; "teklif, föy bilgilerini ancak yazdırdan görüyoruz, orada da zoom yok".

## 1. Kararlar — KİLİTLİ

### W1 · Tül rengi
1. Kehribar yalnız eksik ölçünün rengidir. Tül rozeti gül tonuna geçer: zemin `#FAEEF2`, yazı `#9A3A5E`.
2. İki yerde değişir: `tailwind.config.js` `tul` token'ı ve `src/documents/documentColors.ts` `badge.tul`. Sınıf adları (`bg-tul-bg`, `text-tul-fg`) aynı kalır. Özet, ölçü paneli, PDF aynı rengi alır.
3. Başka ürün rengi değişmez. Eksik ölçü rengine dokunulmaz.

### W2 · Önizleme
1. **Teklif ve föy:** `DocumentButtons` menüsü sırayla **Önizle · Paylaş · Yazdır**.
2. **Sözleşme:** iki imza da tamamken dışa aktarma düğmelerinin yanında **Önizle** (mevcut `isContractComplete` koşulu, mevcut panel deseni).
3. Önizle, Paylaş ve Yazdır'ın kullandığı **aynı PDF'i** gösterir (`makePdf`). Ayrı HTML görünümü yazılmaz, ekranda görülen basılanla aynıdır.
4. `exportDocument.ts`'e yan etkisi yalnız PDF üretmek olan iki işlev eklenir, dönüş değeri dosya `uri`'si: `previewOrderDocument(doc)` ve `previewContractDocument(contract, customerName, sequence)`. Dosya adları bugünküyle aynı.
5. Yeni ortak bileşen `src/components/shared/DocumentPreviewModal.tsx`: tam ekran `Modal`, `react-native-pdf` ile. Props: `uri`, `title`, `onShare`, `onPrint`, `onClose`.
   - Üst şerit: **Kapat**, başlık (Müşteri Teklifi / İmalat Föyü / Satış Sözleşmesi), **Paylaş**, **Yazdır**. Android geri tuşu kapatır (`onRequestClose`).
   - Sayfalar dikey kaydırılır, `enablePaging` yok. İki parmakla yakınlaştırma: `minScale` 1, `maxScale` 4; `fitPolicy` 0 (genişliğe sığdır). Çift dokunuş kütüphanenin varsayılanı.
   - `source={{ uri, cache: false }}`. Yan yana açılan iki belge birbirinin görüntüsünü göstermemeli.
   - Yüklenirken ortada `ActivityIndicator` (kütüphanenin `renderActivityIndicator` prop'u). Yükleme hatası: "Belge açılamadı" metni, Kapat çalışır durumda.
   - Üst şerit dokunma hedefleri `TOUCH.buttonMin`.
6. Önizleme hazırlanırken mevcut davranış geçerli: `useExportRunner` ile tek iş, basılan düğmede "Hazırlanıyor…". Firma adı kontrolü aynen.
7. Önizlemeden Paylaş/Yazdır, mevcut `shareOrderDocument`/`printOrderDocument` (sözleşmede `shareContractDocument`/`printContractDocument`) ile çalışır, `useExportRunner` üzerinden. Paylaş/Yazdır sırasında önizleme açık kalır. Çift basış ikinci iş başlatmaz.
8. Kilit koşulu değişmez: belge düğmeleri bugün nerede görünüyorsa orada.
9. `react-native-pdf`'i yalnız `DocumentPreviewModal.tsx` import eder.

## 2. Yapılmayacaklar
- Önizlemede düzenleme, sayfa numarası göstergesi, küçük resim yok.
- Belge içeriği, belge HTML'i, dosya adı değişmez.
- Başka ekran, renk ya da metin düzenlemesi yok. Görülen başka sorun §4'e yazılır.

## 3. Testler
- `react-native-pdf` jest'te native olduğundan gerekiyorsa o testte mock'lanır, global ayara dokunulmaz.
- Varsa `documentColors` testi güncellenir; renk değeri için yeni test yazılmaz.
- Önizleme işlevleri mevcut `exportDocument` test deseni varsa onunla sınanır: PDF üretilir, paylaşım açılmaz.

## 4. Dev notları
- W1 (`1befbc8`): `tul` rozeti `#FAEEF2` / `#9A3A5E`, yalnız `tailwind.config.js` + `documentColors.ts`.
- W2: `previewOrderDocument` / `previewContractDocument` (`exportDocument.ts`), yeni `DocumentPreviewModal.tsx` (react-native-pdf yalnız orada), `DocumentButtons` menüsü Önizle · Paylaş · Yazdır (ikon `visibility`), `ContractPanel` üç düğme (`ContractExportAction` içine `preview` eklendi; dar panelde satır sarar), `ContractScreen` önizleme durumu. Önizleme Paylaş/Yazdır sırasında açık kalır, hepsi `useExportRunner` üzerinden.
- tsc temiz, jest 112 suite / 1812 test geçti. Yeni test yazılmadı (PDF modülü native, mevcut exportDocument testi yok).
- Kapsam dışı: yok. Cihazda doğrulanmadı (§5 PM işi).

## 5. PM doğrulaması (emülatör, release APK)
1. Özette tül rozeti gül, eksik ölçü kehribar; ölçü panelinde ve PDF'te tül aynı renk.
2. Teklif → Önizle: PDF açılıyor, sayfalar kayıyor, iki parmak yakınlaştırma çalışıyor.
3. Föy önizleme: teklifin görüntüsü kalmıyor, föy geliyor.
4. Önizlemeden Paylaş ve Yazdır sistem penceresini açıyor, dosya adı doğru; geri dönünce önizleme duruyor.
5. İmzalı sözleşmede Önizle; imzasızda yok.
6. Geri tuşu önizlemeyi kapatıyor, uygulama çıkmıyor.

## 6. PM sonucu (2026-11-04, emülatör, release APK, kod 7 / 1.0.6)
Görüldü: özette tül gül, eksik ölçü kehribar; teklif, föy, imzalı sözleşme önizlemesi doğru belgeyi gösteriyor; kaydırma; çift dokunuşla yakınlaştırma, yazı net; önizlemeden Paylaş ve Yazdır sistem penceresini açıyor, dönünce önizleme duruyor; imzasız sözleşmede Önizle yok; geri tuşu önizlemeyi kapatıyor.
Görülmedi: iki parmak hareketi (emülatörde adb ile çoklu dokunuş üretilemedi, `sendevent` izni yok; kütüphanenin aynı yakınlaştırma yolu çift dokunuşla çalıştı). Ölçü panelinde ve PDF'te tül rengi ayrıca bakılmadı, aynı token. Paylaş/Yazdır penceresinde dosya adı bu turda okunmadı, kod değişmedi.
Test verisi: Ornek Musteri #8 kilitli ve test imzalı.
