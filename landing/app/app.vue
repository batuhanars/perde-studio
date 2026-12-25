<script setup lang="ts">
import { site } from '~~/site.config.mjs'
</script>

<template>
  <div>
    <header class="topbar">
      <div class="wrap">
        <NuxtLink to="/" class="brand">
          <img class="brand-icon" src="/logo-badge.png" alt="Perde Studio" width="72" height="72" />
          <img class="brand-word" src="/wordmark.png" alt="" width="105" height="40" />
        </NuxtLink>
        <nav class="menu" aria-label="Ana menü">
          <a class="nav-link nav-wide" href="/#ozellikler">Özellikler</a>
          <a class="nav-link nav-wide" href="/#belgeler">Teklif ve Föy</a>
          <a class="nav-link" href="/#paketler">Paketler</a>
          <a class="nav-link nav-wide" href="/#sorular">Sorular</a>
          <a class="nav-link nav-wide" href="/#referanslar">Referanslar</a>
        </nav>
        <a class="login-link" :href="site.panelUrl">Giriş Yap</a>
        <a class="trial-link" :href="site.signupUrl">Ücretsiz Deneyin</a>
      </div>
    </header>
    <main>
      <NuxtPage />
    </main>
    <footer class="footer">
      <div class="wrap">
        <span>© 2026 Perde Studio</span>
        <nav aria-label="Yasal bağlantılar">
          <NuxtLink to="/gizlilik/">Gizlilik Politikası</NuxtLink>
          <NuxtLink to="/kvkk/">KVKK Aydınlatma Metni</NuxtLink>
          <NuxtLink to="/kullanim-kosullari/">Kullanım Koşulları</NuxtLink>
          <NuxtLink to="/account-deletion/">Hesap Silme</NuxtLink>
        </nav>
      </div>
    </footer>
  </div>
</template>
