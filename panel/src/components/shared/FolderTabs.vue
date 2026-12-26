<script setup lang="ts" generic="T extends string">
/**
 * Klasör sekmesi: sekmelerin gri zemini alttaki karta oturur, ikisi tek parça görünür. Slot'un kökü bir `Card` olmalı;
 * üst köşeleri burada düzlenir, şerit 1 px bindirmeyle kartın üst çizgisini kapatır.
 */
defineProps<{ items: readonly { value: T; label: string; count?: number }[] }>()
const model = defineModel<T>({ required: true })
</script>

<template>
  <div class="[&>[data-slot=card]]:rounded-t-none sm:[&>[data-slot=card]]:rounded-tr-xl">
    <Tabs v-model="model" class="relative z-10 -mb-px gap-0">
      <TabsList
        class="h-auto w-full flex-wrap rounded-t-xl rounded-b-none border border-b-0 p-1.5 sm:w-fit"
      >
        <TabsTrigger v-for="item in items" :key="item.value" :value="item.value" class="group">
          {{ item.label }}
          <span
            v-if="item.count !== undefined"
            class="text-muted-foreground group-data-[state=active]:bg-primary/10 group-data-[state=active]:text-primary rounded-full px-1.5 text-xs font-semibold tabular-nums"
          >
            {{ item.count }}
          </span>
        </TabsTrigger>
      </TabsList>
    </Tabs>
    <slot />
  </div>
</template>
