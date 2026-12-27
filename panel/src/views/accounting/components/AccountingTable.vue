<script setup lang="ts">
import { ChevronDown, ChevronRight } from 'lucide-vue-next'
import type { RouteLocationRaw } from 'vue-router'

export interface AccountingColumn {
  label: string
  /** Sağa yaslı (sayı/tarih). */
  end?: boolean
}

export interface AccountingRow {
  key: string
  cells: string[]
  /** İlk dolu bağlantı hücresi ve satır tıklaması buraya götürür. */
  to: RouteLocationRaw
  /** Bağlantı hücresinin sırası. */
  linkCell: number
  /** Verilirse satır açılır (müşteri → işleri); tıklama açar, bağlantı yine götürür. */
  children?: AccountingRow[]
}

const props = defineProps<{
  columns: AccountingColumn[]
  rows: AccountingRow[]
  /** Tablo altı toplam: her zaman bütün satırlardan. */
  totals: string[]
  emptyText: string
}>()

const router = useRouter()
const { page, pageCount, visible: pageRows } = usePagedList(() => props.rows)
const open = ref(new Set<string>())

const visible = computed(() =>
  pageRows.value.flatMap((row) => [
    { row, child: false },
    ...(row.children && open.value.has(row.key)
      ? row.children.map((entry) => ({ row: entry, child: true }))
      : []),
  ]),
)

function toggle(key: string): void {
  const next = new Set(open.value)
  if (!next.delete(key)) next.add(key)
  open.value = next
}

function activate(row: AccountingRow): void {
  if (row.children) toggle(row.key)
  else void router.push(row.to)
}
</script>

<template>
  <!-- Kök `Card`: klasör sekmesine (`FolderTabs`) yapışır. -->
  <Card class="gap-0 overflow-hidden p-0">
    <EmptyState v-if="rows.length === 0" bare :text="emptyText" />
    <template v-else>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead
              v-for="column in columns"
              :key="column.label"
              :class="column.end && 'text-right'"
            >
              {{ column.label }}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="{ row, child } in visible"
            :key="row.key"
            :class="['cursor-pointer', child && 'bg-muted/40']"
            @click="activate(row)"
          >
            <TableCell
              v-for="(cell, i) in row.cells"
              :key="i"
              :class="[
                columns[i]?.end && 'text-right tabular-nums',
                child && i === 0 && 'pl-9 xl:pl-11',
              ]"
            >
              <span class="inline-flex items-center gap-1">
                <button
                  v-if="row.children && i === 0"
                  type="button"
                  class="hover:bg-accent rounded p-0.5"
                  :aria-expanded="open.has(row.key)"
                  :aria-label="$t('accounting.toggleJobs', { name: cell })"
                  @click.stop="toggle(row.key)"
                >
                  <ChevronDown v-if="open.has(row.key)" class="size-4" />
                  <ChevronRight v-else class="size-4" />
                </button>
                <RouterLink
                  v-if="i === row.linkCell"
                  :to="row.to"
                  class="underline-offset-4 hover:underline"
                  @click.stop
                >
                  {{ cell }}
                </RouterLink>
                <template v-else>{{ cell }}</template>
              </span>
            </TableCell>
          </TableRow>
          <TableRow class="bg-muted/60 font-semibold">
            <TableCell
              v-for="(cell, i) in totals"
              :key="i"
              :class="columns[i]?.end && 'text-right tabular-nums'"
            >
              {{ cell }}
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <ListPager v-model:page="page" :page-count="pageCount" class="border-t px-4 py-3" />
    </template>
  </Card>
</template>
