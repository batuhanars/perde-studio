<script setup lang="ts">
import { fabricUnitLabel } from '@shared/domain/catalog'
import { docLine } from '@shared/domain/document'
import type { Order } from '@shared/domain/order'
import {
  orderSummaryNotIncludedGroups,
  orderSummaryRows,
  type SummaryRow,
} from '@shared/domain/orderSummary'
import { formatQuantityNumber } from '@shared/domain/pricing'
import { catalogNoun } from '@shared/domain/productTypes'
import { supplySizeText } from '@shared/domain/supplierSheet'
import type { PersistedState } from '@shared/persistence/buildState'
import type { useOrderEdit } from '@/composables/useOrderEdit'
import SupplyStatusMenu from '@/views/records/components/SupplyStatusMenu.vue'
import LightSection from './LightSection.vue'

/** Odalar ve ürünler: ad, ölçü, kumaş/model, ürün durumu; aksesuarlar ayrı başlıkta. */
const props = defineProps<{
  order: Order
  state: PersistedState
  edit: ReturnType<typeof useOrderEdit>
}>()

const rooms = computed(() =>
  orderSummaryRows(
    props.order,
    props.state.fabrics,
    props.state.pleatTypes,
    props.state.productVariants,
  ),
)
const notIncluded = computed(() =>
  orderSummaryNotIncludedGroups(
    props.order,
    props.state.fabrics,
    props.state.pleatTypes,
    props.state.productVariants,
  ),
)

// Ölçü metni sipariş föyüyle aynı kaynaktan (`docLine` + `supplySizeText`).
const layers = computed(
  () =>
    new Map(
      props.order.rooms.flatMap((room) =>
        room.windows.flatMap((win) => win.productLayers.map((layer) => [layer.id, { layer, win }])),
      ),
    ),
)
function sizeText(row: SummaryRow): string {
  const found = layers.value.get(row.layerId)
  return found ? supplySizeText(docLine(found.layer, row, found.win)) : '—'
}
function detail(row: SummaryRow): string {
  return [
    row.fabricName ?? catalogNoun(row.layerType).noneSelected,
    row.fabricSub,
    row.options,
    row.pleatName,
  ]
    .filter(Boolean)
    .join(' · ')
}
</script>

<template>
  <p v-if="rooms.length === 0 && notIncluded.length === 0" class="text-muted-foreground text-sm">
    {{ $t('records.order.summary.noProducts') }}
  </p>

  <LightSection v-for="room in rooms" :key="room.roomId" :title="room.roomName">
    <div class="divide-y border-b">
      <template v-for="group in room.layers" :key="group.layerId">
        <div
          v-for="(row, index) in [group.base, ...group.addons]"
          :key="`${row.layerId}-${row.addonId}`"
          class="flex flex-wrap items-center justify-between gap-2 py-2.5"
        >
          <div class="min-w-0 flex-1 basis-36">
            <p class="text-foreground font-semibold break-words">
              {{ index === 0 ? `${row.label} · ${sizeText(row)}` : `+ ${row.fabricName ?? ''}` }}
            </p>
            <p v-if="index === 0" class="text-muted-foreground text-sm break-words">
              {{ detail(row) }}
            </p>
          </div>
          <div class="[&_button]:mt-0 [&_button]:h-11">
            <SupplyStatusMenu
              :order="order"
              :edit="edit"
              :target="
                row.addonId === null
                  ? { kind: 'layer', layerId: row.layerId }
                  : { kind: 'addon', layerId: row.layerId, addonId: row.addonId }
              "
              :status="row.supplyStatus"
            />
          </div>
        </div>
      </template>
    </div>
  </LightSection>

  <LightSection v-if="notIncluded.length > 0" :title="$t('records.order.summary.notIncluded')">
    <div class="divide-y border-b">
      <div v-for="group in notIncluded" :key="group.layerId" class="py-2.5">
        <p class="text-foreground font-semibold break-words">
          {{ group.base.roomName }} · {{ group.base.label }} · {{ sizeText(group.base) }}
        </p>
        <p class="text-muted-foreground text-sm break-words">{{ detail(group.base) }}</p>
      </div>
    </div>
  </LightSection>

  <LightSection v-if="order.items.length > 0" :title="$t('light.job.accessories')">
    <div class="divide-y border-b">
      <div
        v-for="item in order.items"
        :key="item.id"
        class="flex flex-wrap items-center justify-between gap-2 py-2.5"
      >
        <div class="min-w-0 flex-1 basis-36">
          <p class="text-foreground font-semibold break-words">{{ item.name }}</p>
          <p class="text-muted-foreground text-sm">
            {{ `${formatQuantityNumber(item.quantity)} ${fabricUnitLabel(item.unit)}` }}
          </p>
        </div>
        <div class="[&_button]:mt-0 [&_button]:h-11">
          <SupplyStatusMenu
            :order="order"
            :edit="edit"
            :target="{ kind: 'item', itemId: item.id }"
            :status="item.supplyStatus"
          />
        </div>
      </div>
    </div>
  </LightSection>
</template>
