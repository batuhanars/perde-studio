import { ShareUnavailableError } from '../../documents/exportDocument';
import { EXPORT_FAILURE_RETRY, exportFailureAlert } from './exportFailure';

describe('exportFailureAlert (Revize AA/10)', () => {
  it('teknik hata mesajı kullanıcıya görünmez', () => {
    const alert = exportFailureAlert(new Error('Cannot read property x of undefined'));
    expect(alert).toEqual({ title: 'Belge hazırlanamadı', message: EXPORT_FAILURE_RETRY });
    expect(JSON.stringify(alert)).not.toContain('undefined');
    expect(exportFailureAlert('ham metin')).toEqual({ title: 'Belge hazırlanamadı', message: 'Lütfen tekrar deneyin.' });
  });

  it('paylaşım uyarısı aynen kalır', () => {
    const error = new ShareUnavailableError();
    expect(exportFailureAlert(error)).toEqual({ title: error.message });
  });
});
