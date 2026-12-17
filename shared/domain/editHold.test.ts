import {
  editHeldRejectionText,
  elapsedText,
  holdLine,
  holderNameFromDetail,
  isBlockedByOther,
  parseClaimResult,
  parseEditHold,
} from './editHold';

const HOLDER = {
  member_id: 'm1',
  full_name: 'Ayşe Yılmaz',
  client_kind: 'web',
  client_id: 'c1',
  claimed_at: '2026-12-17T10:00:00Z',
  expires_at: '2026-12-17T10:30:00Z',
};

describe('parseClaimResult', () => {
  it('held_by_me ve holder okunur', () => {
    const result = parseClaimResult({ held_by_me: true, holder: HOLDER });
    expect(result.heldByMe).toBe(true);
    expect(result.holder).toMatchObject({ fullName: 'Ayşe Yılmaz', clientKind: 'web', clientId: 'c1', expiresAt: '2026-12-17T10:30:00Z' });
  });

  it('holder null: tutuş yok', () => {
    expect(parseClaimResult({ held_by_me: false, holder: null })).toEqual({ heldByMe: false, holder: null });
  });

  it('bozuk cevap tutuş yok sayılır', () => {
    expect(parseClaimResult(null)).toEqual({ heldByMe: false, holder: null });
    expect(parseClaimResult('x')).toEqual({ heldByMe: false, holder: null });
  });

  it('tanınmayan client_kind null olur, ad zorunlu', () => {
    expect(parseEditHold({ ...HOLDER, client_kind: 'tv' })?.clientKind).toBeNull();
    expect(parseEditHold({ ...HOLDER, full_name: '' })).toBeNull();
  });
});

describe('isBlockedByOther (salt okunur kararı)', () => {
  it('benimse engel yok', () => {
    expect(isBlockedByOther(parseClaimResult({ held_by_me: true, holder: HOLDER }))).toBe(false);
  });
  it('başkasındaysa engel', () => {
    expect(isBlockedByOther(parseClaimResult({ held_by_me: false, holder: HOLDER }))).toBe(true);
  });
  it('tutuş yoksa (tamamlanmış sipariş) engel yok', () => {
    expect(isBlockedByOther(parseClaimResult({ held_by_me: false, holder: null }))).toBe(false);
  });
});

describe('holdLine', () => {
  it('tablet tutuşu: Sahada', () => {
    expect(holdLine({ fullName: 'Ali', clientKind: 'tablet' })).toBe('Sahada: Ali · Tablet');
  });
  it('web tutuşu: Düzenleniyor', () => {
    expect(holdLine({ fullName: 'Ali', clientKind: 'web' })).toBe('Düzenleniyor: Ali · Panel');
  });
  it('kendisi: siz', () => {
    expect(holdLine({ fullName: 'Ali', clientKind: 'web' }, true)).toBe('Düzenleniyor: siz · Panel');
  });
  it('istemci türü bilinmiyorsa türsüz', () => {
    expect(holdLine({ fullName: 'Ali', clientKind: null })).toBe('Düzenleniyor: Ali');
  });
});

describe('elapsedText', () => {
  const now = '2026-12-17T12:00:00Z';
  it.each([
    ['2026-12-17T11:59:30Z', 'az önce'],
    ['2026-12-17T11:55:00Z', '5 dakikadır'],
    ['2026-12-17T10:00:00Z', '2 saattir'],
    ['2026-12-14T12:00:00Z', '3 gündür'],
    ['2026-12-17T12:00:30Z', 'az önce'],
    ['bozuk', 'az önce'],
  ])('%s -> %s', (from, expected) => {
    expect(elapsedText(from, now)).toBe(expected);
  });
});

describe('edit_held metinleri', () => {
  it('detail adı çıkarılır', () => {
    expect(holderNameFromDetail('Ayşe Yılmaz düzenliyor')).toBe('Ayşe Yılmaz');
    expect(holderNameFromDetail('bozuk')).toBeNull();
  });
  it('red metni', () => {
    expect(editHeldRejectionText('Ayşe')).toBe('Bu siparişi Ayşe düzenliyor; değişiklikleriniz gönderilmedi.');
    expect(editHeldRejectionText(null)).toContain('başkası');
  });
});
