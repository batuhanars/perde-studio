import { ReportPinGate } from '../../../src/screens/report/ReportPinGate';
import { ReportScreen } from '../../../src/screens/report/ReportScreen';

/** Rapor route'u (`/report`, Teslim Revize BL); PIN konmuşsa kapının arkasında (BO). */
export default function ReportRoute() {
  return (
    <ReportPinGate>
      <ReportScreen />
    </ReportPinGate>
  );
}
