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
