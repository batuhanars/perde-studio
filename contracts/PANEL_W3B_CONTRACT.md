# Web Panel W3b: Telefon genişliği düzeltmesi — Contract

**Tarih:** 2026-12-05 · **PM:** Opus · **Dev:** Sonnet
**Durum:** DEVREDİLDİ (2026-12-05). Hata düzeltmesi, yeni karar yok.
**Kaynak:** sahibinin telefon gözlemi ("sol sidebar responsive bozuk"). PM ölçümünü canlı panelde 390 px çerçeveyle yaptı. `contracts/PANEL_W1D_CONTRACT.md` §1.4.

Dev push etmez, Supabase'e yazmaz. Yeni tasarım yok (kural 8). Contract dışına çıkmak gerekirse dur, PM'e dön.

## 1. Bulunan hatalar (PM ölçümü, canlı, 390 px)
1. **Çekmece menünün alt yarısı başka renk.**
   - Telefonda menü `SheetContent` içinde açılır, `AppSidebar` bu çerçeveyi doldurmuyor. Ölçüm: çerçeve 716 px yüksek ve zemini `bg-background` (#0E1B2C). Sidebar ise yalnız 308 px yüksek ve zemini `bg-sidebar` (#11243B).
   - Sonuç: menü öğelerinin altında ayrı tonda boş bir alan kalıyor.
2. **Sağ üstte iki düğme üst üste.**
   - Sheet'in kendi kapatma düğmesi (X) ile masaüstüne ait "menüyü daralt" düğmesi aynı köşeye düşüyor.
   - Telefonda daraltmanın anlamı yok. Basılırsa `sidebarCollapsed` değişiyor, masaüstü tercihini de bozuyor.
   - Masaüstünde menü daraltılmışsa telefon çekmecesi de 60 genişlikte yalnız ikon gösteriyor.
3. **Menüde bir sayfaya basınca çekmece kapanmıyor.** Paketler'e basıldı, adres `/packages` oldu, çekmece açık kaldı.

## 2. Yapılacak
1. `AppSidebar`'a "çekmece içinde" durumu verilir (prop, örn. `variant="drawer"`). Bu durumda:
   - Daraltma düğmesi gösterilmez. `sidebarCollapsed` yok sayılır, her zaman tam genişlik ve başlıklar görünür.
   - Yükseklik çerçeveyi doldurur (`h-full`), sağ kenar çizgisi olmaz.
2. Sheet çerçevesi menüyle aynı zemini alır (`bg-sidebar`). Sheet'in X düğmesi koyu zeminde okunur olur (`text-sidebar-*` tonları), logo satırıyla hizalı durur, logoyla çakışmaz.
3. Rota değişince çekmece kapanır (`DashboardLayout`'ta `route.fullPath` izlenir). Profil menüsündeki Hesabım'a basılınca da kapanır.
4. Masaüstü (`lg` ve üstü) davranışı değişmez.

## 3. Doğrulama (dev)
1. `npm run build`, lint, format, `check:imports` temiz.
2. Mock modunda **360 ve 390 px** genişlikte, açık ve koyu temada şu sayfaların ekran görüntüsü:
   - Ana sayfa, menü kapalı ve açık
   - Paketler
   - Hesabım
   - Giriş
   - Kayıt sihirbazının üç adımı
   - Doğrulama ekranı
   - Parolamı Unuttum
3. **Ölçümler (`getComputedStyle` ve `getBoundingClientRect`):**
   - Çekmece açıkken sidebar yüksekliği çerçeveye eşit, zemin rengi tek ton.
   - Daraltma düğmesi çekmecede DOM'da yok.
   - Masaüstünde daraltılmış tercihle açılsa bile telefon çekmecesi tam genişlikte, başlıklar görünür.
   - Menüden bir sayfaya basınca çekmece `data-state=closed` olur.
4. **Taşma:** yukarıdaki bütün sayfalarda 360, 390, 768, 1024 ve 1440 genişlikte `scrollWidth == clientWidth`.
5. **Masaüstü (1440):** daraltma ve açma eskisi gibi çalışır, görünüm W1d ekran görüntüleriyle aynı.

## 4. Kalıcı kural
Bundan sonraki panel contract'larında taşma ve görüntü denetimi **360 px** genişliği de kapsar.

## 5. Alt görev
- **W3b-1:** yukarıdakiler, tek commit.

## 6. Sonuç (2026-12-05, PM)
- Commit W3b-1 eb9c052, push edildi, canlıda. Dev §3: çekmece ve menü yüksekliği eşit, tek zemin #11243B, daraltma düğmesi çekmecede yok, daraltılmış tercihte de tam genişlik, gezinince kapanıyor; 7 sayfa 360–1440'ta taşma yok; masaüstü değişmedi.
- Sapma (kabul): `SheetContent.vue`'ye isteğe bağlı `closeClass` prop'u.
- §2.3'teki "profil menüsünden Hesabım" yolu: çekmece açıkken profil menüsü açılamıyor, ayrı durum yok; rota izleyicisi kapsıyor.
- PM canlı ölçümü (390 px): çekmece 720 / menü 720, zemin rgb(17,36,59), daraltma düğmesi yok, Paketler'e basınca kapandı.
