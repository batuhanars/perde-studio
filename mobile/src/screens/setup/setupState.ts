import { activeFabrics, type Fabric, type PleatType } from '@shared/domain/catalog';

/**
 * İlk kurulum ve "Başlangıç" kartının koşulları (saf, testli). Cihazdan bağımsız: telefon yalnız görünümü çizer.
 */

/** Bu cihazda bu üyeye ait kayıt. */
export interface SetupRecord {
  /** Kurulum "Şimdi Değil" ya da son sayfanın düğmeleriyle kapandı: bir daha açılmaz. */
  dismissed: boolean;
  /** Kart en az bir kez eksik görüldü: yerleşik firma "Kurulum tamam" görmesin. */
  cardSeen: boolean;
  cardClosed: boolean;
}

export const EMPTY_SETUP_RECORD: SetupRecord = { dismissed: false, cardSeen: false, cardClosed: false };

/** İlk eşitleme bitmeden karar verilmez: buluttaki ayar inmemiş firma "boş" sanılmasın. */
export function isSetupDecidable(input: { authEnabled: boolean; initialSyncDone: boolean; awaitingInitialUpload: boolean }): boolean {
  return !input.authEnabled || (input.initialSyncDone && !input.awaitingInitialUpload);
}

export interface SetupData {
  pleatTypes: readonly PleatType[];
  allowanceCm: number | null;
  fabrics: readonly Fabric[];
  jobCount: number;
}

const hasPleat = (data: SetupData) => data.pleatTypes.some((pleat) => pleat.archivedAt === null);

/** Üçü de boşsa: pile türü, pay ve katalog. */
export function isEmptyCompany(data: SetupData): boolean {
  return !hasPleat(data) && data.allowanceCm === null && activeFabrics(data.fabrics).length === 0;
}

export function shouldOpenSetup(input: { ready: boolean; readOnly: boolean; record: SetupRecord; data: SetupData }): boolean {
  return input.ready && !input.readOnly && !input.record.dismissed && isEmptyCompany(input.data);
}

export interface StartCardState {
  priceDone: boolean;
  catalogDone: boolean;
  jobDone: boolean;
  doneCount: number;
  allDone: boolean;
}

export function startCardState(data: SetupData): StartCardState {
  const priceDone = hasPleat(data) && data.allowanceCm !== null;
  const catalogDone = activeFabrics(data.fabrics).length > 0;
  const jobDone = data.jobCount > 0;
  const doneCount = [priceDone, catalogDone, jobDone].filter(Boolean).length;
  return { priceDone, catalogDone, jobDone, doneCount, allDone: doneCount === 3 };
}

export function isStartCardVisible(input: { ready: boolean; readOnly: boolean; record: SetupRecord; card: StartCardState }): boolean {
  const { ready, readOnly, record, card } = input;
  return ready && !readOnly && !record.cardClosed && (!card.allDone || record.cardSeen);
}
