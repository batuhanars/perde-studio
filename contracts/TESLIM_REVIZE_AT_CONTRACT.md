# Teslim Revize AT: Sözleşmede Alınan Ödemeler — Contract

**Tarih:** 2026-11-14 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AR. **Migration yok. Paket yok.** Kod `mobile/` altında.

Tek alt görev, tek commit (`Teslim AT1: ...`). Commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: sahibi (2026-11-14): Sipariş Özeti'nde Genel Toplam 210.000, Kalan 55.000; sözleşmede Kalan 210.000 görünüyor, 55.000 görünmeli. Sahibi onayı: ödemeler sözleşmede **tek satır** (toplam).

## 0. Karar ve gerekçe — KİLİTLİ

Revize AR §0'daki "ödemeler sözleşmeye girmez" kararı **geri alınır**. AR'ın gerekçesi (sonraki ödeme imzalı metni anlamsızlaştırmasın) zaten anlık görüntüyle karşılanıyor: imzalı sözleşme ilk imzada dondurulur, sonraki ödemeyle değişmez. Ödemeleri hariç tutmak yalnız **imzadan önce** alınan ödemeleri gizliyordu.

- Sözleşmenin Kalan'ı = Sipariş Özeti'nin Kalan'ı (`orderMoney(order).remaining`), imza anındaki durum.
- **İmzalı sözleşmeler değişmez.** Saklı anlık görüntüden çizilir; eski görüntüye dokunulmaz, yeniden üretilmez, migration yok.
- İmzadan sonra girilen ödeme imzalı sözleşmeye yansımaz (bilinçli, doğru davranış); Sipariş Özeti ve canlı Teklif'e yansır.
- İmalat föyü: para satırı yok (değişmez).
- Fiyat motoru yok (kural 4): yalnız toplama ve çıkarma.

## 1. AT1 — Sözleşme para kutuları + ek teklif

1. `domain/contract.ts` → `buildContractDocument` `money`:
   - Ödeme yoksa (`order.payments.length === 0`): **Tutar · Kapora · Kalan**, bugünkü çıktı birebir (Kalan = Tutar − Kapora, `orderMoney` ile aynı sayı).
   - Ödeme varsa: **Tutar · Kapora · Alınan Ödeme · Kalan**. `Alınan Ödeme` değeri `formatMoney(money.paymentsTotal)`, ton `plain`. Kalan `formatMoney(money.remaining)`, ton `hero`.
   - Kalan her durumda `money.remaining`'den gelir; elle `grandTotal − deposit` hesabı kalkar. AR yorumu (satır 120) yeni kararla değiştirilir.
   - Etiket metni sabit olarak tek yerde (mevcut `MONEY_LABELS` deseni ya da contract.ts içinde sabit); başka yerde tekrar yazılmaz.
   - `ContractDocument.money` yorumu güncellenir ("Tutar · Kapora · [Alınan Ödeme ·] Kalan").
2. `buildContractSnapshot`: ek teklif artık ödemeleriyle çizilir (`payments: []` ezmesi kalkar). Sözleşme ve ekindeki teklif aynı Kalan'ı gösterir. AR yorumu (satır 143) güncellenir.
3. Görünüm: `renderContractHtml.ts` (`.c-money` flex, `flex: 1`) ve `ContractDocumentView.tsx` dört kutuyu sığdırmalı. Kod değişikliği gerekmiyorsa dokunma; dört kutuda değer taşıyor/kırılıyorsa yalnız gereken en küçük düzeltme (sabit piksel yok, kural 7). Raporda söyle.
4. Testler:
   - `orderPayments.test.ts` "sözleşme: ödemeler girmez" bloğu **yeni kurala göre yeniden yazılır**: ödemesiz → üç kutu, Kalan 38.000; 12.000 kapora + ödemeler → dört kutu `['Tutar', 'Kapora', 'Alınan Ödeme', 'Kalan']`, Alınan Ödeme = ödemeler toplamı, Kalan = `orderMoney(...).remaining`.
   - Sahibinin örneği: Genel Toplam 210.000, kapora yok, ödemeler toplamı 155.000 → Kalan 55.000.
   - Anlık görüntü: ödemeli siparişte `snapshot.quote` ödeme satırlarını içerir ve Kalan'ı sözleşmeyle aynı.
   - Anlık görüntü dondurulur: imzadan sonra ödeme eklenince saklı `snapshot.document.money` değişmez (mevcut desen varsa genişlet).
   - Eski (üç kutulu) saklı görüntü `parseContractSnapshot` + `renderContractHtml` ile bozulmadan çizilir.
   - `renderContractHtml.test.ts`'teki `['Tutar', 'Kapora', 'Kalan']` beklentisi ödemesiz senaryoda kalır; ödemeli bir senaryo eklenir (HTML'de "Alınan Ödeme" ve doğru Kalan).

## 2. Kabul (PM emülatörde, release APK, 1.0.15 üstüne yükseltme)
- Ödemesiz eski sipariş: sözleşme ekranı ve PDF birebir aynı (üç kutu).
- 210.000 toplam, ödemeler 155.000 → imzasız sözleşmede dört kutu, Kalan 55.000; ekteki teklifte de 55.000.
- Kapora + ödeme birlikte: Kalan = Tutar − Kapora − ödemeler.
- İmzala → ödeme ekle → imzalı sözleşme ve PDF değişmez; Sipariş Özeti'nde Kalan düşer.
- Daha önce imzalanmış (AT öncesi) sözleşme açılır, değişmeden çizilir.
- Dört kutu ekranda ve PDF'te taşmadan okunur.

## 3. Rapor
Commit hash, değişen dosyalar, test sayısı (önce → sonra), görünümde düzeltme gerekip gerekmediği, contract dışı gözlem.
