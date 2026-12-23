# Panelde işi tamamlama + belgeler Özet'te (PT)

**Karar:** 2026-12-23, sahibi onayladı. Yalnız panel; migration yok, tablet davranışı değişmez, AAB'yi bekletmez.

## 1. İşi Tamamla
- **Yer:** Özet sekmesi, tutar kartının altı. Yalnız açık işte (kilitli değil, iptal değil, arşivde değil), yönetici ve aktif hesapta (`useOwnerWrite`; salt okunurda düğme yok).
- **Kural tabletle aynı** (`confirmLockOrder` / `lockOrder`): `orderWarningText` boşsa onaysız tamamlar; doluysa onay: başlık "İş eksiklerle tamamlansın mı?", gövde uyarı metni, "Vazgeç" / "Yine de Tamamla". Panelde "kilit" sözcüğü geçmez.
- Dönüşüm `shared/domain/order.ts`e saf fonksiyon olarak çıkar (`lockedOrder(order, at)`: zaten tamamlanmışsa aynı nesne; yalnız `lockedAt` değişir, sözleşmeye ve `reopenedAt`e dokunmaz); tablet `lockOrder` da onu kullanır.
- **Yazım:** `OrderUnlock` ile aynı yol; yalnız `locked_at` sütunu gider. Tutuş bu panelde alınmışsa sunucu tamamlamada siler; yerel tutuş durumu tazelenir ve yenileme zamanlayıcısı ölü tutuşu geri almaya çalışmaz.
- **Tutuş başkasındaysa** düğme pasif + "İş başka yerde düzenleniyor." Sunucu reddederse mesaj gösterilir, iş açık kalır.
- Başarıda iş yeşil şeride geçer, belgeler açılır; sayfa Özet'te kalır.

## 2. Belgeler Özet'e taşınır
- `OrderDocumentButtons` sayfa üstünden kalkar, Özet'te "İşi Tamamla"nın olduğu yere (tutar kartının altı) gelir: Müşteri Teklifi, İmalat Föyü, Sipariş Geç.
- Açık işte üç düğme soluk (pasif) + "Belgeler iş tamamlanınca hazırlanır." Tamamlanınca açılır. İptal işte belge bölümü bugünkü kuralla kapalı.
- Belge sayfalarından "← İşe dön" Özet sekmesine döner (`?tab=summary`).
- "Düzenlemek için aç", "İşi İptal Et" ve başlık alanları yukarıda aynen kalır.
- Salt okunur hesapta belgeler bugünkü gibi açılır (görür, PDF alır).

## 3. Sözleşme
- Panelde imza yok. `isContractComplete` değilse düğme ve durum yazısı hiç çizilmez; tamamsa "İmzalı Sözleşme" düğmesi (görüntüle / yazdır).

## 4. Test ve kabul
- `lockedOrder` birim testi; tablet `lockOrder` testleri aynen geçer. Yükte yalnız `id` + `locked_at` olduğu testi.
- Mock: eksiksiz iş, eksikli iş (vazgeç / yine de), tutuş başkasında, sunucu reddi, salt okunur, iptal, arşivli, imzalı / imzasız sözleşme.
- Görüntü: 360 / 768 / 1280, açık + koyu: açık iş, eksik uyarısı, tamamlanmış iş, imzalı sözleşmeli iş.
- PM: canlıda test firmasıyla tamamla → belge aç → düzenlemek için aç.
