// One switch for every in-game panel (§8.4, §21). Adding a screen means adding a
// case here, not a new modal instance in App.
//
// Each panel is its own component so that opening it *mounts* it: the focus hook
// (§19.10) keys off mount/unmount, and a panel rendered from a permanently
// mounted switch would never take focus — which is exactly the bug this file
// used to have for settings.
import { useUiStore } from '../store/useUiStore';
import { InventoryScreen } from './InventoryScreen';
import { MapScreen } from './MapScreen';
import { MissionsScreen } from './MissionsScreen';
import { PauseMenu } from './PauseMenu';
import { SavePanel } from './SavePanel';
import { SettingsPanel } from './SettingsPanel';
import { useModalFocus } from './kit/modalFocus';

function SettingsModal({ onClose }: { onClose: () => void }) {
  const panelRef = useModalFocus<HTMLDivElement>();
  return (
    <div ref={panelRef} className="modal" role="dialog" aria-modal="true" aria-label="Settings">
      <SettingsPanel onClose={onClose} />
    </div>
  );
}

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
      return <SettingsModal onClose={closePanel} />;
    default:
      return null;
  }
}
