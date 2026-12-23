<script setup lang="ts">
import type { SupportMessage } from '@/types/support'
import { formatDateTime } from '@/lib/format'

const props = defineProps<{
  messages: SupportMessage[]
  /** Bakan taraf: kendi mesajları sağda. Yönetici e-posta hatasını da görür. */
  viewer: 'customer' | 'admin'
  /** Firma tarafındaki mesajların adı (yönetici görünümünde firma adı). */
  customerName: string
}>()

const { t } = useI18n()
const name = (message: SupportMessage) =>
  message.author === 'admin' ? t('support.studio') : props.customerName
</script>

<template>
  <ol class="space-y-3">
    <li
      v-for="message in messages"
      :key="message.id"
      class="flex flex-col"
      :class="message.author === viewer ? 'items-end' : 'items-start'"
    >
      <div
        class="max-w-[90%] min-w-0 rounded-xl border p-3 sm:max-w-[80%]"
        :class="message.author === viewer ? 'bg-accent' : 'bg-card'"
      >
        <p class="text-muted-foreground flex flex-wrap gap-x-2 text-xs">
          <span class="text-foreground font-semibold">{{ name(message) }}</span>
          <time :datetime="message.createdAt">{{ formatDateTime(message.createdAt) }}</time>
        </p>
        <p class="text-foreground mt-1 text-sm break-words whitespace-pre-wrap">
          {{ message.body }}
        </p>
      </div>
      <p
        v-if="viewer === 'admin' && message.emailStatus === 'failed'"
        class="text-alert-warning mt-1 text-xs"
      >
        {{ $t(`support.emailFailed.${message.author}`) }}
      </p>
    </li>
  </ol>
</template>
