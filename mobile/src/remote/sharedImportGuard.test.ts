import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Koruma testi (Web S1 contract §1a): `shared/` platformsuzdur. İçindeki her `.ts`
 * dosyası yalnız kendi içini (göreli yol) import eder; paket (`react`, `expo-*`,
 * `@supabase/*`, `node:*` …) ve `mobile/` / `panel/` import'u yoktur.
 */
const SHARED_ROOT = path.resolve(__dirname, '..', '..', '..', 'shared');
const SPEC_PATTERN = /(?:from|import|require|jest\.mock)\s*\(?\s*['"]([^'"]+)['"]/g;

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.(ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

function specsOf(file: string): string[] {
  return [...fs.readFileSync(file, 'utf8').matchAll(SPEC_PATTERN)].map((match) => match[1]);
}

describe('shared/ yalnız kendi içini import eder', () => {
  const files = listSourceFiles(SHARED_ROOT);

  it('tarama gerçekten dosya buluyor', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('her import göreli yoldur (paket, node:*, expo-crypto yok)', () => {
    const offenders = files.flatMap((file) =>
      specsOf(file)
        .filter((spec) => !spec.startsWith('.'))
        .map((spec) => `${path.relative(SHARED_ROOT, file)}: ${spec}`),
    );
    expect(offenders).toEqual([]);
  });

  it('göreli yollar shared/ dışına çıkmaz (mobile/ ve panel/ import yok)', () => {
    const offenders = files.flatMap((file) =>
      specsOf(file)
        .filter((spec) => spec.startsWith('.'))
        .filter((spec) => !path.resolve(path.dirname(file), spec).startsWith(SHARED_ROOT + path.sep))
        .map((spec) => `${path.relative(SHARED_ROOT, file)}: ${spec}`),
    );
    expect(offenders).toEqual([]);
  });
});
