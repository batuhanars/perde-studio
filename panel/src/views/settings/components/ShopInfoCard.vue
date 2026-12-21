<script setup lang="ts">
import { isLogoDataUri, shopInitials, type ShopSettings } from '@shared/domain/catalog'
import { partyTaxLine } from '@shared/domain/contract'
import ShopInfoFormSheet from './ShopInfoFormSheet.vue'

/**
 * Firma kartı (Web D10a §4.1-4.2): tabletteki `ShopInfoCard` görünümü; her sekmede üstte durur. Solda logo ya da baş
 * harfler, yanında ad, adres, telefon, vergi satırı; sağda "Düzenle" (yalnız ayar yazabilene).
 */
defineProps<{ settings: ShopSettings }>()
const { canWrite } = useSettingsWrite()
const formOpen = ref(false)
</script>

<template>
  <Card class="p-5">
    <div class="flex flex-wrap items-start gap-5">
      <div
        v-if="isLogoDataUri(settings.shopLogo)"
        class="bg-card flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border"
      >
        <img
          :src="settings.shopLogo"
          :alt="$t('settings.shop.logoAlt')"
          class="size-full object-contain p-1.5"
        />
      </div>
      <div
        v-else
        class="flex size-20 shrink-0 items-center justify-center rounded-2xl text-2xl font-bold"
        :class="settings.shopName === null ? 'bg-muted' : 'bg-primary/10 text-primary'"
      >
        {{ shopInitials(settings.shopName) }}
      </div>

      <div class="min-w-0 flex-1 basis-60 space-y-1">
        <h2 class="text-foreground text-xl font-bold">{{ settings.shopName ?? '—' }}</h2>
        <p class="text-muted-foreground text-sm whitespace-pre-line">
          {{ settings.shopAddress ?? '—' }}
        </p>
        <p class="text-foreground text-base font-medium tabular-nums">
          {{ settings.shopPhone ?? '—' }}
        </p>
        <p
          v-if="settings.shopTaxOffice !== null || settings.shopTaxNumber !== null"
          class="text-muted-foreground text-sm"
        >
          {{
            partyTaxLine({ taxOffice: settings.shopTaxOffice, taxNumber: settings.shopTaxNumber })
          }}
        </p>
        <p class="text-muted-foreground pt-1 text-xs">{{ $t('settings.shop.note') }}</p>
      </div>

      <Button v-if="canWrite" variant="outline" @click="formOpen = true">
        {{ $t('settings.shop.edit') }}
      </Button>
    </div>
    <div v-if="$slots.default" class="mt-5 border-t pt-4">
      <slot />
    </div>
    <ShopInfoFormSheet v-model:open="formOpen" :settings="settings" />
  </Card>
</template>
