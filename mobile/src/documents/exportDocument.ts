import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { isAvailableAsync, shareAsync } from 'expo-sharing';

import { contractFileName, type OrderContract } from '@shared/domain/contract';
import { documentTitle, type OrderDocument } from '@shared/domain/document';
import { useCatalogStore } from '../store/catalogStore';
import { loadDocumentFontCss } from './documentFonts';
import { renderContractHtml } from '@shared/documents/renderContractHtml';
import { renderDocumentHtml } from '@shared/documents/renderDocumentHtml';
import { renderSupplierSheetHtml } from '@shared/documents/renderSupplierSheetHtml';
import type { SupplierSheet } from '@shared/domain/supplierSheet';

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

/**
 * PDF üretir (A4) ve cache'te `fileName` adına taşır. Paylaş ve Yazdır aynı
 * dosyayı kullanır (Teslim Revize A-f): Android'de `printAsync({ html })` belgeye
 * sabit "Document" adı verir, `uri` ile verilince ad dosyadan gelir.
 */
async function makePdf(html: string, fileName: string): Promise<File> {
  const { uri } = await Print.printToFileAsync({ html, width: PAGE.width, height: PAGE.height });
  const target = new File(Paths.cache, fileName);
  if (target.exists) target.delete();
  new File(uri).move(target);
  return target;
}

/** Paylaşım için PDF üretir, paylaşım sayfasını açar. */
async function sharePdf(html: string, fileName: string, dialogTitle: string): Promise<void> {
  const target = await makePdf(html, fileName);
  await shareAsync(target.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle });
}

/** Sistem yazdırma penceresini açar ("PDF olarak kaydet" de orada); önerilen ad `fileName`. */
async function printHtml(html: string, fileName: string): Promise<void> {
  try {
    const target = await makePdf(html, fileName);
    await Print.printAsync({ uri: target.uri });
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

async function sheetHtml(sheet: SupplierSheet): Promise<string> {
  return renderSupplierSheetHtml(sheet, await loadDocumentFontCss(), currentLogo());
}

async function contractHtml(contract: OrderContract): Promise<string> {
  return renderContractHtml(contract, await loadDocumentFontCss(), currentLogo());
}

async function ensureShareAvailable(): Promise<void> {
  if (!(await isAvailableAsync())) throw new ShareUnavailableError();
}

/** Teklif / föy: `teklif-<ad>.pdf` / `imalat-foyu-<ad>.pdf`. */
export async function shareOrderDocument(doc: OrderDocument): Promise<void> {
  await ensureShareAvailable();
  await sharePdf(await orderHtml(doc), doc.fileName, documentTitle(doc.kind));
}

export async function printOrderDocument(doc: OrderDocument): Promise<void> {
  await printHtml(await orderHtml(doc), doc.fileName);
}

/** İmzalı sözleşme: `sozlesme-<ad>.pdf`. */
export async function shareContractDocument(
  contract: OrderContract,
  customerName: string | null,
  sequence = 1,
): Promise<void> {
  await ensureShareAvailable();
  await sharePdf(await contractHtml(contract), contractFileName(customerName, sequence), 'Satış Sözleşmesi');
}

export async function printContractDocument(
  contract: OrderContract,
  customerName: string | null,
  sequence = 1,
): Promise<void> {
  await printHtml(await contractHtml(contract), contractFileName(customerName, sequence));
}

/** Sipariş Föyü (Teslim Revize BH): `siparis-foyu-<marka>-<no>.pdf`. */
export async function shareSupplierSheet(sheet: SupplierSheet): Promise<void> {
  await ensureShareAvailable();
  await sharePdf(await sheetHtml(sheet), sheet.fileName, 'Sipariş Föyü');
}

export async function printSupplierSheet(sheet: SupplierSheet): Promise<void> {
  await printHtml(await sheetHtml(sheet), sheet.fileName);
}

export async function previewSupplierSheet(sheet: SupplierSheet): Promise<string> {
  return (await makePdf(await sheetHtml(sheet), sheet.fileName)).uri;
}

/** Önizleme (Teslim Revize W): Paylaş/Yazdır'la aynı PDF'i üretir, dosya `uri`'sini döner; paylaşım açılmaz. */
export async function previewOrderDocument(doc: OrderDocument): Promise<string> {
  return (await makePdf(await orderHtml(doc), doc.fileName)).uri;
}

export async function previewContractDocument(
  contract: OrderContract,
  customerName: string | null,
  sequence = 1,
): Promise<string> {
  return (await makePdf(await contractHtml(contract), contractFileName(customerName, sequence))).uri;
}

