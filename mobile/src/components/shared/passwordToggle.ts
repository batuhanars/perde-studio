export interface PasswordToggleState {
  secureTextEntry: boolean;
  label: string;
  icon: 'visibility' | 'visibility-off';
}

/** Parola kutusunun göster/gizle durumundan türeyen değerler. Gizliyken "göster" eylemi sunulur. */
export function passwordToggleState(revealed: boolean): PasswordToggleState {
  return revealed
    ? { secureTextEntry: false, label: 'Parolayı gizle', icon: 'visibility-off' }
    : { secureTextEntry: true, label: 'Parolayı göster', icon: 'visibility' };
}
