<script setup lang="ts">
import { Award } from 'lucide-vue-next'

/** Açılış kampanyasının ilk 100 firması; sıra numarası bilerek yazılmaz. */
</script>

<template>
  <Badge class="bg-sidebar-accent text-sidebar-accent-foreground gap-1 border-transparent">
    <Award class="text-eksik-border size-3.5 shrink-0" aria-hidden="true" />
    {{ $t('firstHundred.badge') }}
  </Badge>
</template>
