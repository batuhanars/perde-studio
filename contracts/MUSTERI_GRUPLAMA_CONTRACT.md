# Müşteri listesinde gruplama (tablet + panel)

**Durum:** BİTTİ 2026-12-23; panel canlıda, tablet sonraki AAB ile.
**Karar:** perdeci müşteriyi durumlar arasında sürüklemek istedi. Durum işten türediği için sürükleme YOK; liste gruplanır.

## 1. Gruplar (bu sırayla, her müşteri tek grupta)
| Başlık | Kural |
|---|---|
| Devam eden | en az bir açık işi var (`openCount > 0`), son işi tamamlanmış/iptal olsa bile |
| Tamamlandı | açık işi yok, son işi tamamlanmış |
| İptal | açık işi yok, son işi iptal |
| Yeni müşteri | arşivlenmemiş işi yok |

- Tek saf fonksiyon `shared/domain/customerStatus.ts`te, mevcut `customerStatusSummaries` üstünde; tablet ve panel onu kullanır. Yeni kural ya da ikinci durum hesabı yazılmaz.
- Grup içi sıra bugünkü liste sırasıdır. "Eksik ölçü var" grup değildir, rozet olarak kalır. Kart görünümü değişmez.
- Durum çiplerinin (Açık / Tamamlandı / İptal) kuralı ve sonucu değişmez.

## 2. Görünüm
- Gruplar yalnız Müşteriler ekranında ve hiçbir süzgeç yokken görünür: arama boş, tarih yok, iki çip satırı da "Tümü". Yoksa liste bugünkü gibi düz.
- Başlık: ad + sayı (`Devam eden · 6`) + açık/kapalı oku. Bütün satır dokunulur, `TOUCH` ölçüsünde; erişilebilirlikte genişletilmiş/daraltılmış durumu bildirilir. Mevcut renk ve yazı bileşenleri; yeni renk yok.
- Boş grup gösterilmez. Üstteki toplam `Müşteriler · N` kalır.
- Hepsi açık başlar. Kapatılan grup, ekran açık kaldığı sürece ve müşteriye girip dönünce kapalı kalır; uygulama ya da sayfa yeniden açılınca hepsi açılır. Kalıcı kayıt yok.
- Canlı yenilemede liste değişince kapalı gruplar ve kaydırma konumu bozulmaz.
- Tablet: tek sanal liste (`FlatList`) korunur, başlıklar liste öğesidir; kapalı grubun kartları öğe üretmez. Panel: 360 px ve koyu temada düzgün.

**Kapsam dışı:** Arşiv ekranı, sürükle bırak, basılı tutma menüsü, yeni durum/aşama, sunucu, SQLite, yeni paket.

## 3. Dev
Önce kırmızı test: karışık işli müşteriler (açık eski iş + tamamlanmış yeni iş), arşivli iş, işi olmayan, boş grup, süzgeçliyken düz liste, kapalı grup. İki commit: shared + tablet, panel. mobile tsc + jest tamamı; panel vue-tsc + lint + build.

## 4. PM kabul
Emülatör + panel: dört grup doğru, kapat/aç, müşteriye gir-dön, arama ve çiplerle düz liste, panelden iş tamamlanınca tablette kart grup değiştirir, uygulama yeniden açılınca hepsi açık. Sonra push; AAB sonraki perdeci revizesiyle.
