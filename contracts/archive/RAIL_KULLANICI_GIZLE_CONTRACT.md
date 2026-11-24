# Sol Menü: Temsili Kullanıcı Bloğunu Kaldır — Contract

**Tarih:** 2026-10-15 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** `src/screens/shell/AppRail.tsx` (alttaki usta adı / "Saha ekibi" bloğu, temsili, SIPARIS_AKISI §12b), vault `perde-app-faz2-tasarim.md` §1 (hesaplar Faz 2'de).

**Sahibi kararı (2026-10-15):** perdeciye teslimden önce sol menünün altındaki temsili kullanıcı bloğu **kaldırılır**. Gerçek hesap/oturum Faz 2'de gelince yeniden tasarlanır; yerine firma adı ya da başka bir metin **konmaz**.

Tek tur. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru.

## 1. İş
- `AppRail.tsx`'te ayraç çizgili kullanıcı bloğu (usta adı + `Saha ekibi`) silinir. Üstündeki esnek boşluk (`flex-1`) artık gerekmiyorsa kaldırılır; rail'in üst kısmı (firma, menü, Yedekleme) yerinde kalır, görünüm başka hiçbir yerde değişmez.
- Yalnız bu blokta kullanılan sabitler (`RAIL_WHITE.divider` vb.) silinir; başka yerde kullanılan (`RAIL_WHITE.role`, Yedekleme alt satırı) kalır.
- Dosya başındaki yorumdaki "kullanıcı bloğu temsilidir …" paragrafı güncellenir: blok 2026-10-15'te kaldırıldı, hesaplar Faz 2'de.
- Alt güvenli alan (`withBottomInset`) davranışı değişmez.

## 2. Kapsam dışı
Firma adının yerini değiştirmek · yeni metin · hesap/oturum.

## 3. Emülatör
Sol menüde altta usta adı / "Saha ekibi" ve ayraç yok; Müşteriler, Kumaş Kataloğu, Ayarlar, Yedekleme ve firma alanı eskisi gibi; dar pencerede (`wm size`) taşma yok. Ekran görüntüsü scratchpad'e `rk-` önekiyle.

## 4. PM cihaz doğrulaması (SM-X210, release APK)
Sol menüde temsili kullanıcı yok; menü öğeleri ve Yedekleme alt satırı yerinde.

## 5. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### PM denetimi + §4 cihaz doğrulaması (2026-10-15, `de4f34b`, SM-X210 release APK): 1/1
tsc temiz, jest 1203/1203. Diff yalnız blok + `RAIL_WHITE.divider` + yorum. Tablette (`pm-rail`): sol menüde temsili kullanıcı yok; firma alanı, Müşteriler, Kumaş Kataloğu, Ayarlar, Yedekleme + "Henüz yedek alınmadı" yerinde. Tablet verisi sahibi isteğiyle temizlendi (`pm clear`), teslime hazır boş kurulum.
Geçti; push, arşiv.
