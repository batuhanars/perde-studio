<script setup lang="ts">
import MeasurePanelHandle from './MeasurePanelHandle.vue'

/**
 * Üç sütun: oda listesi · tuval · özellikler (oranlar tablet `LAYOUT` ile aynı: %17,6 ve %23,4). Sol ve sağ panel tutamakla
 * yumuşakça kapanır; içerikleri tam genişlikte kalır, kapanırken satırlar yeniden sarılmaz. Kapalı panel klavye sırasından çıkar.
 */
const roomListOpen = defineModel<boolean>('roomListOpen', { required: true })
const propertiesOpen = defineModel<boolean>('propertiesOpen', { required: true })

const ROOM_WIDTH = 'clamp(200px, 17.6cqw, 280px)'
const PROPERTIES_WIDTH = 'clamp(260px, 23.4cqw, 360px)'
const handleEdge = (open: boolean, width: string) => (open ? `calc(${width} - 18px)` : '0px')
</script>

<template>
  <div class="@container relative flex min-h-0 flex-1 overflow-hidden">
    <div
      class="measure-slide flex min-h-0 shrink-0 justify-end overflow-hidden"
      :class="!roomListOpen && 'invisible'"
      :style="{ width: roomListOpen ? ROOM_WIDTH : '0px' }"
    >
      <div class="min-h-0 shrink-0 border-r" :style="{ width: ROOM_WIDTH }">
        <slot name="rooms" />
      </div>
    </div>

    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <slot />
    </div>

    <div
      class="measure-slide flex min-h-0 shrink-0 overflow-hidden"
      :class="!propertiesOpen && 'invisible'"
      :style="{ width: propertiesOpen ? PROPERTIES_WIDTH : '0px' }"
    >
      <aside
        class="touch-area bg-background min-h-0 shrink-0 space-y-6 overflow-x-hidden overflow-y-auto border-l p-4"
        :style="{ width: PROPERTIES_WIDTH }"
      >
        <slot name="properties" />
      </aside>
    </div>

    <MeasurePanelHandle
      side="left"
      class="measure-slide"
      :open="roomListOpen"
      :edge="handleEdge(roomListOpen, ROOM_WIDTH)"
      @toggle="roomListOpen = !roomListOpen"
    />
    <MeasurePanelHandle
      side="right"
      class="measure-slide"
      :open="propertiesOpen"
      :edge="handleEdge(propertiesOpen, PROPERTIES_WIDTH)"
      @toggle="propertiesOpen = !propertiesOpen"
    />
  </div>
</template>
