# Teslim Revize BE — Müşteri durumu + İptal — 2026-12-22

**Durum:** BİTTİ 2026-12-22 (PM doğrulama: emülatör release APK + panel + bulut; push).
**Kaynak:** perdeci revizeleri 12-22 madde 1 (hafıza notu `perdeci-revizeleri-2026-12-22`). Kararlar: müşteri kartında son siparişin rozeti + "+N açık"; liste üstünde durum çipleri; yeni durum **İptal** (müşteri vazgeçti): iptal siparişte hiçbir işlem yok, fiyata/rapora girmez, geri alınabilir. "İşi bitti" = mevcut Tamamlandı, yeni hal yok.

Dev push etmez, migration'ı uzağa uygulamaz (PM uygular), emülatöre/Gradle'a dokunmaz, paket eklemez, satır sonlarını korur. Contract dışı ihtiyaçta durur, PM'e döner.

## 1. Veri (yalnız ekleme)
1. **Bulut:** yeni migration, `orders.cancelled_at timestamptz null`. `orders.status` ve kontrol kısıtı DEĞİŞMEZ ("iptal" değeri eklenmez: Play'deki eski tablet bilinmeyen durumu bozar, yeni sütunu yok sayar). Sürüm kapısı (`app.min_client_schema()`) YÜKSELMEZ.
2. `sync_push`: siparişe `cancelled_at` dolu yazıldığında o siparişin düzenleme tutuşu düşer (kilitteki D1 §1c satırının yanına, aynı desen). `create or replace` ile, gövde son sürümün (`20261223000000_brands.sql`) birebir kopyası + bu ek. Başka sunucu kuralı YOK (iptal siparişe yazmayı sunucu reddetmez; sahibi kararı, §6).
3. **Tablet:** SQLite migration (sıradaki sürüm), `orders.cancelled_at` (null). Eşleme + yedek (eski yedek `null` ile açılır). BB2 `cursorSchema` mekanizması sürüm yükselince tam çekişi zaten yapar; doğrula.
4. **Alan modeli:** `Order.cancelledAt: string | null`. `isOrderCancelled(order)`.

## 2. Durum ve rozet (`shared/domain/order.ts`, testli)
1. `orderBadge` önceliği: **İptal** → Tamamlandı → Eksik ölçü var → Ölçü alınıyor → Taslak. Yeni ton `cancelled` (nötr gri/kırmızımsı değil; mevcut ton paletinde ayırt edilir bir renk, tasarım sabitlerinden; göz kararı yeni renk uydurma, en yakın mevcut "pasif" tonu kullan ve raporda yaz).
2. **Açık sipariş** = kilitli değil VE iptal değil. `isOrderOpen(order)`.
3. İptal sipariş **tamamen salt okunur**: ölçü, ürün, fiyat, iskonto, kapora, ödemeler, aksesuar, not, teslim tarihi, sözleşme/imza, ürün durumu, PDF/belge düğmeleri pasif. Mevcut kilit/salt okunur yolu (store koruması, `writeGate`/`guardWrites` ne ise) iptali de kapsar; ekranlarda kilitli sipariş şeridinin yerine "Sipariş iptal edildi · GG.AA.YYYY" şeridi.
4. **Kilitli sipariş de iptal edilebilir.** İptal kilidi silmez. İptal geri alınınca: kilitliyse "Tamamlandı"ya döner (sözleşme, imza yerinde); kilitli değilse `status = 'measuring'` ("Ölçü alınıyor"; eksik ölçü varsa rozet zaten "Eksik ölçü var" der).
5. Sipariş numarası korunur, geri verilmez.

## 3. İptal / geri alma eylemi (tablet + panel)
1. Yeri: Sipariş Özeti (tablet) ve panelde sipariş ayrıntısı, mevcut sipariş eylemleri menüsü/alanı desenine uy. Metinler: "Siparişi İptal Et", "İptali Geri Al".
2. İptal onayı: "Sipariş #N iptal edilsin mi? İptal edilen sipariş düzenlenemez, fiyat ve raporlara girmez. İstediğiniz zaman geri alabilirsiniz." Düğmeler "İptal Et" / "Vazgeç". Geri alma da onay ister.
3. Panelde yalnız yönetici (mevcut panel yazma kuralı); düzenleme tutuşu kuralları mevcut desen (iptal bir sipariş yazımıdır; tutuş gerektiren yazım yolu neyse o).
4. Silme/arşiv ile ilişki: iptal ≠ arşiv ≠ silme. İptal sipariş arşivlenebilir/silinebilir mi: mevcut kurallar aynen (bu tur değiştirmez).

## 4. Para
- İptal siparişin tutarı hiçbir **toplama** girmez (bugün siparişler arası toplam/ciro gösteren bir yer varsa — müşteri ayrıntısı, panel ana sayfa vb. — koddan bul, iptali dışla, raporda listele). Rapor turu (madde 5) bu kuralı kullanacak: `shared/`de tek yerde (`isOrderOpen`/`isOrderCancelled`).
- Kapora ve ödemeler kayıtta **görünür kalır** (salt okunur). İade takibi yok, uydurma kural yok.

## 5. Müşteri listesi (tablet `CustomersScreen` + panel `CustomersView`)
1. **Kart:** "N sipariş" yazısı kalkar. Yerine **son siparişin rozeti** (son = en yeni oluşturulan; arşivlenmiş/silinmiş siparişler sayılmaz — mevcut listenin hangi siparişleri gösterdiği kuralına uy). Müşterinin son sipariş dışında **açık** siparişi varsa yanına "+N açık" (N = son sipariş hariç açık sipariş sayısı). Siparişi yoksa rozet yok (bugünkü boş hâl neyse).
2. **Durum çipleri** (mevcut "Tümü / Bu ay / Tarih" ile birlikte çalışır; ikisi de seçiliyse kesişim): **Tümü · Açık · Tamamlandı · İptal**.
   - Açık: en az bir açık siparişi olan müşteri.
   - Tamamlandı: son siparişi Tamamlandı olan.
   - İptal: son siparişi İptal olan.
   - Taslak / Ölçü alınıyor / Eksik ölçü var ayrı çip DEĞİL.
3. Hesap `shared/` saf fonksiyon (tablet + panel aynı), testli: son sipariş seçimi, "+N açık", çip süzmesi, kesişim.
4. Arama sonuçları satırlarında (sipariş satırı) rozet zaten var; İptal rozeti orada da görünür.

## 6. Eski istemci (bilinen, kabul edilmiş risk)
Panel tabletten önce güncellenir. Perdeci tableti güncelleyene kadar panelde iptal edilen sipariş eski tablette normal görünür ve düzenlenebilir. Sunucu reddi YOK (sahibi kararı: eski tabletlerde ret uyarısı istenmiyor). Yeni sürüme geçen tablet `cursorSchema` ile tam çekiş yapıp iptali alır.

## Testler
- `order.ts`: rozet önceliği (iptal + kilitli → İptal; geri alınınca Tamamlandı), `isOrderOpen`, iptal geri alma durumu (kilitli/kilitsiz).
- Müşteri listesi saf fonksiyonları (§5.3).
- Tablet: migration (önceki → yeni, veri korunur, `cancelled_at` null), eşleme gidiş/dönüş, yedek (eski yedek), store koruması (iptal siparişe yazım reddedilir, kilitli koruma testi deseniyle), iptal/geri al eylemleri.
- Panel: build + lint (panelde test koşucusu yok; yazma mantığı `shared/`de, jest'te).
- SQL: proje deseninde (BB'deki gibi pgTAP dosyası) `cancelled_at` + tutuş düşmesi.
- Mevcut testler yeşil.

## Kabul (PM)
1. PM: canlıda geri alınan deneme → taze yedek → migration uzağa.
2. Tablet release APK (test firması): siparişi iptal et → rozet İptal, şerit, bütün düzenleme/belge pasif, force-stop → aç → aynı; uzakta `cancelled_at` dolu. İptali geri al → Ölçü alınıyor (kilitsiz) / Tamamlandı (kilitli sipariş).
3. Kilitli siparişi iptal → İptal; geri al → Tamamlandı, sözleşme/imza yerinde.
4. Müşteri kartı: son sipariş rozeti + "+N açık"; çipler Tümü/Açık/Tamamlandı/İptal + Bu ay kesişimi.
5. Panel: iptal/geri al, liste kartları ve çipler; panelde iptal → tablete iner.
6. Bu turdan önceki APK (BD sürümü) senkron hatasız; güncellemeden sonra iptal tablete iner (DB dökümü).

## Rapor
Commit hash(ler)i, migration dosya adı, yerel şema sürümü (önce → sonra), toplam/ciro gösteren yerler ve iptal dışlaması (dosya:satır), seçilen rozet tonu, değişen dosyalar, test sayısı (önce → sonra), contract dışı gözlemler.
Commit: `Teslim BE: ...`. Commit öncesi `mobile/`: `npx tsc --noEmit` + `npx jest`; `panel/`: `npm run build` + `npm run lint` temiz.

## BE2 — PM doğrulama bulguları (2026-12-22)

Migration uzakta (20261224000000_order_cancel). Eski APK senkronu temiz; tablette iptal → buluta indi, rozet/çip/şerit/ölçü salt okunur tamam. Düzeltilecekler:

1. **Panel: iptal siparişte "Düzenle" (teslim tarihi + not) açılıyor ve YAZIYOR.** Kanıt: iptal #8'e panelden teslim tarihi 30.12.2026 kaydedildi, bulutta duruyor. İptalde düğme pasif (ölçüdeki gibi açıklama: "İptal edilen sipariş düzenlenemez; önce iptali geri alın."), tutuş ALINMAZ. Tek tek düğme yamamak yetmez: **panelin bütün sipariş yazmaları tek kapıdan** (`useOrderEdit` ya da ortak koruma) iptal siparişi reddetsin (teslim, not, iskonto, kapora/ödeme, ürün durumu, ölçü, kilit). Raporda hangi yazma yollarını kapıya bağladığını dosya:satır listele.
2. **Panel: yanlış açıklama.** Kilitsiz-iptal siparişte form altında "Tamamlanmış siparişin notu değiştirilemez; önce düzenlemeye açın." yazıyor. İptalde iptal metni, kilitte kilit metni.
3. **Tablet Sipariş Özeti: iptalde ürün durumu menüleri ve "Tümünü Sipariş Verildi Yap" etkin görünüyor**; onay penceresi açılıyor, Uygula hiçbir şey yapmıyor (store reddediyor, veri güvende ama ekran yanıltıyor). İptalde ikisi de gizli ya da pasif; durum metni salt okunur gösterilir. Panel Özet sekmesinde aynısı varsa aynı kural.
4. Test: panel tarafı kapının saf mantığı shared'de ise jest testi; tablette ürün durumu yazımının iptalde reddi testli.
