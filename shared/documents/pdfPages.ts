/** Uzun belgeyi A4 sayfalara böler. Saf; ölçü birimi çağıranın (panelde CSS px). */

/** Ortasından kesilmeyecek aralık (satır, çizim, `break-inside: avoid` kutu). */
export interface KeepRange {
  top: number;
  bottom: number;
}

export interface PageSlice {
  start: number;
  end: number;
}

export interface PagePlanInput {
  start: number;
  end: number;
  /** Bir sayfaya sığan içerik yüksekliği. */
  pageHeight: number;
  keep: readonly KeepRange[];
  /** Yeni sayfadan başlayan yerler (`break-before: page`). */
  breaks: readonly number[];
}

/** Yuvarlama payı: kenarı tam sınıra denk gelen kutu bölünmüş sayılmaz. */
const EPSILON = 0.5;

/** Kesim yeri; bölünmez kutuya denk gelirse kutunun üstüne çıkar. Sayfadan uzun kutu bölünür. */
function cutBefore(start: number, limit: number, pageHeight: number, keep: readonly KeepRange[]): number {
  let cut = limit;
  for (;;) {
    const hit = keep.find((range) => range.top < cut - EPSILON && range.bottom > cut + EPSILON && range.bottom - range.top <= pageHeight && range.top > start + EPSILON);
    if (hit === undefined) return cut;
    cut = hit.top;
  }
}

export function planPages({ start, end, pageHeight, keep, breaks }: PagePlanInput): PageSlice[] {
  if (pageHeight <= 0) return [{ start, end }];
  const sorted = [...breaks].sort((a, b) => a - b);
  const pages: PageSlice[] = [];
  let from = start;
  do {
    const forced = sorted.find((at) => at > from + EPSILON && at < end);
    const sectionEnd = forced ?? end;
    const limit = from + pageHeight;
    const to = sectionEnd <= limit + EPSILON ? sectionEnd : cutBefore(from, limit, pageHeight, keep);
    pages.push({ start: from, end: to });
    from = to;
  } while (from < end - EPSILON);
  return pages;
}
