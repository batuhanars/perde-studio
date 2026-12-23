
## Yayın notu

Cloudflare Pages bu projeyi yalnız `panel/*` değişince derler. Panel `shared/` klasörünü de kullanır: yalnız `shared/` değiştiyse push canlı paneli YENİLEMEZ. Kalıcı çözüm, Cloudflare'de build watch paths'e `shared/*` eklemek (2026-12-23, Teslim Revize BN'de fark edildi).
