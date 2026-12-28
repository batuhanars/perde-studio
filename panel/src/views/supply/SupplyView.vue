<script setup lang="ts">
import { Check, Minus, Printer, Search, Send } from 'lucide-vue-next'
import { supplyStatusLabel, type SupplyStatus } from '@shared/domain/supplyStatus'
import type { PendingSupplyStatus } from '@shared/domain/supplyTracking'
import { useSupplyMarking } from '@/composables/useSupplyMarking'
import { useSupplySelection } from '@/composables/useSupplySelection'
import { useSupplyTracking } from '@/composables/useSupplyTracking'
import SupplyRowItem from './components/SupplyRowItem.vue'

/** Ürün Takibi (`/supply`): bütün işlerin mağazaya gelmemiş ürünleri, markaya göre; toplu işaretleme. */
const { companyData, tracking, filtered, filter, includeOpen, setFilter } = useSupplyTracking()
const { busy, error, outcome, mark, undo, dismiss } = useSupplyMarking()
const { canWrite } = useOwnerWrite()
const { messageFor } = useErrorMessage()
const route = useRoute()

const ALL = 'all'
const MARK_STATUSES: readonly SupplyStatus[] = ['ordered', 'in_production', 'in_shop']
const PENDING: readonly PendingSupplyStatus[] = ['not_ordered', 'ordered', 'in_production']

const chips = computed(() => [
  { value: null, label: null, count: filtered.value?.countAll ?? 0 },
  ...PENDING.map((status) => ({
    value: status,
    label: supplyStatusLabel(status),
    count: filtered.value?.counts[status] ?? 0,
  })),
])

const brand = computed({
  get: () => filter.value.group ?? ALL,
  set: (value) => setFilter({ brand: value === ALL ? null : value }),
})

const {
  selected,
  setSelected,
  clearSelected,
  groupState,
  shopNameMissing,
  canOrder,
  blockedReason,
  openSheet,
  targetOf,
  markSelected,
} = useSupplySelection({ companyData, filtered, mark })
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('supply.title') }}</h1>
        <p v-if="tracking" class="text-muted-foreground text-sm">
          {{ $t('supply.total', { count: tracking.total }) }}
        </p>
      </div>
      <Button v-if="filtered && filtered.shown > 0" variant="outline" as-child>
        <RouterLink :to="{ name: 'supply-document', query: route.query }">
          <Printer aria-hidden="true" />{{ $t('supply.print') }}
        </RouterLink>
      </Button>
    </div>

    <QueryState
      :pending="companyData.isPending.value"
      :failed="companyData.isError.value"
      :error-text="messageFor(companyData.error.value, 'records.errors')"
      @retry="companyData.refetch()"
    >
      <div v-if="tracking && filtered" class="space-y-4">
        <!-- Süzgeçler tek kartta; açık iş bilgisi kartın alt şeridi. -->
        <Card class="gap-0 overflow-hidden p-0">
          <div class="flex flex-wrap items-center gap-3 px-4 py-3">
            <div class="relative w-full sm:w-72 xl:w-80">
              <Search
                class="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                type="search"
                class="pl-9"
                :model-value="filter.query"
                :placeholder="$t('supply.search')"
                :aria-label="$t('supply.search')"
                @update:model-value="setFilter({ q: String($event) })"
              />
            </div>
            <Select v-model="brand">
              <SelectTrigger class="w-full sm:w-56" :aria-label="$t('supply.brand')">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem :value="ALL">{{ $t('supply.allBrands') }}</SelectItem>
                <SelectItem v-for="group in tracking.groups" :key="group.key" :value="group.key">
                  {{ group.name }}
                </SelectItem>
              </SelectContent>
            </Select>
            <div class="flex flex-wrap gap-2" role="group" :aria-label="$t('supply.statusLabel')">
              <Button
                v-for="chip in chips"
                :key="chip.value ?? ALL"
                size="sm"
                :variant="filter.status === chip.value ? 'default' : 'outline'"
                :aria-pressed="filter.status === chip.value"
                class="rounded-full"
                @click="setFilter({ status: chip.value })"
              >
                {{ chip.label ?? $t('supply.statusAll') }}
                <span class="tabular-nums opacity-70">{{ chip.count }}</span>
              </Button>
            </div>
            <div class="flex items-center gap-2 sm:ml-auto">
              <Switch
                id="supply-urgent"
                :model-value="filter.urgentOnly"
                @update:model-value="setFilter({ urgent: $event ? '1' : null })"
              />
              <Label for="supply-urgent">{{ $t('supply.urgent') }}</Label>
            </div>
          </div>

          <p
            v-if="tracking.openUnorderedCount > 0"
            class="bg-muted/60 flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 text-sm"
          >
            {{
              $t(includeOpen ? 'supply.openShown' : 'supply.openHidden', {
                count: tracking.openUnorderedCount,
              })
            }}
            <Button
              size="sm"
              variant="outline"
              @click="setFilter({ open: includeOpen ? null : '1' })"
            >
              {{ $t(includeOpen ? 'supply.hide' : 'supply.show') }}
            </Button>
          </p>
        </Card>

        <ShopNameMissingNotice v-if="canWrite && shopNameMissing" />

        <EmptyState
          v-if="filtered.shown === 0"
          :text="$t(tracking.total === 0 ? 'supply.empty' : 'supply.noMatch')"
        />

        <Card v-for="group in filtered.groups" :key="group.key" class="gap-0 py-0">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <div class="min-w-0">
              <h2 class="font-semibold wrap-break-word">{{ group.name }}</h2>
              <p class="text-muted-foreground text-xs">
                {{ $t('supply.pending', { count: group.rows.length }) }}
                <template v-if="group.brand?.phone">
                  ·
                  <a :href="`tel:${group.brand.phone}`" class="touch-extend hover:underline">
                    {{ group.brand.phone }}
                  </a>
                </template>
              </p>
            </div>
            <div v-if="canWrite" class="flex flex-wrap items-center gap-3">
              <label class="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  v-slot="{ state }"
                  class="data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary data-[state=indeterminate]:text-primary-foreground size-5"
                  :model-value="groupState(group.rows)"
                  :aria-label="$t('supply.selectGroup', { name: group.name })"
                  @update:model-value="
                    setSelected(
                      group.rows.map((row) => row.key),
                      $event === true,
                    )
                  "
                >
                  <Minus v-if="state === 'indeterminate'" class="size-3.5" />
                  <Check v-else class="size-3.5" />
                </Checkbox>
                {{ $t('supply.selectAll') }}
              </label>
              <!-- Pasif düğme fare olayı almaz: ipucu saran öğededir. -->
              <span v-if="group.kind === 'brand'" :data-tip="blockedReason(group) ?? undefined">
                <Button
                  size="sm"
                  variant="outline"
                  :disabled="!canOrder(group)"
                  :aria-describedby="blockedReason(group) ? `sheet-why-${group.key}` : undefined"
                  @click="openSheet(group)"
                >
                  <Send aria-hidden="true" />{{ $t('records.document.supplier.button') }}
                </Button>
                <span v-if="blockedReason(group)" :id="`sheet-why-${group.key}`" class="sr-only">
                  {{ blockedReason(group) }}
                </span>
              </span>
            </div>
          </div>
          <ul class="divide-y">
            <SupplyRowItem
              v-for="row in group.rows"
              :key="row.key"
              :row="row"
              :selected="selected.has(row.key)"
              :writable="canWrite"
              :busy="busy"
              @toggle="setSelected([row.key], !selected.has(row.key))"
              @status="mark([targetOf(row)], $event)"
            />
          </ul>
        </Card>

        <!-- Sonuç mesajı ve seçim çubuğu altta sabit: uzun listede de görünür. -->
        <div
          v-if="error || outcome || (canWrite && selected.size > 0)"
          class="bg-background sticky bottom-0 z-10 space-y-2"
        >
          <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
          <AlertMessage v-if="outcome && outcome.warnings.length > 0" variant="warning">
            <p v-for="warning in outcome.warnings" :key="warning">{{ warning }}</p>
          </AlertMessage>
          <AlertMessage v-if="outcome?.done" variant="success">
            <span class="flex flex-wrap items-center justify-between gap-2">
              {{ outcome.done }}
              <span class="flex gap-2">
                <Button
                  v-if="outcome.written.length > 0"
                  size="sm"
                  variant="outline"
                  :disabled="busy"
                  @click="undo"
                >
                  {{ $t('supply.undo') }}
                </Button>
                <Button size="sm" variant="ghost" @click="dismiss">{{ $t('supply.close') }}</Button>
              </span>
            </span>
          </AlertMessage>
          <div
            v-if="canWrite && selected.size > 0"
            class="bg-background flex flex-wrap items-center gap-2 rounded-lg border p-3 shadow-lg"
            role="region"
            :aria-label="$t('supply.selected', { count: selected.size })"
          >
            <span class="mr-auto text-sm font-semibold">
              {{ $t('supply.selected', { count: selected.size }) }}
            </span>
            <Button
              v-for="status in MARK_STATUSES"
              :key="status"
              size="sm"
              :variant="status === 'in_shop' ? 'default' : 'outline'"
              :disabled="busy"
              @click="markSelected(status)"
            >
              {{ supplyStatusLabel(status) }}
            </Button>
            <Button size="sm" variant="ghost" :disabled="busy" @click="clearSelected">
              {{ $t('supply.cancel') }}
            </Button>
          </div>
        </div>
      </div>
    </QueryState>
  </div>
</template>
