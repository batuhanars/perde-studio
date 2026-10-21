const { applyReleaseSigning } = require('./withReleaseSigning');

const SAMPLE = `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // Caution!
            signingConfig signingConfigs.debug
            minifyEnabled true
        }
    }
}
`;

describe('applyReleaseSigning', () => {
  const out = applyReleaseSigning(SAMPLE);

  it('signingConfigs altina release ekler, sirlari ozellikten okur', () => {
    expect(out).toContain("findProperty('PERDE_UPLOAD_STORE_FILE')");
    expect(out).toContain("findProperty('PERDE_UPLOAD_STORE_PASSWORD')");
    expect(out).toContain("findProperty('PERDE_UPLOAD_KEY_ALIAS')");
    expect(out).toContain("findProperty('PERDE_UPLOAD_KEY_PASSWORD')");
    expect(out).toMatch(/signingConfigs \{[\s\S]*debug \{[\s\S]*\}\n\s*release \{/);
  });

  it('release buildType ozellik varsa release, yoksa debug anahtarini kullanir', () => {
    expect(out).toContain('? signingConfigs.release : signingConfigs.debug');
  });

  it('debug buildType imzasina dokunmaz', () => {
    expect(out).toMatch(/debug \{\n\s*signingConfig signingConfigs\.debug\n\s*\}/);
  });

  it('ikinci uygulamada degismez', () => {
    expect(applyReleaseSigning(out)).toBe(out);
  });

  it('beklenen blok yoksa hata verir', () => {
    expect(() => applyReleaseSigning('android {}')).toThrow();
  });
});
