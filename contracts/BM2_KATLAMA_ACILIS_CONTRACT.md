# BM2: panelde Katlama açılır, sürüm kapısı 30

**Durum:** DEVREDİLDİ 2026-12-23 (sahibi onayı).
**Neden şimdi:** kullanılan bütün tabletler 1.0.22 / şema 30 (`client_devices`, 2026-12-23). 1.0.21 şema 27 gönderir ve yerel CHECK'i `katlama` satırını kabul etmez.

## Kapsam
1. **Migration** `supabase/migrations/20261227000000_min_client_schema_30.sql`: yalnız `app.min_client_schema()` `create or replace` ile 30 döner (imza, dil, volatility, search_path ve yetkiler bugünkü gibi). Başka değişiklik yok.
2. **Panel** `ProductAddSheet.vue`: gizleme listesi ve ona bağlı süzme kalkar, Katlama öteki mekaniklerle aynı yoldan eklenir. Varsa eski testler yeni duruma çevrilir.
3. **pgTAP:** testlerde sabit `client_schema: 27` / `p_client` 27 geçen KABUL senaryoları 30 olur; kapının altını deneyen senaryolar 29 ile reddi sınar. Yeni: 29 reddedilir, 30 kabul edilir (`sync_push`, `sync_pull`).
4. Koddaki "eski sürüm tablet" / "kapı yükselmez" yorumları güncel duruma göre düzeltilir (uygulanmış migration dosyalarına DOKUNULMAZ).

**Kapsam dışı:** tablet değişikliği, yeni paket, başka tür.

## PM kabul
Canlıda geri alınan pgTAP provası → migration → panelde Katlama eklenir, tablete iner, geri silinir → perdecinin tableti eşitlemeyi sürdürür → push.
**Sıra:** önce migration, sonra panel yayını.
