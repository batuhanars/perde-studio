<script setup lang="ts">
import { Phone, Send } from 'lucide-vue-next'
import { supplySheetBlockedReason } from '@shared/domain/supplySheet'
import type { SupplyTrackingGroup } from '@shared/domain/supplyTracking'
import { useSupplyMarking } from '@/composables/useSupplyMarking'
import { useSupplySelection } from '@/composables/useSupplySelection'
import { useSupplyTracking } from '@/composables/useSupplyTracking'
import LightHeader from './components/LightHeader.vue'
import LightSection from './components/LightSection.vue'
import SupplyFilters from './components/SupplyFilters.vue'
import SupplyItem from './components/SupplyItem.vue'
import SupplySelectionBar from './components/SupplySelectionBar.vue'

/** Ürünler: mağazaya gelmemiş ürünler markaya göre; Sipariş Föyü, tek tek ya da toplu işaretleme. */
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { canWrite } = useOwnerWrite()
const tracking = useSupplyTracking()
const { companyData, filtered } = tracking
const total = computed(() => tracking.tracking.value?.total ?? 0)
const marking = useSupplyMarking()
const selection = useSupplySelection({ companyData, filtered, mark: marking.mark })
const { selected, setSelected, shopNameMissing, blockedReason, openSheet, targetOf } = selection

/**
 * Karttaki pasif düğme nedeninin alabileceği bütün metinler üst üste çizilir (yalnız geçerli olan görünür):
 * seçimle metin gelip gidince altındaki satırlar yerinden oynamasın.
 */
function reasonTexts(group: SupplyTrackingGroup): string[] {
  const orders = companyData.data.value?.orders ?? []
  const choices = [new Set<string>(), ...group.rows.map((row) => new Set([row.key]))]
  const texts = choices.map((choice) => supplySheetBlockedReason(group, choice, orders))
  return [...new Set(texts.filter((text) => text !== null))]
}

const allSelected = (group: SupplyTrackingGroup): boolean =>
  selection.groupState(group.rows) === true
</script>

<template>
  <div class="flex min-h-full flex-col">
    <LightHeader :title="t('light.tabs.supply')" :subtitle="t('supply.total', { count: total })" />
    <div class="flex-1 px-4 pb-6 [&_button:not([role=checkbox])]:min-h-11">
      <QueryState
        skeleton="rows"
        :pending="companyData.isPending.value"
        :failed="companyData.isError.value"
        :error-text="messageFor(companyData.error.value, 'records.errors')"
        @retry="companyData.refetch()"
      >
        <div v-if="filtered" class="space-y-6">
          <SupplyFilters :source="tracking" />
          <ShopNameMissingNotice v-if="canWrite && shopNameMissing" />
          <EmptyState
            v-if="filtered.shown === 0"
            :text="t(total === 0 ? 'supply.empty' : 'supply.noMatch')"
          />

          <LightSection
            v-for="group in filtered.groups"
            :key="group.key"
            :title="group.name"
            :aside="t('supply.pending', { count: group.rows.length })"
          >
            <div class="flex flex-wrap gap-2 pt-1">
              <Button
                v-if="canWrite && group.kind === 'brand'"
                class="h-11 flex-1"
                :disabled="blockedReason(group) !== null"
                @click="openSheet(group)"
              >
                <Send aria-hidden="true" />{{ t('records.document.supplier.title') }}
              </Button>
              <Button v-if="group.brand?.phone" as-child variant="outline" class="h-11 flex-1">
                <a :href="`tel:${group.brand.phone}`">
                  <Phone aria-hidden="true" />{{ t('light.contact.call') }}
                </a>
              </Button>
              <Button
                v-if="canWrite"
                variant="outline"
                class="h-11 flex-1"
                @click="
                  setSelected(
                    group.rows.map((row) => row.key),
                    !allSelected(group),
                  )
                "
              >
                {{ t(allSelected(group) ? 'light.supply.clear' : 'supply.selectAll') }}
              </Button>
            </div>
            <!-- Dokunmatikte ipucu yok: pasif düğmenin nedeni yazıyla. -->
            <p
              v-if="canWrite && !shopNameMissing && reasonTexts(group).length > 0"
              class="text-muted-foreground grid pt-1 text-sm"
            >
              <span
                v-for="text in reasonTexts(group)"
                :key="text"
                class="col-start-1 row-start-1"
                :class="text !== blockedReason(group) && 'invisible'"
              >
                {{ text }}
              </span>
            </p>
            <ul>
              <SupplyItem
                v-for="row in group.rows"
                :key="row.key"
                :row="row"
                :selected="selected.has(row.key)"
                :writable="canWrite"
                :busy="marking.busy.value"
                @toggle="setSelected([row.key], !selected.has(row.key))"
                @status="marking.mark([targetOf(row)], $event)"
              />
            </ul>
          </LightSection>
        </div>
      </QueryState>
    </div>
    <SupplySelectionBar
      :marking="marking"
      :count="canWrite ? selected.size : 0"
      @mark="selection.markSelected"
      @clear="selection.clearSelected"
    />
  </div>
</template>
