<script setup lang="ts">
import type { BillingInfo } from '@/types/api'
import { formatIban } from '@/lib/format'
import PayCopyRow from './PayCopyRow.vue'

defineProps<{ billing: BillingInfo; amountLabel: string }>()
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-foreground text-base font-semibold">{{ $t('packages.pay.bankTitle') }}</h2>
    <dl class="space-y-4">
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('packages.pay.holder') }}</dt>
        <dd class="text-foreground text-base font-semibold break-words">
          {{ billing.accountHolder }}
        </dd>
      </div>
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('packages.pay.bank') }}</dt>
        <dd class="text-foreground text-base font-semibold break-words">{{ billing.bankName }}</dd>
      </div>
      <PayCopyRow
        :label="$t('packages.pay.iban')"
        :display="formatIban(billing.iban)"
        :copy-value="billing.iban"
      />
      <div>
        <dt class="text-muted-foreground text-xs font-medium">{{ $t('packages.pay.amount') }}</dt>
        <dd class="text-foreground text-base font-semibold">{{ amountLabel }}</dd>
      </div>
      <PayCopyRow
        v-if="billing.paymentReference"
        :label="$t('packages.pay.reference')"
        :display="billing.paymentReference"
      />
    </dl>
  </Card>
</template>
