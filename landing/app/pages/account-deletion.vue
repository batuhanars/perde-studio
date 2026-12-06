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
        Perde Studio hesabınızı web panelde Hesabım &rarr; Hesabı Sil bölümünden silebilirsiniz.
        Girişi yapamıyorsanız hesabınıza kayıtlı e-posta adresinden
        <a href="mailto:iletisim@perdestudio.com.tr">iletisim@perdestudio.com.tr</a> adresine
        'Hesap silme talebi' konulu bir e-posta gönderin. Talepler 30 gün içinde işlenir.
        Silinen veriler: müşteriler, siparişler, ölçüler, katalog, ayarlar ve giriş hesapları.
        Saklanan veriler: ödeme kayıtları, yasal saklama süresi boyunca.
      </p>
    </div>
  </article>
</template>
