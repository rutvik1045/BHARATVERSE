// §7.5 reaction trees — givers change what they say once flags land.
import { beforeEach, describe, expect, it } from 'vitest';

import { useFlagStore } from '../../store/useFlagStore';
import { dialogueIdFor } from './dialogueController';

beforeEach(() => useFlagStore.getState().clear());

describe('NPC dialogue variants', () => {
  it('uses the base tree when no variant flag is set', () => {
    expect(dialogueIdFor('NPC_CAPTAIN_VIRAJ')).toBe('dlg_viraj_root');
    expect(dialogueIdFor('NPC_KETAN')).toBe('dlg_ketan_root');
  });

  it('switches Viraj to the delivery tree once M2 is running', () => {
    useFlagStore.getState().setFlag('m2_started');
    expect(dialogueIdFor('NPC_CAPTAIN_VIRAJ')).toBe('dlg_viraj_deliver');
    useFlagStore.getState().setFlag('m2_delivered');
    expect(dialogueIdFor('NPC_CAPTAIN_VIRAJ')).toBe('dlg_viraj_close');
  });

  it('switches Ketan to the return tree once the charm is found', () => {
    useFlagStore.getState().setFlag('m3_charm_found');
    expect(dialogueIdFor('NPC_KETAN')).toBe('dlg_ketan_return');
    useFlagStore.getState().setFlag('m3_returned');
    expect(dialogueIdFor('NPC_KETAN')).toBe('dlg_ketan_close');
  });

  it('returns null for unknown NPCs instead of throwing', () => {
    expect(dialogueIdFor('NPC_NOPE')).toBeNull();
  });
});
