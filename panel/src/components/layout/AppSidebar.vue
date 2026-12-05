<script setup lang="ts">
import { PanelLeftClose } from 'lucide-vue-next'
import { navItems } from '@/lib/nav'

const route = useRoute()
const ui = useUiStore()
const { sidebarCollapsed } = storeToRefs(ui)
const { t } = useI18n()

function isActive(name: string): boolean {
  return route.name === name
}
</script>

<template>
  <div
    :class="[
      'border-sidebar-border bg-sidebar flex flex-col border-r transition-all duration-300',
      sidebarCollapsed ? 'w-16' : 'w-60',
    ]"
  >
    <div
      class="border-sidebar-border flex h-18 shrink-0 items-center border-b px-3"
      :class="sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5'"
    >
      <template v-if="!sidebarCollapsed">
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="56"
          height="56"
          class="size-14 shrink-0 rounded-lg"
        />
        <img
          src="/wordmark.png"
          alt=""
          width="82"
          height="31"
          class="h-[31px] w-auto min-w-0 flex-1 object-contain object-left dark:brightness-0 dark:invert"
        />
      </template>
      <button
        v-if="sidebarCollapsed"
        :title="t('layout.toggleSidebar')"
        class="flex shrink-0 items-center justify-center rounded-lg"
        @click="ui.toggleSidebar()"
      >
        <img
          src="/logo-badge.png"
          alt="Perde Studio"
          width="44"
          height="44"
          class="size-11 rounded-lg"
        />
      </button>
      <button
        v-else
        :title="t('layout.toggleSidebar')"
        class="text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent flex size-7 shrink-0 items-center justify-center rounded-md transition-colors"
        @click="ui.toggleSidebar()"
      >
        <PanelLeftClose class="size-4" />
      </button>
    </div>

    <nav class="flex-1 overflow-y-auto p-2">
      <TooltipProvider :delay-duration="300">
        <div class="space-y-0.5">
          <template v-for="item in navItems" :key="item.name">
            <Tooltip v-if="sidebarCollapsed">
              <TooltipTrigger as-child>
                <RouterLink
                  :to="item.path"
                  :class="[
                    'flex items-center justify-center rounded-lg p-2 transition-all duration-150',
                    isActive(item.name)
                      ? 'bg-primary/10 text-primary'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  ]"
                >
                  <component :is="item.icon" class="size-5 shrink-0" />
                </RouterLink>
              </TooltipTrigger>
              <TooltipContent side="right">{{ t(item.labelKey) }}</TooltipContent>
            </Tooltip>

            <RouterLink
              v-else
              :to="item.path"
              :class="[
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
                isActive(item.name)
                  ? 'bg-primary/10 text-primary font-semibold'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
              ]"
            >
              <component :is="item.icon" class="size-4.5 shrink-0" />
              <span class="truncate">{{ t(item.labelKey) }}</span>
            </RouterLink>
          </template>
        </div>
      </TooltipProvider>
    </nav>
  </div>
</template>
