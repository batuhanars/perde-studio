<script setup lang="ts">
import type { ShopSettings } from '@shared/domain/catalog'
import NumberSettingField from './NumberSettingField.vue'

/**
 * Kumaş Payı sekmesi (Web D10b §3.4): tabletteki üç kart, aynı sırayla. Kumaş Payı (cm, ≥ 0), Miktar Kuralları
 * (en az plise m², en az mekanik m², yuvarlama adımı; > 0), Çizim Ayarları (jaluzi kurdele aralığı, cm; > 0). Boş
 * = kural yok. Kurallar yalnız ÖNERİYİ etkiler; mevcut satırların miktarı değişmez.
 */
defineProps<{ settings: ShopSettings }>()
</script>

<template>
  <Card class="gap-0 divide-y p-0">
    <section class="flex flex-col gap-6 space-y-3 p-5">
      <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('settings.allowance.allowanceTitle') }}
      </h3>
      <NumberSettingField
        id="fabric-allowance"
        setting-key="fabricAllowanceCm"
        :settings="settings"
        :label="$t('settings.allowance.allowanceLabel')"
        :unit="$t('settings.allowance.cm')"
        :invalid-text="$t('settings.allowance.allowanceInvalid')"
      />
      <p v-if="settings.fabricAllowanceCm === null" class="text-muted-foreground text-sm">
        {{ $t('settings.allowance.allowanceEmpty') }}
      </p>
      <p class="text-muted-foreground text-sm">{{ $t('settings.allowance.allowanceNote') }}</p>
    </section>

    <section class="flex flex-col gap-6 space-y-3 p-5">
      <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('settings.allowance.rulesTitle') }}
      </h3>
      <NumberSettingField
        id="min-plise"
        setting-key="minPliseM2"
        :settings="settings"
        :label="$t('settings.allowance.minPlise')"
        :unit="$t('settings.allowance.m2')"
        :invalid-text="$t('settings.allowance.ruleInvalid')"
      />
      <NumberSettingField
        id="min-mechanical"
        setting-key="minMechanicalM2"
        :settings="settings"
        :label="$t('settings.allowance.minMechanical')"
        :unit="$t('settings.allowance.m2')"
        :invalid-text="$t('settings.allowance.ruleInvalid')"
      />
      <NumberSettingField
        id="round-step"
        setting-key="quantityRoundStep"
        :settings="settings"
        :min-decimals="2"
        :label="$t('settings.allowance.roundStep')"
        :unit="$t('settings.allowance.stepUnit')"
        :invalid-text="$t('settings.allowance.ruleInvalid')"
      />
      <p class="text-muted-foreground text-sm">{{ $t('settings.allowance.rulesNote') }}</p>
    </section>

    <section class="flex flex-col gap-6 space-y-3 p-5">
      <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('settings.allowance.drawingTitle') }}
      </h3>
      <NumberSettingField
        id="ribbon-spacing"
        setting-key="ribbonSpacingCm"
        :settings="settings"
        :label="$t('settings.allowance.ribbon')"
        :unit="$t('settings.allowance.cm')"
        :invalid-text="$t('settings.allowance.ruleInvalid')"
      />
      <p class="text-muted-foreground text-sm">{{ $t('settings.allowance.drawingNote') }}</p>
    </section>
  </Card>
</template>
