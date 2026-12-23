<script setup lang="ts">
import type { SupportMessage } from '@/types/support'
import { formatDateShort, formatDateTime } from '@/lib/format'

/** Yazışma e-posta gibi: tek kart içinde tam genişlikte iletiler. */
const props = defineProps<{
  messages: SupportMessage[]
  /** Yönetici e-posta hatasını da görür. */
  viewer: 'customer' | 'admin'
  /** Firma tarafının adı. */
  customerName: string
}>()

const { t } = useI18n()

/** Bundan fazla iletide ilk ve son dışındakiler tek satıra katlanır. */
const UNFOLDED_MAX = 3
const opened = ref<ReadonlySet<string>>(new Set())

const sender = (m: SupportMessage) =>
  m.author === 'admin' ? t('support.studio') : props.customerName
const recipient = (m: SupportMessage) =>
  m.author === 'admin' ? props.customerName : t('support.studio')

const foldable = (index: number) =>
  props.messages.length > UNFOLDED_MAX && index > 0 && index < props.messages.length - 1
const isOpen = (m: SupportMessage, index: number) => !foldable(index) || opened.value.has(m.id)

function toggle(id: string): void {
  const next = new Set(opened.value)
  if (!next.delete(id)) next.add(id)
  opened.value = next
}
</script>

<template>
  <Card class="gap-0 overflow-hidden p-0">
    <ol class="divide-y">
      <li v-for="(message, index) in messages" :key="message.id">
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
</template>
