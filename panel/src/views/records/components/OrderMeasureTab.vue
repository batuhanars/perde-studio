<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import { formatMeasurement, totalWidth } from '@shared/domain/measurement'
import { missingSummaryText, windowMissing } from '@shared/domain/missing'
import type { Order } from '@shared/domain/order'
import { useOrderEditHold } from '@/composables/useOrderEditHold'
import WindowSketchView from './WindowSketchView.vue'

const props = defineProps<{ order: Order; shop: ShopSettings }>()

// "Ölçüyü Düzenle" (Web D4a): tamamlanmış sipariş önce "Düzenlemek için aç"tan geçer; tutuş başkasındaysa pasif.
const { holder, isMine } = useOrderEditHold(() => props.order.id)
const editBlockedReason = computed(() => {
  if (props.order.cancelledAt !== null) return 'records.order.measure.editCancelled'
  if (props.order.lockedAt !== null) return 'records.order.measure.editLocked'
  if (holder.value !== null && !isMine.value) return 'records.order.measure.editHeld'
  return null
})

// Seçili oda sayfa durumunda tutulur (adreste değil); ilk oda seçili açılır.
const selectedRoomId = ref<string | null>(null)
/** Ölçü + birim; boş ölçü `?` kalır (birim eklenmez). */
function withUnit(value: number | null): string {
  return value === null ? formatMeasurement(value) : `${formatMeasurement(value)} cm`
}

const room = computed(
  () =>
    props.order.rooms.find((r) => r.id === selectedRoomId.value) ?? props.order.rooms[0] ?? null,
)
</script>

<template>
  <div class="mb-3 flex flex-wrap items-center justify-end gap-3">
    <p v-if="editBlockedReason" class="text-muted-foreground text-sm">
      {{ $t(editBlockedReason) }}
    </p>
    <Button v-if="editBlockedReason" size="sm" disabled>
      {{ $t('records.order.measure.edit') }}
    </Button>
    <Button v-else size="sm" as-child>
      <RouterLink :to="{ name: 'order-measure', params: { id: order.id } }">
        {{ $t('records.order.measure.edit') }}
      </RouterLink>
    </Button>
  </div>
  <p v-if="order.rooms.length === 0" class="text-muted-foreground text-sm">
    {{ $t('records.order.measure.noRooms') }}
  </p>
  <div v-else class="flex flex-col gap-4 lg:flex-row lg:items-start">
    <nav class="lg:w-56 lg:shrink-0" :aria-label="$t('records.order.measure.rooms')">
      <ul class="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        <li v-for="r in order.rooms" :key="r.id" class="shrink-0 lg:shrink">
          <button
            type="button"
            class="focus-visible:ring-ring flex w-full flex-col rounded-lg border px-3 py-2 text-left outline-none focus-visible:ring-3"
            :class="r.id === room?.id ? 'bg-primary/10 border-primary' : 'bg-card hover:bg-accent'"
            :aria-pressed="r.id === room?.id"
            @click="selectedRoomId = r.id"
          >
            <span class="text-foreground font-semibold whitespace-nowrap">{{ r.name }}</span>
            <span class="text-muted-foreground text-xs whitespace-nowrap">
              {{ $t('records.order.measure.windowCount', { count: r.windows.length }) }}
            </span>
          </button>
        </li>
      </ul>
    </nav>

    <div v-if="room" class="min-w-0 flex-1 space-y-4">
      <p v-if="room.windows.length === 0" class="text-muted-foreground text-sm">
        {{ $t('records.order.measure.noWindows') }}
      </p>
      <Card v-for="(win, index) in room.windows" :key="win.id" class="gap-3 p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-foreground font-bold">
            {{ $t('records.order.measure.window', { n: index + 1 }) }}
          </h3>
          <Badge v-if="missingSummaryText(windowMissing(win))" variant="outline">
            {{ missingSummaryText(windowMissing(win)) }}
          </Badge>
        </div>
        <WindowSketchView :window="win" :shop="shop" />
        <dl class="grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.order.measure.totalWidth') }}
            </dt>
            <dd class="text-foreground font-semibold">
              {{ withUnit(totalWidth(win.widthSegments)) }}
            </dd>
          </div>
          <div>
            <dt class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.order.measure.leftHeight') }}
            </dt>
            <dd class="text-foreground font-semibold">
              {{ withUnit(win.leftHeight) }}
            </dd>
          </div>
          <div>
            <dt class="text-muted-foreground text-xs font-bold uppercase">
              {{ $t('records.order.measure.rightHeight') }}
            </dt>
            <dd class="text-foreground font-semibold">
              {{ withUnit(win.rightHeight) }}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  </div>
</template>
