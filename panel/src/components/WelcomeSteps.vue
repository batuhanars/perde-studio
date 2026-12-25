<script setup lang="ts">
import { INSTAGRAM_URL, PANEL_HOST, PLAY_URL, VIDEO_URL } from '@/lib/appLinks'

defineProps<{ title: string }>()
</script>

<template>
  <AlertMessage variant="success" :title="title">
    <ol class="list-decimal space-y-1.5 pl-5">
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
    <p class="mt-3">
      <a
        :href="VIDEO_URL"
        target="_blank"
        rel="noopener"
        class="font-semibold underline underline-offset-4"
        >{{ $t('welcomeSteps.video')
        }}<span class="sr-only"> ({{ $t('layout.opensInNewTab') }})</span></a
      >
    </p>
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
  </AlertMessage>
</template>
