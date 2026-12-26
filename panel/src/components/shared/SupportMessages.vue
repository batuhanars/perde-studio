<script setup lang="ts">
import type { SupportMessage } from '@/types/support'
import { useEventListener, usePreferredReducedMotion } from '@vueuse/core'
import { ArrowDown } from 'lucide-vue-next'
import { useArrivals } from '@/composables/useArrivals'
import { formatDateTime, formatMessageTime } from '@/lib/format'

/** Yazışma e-posta gibi: tek kart içinde tam genişlikte iletiler; varsayılan slot (cevap alanı) kartın altına oturur. */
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

/** Bundan fazla iletide ilk ve son dışındakiler açılışta tek satıra katlanır. */
const UNFOLDED_MAX = 3

const sender = (m: SupportMessage) =>
  m.author === 'admin' ? t('support.studio') : props.customerName
const recipient = (m: SupportMessage) =>
  m.author === 'admin' ? props.customerName : t('support.studio')

// Katlama açılışta bir kez kurulur: sonradan gelen ileti okunanları katlayıp yerinden oynatmaz.
const folded = ref<ReadonlySet<string>>(
  new Set(props.messages.length > UNFOLDED_MAX ? props.messages.slice(1, -1).map((m) => m.id) : []),
)

function toggle(id: string): void {
  const next = new Set(folded.value)
  if (!next.delete(id)) next.add(id)
  folded.value = next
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
      <div
        v-if="folded.size > 0"
        class="text-muted-foreground flex items-center justify-between gap-3 border-b px-4 py-1.5 text-xs sm:px-5"
      >
        {{ $t('support.foldedCount', { count: folded.size }) }}
        <Button variant="ghost" size="sm" @click="folded = new Set()">
          {{ $t('support.expandAll') }}
        </Button>
      </div>
      <ol class="divide-y">
        <li
          v-for="message in messages"
          :key="message.id"
          :data-message="message.id"
          :class="[
            message.author === 'admin' && 'bg-primary/[0.04] dark:bg-primary/10',
            highlighted(message) && 'support-fresh support-enter',
          ]"
        >
          <button
            type="button"
            :aria-expanded="!folded.has(message.id)"
            class="hover:bg-accent/40 focus-visible:ring-ring flex w-full cursor-pointer gap-3 px-4 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-inset sm:px-5"
            :class="folded.has(message.id) ? 'items-center py-2.5' : 'items-start pt-4 pb-3'"
            @click="toggle(message.id)"
          >
            <InitialsBadge
              :name="sender(message)"
              :solid="message.author === 'admin'"
              :class="folded.has(message.id) && 'scale-80'"
            />
            <span
              v-if="folded.has(message.id)"
              class="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-baseline sm:gap-3"
            >
              <span
                class="text-foreground truncate text-sm font-semibold sm:max-w-[45%] sm:shrink-0"
              >
                {{ sender(message) }}
              </span>
              <span class="text-muted-foreground min-w-0 truncate text-sm">{{ message.body }}</span>
            </span>
            <span v-else class="min-w-0 flex-1">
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
            <time
              :datetime="message.createdAt"
              :data-tip="formatDateTime(message.createdAt)"
              class="text-muted-foreground shrink-0 text-xs whitespace-nowrap tabular-nums"
              :class="!folded.has(message.id) && 'mt-0.5'"
            >
              {{
                folded.has(message.id)
                  ? formatMessageTime(message.createdAt)
                  : formatDateTime(message.createdAt)
              }}
            </time>
          </button>
          <p
            v-if="!folded.has(message.id)"
            class="text-foreground px-4 pb-5 text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap sm:pr-5 sm:pl-17"
            v-text="message.body"
          />
          <p
            v-if="viewer === 'admin' && message.emailStatus === 'failed'"
            class="text-alert-warning px-4 pb-3 text-xs sm:pl-17"
          >
            {{ $t(`support.emailFailed.${message.author}`) }}
          </p>
        </li>
      </ol>
      <slot />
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
