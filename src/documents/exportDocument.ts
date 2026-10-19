import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { contractFileName, type OrderContract } from '../domain/contract';
import { documentTitle, type OrderDocument } from '../domain/document';
import { useCatalogStore } from '../store/catalogStore';
import { loadDocumentFontCss } from './documentFonts';
import { renderContractHtml } from './renderContractHtml';
import { renderDocumentHtml } from './renderDocumentHtml';

/**
 * Belgenin dışa aktarımı (PDF Belge B-c, Sözleşme + İmza S-j): yan etkili tek
 * yer. Hiçbir şey saklanmaz; PDF dosyası yalnız paylaşım için cache'te durur.
 * Paylaşım ya da yazdırma penceresini kapatmak hata sayılmaz. Teklif, föy ve
 * sözleşme aynı iki işlemden (`sharePdf`, `printHtml`) geçer; belgeye özgü olan
 * yalnız HTML'in kurulması, dosya adı ve paylaşım penceresi başlığı.
 */

/** Sayfa A4 dikey, pt (B-i). */
const PAGE = { width: 595, height: 842 } as const;

export class ShareUnavailableError extends Error {
  constructor() {
    super('Bu cihazda paylaşım kullanılamıyor.');
  }
}

/** Paylaşım için PDF üretir, cache'te `fileName` adına taşır, paylaşım sayfasını açar. */
async function sharePdf(html: string, fileName: string, dialogTitle: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html, width: PAGE.width, height: PAGE.height });
  const target = new File(Paths.cache, fileName);
  if (target.exists) target.delete();
  new File(uri).move(target);
  await shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
}

/** Sistem yazdırma penceresini açar ("PDF olarak kaydet" de orada). */
async function printHtml(html: string): Promise<void> {
  try {
    await Print.printAsync({ html });
  } catch (error) {
    // Kullanıcının pencereyi kapatması hata değildir.
    const message = error instanceof Error ? error.message : String(error);
    if (/cancel|did not complete|dismiss/i.test(message)) return;
    throw error;
  }
}

/** Logo basım anında ayardan okunur (anlık görüntüye girmez, Logo contract). */
function currentLogo(): string | null {
  return useCatalogStore.getState().settings.shopLogo;
}

async function orderHtml(doc: OrderDocument): Promise<string> {
  return renderDocumentHtml(doc, await loadDocumentFontCss(), currentLogo());
}

async function contractHtml(contract: OrderContract): Promise<string> {
  return renderContractHtml(contract, await loadDocumentFontCss(), currentLogo());
}

async function ensureShareAvailable(): Promise<void> {
  if (!(await isAvailableAsync())) throw new ShareUnavailableError();
}

/** Teklif / föy: `Teklif-<no>.pdf` / `Imalat-Foyu-<no>.pdf`. */
export async function shareOrderDocument(doc: OrderDocument): Promise<void> {
  await ensureShareAvailable();
  await sharePdf(await orderHtml(doc), doc.fileName, documentTitle(doc.kind));
}

export async function printOrderDocument(doc: OrderDocument): Promise<void> {
  await printHtml(await orderHtml(doc));
}

/** İmzalı sözleşme: `Sozlesme-<no>.pdf`. */
export async function shareContractDocument(contract: OrderContract, orderNumber: number): Promise<void> {
  await ensureShareAvailable();
  await sharePdf(await contractHtml(contract), contractFileName(orderNumber), 'Satış Sözleşmesi');
}

export async function printContractDocument(contract: OrderContract): Promise<void> {
  await printHtml(await contractHtml(contract));
}
