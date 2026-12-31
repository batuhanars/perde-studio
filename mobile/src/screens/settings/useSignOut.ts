import { useState } from 'react';

import { AppAlert } from '../../store/alertStore';
import { checkSignOutAllowed, performSignOut } from '../../store/signOut';
import { SIGN_OUT_CONFIRM_BODY, SIGN_OUT_CONFIRM_TITLE, SIGN_OUT_FAILED_TEXT, SIGN_OUT_OK_BUTTON, signOutBlockText } from './signOutTexts';

/** Çıkış Yap akışı (Kimlik K6): önce engel denetimi, sonra onay, sonra silme. Tablet ve telefon aynı akışı kullanır. */
export function useSignOut() {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    if (busy) return;
    setBusy(true);
    let block: Awaited<ReturnType<typeof checkSignOutAllowed>>;
    try {
      block = await checkSignOutAllowed();
    } catch {
      setBusy(false);
      AppAlert.alert(SIGN_OUT_FAILED_TEXT, undefined, [{ text: SIGN_OUT_OK_BUTTON }]);
      return;
    }
    setBusy(false);
    if (block !== null) {
      AppAlert.alert(signOutBlockText(block), undefined, [{ text: SIGN_OUT_OK_BUTTON }]);
      return;
    }
    AppAlert.alert(SIGN_OUT_CONFIRM_TITLE, SIGN_OUT_CONFIRM_BODY, [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Çıkış Yap',
        style: 'destructive',
        onPress: () => {
          void confirm();
        },
      },
    ]);
  }

  async function confirm() {
    setBusy(true);
    const result = await performSignOut();
    if (result.ok) return; // kabuk sökülür, giriş ekranı gelir
    setBusy(false);
    AppAlert.alert(result.reason === 'failed' ? SIGN_OUT_FAILED_TEXT : signOutBlockText(result.reason), undefined, [
      { text: SIGN_OUT_OK_BUTTON },
    ]);
  }

  return { busy, signOut };
}
