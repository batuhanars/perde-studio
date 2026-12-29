<script setup lang="ts">
import FullCalendar from '@/views/calendar/CalendarView.vue'
import LightHeader from './components/LightHeader.vue'

/** Telefonun Takvim sekmesi: şimdilik tam panelin takvimi, sade başlıkla (PS2'de yenilenecek). */
const { t } = useI18n()
</script>

<template>
  <div>
    <LightHeader :title="t('nav.calendar')" />
    <!-- Başlık yukarıda; alttaki sayfanın kendi başlığı gizli. -->
    <div data-light-wrapped class="p-4 pt-0 [&_h1]:hidden">
      <FullCalendar />
    </div>
  </div>
</template>
