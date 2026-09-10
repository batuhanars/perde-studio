import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { useOlcuStore } from '../../../store/olcuStore';
import { DOKUNMA } from '../../../theme/layout';

interface OdaBasligiProps {
  /**
   * Odaklanması istenen odanın id'si — "Oda Ekle" sonrası `OlcuScreen`'den
   * gelir (contract §7b: ekleme sonrası isim alanı otomatik odaklanır).
   * `null` iken hiçbir odaklanma isteği yok.
   */
  odaklanacakOdaId: string | null;
  /** Odaklanma isteği uygulandıktan sonra `OlcuScreen`'e "tükendi" sinyali. */
  onOdaklandi: () => void;
}

/**
 * Seçili odanın adı — orta tuval alanının üstünde, dokununca düzenlenebilir
 * (contract §7b). İsimlendirme bu kurguda taşıyıcı: imalat föyünde
 * `Oda 3 . Fon` satırı adsız kalırsa imalatçıya hiçbir şey söylemez, bu
 * yüzden gömülü bir menüye saklanmaz.
 *
 * Seçili oda yoksa hiçbir şey render etmez.
 */
export function OdaBasligi({ odaklanacakOdaId, onOdaklandi }: OdaBasligiProps) {
  const seciliOda = useOlcuStore((state) => state.odalar.find((oda) => oda.id === state.seciliOdaId) ?? null);
  const odaYenidenAdlandir = useOlcuStore((state) => state.odaYenidenAdlandir);

  // Düzenleme sırasındaki metin yalnız geçici UI durumu (contract §1) —
  // domain'e her tuş vuruşunda yazılmaz, yalnız düzenleme bitince commit edilir.
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [taslak, setTaslak] = useState('');
  // İki farklı giriş yolu, iki farklı imleç davranışı gerektiriyor (cihaz
  // denetimi bulgusu): "Oda Ekle" sonrası otomatik odaklanmada metin baştan
  // sona SEÇİLİ gelmeli — aksi halde ilk tuş vuruşu "Oda 1" metnine EKLENİYOR
  // ("Oda 1Salon"), usta önce 6 karakteri silmek zorunda kalıyor ve otomatik
  // odaklanmanın kazandırdığı hız geri gidiyor. Ustanın kendi dokunup
  // düzenlemeye girdiği yolda (`duzenlemeyeBasla`) niyet genelde mevcut adı
  // düzeltmek, komple değiştirmek değil — orada seçili gelmemeli, imleç
  // normal davranmalı. Bu yüzden tek bir `duzenleniyor` bayrağı yetmiyor;
  // hangi yoldan girildiğini ayrıca taşıyoruz.
  const [tumunuSecerekBaslat, setTumunuSecerekBaslat] = useState(false);
  const girisRef = useRef<TextInput>(null);

  // Seçili oda değiştiğinde (başka bir odaya geçildiğinde) düzenleme modu kapanır.
  useEffect(() => {
    setDuzenleniyor(false);
  }, [seciliOda?.id]);

  // "Oda Ekle" sonrası otomatik odaklanma — yalnız gösterilen oda hedefse.
  useEffect(() => {
    if (seciliOda && odaklanacakOdaId === seciliOda.id) {
      setTaslak(seciliOda.kod);
      setTumunuSecerekBaslat(true);
      setDuzenleniyor(true);
      onOdaklandi();
    }
  }, [odaklanacakOdaId, seciliOda, onOdaklandi]);

  useEffect(() => {
    if (duzenleniyor) girisRef.current?.focus();
  }, [duzenleniyor]);

  if (!seciliOda) return null;

  function duzenlemeyeBasla() {
    setTaslak(seciliOda!.kod);
    setTumunuSecerekBaslat(false);
    setDuzenleniyor(true);
  }

  function duzenlemeyiBitir() {
    odaYenidenAdlandir(seciliOda!.id, taslak);
    setDuzenleniyor(false);
  }

  return (
    <View
      className="justify-center border-b border-line bg-surface px-4"
      style={{ minHeight: DOKUNMA.butonMin }}
    >
      {duzenleniyor ? (
        <TextInput
          ref={girisRef}
          value={taslak}
          onChangeText={setTaslak}
          onBlur={duzenlemeyiBitir}
          onSubmitEditing={duzenlemeyiBitir}
          returnKeyType="done"
          selectTextOnFocus={tumunuSecerekBaslat}
          className="font-sans-semibold text-lg text-text"
        />
      ) : (
        <Pressable onPress={duzenlemeyeBasla}>
          <AppText varyant="baslik" className="text-lg">
            {seciliOda.kod}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
