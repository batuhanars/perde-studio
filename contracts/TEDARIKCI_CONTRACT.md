# Tedarikçiler (TD)

**Durum:** DEVREDİLDİ 2026-12-29 (perdeci isteği, sahibi onayı). MT bittikten sonra başlar.
**Amaç:** perdeci tedarikçisini firma ve vergi bilgisiyle bir kez kaydeder; birden çok marka aynı tedarikçiye bağlanır.
**Sınır:** yalnız ekleme; yönetim yalnız panelde. Tablet şeması ve sürüm kapısı değişmez.

## 1. Sunucu
- `suppliers`: firma, ad (zorunlu), yetkili, telefon, e-posta, adres, vergi dairesi, vergi numarası, not, arşiv tarihi. RLS markalarla aynı kalıp.
- `brands.supplier_id` (null olabilir, aynı firmanın kaydı). Vergi numarası 10 (VKN) ya da 11 (TCKN) rakam; boş olabilir. `nationalId.ts` incelenir, TCKN denetimi oradan.
- Bağlı markanın mevcut `supplier_name`, `phone`, `email`, `address` alanlarını sunucu tedarikçiden aynalar: tabletteki Sipariş Föyü değişmeden doğru bilgiyi basar.
- **Taşıma:** tedarikçi alanı dolu markadan kayıt türer (ad = `supplier_name`, boşsa marka adı). Aynı katlanmış `supplier_name`li markalar, dolu alanları çelişmiyorsa tek tedarikçide birleşir; çelişiyorsa ayrı kalır. Veri silinmez.
- Hesap silme, dışa aktarma ve gece yedeği yeni tabloyu kapsar.

## 2. Panel
- Markalar sayfasında iki sekme: Markalar · Tedarikçiler. Liste: ad, telefon, vergi no, marka sayısı; arama (`foldTurkish`), Yeni Tedarikçi, düzenle, arşivle. Markası olan silinmez, arşivlenir.
- Marka formunda tedarikçi alanlarının yerine tedarikçi seçimi + "Yeni Tedarikçi". Marka birleştirmede tedarikçi çakışırsa kalan marka kazanır.
- Vergi bilgisi Sipariş Föyü'nde BASILMAZ. Her işlem bildirim gösterir. Salt okunur hesapta görür, yazamaz.

## 3. Test ve kabul
pgTAP (RLS, aynalama, taşıma, başka firmanın kaydına bağlama reddi), birim testler, vue-tsc + build + lint, 360/768/1280 açık + koyu. PM: canlı sayılar, **sahibinin onayıyla** kurulum, tabletten Sipariş Föyü.
