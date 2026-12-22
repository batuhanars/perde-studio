# Teslim Revize BH3 — Panel belgeleri: A4 önizleme + Gönder — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: panel yerel vite + canlı veri; A4 595×842 + PAGE_MARGIN, uzun belge uzar; wa.me tedarikçi/müşteri/numarasız doğru; föyde Gönder sonrası soru; mailto birim testle; push).
**Kapsam:** yalnız panel (`panel/`). Tablet ve `shared/` belge HTML'i DEĞİŞMEZ (basılan PDF'te `@page { margin: PAGE_MARGIN }` zaten var; sorun panelin önizleme çerçevesi). Bulut şeması değişmez. **Yeni paket yok.**
Kapsam DIŞI: tarayıcıda gerçek PDF dosyası üretip indirme / paylaş penceresi (paket ister, ayrı karar).

## 1. A4 önizleme (bütün panel belgeleri: teklif, imalat föyü, sözleşme, sipariş föyü)
- Önizleme bir **A4 kâğıt** gibi görünür: beyaz sayfa, genişlik 595 (mevcut `DOCUMENT_WIDTH_PX`), içerik sayfa kenarından `PAGE_MARGIN` kadar içeride (değeri `shared/documents/renderDocumentHtml.ts`'den al, kopyalama), sayfa en az A4 oranı yüksekliğinde (595 × 842 → `min-height` 842; içerik uzunsa uzar ya da A4 sayfalara bölünmüş görünür — hangisi basit ve güvenilirse, raporda yaz). Kısa sipariş föyü de tam sayfa boyunda durur, içerik üstte.
- Boşluk **yalnız önizlemede** verilir; basılan çıktıda kenar boşluğu iki kat olmamalı (çerçevenin iç boşluğu print'e taşınmaz ya da `@media print`te sıfırlanır). Kabul: yazdırma önizlemesinde (PM görmeyecek) çift boşluk riski kodla engellenmiş olmalı; nasıl engellendiğini raporla.
- Öteki belge sayfalarıyla sipariş föyü sayfası aynı sayfa bileşenini/stilini kullanır (kopya yok).

## 2. Düğmeler: Yazdır · Gönder
- Her belge sayfasının üstünde **Yazdır** (mevcut, "PDF olarak kaydet" de buradan) ve **Gönder** (menü):
  - **WhatsApp:** `https://wa.me/<numara>?text=<metin>` yeni sekmede. Numara: sipariş föyünde markanın tedarikçi telefonu; teklif/sözleşmede müşteri telefonu; imalat föyünde numara yok (`https://wa.me/?text=` → WhatsApp kişi seçtirir). Türkiye numarası normalize: rakam dışı atılır, başta `0` → `90`, zaten `90` ile başlıyorsa aynen; geçersizse numarasız açılır. Saf yardımcı + testi (panelde test koşucusu yoksa `shared/`a koy ve jest testi yaz).
  - **E-posta:** `mailto:<adres>?subject=<konu>&body=<metin>`. Adres yalnız sipariş föyünde (tedarikçi e-postası varsa); öbürlerinde boş adres. Konu = belge başlığı + "#N" (örn. "Sipariş Föyü #8"); metin alıcıya gider, kısa ve sabit: "Merhaba, <belge başlığı> (#N) ektedir." + alt satırda firma adı (varsa). WhatsApp metni aynı.
  - Menüde altta küçük ipucu: "PDF'i önce Yazdır → PDF olarak kaydet ile alın, açılan sohbete/e-postaya ekleyin."
- **Sipariş föyünde** Gönder'den sonra da "Föyü <Marka> firmasına gönderdiniz mi?" sorusu gelir (Yazdır'daki gibi; WhatsApp/e-posta sekmesi açıldıktan hemen sonra). Öteki belgelerde soru yok.
- Metinler `tr.json`'a.

## 3. Kontroller
- Panel build + lint temiz; `panel/src/auto-imports.d.ts` geri alınır. `shared/`a yardımcı eklenirse mobile tsc + jest.

Kurallar: push yok, migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BH3: panel belgeleri A4 onizleme ve Gonder`. Rapor: commit, dosyalar, A4/uzun belge çözümü, print'te çift boşluğun nasıl önlendiği, numara normalize kuralı, contract dışı gözlemler.

## Kabul (PM, panel yerel vite + canlı veri, D7g Test #8)
1. Dört belgede önizleme A4 kâğıdı gibi: kenar boşluğu var, sipariş föyü tam sayfa boyunda.
2. Uzun belge (imalat föyü) taşmadan/kesilmeden görünür.
3. Sipariş föyü D8 → Gönder → WhatsApp: `wa.me/902164445566?text=...` açılır; E-posta: tedarikçi e-postası varsa adres dolu, konu "Sipariş Föyü #8".
4. Teklif → WhatsApp müşteri numarasıyla; imalat föyü → numarasız.
5. Sipariş föyünde Gönder sonrası "Gönderdiniz mi?" → Evet → ordered.
