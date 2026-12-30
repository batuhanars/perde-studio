<script setup lang="ts">
import { INSTAGRAM_URL, PANEL_HOST, PLAY_URL, VIDEO_PHONE_URL, VIDEO_URL } from '@/lib/appLinks'

/** Telefonda (sade görünüm) iş uygulama kurmadan başlar; tablette ve bilgisayarda önce uygulama anlatılır. */
defineProps<{ title: string }>()

const { isLight } = usePanelView()

/** Kişinin elindeki cihazın bölümü önce gelir. */
const videoLinks = computed(() => {
  const tablet = { href: VIDEO_URL, label: 'welcomeSteps.videoTablet' }
  const phone = { href: VIDEO_PHONE_URL, label: 'welcomeSteps.videoPhone' }
  return isLight.value ? [phone, tablet] : [tablet, phone]
})
</script>

<template>
  <AlertMessage variant="success" :title="title">
    <ol v-if="isLight" class="list-decimal space-y-1.5 pl-5">
      <li>
        <i18n-t keypath="welcomeSteps.phoneNewJob" scope="global">
          <template #newJob>
            <RouterLink
              :to="{ name: 'newJob' }"
              class="font-semibold underline underline-offset-4"
              >{{ $t('records.customerForm.newOrder') }}</RouterLink
            >
          </template>
        </i18n-t>
      </li>
      <li>{{ $t('welcomeSteps.phoneMeasure') }}</li>
      <li>{{ $t('welcomeSteps.phoneSend') }}</li>
    </ol>
    <ol v-else class="list-decimal space-y-1.5 pl-5">
      <li>
        <i18n-t keypath="welcomeSteps.install" scope="global">
          <template #app>
            <a
              :href="PLAY_URL"
              target="_blank"
              rel="noopener"
              class="font-semibold underline underline-offset-4"
              >{{ $t('welcomeSteps.appName')
              }}<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span></a
            >
          </template>
        </i18n-t>
      </li>
      <li>{{ $t('welcomeSteps.signIn') }}</li>
      <li>{{ $t('welcomeSteps.start') }}</li>
    </ol>
    <p class="mt-3">{{ $t('welcomeSteps.video') }}</p>
    <div class="mt-2 flex flex-wrap gap-2">
      <Button v-for="link in videoLinks" :key="link.href" variant="outline" class="h-11" as-child>
        <a :href="link.href" target="_blank" rel="noopener"
          >{{ $t(link.label) }}<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span></a
        >
      </Button>
    </div>
    <p v-if="isLight" class="text-muted-foreground mt-3">
      <i18n-t keypath="welcomeSteps.phoneTablet" scope="global">
        <template #play>
          <a :href="PLAY_URL" target="_blank" rel="noopener" class="underline underline-offset-4"
            >Google Play<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span></a
          >
        </template>
      </i18n-t>
    </p>
    <template v-else>
      <p class="text-muted-foreground mt-3">
        {{ $t('welcomeSteps.computer', { host: PANEL_HOST }) }}
      </p>
      <p class="text-muted-foreground mt-1">
        <i18n-t keypath="welcomeSteps.ipad" scope="global">
          <template #instagram>
            <a
              :href="INSTAGRAM_URL"
              target="_blank"
              rel="noopener"
              class="underline underline-offset-4"
              >Instagram<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span></a
            >
          </template>
        </i18n-t>
      </p>
    </template>
  </AlertMessage>
</template>
