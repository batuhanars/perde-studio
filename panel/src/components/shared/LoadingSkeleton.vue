<script lang="ts">
/** Gelecek içeriğin biçimi. `rows`, `table`, `fields` kart çizmez (zaten kartın içinde); ötekiler sayfa düzeyidir. */
export type SkeletonVariant =
  | 'rows'
  | 'table'
  | 'fields'
  | 'list'
  | 'folder'
  | 'card'
  | 'cards'
  | 'report'
  | 'detail'
  | 'document'
  | 'calendar'
  | 'measure'
</script>

<script setup lang="ts">
/** Veri gelene kadar sayfanın yerini tutan iskelet; "Yükleniyor..." yazısının yerine geçer. */
withDefaults(defineProps<{ variant?: SkeletonVariant; count?: number }>(), {
  variant: 'list',
  count: 5,
})
</script>

<template>
  <div role="status" aria-busy="true" :aria-label="$t('common.loading')">
    <div v-if="variant === 'rows'" class="divide-y">
      <div v-for="i in count" :key="i" class="flex items-center gap-3 px-4 py-3.5">
        <Skeleton class="size-9 shrink-0 rounded-full" />
        <div class="min-w-0 flex-1 space-y-2">
          <Skeleton class="h-3.5 w-1/3" />
          <Skeleton class="h-3 w-1/2" />
        </div>
        <Skeleton class="h-5 w-16 shrink-0 rounded-full" />
      </div>
    </div>

    <div v-else-if="variant === 'table'" class="divide-y">
      <div v-for="i in count" :key="i" class="flex items-center gap-6 px-4 py-4">
        <Skeleton class="h-4 flex-2" />
        <Skeleton class="h-4 flex-1" />
        <Skeleton class="hidden h-4 flex-1 sm:block" />
        <Skeleton class="hidden h-4 flex-1 md:block" />
        <Skeleton class="h-4 w-16 shrink-0" />
      </div>
    </div>

    <div v-else-if="variant === 'fields'" class="space-y-5 p-5">
      <div v-for="i in count" :key="i" class="space-y-2">
        <Skeleton class="h-3.5 w-28" />
        <Skeleton class="h-9 w-full max-w-lg" />
      </div>
    </div>

    <div v-else-if="variant === 'list' || variant === 'folder'">
      <div
        v-if="variant === 'folder'"
        class="bg-muted relative z-10 -mb-px flex w-full gap-2 rounded-t-xl border border-b-0 p-2 sm:w-fit"
      >
        <Skeleton v-for="i in 3" :key="i" class="h-7 flex-1 sm:w-24 sm:flex-none" />
      </div>
      <Card
        class="gap-0 overflow-hidden p-0"
        :class="variant === 'folder' && 'rounded-t-none sm:rounded-tr-xl'"
      >
        <div class="border-b px-4 py-3">
          <Skeleton class="h-9 w-full sm:w-72" />
        </div>
        <LoadingSkeleton variant="rows" :count="count" />
      </Card>
    </div>

    <Skeleton v-else-if="variant === 'card'" class="h-32 rounded-xl" />

    <div v-else-if="variant === 'cards'" class="grid gap-4 md:grid-cols-2">
      <Skeleton v-for="i in 2" :key="i" class="h-72 rounded-xl" />
    </div>

    <div v-else-if="variant === 'report'" class="space-y-6">
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton v-for="i in 4" :key="i" class="h-32 rounded-xl" />
      </div>
      <div class="grid gap-6 xl:grid-cols-3">
        <Skeleton class="h-80 rounded-xl xl:col-span-2" />
        <Skeleton class="h-80 rounded-xl" />
      </div>
      <div class="grid gap-6 lg:grid-cols-2">
        <Skeleton class="h-64 rounded-xl" />
        <Skeleton class="h-64 rounded-xl" />
      </div>
    </div>

    <div v-else-if="variant === 'detail'" class="space-y-6">
      <div class="space-y-2">
        <Skeleton class="h-8 w-64 max-w-full" />
        <Skeleton class="h-4 w-40" />
      </div>
      <Skeleton class="h-36 rounded-xl" />
      <Card class="gap-0 overflow-hidden p-0">
        <LoadingSkeleton variant="rows" :count="count" />
      </Card>
    </div>

    <!-- `DocumentPage` ile aynı ölçü: A4 kâğıt. -->
    <div
      v-else-if="variant === 'document'"
      class="bg-muted/50 overflow-x-auto rounded-lg border p-4"
    >
      <div class="bg-card mx-auto h-[842px] w-full max-w-[595px] space-y-6 border p-8">
        <div class="flex justify-between gap-6">
          <Skeleton class="h-10 w-32" />
          <Skeleton class="h-10 w-24" />
        </div>
        <Skeleton class="h-24" />
        <Skeleton v-for="i in 8" :key="i" class="h-4" />
        <Skeleton class="ml-auto h-16 w-40" />
      </div>
    </div>

    <Card v-else-if="variant === 'calendar'" class="gap-0 overflow-hidden p-0">
      <div class="flex items-center gap-2 border-b px-4 py-3">
        <Skeleton class="size-9" />
        <Skeleton class="h-6 w-32" />
        <Skeleton class="size-9" />
      </div>
      <div class="bg-border grid grid-cols-7 gap-px">
        <div v-for="i in 35" :key="i" class="bg-card h-16 p-2 md:h-24">
          <Skeleton class="size-5 rounded-full" />
        </div>
      </div>
    </Card>

    <!-- Tam ekran ölçü ekranı: üst çubuk, oda listesi, tuval. -->
    <div v-else class="flex h-screen flex-col">
      <div class="flex h-[68px] shrink-0 items-center gap-3 border-b px-5">
        <Skeleton class="size-12 shrink-0 rounded-xl" />
        <div class="space-y-2">
          <Skeleton class="h-5 w-44" />
          <Skeleton class="h-3 w-28" />
        </div>
      </div>
      <div class="flex min-h-0 flex-1">
        <div class="hidden w-60 shrink-0 space-y-3 border-r p-4 md:block">
          <Skeleton v-for="i in 4" :key="i" class="h-16 rounded-xl" />
        </div>
        <div class="flex min-w-0 flex-1 items-center justify-center p-8">
          <Skeleton class="h-1/2 w-full max-w-2xl rounded-xl" />
        </div>
      </div>
    </div>
  </div>
</template>
