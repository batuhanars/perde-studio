# Katalog Tablosu Yüksekliği — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** sahibi isteği (2026-10-12): "Kumaş kataloğu ekranında tablo aşağı doğru uzanıyor, boş hissi veriyor; 2 veri var, aşağısı boş görünüyor." Sahibi "şimdi yap" dedi.

Tek tur (K). Kapsam yalnız aşağıdaki madde.

## 1. Karar: KİLİTLİ

**K1. Kumaş tablosunun kartı içerik kadar uzar, ekranı doldurunca içinde kayar.**
- Bugün: `src/screens/catalog/FabricTable.tsx` dış kartı `flex-1`; tasarım (`design/dc/Perde Cikti Ekranlari.dc.html` satır ~337, `flex:1`) 12 satırlık örnekle çizildiği için doluydu. Az kayıtla kartın altı boş beyaz kalıyor.
- Yeni: kart yüksekliği = başlık satırı + satırlar. Az kayıtta kart son satırın altında biter, altı ekranın zemini (`bg-surface`) görünür. Satırlar sığmazsa kart bugünkü gibi ekranın altına kadar (alt boşluk `mb-5` korunur) uzar, başlık satırı sabit, satırlar kartın içinde kayar.
- Örnek davranış uygulamada var: müşteri detayındaki Siparişler tablosu (`OrderTable`) içerik kadar uzar. Kart görünümü (kenar, köşe, başlık satırı, satır stili, sütunlar) **değişmez**; yalnız yükseklik davranışı.
- Uygulama önerisi (dev uyarlayabilir, davranış bu): dış kartta `flex-1` yerine büyümeyen ama küçülebilen kart (`flexShrink: 1`, `flexGrow` yok), içteki `ScrollView` `flexGrow: 0`. Çağıran (`CatalogScreen.tsx`) tablonun etrafında kalan yüksekliği veren `flex-1` sarmalayıcıyı korur. Piksel sabiti yok (Kural 7).
- Boş durum ("Henüz kumaş eklenmedi.", arama sonucu yok) değişmez.

## 2. Tur K
- `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor (şu an 771). Saf mantık değişmiyorsa yeni test şart değil; varsa yazılır.
- Emülatör (Perde_Tablet, release APK; dev deneyebilirse): 4 kumaşlı katalogda kart son satırda biter; arama ile 1 sonuca inince kart küçülür; marka çipiyle süzünce aynı. Çok satır testi: dev emülatörde ~15 kumaş eklemek zorunda değil; PM bakar.
- **Dev push etmez, tablete dokunmaz.**

## 3. PM cihaz doğrulaması (SM-X210)
Kaldırmadan kurulum, katalogda 3 kumaş → kart içerik kadar. Geçerse push, contract arşive.

## 4. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### K notları (dev, 2026-10-12)
- `FabricTable.tsx`: dış kart `flex-1` yerine `shrink` (flexShrink: 1, büyümez); içteki `ScrollView` `style={{ flexGrow: 0 }}`. Başka değişiklik yok.
- `CatalogScreen.tsx` değişmedi: tablo zaten `flex-1` ekran kolonunun doğrudan çocuğu, ayrı bir `flex-1` sarmalayıcı yok; kart kalan yüksekliğe kadar küçülebiliyor, sarmalayıcı gerekmedi.
- Emülatör (release APK): 4 kumaş, kart son satırda bitiyor; marka çipiyle 1 sonuca inince kart küçülüyor. Çok satır (kayma) emülatörde denenmedi, PM bakar.

### Sonuç (PM, 2026-10-12, `4c38379`)
tsc temiz, jest 771/771. Emülatör: 16 kumaşla kart ekranın altında (mb-5) durdu, satırlar içinde kaydı, başlık satırı sabit, son satıra ulaşıldı. SM-X210 (kaldırmadan kurulum, veri yerinde): 3 kumaşta kart son satırda bitiyor, altı zemin. Geçti; push, arşiv.
