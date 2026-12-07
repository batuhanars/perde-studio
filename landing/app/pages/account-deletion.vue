<script setup lang="ts">
usePageMeta(
  'Hesap Silme | Perde Studio',
  'Perde Studio hesabınızı ve verilerinizi nasıl sildirebileceğinizi açıklar.',
  '/account-deletion/',
)
</script>

<template>
  <article class="legal">
    <div class="wrap">
      <NuxtLink to="/" class="back">&larr; Ana sayfa</NuxtLink>
      <h1>Hesap Silme</h1>
      <p>
        Perde Studio hesabınızı web panelde Hesabım &rarr; Hesabımı Sil bölümünden silebilirsiniz.
        Talepten 30 gün sonra hesabınız ve firmanıza ait bütün veriler kendiliğinden silinir;
        silinmeden 7 gün önce size e-posta gönderilir ve bu süre içinde Vazgeç diyebilirsiniz.
        Giriş yapamıyorsanız hesabınıza kayıtlı e-posta adresinden
        <a href="mailto:iletisim@perdestudio.com.tr">iletisim@perdestudio.com.tr</a> adresine
        "Hesap silme talebi" konulu bir e-posta gönderin; talebiniz aynı sürelerle işlenir.
        Silinen veriler: müşteriler, siparişler, ölçüler, katalog, ayarlar ve giriş hesapları.
        Saklanan veriler: ödeme ve abonelik kayıtları, vergi mevzuatındaki saklama süresi boyunca.
        Silinen veriler şifreli yedeklerimizden en geç 12 ay içinde kalkar.
      </p>
    </div>
  </article>
</template>
