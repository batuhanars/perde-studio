/** Bu açılışta bildirimden girildi mi: ilk kurulum o durumda araya girmez. */
let entered = false;

export function noteNotificationEntry(): void {
  entered = true;
}

export function enteredFromNotification(): boolean {
  return entered;
}
