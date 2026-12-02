// Current owner components, read-only browser API interception; no deployed-app claim.
import * as React from '../../../apps/web/bms/node_modules/react';
import { createRoot } from '../../../apps/web/bms/node_modules/react-dom/client';
import { LaunchOperationsSurface } from '../../../apps/web/bms/src/components/pages/operations/LaunchOperationsSurface';
import { BmsSettingsWorkspaceClient } from '../../../apps/web/bms/src/components/pages/settings/BmsSettingsWorkspaceClient';
import { useAuthStore } from '../../../apps/web/bms/src/stores/auth.store';

function Fixture() {
  const token = useAuthStore(state => state.accessToken);
  React.useEffect(() => { void useAuthStore.getState().checkAuth(); }, []);
  const [settings, setSettings] = React.useState(false);
  return <main className="p-4">
    <h1>BMS 확인창 소스 검수</h1>
    <button onClick={() => setSettings(value => !value)}>검수 화면 전환</button>
    {settings ? <BmsSettingsWorkspaceClient /> : <LaunchOperationsSurface accessToken={token} />}
  </main>;
}

createRoot(document.getElementById('root')!).render(<Fixture />);
