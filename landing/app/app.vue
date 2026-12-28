<!-- Perde Studio | Copyright (c) 2026 Batuhan Arslan. Tüm hakları saklıdır. | https://perdestudio.com.tr -->
<script setup lang="ts">
import { site } from '~~/site.config.mjs'

const menu = [
  { href: '/#ozellikler', label: 'Özellikler' },
  { href: '/#belgeler', label: 'Teklif ve Föy' },
  { href: '/#paketler', label: 'Paketler' },
  { href: '/#sorular', label: 'Sorular' },
  { href: '/#referanslar', label: 'Referanslar' },
]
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
          <a v-for="item in menu" :key="item.href" class="nav-link" :href="item.href">{{ item.label }}</a>
        </nav>
        <a class="login-link" :href="site.panelUrl">Giriş Yap</a>
        <a class="trial-link" :href="site.signupUrl">Ücretsiz Deneyin</a>
        <!-- Dar ekran menusu: <details> JS'siz acilir; satir ici kod yalniz baglantiya basinca ve Esc'te kapatir. -->
        <details class="mobile-menu" onkeydown="if(event.key==='Escape'&&this.open){this.open=false;this.firstElementChild.focus()}">
          <summary aria-label="Menü">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></svg>
          </summary>
          <nav aria-label="Ana menü" onclick="if(event.target.closest('a'))this.parentElement.open=false">
            <a v-for="item in menu" :key="item.href" :href="item.href">{{ item.label }}</a>
            <a class="mobile-trial" :href="site.signupUrl">Ücretsiz Deneyin</a>
          </nav>
        </details>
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
    <a class="to-top" href="#top" aria-label="Yukarı çık">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
    </a>
  </div>
</template>
