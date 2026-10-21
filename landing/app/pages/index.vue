<script setup lang="ts">
usePageMeta(
  'Perde Studio | Ölçüden siparişe, perdecinin tableti',
  'Perde Studio, pencere ölçüsünü kağıt yerine tablette almanızı sağlar. Ölçüyü girersiniz, pencere çizimi kendiliğinden oluşur; teklif, imalat föyü ve sözleşme hazır.',
  '/',
)

import { site } from '~~/site.config.mjs'

const steps = [
  'Müşteriyi ve odaları ekleyin',
  'Ölçüleri girin, çizim kendiliğinden çıksın',
  'Teklifi paylaşın, sözleşmeyi tablette imzalatın',
]

const shots = [
  { src: '', alt: 'Ölçü ekranı', caption: 'Ölçü ekranı' },
  { src: '', alt: 'Sipariş özeti', caption: 'Sipariş özeti' },
  { src: '', alt: 'Teklif PDF’i', caption: 'Teklif PDF’i' },
  { src: '', alt: 'Sözleşme ve imza', caption: 'Sözleşme ve imza' },
]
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
          <span class="badge">Yakında Google Play'de</span>
        </div>
        <figure class="shot">
          <div class="frame" role="img" aria-label="Perde Studio ölçü ekranı"><span>Ölçü ekranı</span></div>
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
            <p>Her ürün pencerenin üzerinde katman olarak görünür; zincir yönü, çift tül, rüstik dahil.</p>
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
            <h3>İnternetsiz çalışır, veri sizde</h3>
            <p>Bütün bilgiler tabletinizde durur. Yedeği tek dosya olarak Drive'a alırsınız.</p>
          </div>
        </div>
      </div>
    </section>

    <section class="block">
      <div class="wrap">
        <h2>Ekranlardan</h2>
        <div class="shots">
          <figure v-for="s in shots" :key="s.caption" class="shot">
            <div class="frame">
              <img v-if="s.src" :src="s.src" :alt="s.alt" />
              <span v-else role="img" :aria-label="s.alt">{{ s.alt }}</span>
            </div>
            <figcaption>{{ s.caption }}</figcaption>
          </figure>
        </div>
      </div>
    </section>

    <section class="block alt">
      <div class="wrap">
        <h2>Referanslar</h2>
        <p class="refs-sub">Perde Studio'yu kullanan dükkânlar</p>
        <ul class="refs">
          <li v-for="r in site.references" :key="r.name" class="ref">
            <img v-if="r.logo" class="ref-logo" :src="r.logo" :alt="r.name" />
            <span v-else class="ref-mark" aria-hidden="true">{{ r.name.charAt(0) }}</span>
            <div class="ref-text">
              <p class="ref-name">{{ r.name }}</p>
              <p class="ref-city">{{ r.city }}</p>
            </div>
          </li>
        </ul>
      </div>
    </section>

    <section class="privacy">
      <div class="wrap">
        <p>Müşteri bilgileriniz bize gelmez. Hesap yok, reklam yok, izleme yok.</p>
        <NuxtLink to="/gizlilik/">Gizlilik Politikası</NuxtLink>
      </div>
    </section>
  </div>
</template>
