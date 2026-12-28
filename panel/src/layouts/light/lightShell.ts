import { lazyView } from '@/lib/lazyView'

/** Sade yerleşim ayrı parça: bilgisayar indirmez. */
export const lightShell = lazyView(() => import('./LightShell.vue'))
