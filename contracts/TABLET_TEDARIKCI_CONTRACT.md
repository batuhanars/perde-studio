# Tablette Tedarikçiler (TT1)

Kaynak: perdeci isteği, sahibi onayı (2026-12-30). 1.0.43 ile. Yalnız tablet (`mobile/`); telefonda ekran yok.

## 0. Karar
Sol menüde tek satır: **Tedarikçiler** (Katalog'un altında). Ayrı marka yönetimi ekranı yok; marka bağı tedarikçi formunda kurulur. Veri takvim gibi doğrudan sunucuda durur: **yerel şema, senkron eşlemesi, sürüm kapısı ve yedek değişmez, yeni migration yok.**

## 1. Veri
- Uzak uçlar `mobile/src/remote/` altında. Okuma: `suppliers` ve `brands(id, supplier_id)`, silinmemişler (RLS yeterli). Yazma: `sync_push`, yük `shared/sync/supplierWrite.ts`ten; kural `shared/domain/supplier.ts`ten. Aynı kural ikinci kez yazılmaz.
- Depo `calendarStore` kalıbında: son okunan liste cihazda durur, internetsiz görünür; çevrimdışı yazılmaz, kuyruk yok. Çıkış Yap ve hesap değişimi siler, yoldaki yanıt geri yazamaz.
- Marka bağı yalnız `{ id, supplier_id }` gider, markanın diğer alanları ezilmez. Buluta gitmemiş marka varsa önce senkron beklenir (`syncWithTimeout`), gitmezse kayıt durur ve söylenir. Tedarikçi ile marka bağları tek yükte gider: yarım kayıt kalmaz.
- Kayıttan sonra senkron tetiklenir: sunucunun aynaladığı marka bilgisi (Sipariş Föyü) tablete iner.
- `sync_push`in satır reddi başarı sayılmaz. İstemci kimliği (`client_id`) mevcut düzenle aynı.

## 2. Ekran
- Liste: firma adı, yetkili, telefon, bağlı markalar; satırda arama düğmesi (telefon varsa). Üstte arama kutusu (`foldTurkish`; ad, yetkili, telefon, marka) ve **Yeni Tedarikçi**. Ada göre Türkçe sıra.
- Arşivdekiler ayrı, kapalı bir bölümde. Boş, yükleniyor, internet yok (listesiz ve listeli) hâlleri çizilir.
- Form (mevcut `FormModal` kalıbı, kaydırmalı, klavye alanı kapatmaz): Firma adı *, Yetkili, Telefon, E-posta, Adres, Vergi dairesi, Vergi / T.C. kimlik no, Not. Altında **"Bu tedarikçiden aldığınız markalar"**: markalar çip olarak, çoklu seçim, aranabilir. Başka tedarikçiye bağlı marka seçilirse adı yazılır: "Şu an: X. Kaydedince buraya geçer."
- Aynı adlı kayıtta uyarı (engel değil), sözler panelle aynı. İnternet yoksa form açılır ama Kaydet pasif, nedeni yazar; girilen kaybolmaz.
- Düzenlemede Arşivle / Arşivden Çıkar; markası olmayan silinebilir (onay sorulur). Panelin kuralıyla aynı.
- Vergi bilgisi hiçbir belgeye basılmaz.
- Yazma yetkisi panelle aynı; salt okunur hesapta görür, yazamaz.
- İşlem mesajları (IM1): tedarikçi eklendi / kaydedildi / arşivlendi / arşivden çıkarıldı / silindi, `tr.json` ile aynı söz.
- 1280x800 ve 1024x600 dp'de taşma yok; sabit piksel yerleşim yok.

## 3. Bitti sayılması
Depo, yazma yükü, form kuralları ve ekran testli (çevrimdışı, ret, yarım kayıt, çıkışta silme, salt okunur, başka tedarikçiden geçen marka). mobile tsc + jest 3 parça (en çok 2 işçi). shared değişirse panel build + lint. `shared/domain/supplier.ts` ve `supplierWrite.ts` başındaki "yalnız panel" açıklamaları güncellenir. Emülatör denemesi PM'de. Push yok, canlı yok, `db reset` yok, sürüm numarasına ve Android derleme dosyalarına dokunulmaz.
