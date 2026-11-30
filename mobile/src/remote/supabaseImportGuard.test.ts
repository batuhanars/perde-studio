import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Koruma testi (Kimlik K2, contract §10/8; CLAUDE.md kural 5): `@supabase/*`
 * yalnız `src/remote/` içinde import edilir. Kural ileride sessizce kırılmasın.
 */
const SRC_ROOT = path.resolve(__dirname, '..');
const REMOTE_DIR = path.resolve(__dirname);
const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]@supabase\//;

function listSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) ? [full] : [];
  });
}

describe('supabase-js yalnız src/remote içinde', () => {
  it('src altında @supabase/* import eden her dosya src/remote içindedir', () => {
    const offenders = listSourceFiles(SRC_ROOT).filter((file) => {
      if (file === __filename) return false;
      if (!IMPORT_PATTERN.test(fs.readFileSync(file, 'utf8'))) return false;
      return !file.startsWith(REMOTE_DIR + path.sep);
    });
    expect(offenders).toEqual([]);
  });

  it('app/ altında da import yok', () => {
    const appDir = path.resolve(SRC_ROOT, '..', 'app');
    const offenders = listSourceFiles(appDir).filter((file) => IMPORT_PATTERN.test(fs.readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('tarama gerçekten bir şey buluyor (remote içinde import var)', () => {
    const inRemote = listSourceFiles(REMOTE_DIR).filter((file) => file !== __filename && IMPORT_PATTERN.test(fs.readFileSync(file, 'utf8')));
    expect(inRemote.length).toBeGreaterThan(0);
  });
});
