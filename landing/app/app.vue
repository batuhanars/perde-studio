<template>
  <div>
    <header class="topbar">
      <div class="wrap">
        <NuxtLink to="/" class="brand">
          <img src="/logo.png" alt="" width="36" height="36" />
          <span>Perde Studio</span>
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
