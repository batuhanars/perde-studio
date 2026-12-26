<script setup lang="ts">
const { isDark } = useTheme()
</script>

<template>
  <RouterView />
  <!-- Üstte ortada: altta sağda olsa açık formun Kaydet düğmesini kapatırdı. -->
  <Sonner rich-colors position="top-center" :theme="isDark ? 'dark' : 'light'" />
  <ConfirmDialog />
  <TipHost />
</template>
