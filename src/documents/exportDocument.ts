import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { documentTitle, type OrderDocument } from '../domain/document';
import { loadDocumentFontCss } from './documentFonts';
import { renderDocumentHtml } from './renderDocumentHtml';

/**
 * Belgenin dışa aktarımı (PDF Belge B-c): yan etkili tek yer. Hiçbir şey
 * saklanmaz; PDF dosyası yalnız paylaşım için cache'te durur. Paylaşım ya da
 * yazdırma penceresini kapatmak hata sayılmaz.
 */

/** Sayfa A4 dikey, pt (B-i). */
const PAGE = { width: 595, height: 842 } as const;

export class ShareUnavailableError extends Error {
  constructor() {
    super('Bu cihazda paylaşım kullanılamıyor.');
  }
}

async function htmlOf(doc: OrderDocument): Promise<string> {
  return renderDocumentHtml(doc, await loadDocumentFontCss());
}

/** PDF üretir, cache'te `Teklif-<no>.pdf` / `Imalat-Foyu-<no>.pdf` adına taşır, paylaşım sayfasını açar. */
export async function shareOrderDocument(doc: OrderDocument): Promise<void> {
  if (!(await isAvailableAsync())) throw new ShareUnavailableError();
  const html = await htmlOf(doc);
  const { uri } = await Print.printToFileAsync({ html, width: PAGE.width, height: PAGE.height });
  const target = new File(Paths.cache, doc.fileName);
  if (target.exists) target.delete();
  new File(uri).move(target);
  await shareAsync(target.uri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: documentTitle(doc.kind),
  });
}

/** Sistem yazdırma penceresini açar ("PDF olarak kaydet" de orada). */
export async function printOrderDocument(doc: OrderDocument): Promise<void> {
  const html = await htmlOf(doc);
  try {
    await Print.printAsync({ html });
  } catch (error) {
    // Kullanıcının pencereyi kapatması hata değildir.
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel|did not complete|dismiss/i.test(message)) return;
    throw error;
  }
}
