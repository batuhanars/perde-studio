<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { crumbOverride, crumbTrail } from '@/lib/breadcrumb'

const route = useRoute()
const { t } = useI18n()

interface Crumb {
  name: string
  label: string
  to: RouteLocationRaw
}

const crumbs = computed<Crumb[]>(() => {
  const matched = route.matched
    .filter((r) => r.meta.titleKey)
    .map((r, i, all) => ({
      name: String(r.name ?? ''),
      label:
        i === all.length - 1 && crumbOverride.value
          ? crumbOverride.value
          : t(r.meta.titleKey as string),
      to: (r.path || '/') as RouteLocationRaw,
    }))
  const last = matched.at(-1)
  if (!last || crumbTrail.value.length === 0) return matched
  const trail = crumbTrail.value.map((item, i) => ({
    name: `trail-${i}`,
    label: item.label,
    to: item.to,
  }))
  return [...matched.slice(0, -1), ...trail, last]
})
</script>

<template>
  <Breadcrumb>
    <BreadcrumbList>
      <template v-for="(crumb, i) in crumbs" :key="crumb.name">
        <BreadcrumbItem>
          <BreadcrumbLink v-if="i < crumbs.length - 1" as-child>
            <RouterLink :to="crumb.to">{{ crumb.label }}</RouterLink>
          </BreadcrumbLink>
          <BreadcrumbPage v-else>{{ crumb.label }}</BreadcrumbPage>
        </BreadcrumbItem>
        <BreadcrumbSeparator v-if="i < crumbs.length - 1" />
      </template>
    </BreadcrumbList>
  </Breadcrumb>
</template>
