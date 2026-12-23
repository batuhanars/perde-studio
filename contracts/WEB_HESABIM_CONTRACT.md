# Hesabım sayfası (HS)

**Karar:** 2026-12-23, sahibi onayladı ve yönetimi PM'e devretti. Yalnız panel; migration yok, tablet değişmez.

## 1. Yer
- `/account` genişler; URL, sol menü ve avatar kaydı aynı. Sıra: Abonelik → Firma bilgileri → Kişi ve parola → Bildirim tercihleri → Hesap silme (mevcut, en altta).
- Firması olmayan sistem yöneticisi yalnız "Kişi ve parola"yı görür.

## 2. Abonelik kartı
- Paket adı (Deneme / Aylık / Yıllık), bitiş tarihi, kalan gün (`daysLeft`, sunucu saati), "Paketi Yenile" → `/packages`. Denemede ve süresi dolmuşta düğme "Paket Seç".
- **Son 7 gün** (kalan 0–7): kart uyarı renginde, düğme dolu. Daha önce sakin, düğme çerçeveli. Süre dolmuş / salt okunur durumunun metni ana sayfadaki mevcut metinle aynı kaynaktan gelir.
- Bekleyen ödeme bildirimi varsa mevcut `PendingPaymentNotice`; o sırada "Paketi Yenile" gizli.
- **Son ödemeler:** en yeni 3 kayıt (tarih, paket, tutar, durum) + "Tümünü gör" → `/payments`. Yoksa "Henüz ödeme yok."
- `usage` alınamadıysa kart "Abonelik bilgisi alınamadı" + Tekrar dene; sayfanın kalanı çalışır.

## 3. Firma bilgileri ve bildirimler
- `ShopInfoCard` ve `NotificationsPanel` Ayarlar'dan buraya **taşınır** (kopya değil). Yazma kuralı aynı (`useSettingsWrite`).
- Ayarlar'da Pile Türleri, Türler, Kumaş Payı, Sözleşme Metni kalır; sekme şeridi firma kartı olmadan kendi kartında durur. `/settings?tab=notifications` → `/account#notifications`.
- Firma verisi yüklenemezse yalnız bu bölümler hata gösterir; abonelik ve parola çalışır.
- Belgelerdeki "firma adını girin" uyarısı artık Hesabım'a yönlendirir (metin + bağlantı).

## 4. Kişi ve parola
- Ad soyad ve e-posta salt okunur. E-postanın altında: "E-posta adresini değiştirmek için destek talebi açın." (bağlantı `/support`; sistem yöneticisinde yok).
- **Parolayı Değiştir** (modal): Yeni Parola + Tekrar; tabletle aynı kural ve hata metinleri. Kural ve sınır mevcut sıfırlama formundan gelir, ikinci kural yazılmaz. `api.auth.updatePassword` → `updateUser`; `supabase-js` yalnız `api.ts` çevresinde.
- Supabase parola değişince diğer oturumları kapatıyorsa (kurulu auth sürümünün belgesinden/kaynağından doğrula) modalda önceden yaz: "Tablette yeniden giriş yapmanız gerekir." Sunucu yeniden doğrulama isterse anlaşılır hata + "Parolamı unuttum" yolu.
- Parola hiçbir yerde kaydedilmez, loglanmaz; başarıda alanlar boşalır.

## 5. Test ve kabul
- Birim: 8 / 7 / 0 / -1 gün sınırları, paket adı eşlemesi, son 3 ödeme sırası, ayar sekmesi yönlendirmesi.
- Mock görüntüler (`rapor/hesabim/`): sakin, son 7 gün, süresi dolmuş, bekleyen ödeme, ödemesiz, firmasız yönetici, parola modalı ve hatası; 360 / 768 / 1280, açık + koyu.
- vue-tsc, lint, build. PM: canlıda test firmasıyla (parola değiştirilmez).
