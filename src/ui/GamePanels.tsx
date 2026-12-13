// One switch for every in-game panel (§8.4, §21). Adding a screen means adding a
// case here, not a new modal instance in App.
import { useUiStore } from '../store/useUiStore';
import { InventoryScreen } from './InventoryScreen';
import { MapScreen } from './MapScreen';
import { MissionsScreen } from './MissionsScreen';
import { PauseMenu } from './PauseMenu';
import { SavePanel } from './SavePanel';
import { SettingsPanel } from './SettingsPanel';

export function GamePanels() {
  const panel = useUiStore((state) => state.panel);
  const closePanel = useUiStore((state) => state.closePanel);

  switch (panel) {
    case 'pause':
      return <PauseMenu />;
    case 'missions':
      return <MissionsScreen />;
    case 'inventory':
      return <InventoryScreen />;
    case 'map':
      return <MapScreen />;
    case 'save':
      return <SavePanel />;
    case 'settings':
      return (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Settings">
          <SettingsPanel onClose={closePanel} />
        </div>
      );
    default:
      return null;
  }
}
