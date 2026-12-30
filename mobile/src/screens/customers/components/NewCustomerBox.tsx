import { useEffect, useRef, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { placeholder } from '../../../lib/placeholder';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
// Ölçü ekranının odak mekaniği (G10i-2/G10l-1, contract §7m) — aynen
// yeniden kullanılıyor, kopyası yazılmadı (contract §7a-4 madde 4: "o turda
// bulunan çözümü kullan"). Ekran-klasörleri arası bu import bilinçli: hook
// yalnız İKİNCİ kullanım yerinde (Rule of Three üçüncüde çıkarılır, bkz.
// vault `stack/frontend/component-organization.md`) — üçüncü bir yer
// çıkarsa `src/hooks/`e taşınması PM'in kararı.
import { useInlineTextEdit } from '../../measurement/hooks/useInlineTextEdit';
import type { Customer } from '@shared/domain/customer';
import { isCustomerInputComplete } from '@shared/domain/customer';
import { useCustomerStore } from '../../../store/customerStore';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';

interface NewCustomerBoxProps {
  visible: boolean;
  onClose: () => void;
  /**
   * Verilirse kutu DÜZENLEME kipinde açılır (Tur 1b, contract §7a-3: "aynı
   * component, iki kip"). `undefined`/`null` → oluşturma kipi (Tur 1a'nın
   * davranışı, aynen). Sadece açılış anındaki değer okunur (bkz.
   * alanları-dolduran `useEffect`), kutu açıkken referansı değişse bile
   * kullanıcının o an yazdığı taslağın üstüne yazılmaz.
   */
  customer?: Customer | null;
  /**
   * Kayıt başarıyla tamamlanınca (oluşturma ya da güncelleme) çağrılır —
   * yönlendirme kararı ÇAĞIRANIN işi (contract §3: "Yeni Müşteri kaydedince
   * doğrudan detaya gider" yalnız OLUŞTURMA'da geçerli; düzenlemede
   * `CustomerDetailScreen` zaten detayda, `onSaved` orada no-op bırakılabilir).
   */
  onSaved?: (customerId: string) => void;
}

/**
 * `Modal`ın `onShow`u ile "Ad" alanına odaklanma denemesi arasındaki
 * bekleme (contract §7a-4 madde 4). Cihazda doğrulandı — bkz.
 * `handleModalShow`in JSDoc'u.
 */
const FOCUS_DELAY_MS = 500;

/**
 * "Yeni Müşteri" kutusu (contract §7a-3). Sistem `Alert` KULLANILMAZ —
 * `TemplatePicker`in aynı iskeleti: uygulama içi kutu, köşe 18, başlık
 * şeridi + sağda 48x48 kapatma düğmesi.
 *
 * **İki kip, tek component** (Tur 1b, contract §7a-3: "Oluşturma ile
 * düzenleme tek component, iki kip; ikinci bir kopya yazılmaz (DRY)").
 * `customer` prop'u verilmemişse OLUŞTURMA kipi (Tur 1a'nın davranışı,
 * aynen — Tur 1a'da "kip bir tur boyunca ölü kod olarak beklemez" diye
 * bilerek eklenmemişti, giriş noktası [`CustomerInfoMenu`'nün "Bilgileri
 * Düzenle"si] artık geldiği için DÜZENLEME kipi bu turda eklendi).
 *
 * **Kaydedince yönlendirme artık ÇAĞIRANIN işi** (`onSaved`) — kutu kendisi
 * navigasyon bilmez. `CustomersScreen` oluşturma sonrası detaya gider
 * (contract §3: "doğrudan detayına gidilir"), `CustomerDetailScreen`
 * düzenleme sonrası zaten detayda olduğu için `onSaved` geçmeyebilir ya da
 * no-op bırakabilir.
 */
export function NewCustomerBox({ visible, onClose, customer = null, onSaved }: NewCustomerBoxProps) {
  const { width: screenWidth } = useWindowDimensions();
  const boxWidth = clampWidth(screenWidth, LAYOUT.customerFormBox);
  const addCustomer = useCustomerStore((state) => state.addCustomer);
  const updateCustomer = useCustomerStore((state) => state.updateCustomer);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  // Kutu her açıldığında alanlar kipe göre doldurulur (contract §7a-3:
  // "Düzenleme aynı kutudur... alanlar dolu gelir"). Bağımlılık BİLEREK
  // `customer?.id` — tüm `customer` nesnesi değil: kutu açıkken store
  // başka bir yerden bu müşteriyi güncellerse kullanıcının o an yazdığı
  // taslağın üstüne YAZILMAZ (component visible→visible geçişinde bir kez
  // seed edilir, sonra kullanıcının girdisi kazanır).
  useEffect(() => {
    if (!visible) return;
    setName(customer?.name ?? '');
    setPhone(customer?.phone ?? '');
    setAddress(customer?.address ?? '');
  }, [visible, customer?.id]);

  // Kutu açılınca "Ad" alanı otomatik odaklanır, klavye açılır (contract
  // §7a-4 madde 4 — FAZ0 §7b/G10i-2'nin "Oda Ekle sonrası odaklanma"
  // kuralının aynısı). `editing: visible` yalnız `useBlurOnKeyboardHide`
  // için (klavye donanım geri tuşuyla kapanırsa alan blur olsun) — bu
  // hook'un KENDİ `handleInputLayout`ı burada BİLEREK bağlanmıyor, bkz.
  // `handleModalShow`in JSDoc'u.
  const { inputRef: nameInputRef } = useInlineTextEdit({ editing: visible });

  /**
   * Cihazda doğrulandı (`dumpsys input_method` + `adb logcat` `ImeTracker`
   * satırları): `useInlineTextEdit`in kendi `onLayout` → `requestAnimationFrame`
   * → `focus()` zinciri (G10i-2) burada ZARARLI — `TextInput` `Modal` içinde
   * mount olur olmaz çalışıyor, yani `Modal`ın native penceresi IME'yi
   * (klavye yöneticisini) henüz DEVRALMADAN. O ilk çağrı native View
   * düzeyinde odağı KAZANIYOR (`requestFocus()` başarılı) ama
   * `showSoftInput` `PHASE_CLIENT_VIEW_SERVED`de başarısız oluyor
   * (`InputMethodManager: ... is not served`) — G10l-1'in "pencere odağı
   * geç devroluyor" kök nedeninin AÇILIŞ tarafındaki ikizi. Kritik fark:
   * View bir kez native odağı KAZANDIKTAN SONRA gelen ikinci bir
   * `.focus()` çağrısı SESSİZCE NO-OP oluyor — RN zaten "odaklı" sayıyor,
   * `showSoftInput`ı bir daha TETİKLEMİYOR. Yani erken çağrı yalnız işe
   * yaramıyor değil, SONRAKİ doğru zamanlı denemeyi de baştan geçersiz
   * kılıyor. Bu yüzden `TextInput`e `onLayout` BAĞLANMADI — odaklanmanın
   * TEK kaynağı bu fonksiyon, `Modal`ın `onShow`u (native "gösterim
   * tamamlandı" olayı).
   *
   * **`onShow` + tek `requestAnimationFrame` de yetmedi** (cihazda
   * denendi, aynı "is not served" hatası) — `Modal`ın `onShow`u native
   * animasyon bittiğinde ateşleniyor ama Android'in IME hedefi bu native
   * pencereye devretmesi bir çerçeveden UZUN sürüyor. `FOCUS_DELAY_MS`
   * cihazda `adb logcat`teki `ImeTracker: ... onShown` satırıyla
   * doğrulanan en düşük GÜVENİLİR değer değil — tahmin/ikili arama
   * yapılmadı, doğrudan çalışan ilk değerde durulduğu; PM daha kısa bir
   * süre isterse cihazda yeniden ölçülüp düşürülebilir.
   *
   * **Çökme düzeltmesi (contract §7b-2 madde 1, PM cihaz doğrulaması
   * 2026-09-15).** Bu `setTimeout` KOŞULSUZDU: 500ms sonra kullanıcı çoktan
   * Telefon'a ya da Adres'e geçip yazmaya başlamış olsa bile "Ad"a
   * `.focus()` çağırıyordu. Cihazda ölçüldü — hızlı art arda alan
   * değiştirip yazınca (Ad → Telefon → Adres, üçü de 500ms'den kısa sürede)
   * harfler yanlış alana düşüyor/kayboluyor (ör. "Merkez" yerine Adres'te
   * yalnız "Me" kalıyor, telefon numarası Ad alanına sızıyor) — programatik
   * `.focus()`, Adres'te aktif bir IME `commitText` işlemi SÜRERKEN odağı
   * zorla Ad'a çekiyor. PM'in gördüğü `StateWrapperImpl.updateStateImpl`
   * `NullPointerException`i bu mekanizmanın (odak, IME bağlantısı hâlâ
   * meşgulken başka bir alana zorla taşınıyor) native tarafta çöküşe kadar
   * gitmiş hâli — bu kod `9ac84e6`den (Tur 1a-d) beri değişmedi, Tur 1b bunu
   * bulmadı, YENİDEN üretmedi.
   *
   * Düzeltme: `.focus()` yalnız kullanıcı 500ms içinde KENDİSİ hiçbir alana
   * dokunmadıysa çağrılır (`hasFocusedFieldRef` — Telefon/Adres'in `onFocus`u
   * bunu `true` yapar). Zamanlayıcının kendisi ASLA kaldırılmadı (üstteki
   * uzun gerekçe hâlâ geçerli, `Modal`ın IME devretme gecikmesi gerçek) —
   * yalnız "kullanıcı zaten başka bir alana geçmiş" durumunda çalışmaması
   * sağlandı. Kutu kapanırken de temizleniyor (`useEffect`, aşağıda) —
   * aksi hâlde kutu hızlıca kapatılırsa zamanlayıcı boşa çalışır (zararsız,
   * `nameInputRef.current` `null` olur, ama gereksiz).
   */
  const hasFocusedFieldRef = useRef(false);
  const focusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearPendingFocus() {
    if (focusTimeoutRef.current !== null) {
      clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = null;
    }
  }

  function handleModalShow() {
    hasFocusedFieldRef.current = false;
    clearPendingFocus();
    focusTimeoutRef.current = setTimeout(() => {
      focusTimeoutRef.current = null;
      if (hasFocusedFieldRef.current) return; // kullanıcı bu sürede kendi başka bir alana dokundu
      nameInputRef.current?.focus();
    }, FOCUS_DELAY_MS);
  }

  /** Herhangi bir alana odaklanınca — bkz. `handleModalShow`in JSDoc'u. */
  function handleFieldFocus() {
    hasFocusedFieldRef.current = true;
  }

  // Kutu kapanınca bekleyen zamanlayıcı iptal edilir — `visible` false
  // olduğunda içerik zaten unmount oluyor (`{visible && (...)}`), ama JS
  // zamanlayıcısı bundan habersiz kendi başına çalışmaya devam eder.
  useEffect(() => {
    if (!visible) clearPendingFocus();
  }, [visible]);

  /**
   * Klavye açıldığında kutuyu görünür alanda tutar. `KeyboardAvoidingView`
   * BİLEREK kullanılmadı — cihazda doğrulandı: `Modal` içinde hiçbir etkisi
   * olmuyordu (kutu klavye açılınca bir piksel bile kaymıyordu). Bu, React
   * Native'in bilinen bir sınırı: `KeyboardAvoidingView`in dayandığı
   * `Keyboard` olayları ateşleniyor ama component'in kendi çerçeve ölçümü
   * `Modal`ın AYRI native penceresinde güvenilir çalışmıyor. Çözüm: aynı
   * `Keyboard` olaylarına BURADA elle abone olup klavye yüksekliğini dış
   * kapsayıcının ALT İÇ BOŞLUĞUNA yazmak — `justifyContent:'center'`
   * kutuyu bu küçülmüş alanın İÇİNDE ortalıyor, klavye hiç yokmuş gibi bir
   * ekranda ortalanmış hissi veriyor. Yeni paket eklenmedi — `Keyboard`
   * RN çekirdeğinin kendi modülü.
   */
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', (event) => {
      setKeyboardHeight(event.endCoordinates.height);
    });
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  // Ad + telefon zorunlu, adres sonradan girilebilir (Sipariş Akışı §15).
  const canSave = isCustomerInputComplete({ name, phone });

  function resetAndClose() {
    setName('');
    setPhone('');
    setAddress('');
    onClose();
  }

  function handleSave() {
    // Savunma: düğme zaten `canSave` iken pasif, ama store kendi başına da
    // boş adı reddediyor (`addCustomer`/`updateCustomer`, contract §7a-3 —
    // FAZ0 §7b'nin "boş adlı oda oluşmaz" kuralının aynısı). İki katman aynı
    // kuralı uyguluyor, ikinci katman UI'nin atlanabileceği bir çağrıya (ör.
    // test) karşı savunma.
    if (customer !== null) {
      const ok = withCustomerMessage(MESSAGES.customerSaved, () => updateCustomer(customer.id, { name, phone, address }));
      if (!ok) return;
      onSaved?.(customer.id);
    } else {
      const id = withCustomerMessage(MESSAGES.customerAdded, () => addCustomer({ name, phone, address }));
      if (id === null) return;
      onSaved?.(id);
    }
    resetAndClose();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={resetAndClose} onShow={handleModalShow}>
      {/*
        İçerik yalnız `visible` iken mount edilir (contract §7a-4 madde 4).
        `Modal` görünmezken de çocuklarını React ağacında TUTAR (native
        pencere gizlenir, component unmount OLMAZ) — `TextInput` bu yüzden
        kutu ikinci kez açıldığında YENİDEN mount olmazdı. Koşullu render
        her açılışta TAZE bir `TextInput` örneği garanti eder; odaklanmanın
        kendisi `handleModalShow`den geliyor (bkz. o fonksiyonun JSDoc'u).
      */}
      {visible && (
        <View className="flex-1 items-center justify-center bg-black/40" style={{ paddingBottom: keyboardHeight }}>
          {/*
            `flexShrink: 1` (RN Yoga'da View'ların varsayılanı `0`dır, CSS'in
            aksine). Kutu `paddingBottom` küçülen alana sığmak zorunda
            kalabilir (dar/kısa ekran + klavye); bu olmadan kutu KENDİ
            `maxHeight`ine kadar büyümekte ısrar eder ve alt kısmı yine
            kırpılırdı.
          */}
          <View
            className="overflow-hidden rounded-[18px] bg-surface-raised"
            style={{ width: boxWidth, maxHeight: '85%', flexShrink: 1 }}
          >
            <View className="flex-row items-center justify-between border-b border-line bg-white p-5">
              <AppText variant="title">{customer !== null ? 'Müşteriyi Düzenle' : 'Yeni Müşteri'}</AppText>
              <Pressable
                onPress={resetAndClose}
                accessibilityLabel="Kapat"
                className="items-center justify-center rounded-xl border border-line"
                style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
              >
                <MaterialIcons name="close" size={22} className="text-text-secondary" />
              </Pressable>
            </View>

            {/*
              `flexShrink: 1` (RN Yoga'da View'ların varsayılanı `0`dur, CSS'in
              aksine — bkz. contract §7a-4 madde 3'ün kök nedeni). Bu olmadan
              üç çocuk (başlık şeridi · bu `ScrollView` · alt "Kaydet" şeridi)
              hiçbiri küçülmüyor; kutunun toplam boyu `maxHeight:'85%'`i AŞINCA
              `overflow-hidden` fazlalığı KIRPIYOR — klavye açıkken kırpılan
              hep en SONDAKİ çocuk (`Kaydet`) oluyordu. Yalnız bu alan
              küçülsün diye `flexShrink:1` veriliyor; başlık ve `Kaydet`
              şeridi varsayılan `0` ile sabit kalıyor, ALANLAR gerekirse
              kendi içinde kayıyor (zaten `ScrollView`).
            */}
            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerClassName="gap-4 p-6"
              keyboardShouldPersistTaps="handled"
            >
              <View className="gap-1.5">
                <AppText variant="label">Ad</AppText>
                <TextInput allowFontScaling={false}
                  ref={nameInputRef}
                  value={name}
                  onChangeText={setName}
                  {...placeholder('Örn. Ayşe Yılmaz')}
                  autoCapitalize="words"
                  onFocus={handleFieldFocus}
                  className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
                  style={{ height: TOUCH.fieldHeight }}
                />
              </View>

              <View className="gap-1.5">
                <AppText variant="label">Telefon</AppText>
                <TextInput allowFontScaling={false}
                  value={phone}
                  onChangeText={setPhone}
                  {...placeholder('Örn. 0532 000 00 00')}
                  onFocus={handleFieldFocus}
                  keyboardType="phone-pad"
                  className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 font-sans text-base text-text"
                  style={{ height: TOUCH.fieldHeight }}
                />
              </View>

              <View className="gap-1.5">
                <AppText variant="label">Adres (isteğe bağlı)</AppText>
                <TextInput allowFontScaling={false}
                  value={address}
                  onChangeText={setAddress}
                  {...placeholder('Mahalle, sokak, kapı no, ilçe')}
                  autoCapitalize="words"
                  onFocus={handleFieldFocus}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  className="rounded-xl border-[1.5px] border-line-strong bg-white px-4 py-3 font-sans text-base text-text"
                  style={{ minHeight: TOUCH.fieldHeight * 1.6 }}
                />
              </View>
            </ScrollView>

            <View className="border-t border-line p-5">
              <Pressable
                onPress={handleSave}
                disabled={!canSave}
                accessibilityLabel="Kaydet"
                className={canSave ? 'items-center justify-center rounded-xl bg-primary' : 'items-center justify-center rounded-xl bg-primary/40'}
                style={{ minHeight: TOUCH.buttonMin, maxHeight: TOUCH.buttonMax }}
              >
                <AppText variant="body" className="font-sans-bold text-[17px] text-white">
                  Kaydet
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </Modal>
  );
}
