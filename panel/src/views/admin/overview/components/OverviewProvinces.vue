<script setup lang="ts">
import { ArrowLeft } from 'lucide-vue-next'
import type { AdminCompanyRow } from '@/types/api'
import { groupByProvince } from '@/lib/adminOverview'

/** Firmaların il haritası; ile (haritada ya da listede) basınca yanda o ilin firmaları açılır. */
const props = defineProps<{ companies: AdminCompanyRow[] }>()

const { t } = useI18n()
const selected = ref<number | null>(null)

const provinces = computed(() => groupByProvince(props.companies))
const values = computed(() =>
  Object.fromEntries(provinces.value.groups.map((g) => [g.plate, g.companies.length])),
)
const current = computed(() => provinces.value.groups.find((g) => g.plate === selected.value))
const max = computed(() => provinces.value.groups[0]?.companies.length ?? 1)

const countText = (count: number) => t('admin.overview.companyCount', { count })
</script>

<template>
  <Card class="grid gap-0 overflow-hidden p-0 lg:grid-cols-[minmax(0,1fr)_20rem]">
    <div class="min-w-0 p-5">
      <h2 class="text-foreground text-sm font-semibold">{{ $t('admin.overview.map') }}</h2>
      <p class="text-muted-foreground mt-0.5 mb-3 text-xs">
        {{ $t('admin.overview.provinceCount', { count: provinces.groups.length }) }}
        <template v-if="provinces.unknown.length > 0">
          · {{ $t('admin.overview.unknownCity', { count: provinces.unknown.length }) }}
        </template>
      </p>
      <TurkeyMap
        v-model:selected="selected"
        :values="values"
        :label="$t('admin.overview.map')"
        :format="countText"
        :empty-text="$t('admin.overview.noCompany')"
      />
    </div>

    <!-- Geniş ekranda kartın boyunu harita belirler: liste o boyu doldurur, taşarsa kendi içinde kayar. -->
    <div class="relative min-w-0 border-t lg:border-t-0 lg:border-l">
      <div class="flex flex-col lg:absolute lg:inset-0">
        <template v-if="current">
          <div class="flex items-center gap-2 border-b px-3 py-3">
            <Button
              variant="ghost"
              size="icon"
              :aria-label="$t('admin.overview.allProvinces')"
              @click="selected = null"
            >
              <ArrowLeft class="size-4" aria-hidden="true" />
            </Button>
            <h3 class="text-foreground flex-1 text-sm font-semibold">{{ current.name }}</h3>
            <span class="text-muted-foreground pr-2 text-xs">
              {{ countText(current.companies.length) }}
            </span>
          </div>
          <ul
            class="divide-border/60 max-h-96 divide-y overflow-y-auto lg:max-h-none lg:min-h-0 lg:flex-1"
          >
            <li v-for="c in current.companies" :key="c.id">
              <RouterLink
                :to="{ name: 'admin-company', params: { id: c.id } }"
                class="hover:bg-muted/50 flex items-center gap-3 px-5 py-2.5 transition-colors"
              >
                <InitialsBadge :name="c.name" />
                <span class="text-foreground min-w-0 flex-1 truncate text-sm font-semibold">
                  {{ c.name }}
                </span>
                <AdminPlanBadge :plan-code="c.planCode" :status="c.status" />
              </RouterLink>
            </li>
          </ul>
        </template>

        <template v-else>
          <h3 class="text-foreground border-b px-5 py-4 text-sm font-semibold">
            {{ $t('admin.overview.provinces') }}
          </h3>
          <EmptyState
            v-if="provinces.groups.length === 0"
            bare
            :text="$t('admin.overview.noProvince')"
          />
          <ul v-else class="max-h-96 overflow-y-auto py-2 lg:max-h-none lg:min-h-0 lg:flex-1">
            <li v-for="g in provinces.groups" :key="g.plate">
              <button
                type="button"
                class="hover:bg-muted/50 w-full space-y-1.5 px-5 py-2 text-left text-sm transition-colors"
                @click="selected = g.plate"
              >
                <span class="flex items-center justify-between gap-3">
                  <span class="text-foreground truncate font-medium">{{ g.name }}</span>
                  <span class="tabular-nums">{{ g.companies.length }}</span>
                </span>
                <span class="bg-muted block h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                  <span
                    class="bg-chart-1 block h-full rounded-full"
                    :style="{ width: `${(g.companies.length / max) * 100}%` }"
                  />
                </span>
              </button>
            </li>
          </ul>
        </template>
      </div>
    </div>
  </Card>
</template>
