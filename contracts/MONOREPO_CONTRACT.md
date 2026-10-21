# Monorepo: Tablet Uygulaması `mobile/` Altına — Contract

**Tarih:** 2026-10-21 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Play P1–P2 push edildi (`02d9c7d`).
**Sonra:** `landing/` (Nuxt tanıtım sitesi) contract'ı.

## 1. Karar (sahibi, 2026-10-21)
Repo kankaverse gibi **klasör monorepo** olur: her uygulama kendi klasöründe, kendi `package.json` + `package-lock.json`'ıyla. **npm/pnpm workspaces YOK** (Expo/Metro ortak `node_modules` ile sorun çıkarır). Hedef yapı:
```
mobile/      tablet uygulaması (bu tur)
landing/     tanıtım sitesi, Nuxt (sonraki tur)
panel/       web panel (Faz 2)
supabase/    şema, RLS, migration (Faz 2)
contracts/  TASK.md  CLAUDE.md  .gitignore  .gitattributes(varsa)   ← kökte kalır
```
Yerel klasör ve GitHub repo adı `perde-app` kalır.

## 2. Ne var, ne yok
**Var:** taşıma, yol düzeltmeleri, `.gitignore` güncellemesi. **Yok:** davranış değişikliği, paket sürümü değişikliği, kod düzenlemesi (taşımanın zorunlu kıldığı yol düzeltmesi dışında), CLAUDE.md düzenlemesi (PM yapar), `contracts/` içindeki eski yolların düzeltilmesi (tarihsel kayıt, dokunulmaz).

## 3. Yapılacak
1. **`git mv`** ile (geçmiş korunsun) `mobile/` altına: `app/`, `assets/`, `design/`, `plugins/`, `scripts/`, `src/`, `app.json`, `babel.config.js`, `eas.json`, `global.css`, `jest.setup.js`, `metro.config.js`, `nativewind-env.d.ts`, `package.json`, `package-lock.json`, `tailwind.config.js`, `tsconfig.json`. Kökte kalan izlenen dosyalar: `.gitignore`, `CLAUDE.md`, `TASK.md`, `contracts/`.
2. İzlenmeyen yerel klasörler de taşınır (yeniden indirme/derleme gerekmesin): `node_modules/`, `android/`, `.expo/` → `mobile/` altına (düz `mv`). `android/` eski mutlak yolları önbellekte tutabilir (`.cxx`, `build/`); derleme hata verirse `npx expo prebuild --platform android --clean --no-install` ile yeniden üretilir (imza plugin'i zaten config'te), raporlanır.
3. **`.gitignore`**: köke göre yazılmış kalıplar (`/ios`, `/android`) `mobile/` altını kapsayacak şekilde düzeltilir (`/mobile/ios`, `/mobile/android`); `node_modules/`, `.expo/`, `dist/` gibi kalıplar her klasörde geçerli kalır. Sonuç: `git status` taşımadan sonra `android/`, `node_modules/` göstermez.
4. Yol bağımlılıkları taranır ve düzeltilir: `app.json` (ikon/asset yolları göreli, değişmez beklenir), `tsconfig` / `babel` / `metro` / `tailwind` / jest ayarlarında kök varsayımı, `scripts/` içindeki betiklerin yolları, `plugins/withReleaseSigning` (`app.json` içinde `./plugins/...` göreli). Değişen her şey raporda.
5. Kök `package.json` YOK (workspaces yok). Komutlar `mobile/` içinden çalışır.

## 4. Kabul
`mobile/` içinde: `npx tsc --noEmit` temiz · `npx jest --silent` tamamı geçer (1372) · `cd android && ./gradlew assembleRelease -q` geçer (APK kurulmaz). `git log --follow mobile/src/domain/orderSummary.ts` taşıma öncesi geçmişi gösterir. `git status` temiz (taşıma tek commit: `Monorepo: tablet uygulamasi mobile/ altina tasindi`).

**Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru (CRLF/LF değiştirme).

## 5. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
