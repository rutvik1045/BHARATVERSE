// GDD §8.3 — world-anchored interaction pill. Hidden while a dialogue is open
// and only shown for valid targets (the director owns validity).
import { Html } from '@react-three/drei';

import { useDialogueStore } from '../dialogue/dialogueStore';
import { useNpcStore } from '../../store/useNpcStore';

export function InteractionPrompt() {
  const prompt = useNpcStore((state) => state.prompt);
  const dialogueOpen = useDialogueStore((state) => state.open);

  if (!prompt || dialogueOpen) return null;

  return (
    <Html
      position={[prompt.x, prompt.y, prompt.z]}
      center
      distanceFactor={9}
      zIndexRange={[30, 10]}
      style={{ pointerEvents: 'none' }}
    >
      <div className="world-prompt">
        <kbd className="world-prompt__key">E</kbd>
        <span>
          {prompt.verb} — {prompt.name}
        </span>
      </div>
    </Html>
  );
}
