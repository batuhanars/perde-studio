# İşe girince önce özet (panel + tablet) — 2026-12-28

Sahibi kararı. Bütün istemcilerde tek kural: **var olan işe girince İş Özeti açılır, ölçüye oradan tek düğmeyle geçilir.** Yeni açılan iş doğrudan ölçü ekranına gider. İş açık ya da tamamlanmış, fark etmez.

- **Panel:** iş sayfasındaki Ölçü / Özet sekmeleri kalktı, sayfa özettir. Üstte "Ölçü" düğmesi (odasız açık işte "Ölçü Al") tuvali açar.
- **Panel tuvali artık her işte açılır.** Tamamlanmış, iptal, başka birinin düzenlediği iş ve süresi dolmuş hesap: görülür, değiştirilemez, nedeni üst şeritte yazar.
- **Canlı izleme tuvale taşındı** (kalkan sekmenin işiydi): başka cihazdan gelen değişiklik, yazılmamış değişiklik yokken kendiliğinden ekrana gelir (`useMeasureEditor` → `followServer`). Son yazmadan önce istenmiş veri alınmaz.
- **"Süre doldu" uyarısı kalktı.** Hareketsiz ekranın tutuşu 30 dk'da yine düşer; kullanıcı dönünce sessizce yeniden alınır. Uyarı yalnız iş başka birine geçtiyse çıkar.
- **Tablet (1.0.38 / kod 39):** müşteri listesi ve müşteri sayfasından işe girince özet. Özetin üstünde "Ölçü" düğmesi. Ölçüdeki sağ üst düğme özete döner; ekranlar üst üste birikmez.
- **Telefon görünümü** zaten böyleydi, değişmedi.

**Ek (aynı gün):** panel tuvalinde pencereler sabit zemin koordinatında durur (tablet gibi). Taşımak görünümü ve öteki pencereleri oynatmaz; yalnız oda değişince, boş odaya ilk pencere eklenince ve SIĞDIR'da sığdırılır.
