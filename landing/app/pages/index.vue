<script setup lang="ts">
import { site } from '~~/site.config.mjs'

usePageMeta(
  'Perde Studio | Ölçüden siparişe, perdecinin tableti',
  site.description,
  '/',
)

const orgId = site.url + '/#organization'
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': orgId,
      name: site.name,
      url: site.url,
      logo: site.url + '/logo-badge.png',
      email: site.iletisim,
    },
    {
      '@type': 'SoftwareApplication',
      name: site.name,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Android',
      description: site.description,
      publisher: { '@id': orgId },
    },
    { '@type': 'WebSite', name: site.name, url: site.url, inLanguage: 'tr-TR' },
  ],
}
useHead({ script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(jsonLd), tagPriority: 'low' }] })

const steps = [
  'Müşteriyi ve odaları ekleyin',
  'Ölçüleri girin, çizim kendiliğinden çıksın',
  'Teklifi paylaşın, sözleşmeyi tablette imzalatın',
]

const shots = [
  { src: '/shots/olcu.webp', w: 1600, h: 1000, alt: 'Ölçü ekranı: pencere girdiğiniz ölçüyle çizilir.' },
  { src: '/shots/ozet.webp', w: 1600, h: 1000, alt: 'Sipariş özeti: iskonto, kapora ve kalan tek bakışta.' },
  { src: '/shots/teklif.webp', w: 1100, h: 1113, alt: 'Müşteri teklifi: çizimiyle birlikte PDF.' },
  { src: '/shots/sozlesme.webp', w: 1600, h: 1000, alt: 'Sözleşme: müşteri ve satıcı tablette imzalar.' },
]
const hero = shots[0]

const formatPrice = (amount: number) => '₺' + amount.toLocaleString('tr-TR')
</script>

<template>
  <div>
    <section class="hero">
      <div class="wrap">
        <div>
          <h1>Ölçüden siparişe, perdecinin tableti.</h1>
          <p>
            Perde Studio, pencere ölçüsünü kağıt yerine tablette almanızı sağlar. Ölçüyü girersiniz, pencere çizimi
            kendiliğinden oluşur; teklif, imalat föyü ve sözleşme tek dokunuşla hazır.
          </p>
          <a v-if="site.playLive" class="btn-play" :href="site.playUrl" target="_blank" rel="noopener">Google Play'den indirin</a>
          <span v-else class="badge">Yakında Google Play'de</span>
        </div>
        <figure class="shot">
          <div class="frame">
            <img :src="hero.src" :width="hero.w" :height="hero.h" :alt="hero.alt" fetchpriority="high" />
          </div>
        </figure>
      </div>
    </section>
    <div class="ruler" aria-hidden="true" />

    <section class="block">
      <div class="wrap">
        <h2>Nasıl çalışır?</h2>
        <ol class="steps">
          <li v-for="s in steps" :key="s">{{ s }}</li>
        </ol>
      </div>
    </section>

    <section class="block alt">
      <div class="wrap">
        <h2>Özellikler</h2>
        <div class="cards">
          <div class="card">
            <h3>Parametrik pencere çizimi</h3>
            <p>Elle çizim yok. Duvar ve cam parçalarını girersiniz, pencere ölçekli çizilir; eksik ölçü <code>?</code> ile işaretlenir.</p>
          </div>
          <div class="card">
            <h3>Tül, fon, stor, jaluzi, plise</h3>
            <p>Her ürün pencerenin üzerinde katman olarak görünür; zincir yönü, çift tül, rustik dahil.</p>
          </div>
          <div class="card">
            <h3>Kumaş kataloğu ve pile</h3>
            <p>Kendi kumaşlarınızı ve pile katsayılarınızı girin; miktar ölçüden önerilir, isterseniz düzeltirsiniz.</p>
          </div>
          <div class="card">
            <h3>Teklif ve imalat föyü</h3>
            <p>Müşteriye teklif, atölyeye imalat föyü: çizimiyle birlikte PDF olarak paylaşın ya da yazdırın.</p>
          </div>
          <div class="card">
            <h3>Sözleşme ve imza</h3>
            <p>Kendi sözleşme maddelerinizi yazın; müşteri ve siz tablette imzalayın.</p>
          </div>
          <div class="card">
            <h3>İnternetsiz çalışır, verileriniz güvende</h3>
            <p>
              Ölçüyü internet olmadan alırsınız; bağlantı gelince veriler firmanızın bulut alanına gider. Tablet değişse
              bile giriş yapınca kayıtlarınız geri gelir.
            </p>
          </div>
        </div>
      </div>
    </section>

    <section class="block">
      <div class="wrap">
        <h2>Ekranlardan</h2>
        <div class="shots">
          <figure v-for="s in shots" :key="s.src" class="shot">
            <div class="frame" :style="{ aspectRatio: s.w + ' / ' + s.h }">
              <img :src="s.src" :width="s.w" :height="s.h" :alt="s.alt" loading="lazy" />
            </div>
            <figcaption>{{ s.alt }}</figcaption>
          </figure>
        </div>
        <p class="note">Görsellerdeki bilgiler örnektir.</p>
      </div>
    </section>

    <section id="paketler" class="block alt">
      <div class="wrap">
        <h2>Paketler</h2>
        <div class="trial">
          <p>
            <strong>{{ site.trialDays }} gün ücretsiz deneyin.</strong>
            Bütün özellikler açık, kart bilgisi istenmez.
          </p>
          <a class="btn-play" :href="site.signupUrl">Ücretsiz Deneyin</a>
        </div>
        <div class="plans">
          <div v-for="p in site.plans" :key="p.name" class="card plan">
            <h3>{{ p.name }}</h3>
            <p class="plan-price">{{ formatPrice(p.price) }} <span>/ {{ p.period }}</span></p>
            <p v-if="p.highlight" class="plan-highlight">{{ p.highlight }}</p>
            <ul>
              <li v-for="f in site.planFeatures" :key="f">{{ f }}</li>
            </ul>
          </div>
        </div>
        <p class="note">Abonelik kendiliğinden yenilenmez.</p>
      </div>
    </section>

    <section class="block">
      <div class="wrap">
        <h2>Referanslar</h2>
        <p class="refs-sub">Perde Studio'yu kullanan mağazalar</p>
        <ul class="refs">
          <li v-for="r in site.references" :key="r.name" :class="r.logo ? 'ref-only' : 'ref'">
            <img v-if="r.logo" class="ref-logo" :src="r.logo" :alt="`${r.name}, ${r.city}`" width="120" height="120" />
            <template v-else>
              <span class="ref-mark" aria-hidden="true">{{ r.name.charAt(0) }}</span>
              <div class="ref-text">
                <p class="ref-name">{{ r.name }}</p>
                <p class="ref-city">{{ r.city }}</p>
              </div>
            </template>
          </li>
        </ul>
      </div>
    </section>

    <section class="privacy">
      <div class="wrap">
        <p>Verileriniz yalnız firmanıza açıktır. Reklam yok, izleme yok.</p>
        <NuxtLink to="/gizlilik/">Gizlilik Politikası</NuxtLink>
      </div>
    </section>
  </div>
</template>
