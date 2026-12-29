<script setup lang="ts">
/** Uzun firma listesi: ilk adlar ve "ve N firma daha", açılınca hepsi. */
const props = defineProps<{ label: string; names: string[] }>()

const SHOWN = 5
const expanded = ref(false)
const visible = computed(() => (expanded.value ? props.names : props.names.slice(0, SHOWN)))
</script>

<template>
  <div v-if="names.length" class="space-y-1">
    <p class="text-muted-foreground text-xs font-semibold">{{ label }}</p>
    <ul class="text-foreground max-h-40 overflow-y-auto text-sm">
      <li v-for="(name, index) in visible" :key="index" class="wrap-anywhere">{{ name }}</li>
    </ul>
    <button
      v-if="names.length > SHOWN"
      type="button"
      class="text-primary focus-visible:ring-ring rounded-xs text-sm font-medium underline outline-none focus-visible:ring-2"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{
        expanded
          ? $t('announcements.summary.less')
          : $t('announcements.summary.more', { count: names.length - SHOWN })
      }}
    </button>
  </div>
</template>
