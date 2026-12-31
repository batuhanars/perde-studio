import { PushSwitch } from '../../notifications/PushSwitch';
import { AccountReminder } from '../account/AccountReminder';
import { PhoneSubPage } from '../PhoneSubPage';

export function NotificationsPage() {
  return (
    <PhoneSubPage title="Bildirimler">
      <PushSwitch />
      <AccountReminder />
    </PhoneSubPage>
  );
}
