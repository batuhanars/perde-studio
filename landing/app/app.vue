<template>
  <div>
    <header class="topbar">
      <div class="wrap">
        <NuxtLink to="/" class="brand">
          <img class="brand-icon" src="/logo.png" alt="Perde Studio" width="56" height="56" />
          <img class="brand-word" src="/wordmark.png" alt="" width="147" height="56" />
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
        </nav>
      </div>
    </footer>
  </div>
</template>
