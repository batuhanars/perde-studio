import type { CalendarSaveError } from '../../../store/calendarStore';

/** Takvim sözleri (panelin `calendar.form` metinleriyle aynı). */
export const CALENDAR_TEXT = {
  add: 'Randevu Ekle',
  addShort: 'Randevu',
  editTitle: 'Takvim Kaydı',
  kind: 'Tür',
  day: 'Tarih',
  time: 'Saat (isteğe bağlı)',
  customer: 'Müşteri',
  pickCustomer: 'Müşteri seç',
  note: 'Not (isteğe bağlı)',
  save: 'Kaydet',
  saving: 'Kaydediliyor…',
  cancel: 'Vazgeç',
  edit: 'Düzenle',
  markDone: 'Yapıldı',
  markUndone: 'Geri Al',
  delete: 'Sil',
  deleteTitle: 'Kayıt silinsin mi?',
  deleteDescription: 'Takvimden kalkar ve hatırlatması gelmez. Müşteri ve işleri etkilenmez.',
  added: 'Takvime eklendi.',
  saved: 'Takvim kaydı güncellendi.',
  doneSaved: 'Yapıldı olarak işaretlendi.',
  undoneSaved: 'Yapılmadı olarak işaretlendi.',
  deleted: 'Takvim kaydı silindi.',
  // Yalnız tablette (dört tür; sözler panelle aynı).
  newEntry: 'Yeni Kayıt',
  newCustomer: 'Yeni müşteri',
  changeCustomer: 'Değiştir',
  customerPlaceholder: 'Ad ya da telefon ara',
  customerEmpty: 'Eşleşen müşteri yok.',
  noPhone: 'Telefon yok',
  noAddress: 'Adres yok',
  brand: 'Marka',
  noBrand: 'Marka seçilmedi',
  title: 'Başlık',
  arrivalTitle: 'Açıklama',
  arrivalPlaceholder: 'Örnek: 4 top tül',
} as const;

export const CALENDAR_ERROR_TEXT: Record<CalendarSaveError, string> = {
  network: 'Randevu için internet gerekir.',
  forbidden: 'Kaydedilemedi. Abonelik durumunuzu kontrol edin.',
  customer_pending: 'Müşteri henüz buluta gönderilmedi. İnternet bağlantınızı kontrol edip tekrar deneyin.',
  not_found: 'Kaydedilemedi. Tekrar deneyin.',
  unknown: 'Kaydedilemedi. Tekrar deneyin.',
};
