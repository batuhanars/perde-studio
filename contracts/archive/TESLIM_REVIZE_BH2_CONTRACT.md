# Teslim Revize BH2 — Sipariş Föyü panelde — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM: panel yerel vite + canlı veri kabul 1–5; tablet senkronu; push). Yazdır denemede print() sayfa içinden boşa çıkarılarak yapıldı.
**Kapsam:** yalnız panel (`panel/`). Tablet DEĞİŞMEZ. Föy modeli ve HTML zaten `shared/`da (BH): `supplierBrandGroups`, `buildSupplierSheet`, `renderSupplierSheetHtml`, `noProductWarning`, `isBrandGroupAllSent`, `brandGroupLabel`; durum geçişi `withLayersOrdered` (`shared/domain/orderMoney.ts`). Panel bunları **aynen** kullanır, föy içeriği/kuralı panelde yeniden yazılmaz. **Bulut şeması DEĞİŞMEZ.** Yeni paket yok.
Kapsam DIŞI (sahibi 12-22: "sonra bakarız"): "aynı ürün başka pencerede" sorusu, föyde çizim, ekler/aksesuar föye girmesi, mekanikte miktar gösterimi, tablette Evet sonrası önizlemenin kapanması.

## 1. Giriş
- Sipariş sayfası Özet sekmesindeki belge düğmelerine (`OrderDocumentButtons.vue`) **"Sipariş Geç"** eklenir. Görünme koşulu tabletle aynı: `documentsAvailable(order)` (kilitli + iptal değil); firma adı boşsa öteki belgeler gibi pasif.
- Basınca **marka seçim penceresi** (panelin mevcut dialog/sheet bileşeni): tabletteki gibi marka başına satır "D8 · 2 ürün (2 sipariş edilmedi)"; hepsi gönderilmiş marka soluk + "Hepsi gönderildi" (yine seçilebilir); üstte `noProductWarning` uyarısı. Metinler `shared/`daki yardımcılardan; panelde ayrı metin uydurma (gerekirse `tr.json`a aynı metin).

## 2. Önizleme sayfası
- Marka seçilince föy önizlemesi açılır. Tercih: mevcut belge sayfasının (`OrderDocumentView.vue`, iframe + Yazdır) deseni; föy için yeni rota (örn. `/orders/:id/supplier-sheet/:brandKey`) ya da aynı görünümün föy dalı — hangisi daha az kopya ise. Kırıntı (breadcrumb) öteki belgelerle aynı desende, başlık "Sipariş Föyü · <Marka>".
- Üstte anahtar **"Daha önce gönderilenler de olsun"** (tabletle aynı anlam). Gönderilecek satır yoksa Yazdır pasif + "Gönderilecek ürün yok".
- **Yazdır / PDF olarak kaydet**: mevcut `print()` deseni; önerilen dosya adı tabletle aynı (`siparis-foyu-<marka>-<no>`).

## 3. "Gönderdiniz mi?"
- Yazdır penceresi kapanınca (`afterprint` ya da `print()` döndükten sonra — tarayıcıda print eşzamanlı; hangisi güvenilirse) onay penceresi: **"Föyü <Marka> firmasına gönderdiniz mi?"** · "Evet, sipariş verildi" / "Hayır". Panel kaydedileni mi iptal edileni mi ayırt edemez; soru her seferinde sorulur (tabletle aynı, kabul edildi).
- Evet → `withLayersOrdered(order, föydeki satırların layer id'leri)`; yazım panelin mevcut tek tık yolu `useOrderEdit().quick(...)` (Özet'teki "Tümünü Sipariş Verildi Yap" ile aynı yol; tutuş/iptal kapısı/hata metni oradan gelir). Sonra önizleme **sipariş sayfasına (Özet) döner**.
- Hata (ör. başka cihaz düzenliyor) → mevcut hata gösterimi; durum değişmez.

## 4. Testler / kontroller
- Saf mantık `shared/`da zaten test edili; panelde yeni saf yardımcı yazılırsa testi (vitest varsa) ya da yazılmazsa raporda belirt.
- Panel `npm run build` + lint temiz; `panel/src/auto-imports.d.ts` geri alınır. mobile tsc + jest değişmeden geçer (shared'a dokunulursa).

Kurallar: push yok, uzak migration yok, emülatör/Gradle yok, paket yok, satır sonları korunur. Commit: `Teslim BH2: panelde Siparis Foyu`. Rapor: commit, değişen dosyalar, rota, print sonrası sorunun nasıl tetiklendiği, contract dışı gözlemler.

## Kabul (PM, panel yerel vite + canlı veri, test firması "Arslan Perde", D7g Test #8)
1. Kilitli siparişte Sipariş Geç → marka listesi tabletle aynı sayılar (AYTest hepsi gönderildi, D8 2, Panel BB2 1, TabletBB 1) + "3 satırın ürünü seçilmedi".
2. D8 föyü: tedarikçi sol üst (D8 Kumaş A.Ş., Bursa), firma sağ üst, Sipariş #8, müşteri adı ve fiyat yok; tabletteki föyle aynı satırlar.
3. Anahtar: AYTest'te kapalıyken "Gönderilecek ürün yok", açıkken iki stor.
4. Yazdır → kapat → "Gönderdiniz mi?" Evet → D8 satırları Sipariş verildi, Özet'e dönüş; tablet senkronunda da Sipariş verildi.
5. Hayır → durum değişmez. Kilitsiz / iptal siparişte düğme yok.
