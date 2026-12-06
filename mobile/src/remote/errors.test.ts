import { classifyRemoteError, RemoteFailure, toRemoteFailure } from './errors';

describe('classifyRemoteError', () => {
  it('geçersiz giriş', () => {
    expect(classifyRemoteError({ name: 'AuthApiError', code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' })).toBe(
      'invalid_credentials',
    );
  });

  it('zayıf parola', () => {
    expect(classifyRemoteError({ name: 'AuthApiError', code: 'weak_password', message: 'x' })).toBe('weak_password');
    expect(classifyRemoteError({ name: 'AuthWeakPasswordError', message: 'x' })).toBe('weak_password');
  });

  it('ağ hataları', () => {
    expect(classifyRemoteError({ name: 'AuthRetryableFetchError', message: 'x' })).toBe('network');
    expect(classifyRemoteError(new TypeError('Network request failed'))).toBe('network');
    expect(classifyRemoteError({ message: 'TypeError: Failed to fetch', code: '' })).toBe('network');
  });

  it('hız sınırı: e-posta/istek sınırı kodları ve HTTP 429', () => {
    expect(classifyRemoteError({ name: 'AuthApiError', code: 'over_email_send_rate_limit', status: 429, message: 'x' })).toBe('rate_limited');
    expect(classifyRemoteError({ code: 'over_request_rate_limit', message: 'x' })).toBe('rate_limited');
    expect(classifyRemoteError({ status: 429, message: 'x' })).toBe('rate_limited');
  });

  it('sürüm kapısı: SY426 ya da update_required mesajı', () => {
    expect(classifyRemoteError({ code: 'SY426', message: 'update_required', details: null, hint: null })).toBe('update_required');
    expect(classifyRemoteError({ code: '', message: 'update_required' })).toBe('update_required');
    expect(classifyRemoteError(new RemoteFailure('update_required'))).toBe('update_required');
    expect(toRemoteFailure({ code: 'SY426', message: 'update_required' }).kind).toBe('update_required');
  });

  it('bilinmeyen', () => {
    expect(classifyRemoteError(new Error('boom'))).toBe('unknown');
    expect(classifyRemoteError('x')).toBe('unknown');
    expect(classifyRemoteError(null)).toBe('unknown');
    expect(classifyRemoteError({ code: 'something_else' })).toBe('unknown');
  });

  it('RemoteFailure kendi türünü korur', () => {
    const failure = new RemoteFailure('network');
    expect(classifyRemoteError(failure)).toBe('network');
    expect(toRemoteFailure(failure)).toBe(failure);
    expect(toRemoteFailure(new TypeError('Network request failed')).kind).toBe('network');
  });
});
