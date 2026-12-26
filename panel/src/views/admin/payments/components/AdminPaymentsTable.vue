<script setup lang="ts">
import { TriangleAlert } from 'lucide-vue-next'
import type { AdminPaymentNotice } from '@/types/api'
import { formatDateTime, formatMoney } from '@/lib/format'

defineProps<{ notices: AdminPaymentNotice[]; busy: boolean }>()
defineEmits<{ approve: [AdminPaymentNotice]; reject: [AdminPaymentNotice] }>()
</script>

<template>
  <!-- Dar ekranda (xl altı) kart listesi: işlem düğmeleri hep görünür. -->
  <ul class="divide-y xl:hidden">
    <li v-for="n in notices" :key="n.id" class="space-y-3 p-4">
      <div class="flex items-start justify-between gap-3">
        <RouterLink
          :to="{ name: 'admin-company', params: { id: n.companyId } }"
          class="text-foreground font-semibold break-words hover:underline"
        >
          {{ n.companyName }}
        </RouterLink>
        <span class="shrink-0 font-mono text-sm">{{ n.paymentReference }}</span>
      </div>
      <dl class="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
        <div>
          <dt class="text-muted-foreground text-xs">{{ $t('admin.payments.columns.plan') }}</dt>
          <dd>{{ n.planName }}</dd>
        </div>
        <div>
          <dt class="text-muted-foreground text-xs">{{ $t('admin.payments.columns.date') }}</dt>
          <dd>{{ formatDateTime(n.createdAt) }}</dd>
        </div>
        <div>
          <dt class="text-muted-foreground text-xs">
            {{ $t('admin.payments.columns.reported') }}
          </dt>
          <dd class="font-semibold">{{ formatMoney(n.amountTry) }}</dd>
        </div>
        <div>
          <dt class="text-muted-foreground text-xs">{{ $t('admin.payments.columns.price') }}</dt>
          <dd :class="n.amountTry !== n.planPriceTry ? 'text-alert-warning font-semibold' : ''">
            <TriangleAlert
              v-if="n.amountTry !== n.planPriceTry"
              class="mr-1 inline size-3.5 align-text-bottom"
              aria-hidden="true"
            />
            {{ formatMoney(n.planPriceTry) }}
          </dd>
        </div>
        <div v-if="n.note" class="col-span-2">
          <dt class="text-muted-foreground text-xs">{{ $t('admin.payments.columns.note') }}</dt>
          <dd class="break-words">{{ n.note }}</dd>
        </div>
      </dl>
      <div v-if="n.status === 'pending'" class="flex gap-2">
        <Button class="flex-1" :disabled="busy" @click="$emit('approve', n)">
          {{ $t('admin.payments.approve') }}
        </Button>
        <Button class="flex-1" variant="outline" :disabled="busy" @click="$emit('reject', n)">
          {{ $t('admin.payments.reject') }}
        </Button>
      </div>
      <PaymentStatusBadge v-else :status="n.status" />
    </li>
  </ul>

  <div class="hidden xl:block">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{{ $t('admin.payments.columns.company') }}</TableHead>
          <TableHead>{{ $t('admin.payments.columns.plan') }}</TableHead>
          <TableHead class="text-right">{{ $t('admin.payments.columns.reported') }}</TableHead>
          <TableHead class="text-right">{{ $t('admin.payments.columns.price') }}</TableHead>
          <TableHead>{{ $t('admin.payments.columns.date') }}</TableHead>
          <TableHead>{{ $t('admin.payments.columns.note') }}</TableHead>
          <TableHead>{{ $t('admin.payments.columns.action') }}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-for="n in notices" :key="n.id">
          <TableCell class="font-medium">
            <RouterLink
              :to="{ name: 'admin-company', params: { id: n.companyId } }"
              class="group flex items-center gap-3"
            >
              <InitialsBadge :name="n.companyName" />
              <span>
                <span class="block font-semibold group-hover:underline">{{ n.companyName }}</span>
                <span class="text-muted-foreground block font-mono text-xs font-normal">{{
                  n.paymentReference
                }}</span>
              </span>
            </RouterLink>
          </TableCell>
          <TableCell>{{ n.planName }}</TableCell>
          <TableCell class="text-right whitespace-nowrap">{{ formatMoney(n.amountTry) }}</TableCell>
          <TableCell
            :class="[
              'text-right whitespace-nowrap',
              n.amountTry !== n.planPriceTry ? 'text-alert-warning font-semibold' : '',
            ]"
            :data-tip="
              n.amountTry !== n.planPriceTry ? $t('admin.payments.priceDiffers') : undefined
            "
          >
            <TriangleAlert
              v-if="n.amountTry !== n.planPriceTry"
              class="mr-1 inline size-3.5 align-text-bottom"
              aria-hidden="true"
            />
            {{ formatMoney(n.planPriceTry) }}
          </TableCell>
          <TableCell class="whitespace-nowrap">{{ formatDateTime(n.createdAt) }}</TableCell>
          <TableCell class="max-w-56 min-w-32 break-words whitespace-normal">
            {{ n.note ?? '—' }}
          </TableCell>
          <TableCell class="whitespace-nowrap">
            <div v-if="n.status === 'pending'" class="flex gap-2">
              <Button size="sm" :disabled="busy" @click="$emit('approve', n)">
                {{ $t('admin.payments.approve') }}
              </Button>
              <Button size="sm" variant="outline" :disabled="busy" @click="$emit('reject', n)">
                {{ $t('admin.payments.reject') }}
              </Button>
            </div>
            <PaymentStatusBadge v-else :status="n.status" />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </div>
</template>
