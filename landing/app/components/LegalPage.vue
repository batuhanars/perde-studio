<script setup lang="ts">
import legal from '~/generated/legal.json'

const props = defineProps<{ doc: 'gizlilik' | 'kvkk' | 'kullanim'; path: string; description: string }>()
const page = legal[props.doc]
usePageMeta(`${page.title} | Perde Studio`, props.description, props.path)
</script>

<template>
  <article class="legal">
    <div class="wrap">
      <NuxtLink to="/" class="back">&larr; Ana sayfa</NuxtLink>
      <h1>{{ page.title }}</h1>
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-html="page.html" />
    </div>
  </article>
</template>
