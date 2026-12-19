import { TextInput } from 'react-native';

// react-test-renderer tip paketi projede yok (yeni paket eklenmez); jest-expo ile gelir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { act, create } = require('react-test-renderer');

import { PasswordField } from './PasswordField';
import { passwordToggleState } from './passwordToggle';

describe('passwordToggleState', () => {
  it('gizliyken secureTextEntry açık ve etiket "Parolayı göster"', () => {
    expect(passwordToggleState(false)).toEqual({ secureTextEntry: true, label: 'Parolayı göster', icon: 'visibility' });
  });

  it('görünürken secureTextEntry kapalı ve etiket "Parolayı gizle"', () => {
    expect(passwordToggleState(true)).toEqual({ secureTextEntry: false, label: 'Parolayı gizle', icon: 'visibility-off' });
  });
});

describe('PasswordField', () => {
  it('varsayılan gizli, düğmeye basınca görünür, tekrar basınca gizlenir', () => {
    let renderer: any;
    act(() => {
      renderer = create(<PasswordField value="gizli" onChangeText={() => {}} />);
    });
    expect(renderer.root.findByType(TextInput).props.secureTextEntry).toBe(true);

    const button = () => renderer.root.findByProps({ accessibilityRole: 'button' });
    expect(button().props.accessibilityLabel).toBe('Parolayı göster');

    act(() => button().props.onPress());
    expect(renderer.root.findByType(TextInput).props.secureTextEntry).toBe(false);
    expect(button().props.accessibilityLabel).toBe('Parolayı gizle');

    act(() => button().props.onPress());
    expect(renderer.root.findByType(TextInput).props.secureTextEntry).toBe(true);
  });
});
