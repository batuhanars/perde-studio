import { MaterialIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';

/**
 * Uygulamanın tek ikon kaynağı (contract §4b): `@expo/vector-icons`'ın
 * `MaterialIcons` ailesi (içi dolu set). Gereken her yerde aynı aile
 * kullanılır — ekrandan ekrana ikon dili kaymasın. Başka bir aile veya yeni
 * bir ikon paketi gerekiyorsa PM'e sorulur.
 *
 * `MaterialIcons` NativeWind'in kendiliğinden yamadığı bir component; bu
 * yüzden `cssInterop` burada **bir kez** kayıt ediliyor — `className`i
 * `style`e çevirip oradaki `color`u ikonun beklediği `color` prop'una
 * aktarıyor. Böylece ikon rengi de `tailwind.config.js` token'ından gelir,
 * hex yazılmaz. Modül bir kez yüklenir; birden çok dosyadan import edilse de
 * kayıt tekrarlanmaz.
 */
cssInterop(MaterialIcons, {
  className: { target: 'style', nativeStyleToProp: { color: true } },
});

export { MaterialIcons };
