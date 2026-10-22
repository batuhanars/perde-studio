import { BACKUP_INTRO_TEXT } from './backupTexts';

describe('yedekleme penceresi metni (Teslim Revize H5)', () => {
  it('Drive ya da bilgisayar; iCloud yok', () => {
    expect(BACKUP_INTRO_TEXT).toContain('(Drive ya da bilgisayar)');
    expect(BACKUP_INTRO_TEXT).not.toMatch(/icloud/i);
  });
});
