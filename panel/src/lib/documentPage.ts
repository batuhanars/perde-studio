/** Belge ekranlarının `DocumentPage`den kullandığı işler; sade görünümde `LightDocument` aynısını verir. */
export interface DocumentPageHandle {
  print: (fileName: string) => Promise<void>
  toPdf: (fileName: string) => Promise<File>
}

/** "Gönder" menüsü için dosya; ekran kapandıysa hata (menü "hazırlanamadı" der). */
export async function pdfOf(
  page: DocumentPageHandle | null | undefined,
  fileName: string | undefined,
): Promise<File> {
  if (!page || !fileName) throw new Error('belge yok')
  return page.toPdf(fileName)
}
