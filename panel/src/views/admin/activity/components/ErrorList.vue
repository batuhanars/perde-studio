<script setup lang="ts">
import { toast } from 'vue-sonner'
import type { ErrorRow } from '@/types/logs'
import { formatDateTime } from '@/lib/format'
import { useResolveError } from '@/composables/useAdminLogs'

defineProps<{ rows: ErrorRow[] }>()

const { t } = useI18n()
const resolve = useResolveError()
const { messageFor } = useErrorMessage()
const open = ref<number | null>(null)

/** Son görülme dışındaki ayrıntılar: sayı · kaynak + sürüm · firma. */
const meta = (row: ErrorRow) =>
  [
    t('logs.count', { count: row.count }),
    [t(`logs.source.${row.source}`), row.version].filter(Boolean).join(' '),
    row.companyName,
  ]
    .filter(Boolean)
    .join(' · ')

async function onResolve(id: number): Promise<void> {
  try {
    await resolve.mutateAsync(id)
    toast.success(t('logs.resolved'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <Card class="gap-0 p-0">
    <ul class="divide-border divide-y">
      <li v-for="row in rows" :key="row.id" class="space-y-2 px-4 py-3">
        <button
          type="button"
          class="w-full space-y-1 text-left"
          :aria-expanded="open === row.id"
          @click="open = open === row.id ? null : row.id"
        >
          <p class="text-foreground text-sm font-medium break-words">
            {{ row.kind }}: {{ row.message }}
          </p>
          <p class="text-muted-foreground text-xs break-words">
            <span class="tabular-nums">{{ formatDateTime(row.lastAt) }}</span>
            · {{ meta(row) }}
          </p>
        </button>
        <div v-if="open === row.id" class="space-y-2">
          <p v-if="row.route" class="text-muted-foreground text-xs break-all">
            {{ $t('logs.route') }}: {{ row.route }}
          </p>
          <pre
            v-if="row.stack"
            class="bg-muted text-foreground overflow-x-auto rounded-md p-3 text-xs"
            >{{ row.stack }}</pre>
          <p v-else class="text-muted-foreground text-xs">{{ $t('logs.noStack') }}</p>
        </div>
        <div class="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            :disabled="resolve.isPending.value"
            @click="onResolve(row.id)"
          >
            {{ $t('logs.resolve') }}
          </Button>
        </div>
      </li>
    </ul>
  </Card>
</template>
