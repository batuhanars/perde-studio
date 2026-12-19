# Parola göster/gizle: parola kutularında göz ikonu — Contract

**Tarih:** 2026-12-19 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-19; tablet PM emülatörde, panel ve tablet sahibi tarafından doğrulandı). DEVREDİLDİ (2026-12-19).
**Kaynak:** sahibi 2026-12-19 "parola inputlarına göz ikonu koyalım, şifreyi gösterip gizleyelim".

Dev push etmez. Sunucu değişikliği yok. Kod İngilizce, arayüz Türkçe. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Paneldeki ve tabletteki her parola kutusunun sağında göz ikonu olur: tıklayınca parola görünür, yeniden tıklayınca gizlenir.

**Kapsam:** panelde `views/auth/LoginView.vue`, `views/auth/ResetPasswordView.vue`, `views/auth/signup/components/SignupStepPerson.vue`; tablette `screens/auth/LoginScreen.tsx`, `screens/settings/PasswordFormBox.tsx`. Dev başka parola kutusu bulursa (`type="password"` / `secureTextEntry`) onu da bileşene geçirir ve raporlar.

**Kapsam dışı:** parola gücü göstergesi, doğrulama kurallarında değişiklik, Caps Lock uyarısı.

## 1. Kararlar (sahibi onaylı)

1. **Tek ortak bileşen her uygulamada:** panel `panel/src/components/PasswordInput.vue` (mevcut shadcn `Input` üstüne), tablet `mobile/src/components/PasswordField.tsx` (mevcut metin kutusu bileşeni/stiliyle). Beş yer bunu kullanır; mevcut `v-model`, doğrulama, hata gösterimi, `autocomplete` ve klavye davranışı (tablette `returnKeyType`, sonraki alana geçiş, `textContentType`) aynen korunur.
2. **Varsayılan gizli.** Durum her kutuda ayrı; sayfa/ekran yeniden açılınca gizli başlar.
3. **İkon:** panelde projede kullanılan ikon kütüphanesinden göz / üstü çizili göz (lucide `Eye` / `EyeOff` varsa); tablette projede kullanılan ikon setinden aynı anlam. Yeni ikon paketi eklenmez.
4. **Erişilebilirlik:** düğme etiketi "Parolayı göster" / "Parolayı gizle" (durumla değişir); panelde `type="button"` (formu göndermez), klavyeyle erişilebilir; tablette `accessibilityRole="button"`, dokunma alanı en az 44 dp eşdeğeri (oran/hitSlop ile, piksel sabitleme yok).
5. **Odak:** ikona tıklamak kutudaki imleci/odağı kaybettirmez (tablette klavye kapanmaz).

## 2. Testler / doğrulama (dev)
1. Mobile `npx tsc --noEmit` + `npx jest` tamamı; `PasswordField` için test: varsayılan gizli, tıklayınca `secureTextEntry` false, etiket değişir.
2. Panel `npm run build` + `npm run lint`.

## 3. Alt görevler (ayrı commit)
- **PG1** panel bileşeni + üç ekran.
- **PG2** tablet bileşeni + iki ekran + test.

## 4. PM doğrulaması
Panel (yerel, gerçek sunucu): giriş, parola sıfırlama, kayıt adımında göster/gizle; Enter ile giriş çalışır; tarayıcı parola yöneticisi kutuyu tanır. Tablet (emülatörde release APK): Ayarlar parola formunda göster/gizle, klavye açık kalır; giriş ekranı (oturum kapatılarak ya da sahibinin denemesiyle). Sonra push; tablet kısmı 1.0.21'e girer.
