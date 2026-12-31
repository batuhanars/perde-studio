/**
 * Telefonun müşteri sayfası. Sekmeli kabuğun (`(shell)`) dışında durur: iş sayfasından açılınca geri tuşu o işe döner.
 */
export function customerHref(id: string): `/jobs/customers/${string}` {
  return `/jobs/customers/${id}`;
}
