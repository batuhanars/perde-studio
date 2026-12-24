<script setup lang="ts">
import type { SupportMessage } from '@/types/support'
import { useEventListener, usePreferredReducedMotion } from '@vueuse/core'
import { ArrowDown } from 'lucide-vue-next'
import { useArrivals } from '@/composables/useArrivals'
import { formatDateShort, formatDateTime } from '@/lib/format'

/** Yazışma e-posta gibi: tek kart içinde tam genişlikte iletiler. */
const props = defineProps<{
  messages: SupportMessage[]
  /** Yönetici e-posta hatasını da görür. */
  viewer: 'customer' | 'admin'
  /** Firma tarafının adı. */
  customerName: string
  /** Talep bu açılışta çekildi mi; öncesinde gelenler vurgulanmaz. */
  settled: boolean
}>()

const { t } = useI18n()

/** Bundan fazla iletide ilk ve son dışındakiler tek satıra katlanır. */
const UNFOLDED_MAX = 3
const opened = ref<ReadonlySet<string>>(new Set())

const sender = (m: SupportMessage) =>
  m.author === 'admin' ? t('support.studio') : props.customerName
const recipient = (m: SupportMessage) =>
  m.author === 'admin' ? props.customerName : t('support.studio')

/** Ekranda açık duran iletiler: yenisi gelince katlanmaz, yerinden oynamaz. */
const pinned = new Set<string>()
const foldable = (index: number) =>
  props.messages.length > UNFOLDED_MAX &&
  index > 0 &&
  index < props.messages.length - 1 &&
  !pinned.has(props.messages[index]!.id)
const isOpen = (m: SupportMessage, index: number) => !foldable(index) || opened.value.has(m.id)

function toggle(id: string): void {
  const next = new Set(opened.value)
  if (!next.delete(id)) next.add(id)
  opened.value = next
}

// Canlı gelen ileti (DR3): vurgu, duyuru ve kaydırma. Sayfa `main` içinde kayar.
const NEAR_BOTTOM_PX = 40
const ANNOUNCE_MS = 3000

const root = useTemplateRef<HTMLElement>('root')
const motion = usePreferredReducedMotion()
const scroller = shallowRef<HTMLElement | null>(null)
/** "Yeni mesaj" düğmesinin götüreceği ilk ileti. */
const pendingId = ref<string | null>(null)
const announced = ref('')
let announceTimer: ReturnType<typeof setTimeout> | undefined
let keptTop = -1

const own = (m: SupportMessage) => (props.viewer === 'admin') === (m.author === 'admin')
const element = (id: string) => root.value?.querySelector<HTMLElement>(`[data-message="${id}"]`)

/** DOM güncellenmeden önce ölçer: yazılan kutu ya da en alt yerinde kalır, başka durumda kaydırma yapılmaz. */
function keepPlace(incoming: SupportMessage[]): void {
  const area = scroller.value
  if (!area) return
  const active = document.activeElement
  const writing = active instanceof HTMLTextAreaElement
  const fieldTop = writing ? active.getBoundingClientRect().top : 0
  const distance = area.scrollHeight - area.clientHeight - area.scrollTop
  const atBottom = distance <= NEAR_BOTTOM_PX
  void nextTick(() => {
    if (writing) area.scrollTop += active.getBoundingClientRect().top - fieldTop
    else if (atBottom) area.scrollTop = area.scrollHeight - area.clientHeight - distance
    keptTop = area.scrollTop
    if (incoming.length > 0 && (writing || !atBottom)) pendingId.value ??= incoming[0]!.id
  })
}

const { fresh } = useArrivals(() => props.messages, {
  id: (m) => m.id,
  settled: () => props.settled,
  onArrive: (arrived) => {
    const ids = new Set(arrived.map((m) => m.id))
    const before = props.messages.filter((m) => !ids.has(m.id))
    const shown = before.length > UNFOLDED_MAX ? before.slice(-1) : before
    for (const m of shown) pinned.add(m.id)

    const incoming = arrived.filter((m) => !own(m))
    keepPlace(incoming)
    if (incoming.length === 0) return
    announced.value = t('support.newMessageFrom', { name: sender(incoming.at(-1)!) })
    clearTimeout(announceTimer)
    announceTimer = setTimeout(() => (announced.value = ''), ANNOUNCE_MS)
  },
})

const highlighted = (m: SupportMessage) => fresh.value.has(m.id) && !own(m)

function goToNew(): void {
  if (pendingId.value)
    element(pendingId.value)?.scrollIntoView({
      behavior: motion.value === 'reduce' ? 'auto' : 'smooth',
      block: 'nearest',
    })
  pendingId.value = null
}

// Kullanıcı iletiye kendisi inerse düğme kalkar (bizim yaptığımız kaydırma sayılmaz).
useEventListener(scroller, 'scroll', () => {
  const area = scroller.value
  if (!area || !pendingId.value || Math.abs(area.scrollTop - keptTop) < 2) return
  const target = element(pendingId.value)
  if (target && target.getBoundingClientRect().top < area.getBoundingClientRect().bottom - 40)
    pendingId.value = null
})

let previousAnchor = ''
onMounted(() => {
  scroller.value = root.value?.closest('main') ?? null
  if (!scroller.value) return
  // Tarayıcının kendi kaydırma çapası kapalı: yeri `keepPlace` korur.
  previousAnchor = scroller.value.style.overflowAnchor
  scroller.value.style.overflowAnchor = 'none'
})
onBeforeUnmount(() => {
  clearTimeout(announceTimer)
  if (scroller.value) scroller.value.style.overflowAnchor = previousAnchor
})
</script>

<template>
  <div ref="root">
    <p class="sr-only" aria-live="polite">{{ announced }}</p>
    <Card class="gap-0 overflow-hidden p-0">
      <ol class="divide-y">
        <li
          v-for="(message, index) in messages"
          :key="message.id"
          :data-message="message.id"
          :class="highlighted(message) && 'support-fresh support-enter'"
        >
          <component
            :is="foldable(index) ? 'button' : 'div'"
            :type="foldable(index) ? 'button' : undefined"
            :aria-expanded="foldable(index) ? isOpen(message, index) : undefined"
            class="flex w-full items-start gap-3 px-4 py-3 text-left"
            :class="
              foldable(index) &&
              'hover:bg-accent/50 focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-inset'
            "
            @click="foldable(index) && toggle(message.id)"
          >
            <span v-if="isOpen(message, index)" class="min-w-0 flex-1">
              <span class="text-foreground block text-sm font-semibold break-words">
                {{ sender(message) }}
                <Badge
                  v-if="highlighted(message)"
                  class="bg-alert-warning-border text-primary dark:text-primary-foreground ml-1 align-middle"
                >
                  {{ $t('support.newMark') }}
                </Badge>
              </span>
              <span class="text-muted-foreground block text-xs break-words">
                {{ $t('support.to', { name: recipient(message) }) }}
              </span>
            </span>
            <span v-else class="flex min-w-0 flex-1 items-baseline gap-2">
              <span class="text-foreground max-w-[45%] shrink-0 truncate text-sm font-medium">
                {{ sender(message) }}
              </span>
              <span class="text-muted-foreground min-w-0 truncate text-sm">{{ message.body }}</span>
            </span>
            <time
              :datetime="message.createdAt"
              class="text-muted-foreground shrink-0 text-xs whitespace-nowrap"
            >
              <!-- Katlı satırda dar ekranda saat düşer: gönderene ve metne yer kalsın. -->
              <template v-if="isOpen(message, index)">{{
                formatDateTime(message.createdAt)
              }}</template>
              <template v-else>
                <span class="sm:hidden">{{ formatDateShort(message.createdAt) }}</span>
                <span class="hidden sm:inline">{{ formatDateTime(message.createdAt) }}</span>
              </template>
            </time>
          </component>
          <p
            v-if="isOpen(message, index)"
            class="text-foreground px-4 pb-4 text-sm wrap-anywhere whitespace-pre-wrap"
          >
            {{ message.body }}
          </p>
          <p
            v-if="viewer === 'admin' && message.emailStatus === 'failed'"
            class="text-alert-warning px-4 pb-3 text-xs"
          >
            {{ $t(`support.emailFailed.${message.author}`) }}
          </p>
        </li>
      </ol>
    </Card>
    <Button
      v-if="pendingId"
      size="sm"
      class="fixed bottom-6 left-1/2 z-20 -translate-x-1/2 shadow-lg"
      @click="goToNew"
    >
      <ArrowDown class="size-4" aria-hidden="true" />
      {{ $t('support.newMessage') }}
    </Button>
  </div>
</template>
