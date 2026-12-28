import { buildImagePdf } from './imagePdf';

const page = (fill: number) => ({ jpeg: new Uint8Array([0xff, 0xd8, fill, 0xff, 0xd9]), width: 10, height: 14 });
const text = (bytes: Uint8Array): string => Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');

test('her görüntü bir sayfadır ve bayt bayt korunur', () => {
  const pdf = text(buildImagePdf([page(0x80), page(0xc3)]));
  expect(pdf.startsWith('%PDF-1.4')).toBe(true);
  expect(pdf).toContain('/Count 2 /Kids [3 0 R 6 0 R]');
  expect(pdf).toContain('\xff\xd8\x80\xff\xd9');
  expect(pdf).toContain('\xff\xd8\xc3\xff\xd9');
});

test('xref konumları nesnelerin gerçek yerini gösterir', () => {
  const pdf = text(buildImagePdf([page(0x80)]));
  const table = pdf.slice(pdf.lastIndexOf('xref\n0'));
  const offsets = [...table.matchAll(/^(\d{10}) 00000 n/gm)].map((match) => Number(match[1]));
  expect(offsets).toHaveLength(5);
  offsets.forEach((offset, index) => expect(pdf.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true));
  expect(pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)?.[1])).startsWith('xref')).toBe(true);
});
