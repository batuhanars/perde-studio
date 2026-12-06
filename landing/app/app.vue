<template>
  <div>
    <header class="topbar">
      <div class="wrap">
        <NuxtLink to="/" class="brand">
          <img class="brand-icon" src="/logo-badge.png" alt="Perde Studio" width="72" height="72" />
          <img class="brand-word" src="/wordmark.png" alt="" width="105" height="40" />
        </NuxtLink>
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
