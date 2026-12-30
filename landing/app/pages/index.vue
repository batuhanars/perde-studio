<script setup lang="ts">
import { site } from '~~/site.config.mjs'

usePageMeta(
  'Perde Studio | Ölçüden siparişe, perdecinin yanında',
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

const campaignQuestions = site.campaign
  ? [
      {
        q: 'Açılış kampanyası nedir?',
        a: 'Perde Studio yeni açıldı. İlk 100 perdeci 3 ay ücretsiz kullanır, sonrasında paket fiyatları 1 yıl boyunca onlar için artmaz. Kart bilgisi istenmez, devam etmek zorunda değilsiniz.',
      },
    ]
  : []

const questions = [
  ...campaignQuestions,
  {
    q: 'Hangi cihazlarda çalışır?',
    a: 'Android 7 ve üzeri tabletlerde ve telefonlarda uygulamayla. Tablette ölçüyü çizim üzerinde alırsınız, telefonda işlerinizi, takviminizi ve ölçülerinizi takip edersiniz. iPad, iPhone ve bilgisayarda panelimizi tarayıcıdan açıp kullanırsınız. App Store uygulamamız henüz yok, çıkınca haber almak isterseniz ',
    link: { text: 'Instagram', href: 'https://www.instagram.com/perdestudio_/' },
    after:
      '’dan bize yazın.',
  },
  {
    q: 'İnternet olmadan çalışır mı?',
    a: 'Evet. Ölçüyü internetsiz alırsınız, bağlantı gelince kayıtlar buluta gönderilir.',
  },
  {
    q: 'Tabletim bozulur ya da kaybolursa ne olur?',
    a: 'Yeni tablette hesabınıza girince buluta gönderilmiş kayıtlarınız geri gelir.',
  },
  {
    q: 'Bilgisayardan da kullanabilir miyim?',
    a: 'Evet. Web panelinden müşterilerinizi, siparişlerinizi ve ölçülerinizi görür, düzenlersiniz. Pakete dahildir.',
  },
  {
    q: 'Kendi kumaşlarımı ve fiyatlarımı girebilir miyim?',
    a: 'Evet. Kumaşları, fiyatları ve pile katsayılarını siz belirlersiniz. Kumaş metresi bunlara göre önerilir, isterseniz değiştirirsiniz.',
  },
  {
    q: 'Deneme bitince ne olur?',
    a: 'Kendiliğinden ücret alınmaz. 7 gün daha tam kullanırsınız, sonra kayıtlarınızı görmeye ve PDF almaya devam edersiniz ama yeni kayıt ekleyemezsiniz. Paket alınca kaldığınız yerden sürer.',
  },
  {
    q: 'Nasıl ödeme yapıyorum?',
    a: 'Havale ya da EFT ile. Panelden bize yazarsınız, hesap bilgilerini iletiriz. Ödemeniz onaylanınca süreniz uzar. Abonelik kendiliğinden yenilenmez.',
  },
  {
    q: 'Müşterilerimin bilgilerini başkası görür mü?',
    a: 'Diğer firmalar göremez. Reklam için kullanılmaz ve satılmaz.',
  },
]

// Dugmelerde baslik duzeni: '3 ay' -> '3 Ay'.
const trialTitle = site.trialLabel.replace(/(^|\s)(\S)/g, (_, gap, ch) => gap + ch.toLocaleUpperCase('tr-TR'))

const formatPrice = (amount: number) => '₺' + amount.toLocaleString('tr-TR')
</script>

<template>
  <div>
    <section class="hero">
      <div class="wrap">
        <div class="hero-text">
          <h1>Ölçüden siparişe, perdecinin yanında.</h1>
          <p>
            Ölçüyü yazarsınız, pencere kendiliğinden çizilir. Teklif, imalat föyü ve sözleşme aynı ölçüden çıkar.
          </p>
          <div class="hero-actions">
            <a class="btn-trial" :href="site.signupUrl">{{ trialTitle }} Ücretsiz Deneyin</a>
            <a v-if="site.playLive" class="btn-ghost" :href="site.playUrl" target="_blank" rel="noopener">Google Play'den indirin</a>
          </div>
          <p class="hero-note"><template v-if="site.campaign">{{ site.campaign.title }}. </template>Kart bilgisi istenmez. Android tablet ve telefonlarda çalışır.</p>
        </div>
        <div class="hero-devices">
          <picture class="tablet">
            <source media="(max-width: 699px)" srcset="/shots/tablet-yakin.webp" width="900" height="749" />
            <img
              src="/shots/tablet.webp"
              width="1800"
              height="1125"
              alt="Ölçü ekranı: 360 cm genişliğinde pencere, üzerinde tül ve iki fon perde, sağda ürünler ve fiyatları."
              fetchpriority="high"
            />
          </picture>
          <img class="phone" src="/shots/telefon-is.webp" width="540" height="1212" alt="Aynı iş telefonda: Deniz Kaya, kalan tutar 8.225 TL, teklif ve föy düğmeleri." />
        </div>
      </div>
    </section>

    <section class="paper">
      <div class="wrap">
        <h2>Kağıtta unutulan ölçüyü tablet hatırlatır.</h2>
        <div class="paper-pair">
          <figure class="paper-sheet">
            <img src="/shots/kagit.webp" width="1000" height="900" loading="lazy" alt="Elle çizilmiş pencere ölçüsü; sağ taraftaki boy yazılmamış." />
            <figcaption>Sağ boy yazılmamış. Kağıt bunu söylemez, dükkâna dönünce fark edersiniz.</figcaption>
          </figure>
          <figure class="paper-app">
            <img src="/shots/eksik.webp" width="1000" height="833" loading="lazy" alt="Aynı pencere uygulamada; eksik olan sağ boy turuncu soru işaretiyle gösteriliyor." />
            <figcaption>Aynı pencere tablette. Eksik ölçü, siz yazana kadar <strong>?</strong> olarak durur.</figcaption>
          </figure>
        </div>
      </div>
    </section>

    <section id="ozellikler" class="block alt">
      <div class="wrap">
        <div class="feature">
          <div>
            <h2>Perdeyi pencerenin üstünde gösterin.</h2>
            <p>Tül, fon, stor, jaluzi ve plise ölçülü çizimin üzerine eklenir. Müşteriniz neyi nereye taktıracağını görür.</p>
          </div>
          <img class="framed" src="/shots/cizim.webp" width="1100" height="916" loading="lazy" alt="Ölçülü pencere çiziminde tül, iki yanda fon ve ortada stor perde." />
        </div>
        <div class="feature feature-calc">
          <img class="framed" src="/shots/kumas.webp" width="665" height="795" loading="lazy" alt="360 cm genişlik ve 2,5 pile için önerilen 9,20 metre kumaş ve 4.140 TL tutar." />
          <div>
            <h2>Kaç metre kumaş gider, hesabı hazır.</h2>
            <p>Kendi kumaşlarınızı, fiyatlarınızı ve pile katsayılarınızı girersiniz. Metre ve tutar ölçüden çıkar, isterseniz elle düzeltirsiniz.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="cihazlar" class="block devices-block">
      <div class="wrap">
        <h2>Dükkânda, montajda, yolda.</h2>
        <div class="devices">
          <figure class="device-tablet">
            <img src="/shots/tablet.webp" width="1800" height="1125" loading="lazy" alt="Tablette ölçü ekranı." />
            <figcaption><h3>Tablet</h3><p>Müşterinin evinde ölçüyü alın.</p></figcaption>
          </figure>
          <figure class="device-phone">
            <img src="/shots/telefon-takvim.webp" width="540" height="1212" loading="lazy" alt="Telefonda takvim: günün montajları ve ölçü randevuları." />
            <figcaption><h3>Telefon</h3><p>Günün montajlarını cebinizden görün.</p></figcaption>
          </figure>
          <figure class="device-computer">
            <img src="/shots/panel.webp" width="1440" height="900" loading="lazy" alt="Bilgisayarda panel: ciro, alınan ödeme ve aylara göre grafik." />
            <figcaption><h3>Bilgisayar</h3><p>İşleri ve ödemeleri dükkândan takip edin.</p></figcaption>
          </figure>
        </div>
        <p class="devices-note">iPhone ve iPad'de tarayıcıdan kullanılır.</p>
      </div>
    </section>

    <section id="belgeler" class="block alt">
      <div class="wrap">
        <h2>Aynı ölçüden iki belge.</h2>
        <div class="docs">
          <figure>
            <div class="doc"><img src="/shots/teklif-belge.webp" width="1100" height="1246" loading="lazy" alt="Müşteri teklifi: pencere çizimi, ürünler, tutarlar ve genel toplam." /></div>
            <figcaption>
              <h3>Müşteriye teklif</h3>
              <p>Çizimi ve tutarıyla PDF olarak paylaşın. Anlaşınca sözleşmeyi tablette imzalatın.</p>
            </figcaption>
          </figure>
          <figure>
            <div class="doc"><img src="/shots/foy-belge.webp" width="1100" height="1246" loading="lazy" alt="İmalat föyü: pencere çizimi, kumaş, ölçü ve miktar; fiyat yok." /></div>
            <figcaption>
              <h3>Atölyeye imalat föyü</h3>
              <p>Aynı çizim, kumaş ve ölçüler; fiyat yazmaz. Atölye ne dikeceğini tek sayfada görür.</p>
            </figcaption>
          </figure>
        </div>
        <p class="note">Görsellerdeki bilgiler örnektir.</p>
      </div>
    </section>

    <section id="paketler" class="block">
      <div class="wrap">
        <h2>Paketler</h2>
        <div class="trial">
          <p v-if="site.campaign">
            <strong>{{ site.campaign.title }}</strong><br />
            {{ site.campaign.text }} Bütün özellikler açık, kart bilgisi istenmez.
          </p>
          <p v-else>
            <strong>{{ site.trialLabel }} ücretsiz deneyin.</strong>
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

    <section id="video" class="block video-block">
      <div class="wrap video">
        <div>
          <h2>Nasıl kullanılır?</h2>
          <p>Yeni müşteriden montaja kadar bir işi baştan sona izleyin. 2,5 dakika sürer.</p>
          <p class="video-actions">
            <a class="btn-play" :href="site.videoUrl" target="_blank" rel="noopener">Tablette İzleyin</a>
            <a class="btn-play" :href="site.videoPhoneUrl" target="_blank" rel="noopener">Telefonda İzleyin</a>
          </p>
        </div>
        <a class="video-link" :href="site.videoUrl" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
          <img src="/shots/video-kapak.webp" alt="" width="1280" height="720" loading="lazy" />
          <span class="video-play"></span>
        </a>
      </div>
    </section>

    <section id="sorular" class="block">
      <div class="wrap faq">
        <h2>Sık sorulan sorular</h2>
        <div>
          <details v-for="item in questions" :key="item.q">
            <summary>{{ item.q }}</summary>
            <p>{{ item.a }}<template v-if="item.link"><a :href="item.link.href" target="_blank" rel="noopener">{{ item.link.text }}</a>{{ item.after }}</template></p>
          </details>
        </div>
      </div>
    </section>

    <section id="referanslar" class="block alt">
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
        <h2>İnternet yokken de ölçü alırsınız.</h2>
        <p>
          Kayıtlar tablette durur, bağlantı gelince buluta yedeklenir. Tablet değişse bile giriş yapınca
          kayıtlarınız geri gelir. Veriler yalnız firmanıza açıktır; reklam yok, izleme yok.
        </p>
        <NuxtLink to="/gizlilik/">Gizlilik Politikası</NuxtLink>
      </div>
    </section>
  </div>
</template>
