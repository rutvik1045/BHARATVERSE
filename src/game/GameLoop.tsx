// GDD §13.2 — fixed 30 Hz logic tick with an accumulator and a catch-up cap;
// rendering runs free. Pause and death freeze the accumulator entirely.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

import { useCombatStore } from './combat/combatStore';
import type { CombatDirector } from './combat/combatDirector';
import { isDialogueOpen } from './dialogue/dialogueController';
import type { InteractionCoordinator } from './interaction/interactionCoordinator';
import type { MissionDirector } from './missions/missionDirector';
import type { NpcDirector } from './npc/npcDirector';
import { useUiStore } from '../store/useUiStore';
import { getContent } from '../utils/contentSchema';
import { consumeCombatInput, consumeJump, inputState } from './input/inputState';
import type { PlayerController } from './player/playerController';
import type { PhysicsWorld } from './physics/world';
import { playClock } from './save/playClock';
import { audioTick } from './audio/audioSession';
import { buildAudioSnapshot } from './audio/audioSnapshot';
import { cameraRuntime, loopRuntime, playerRuntime } from './runtime';
import { markSceneReady } from './perf/transitions';

interface Props {
  world: PhysicsWorld;
  player: PlayerController;
  spawn: [number, number, number];
  director: CombatDirector;
  npcs: NpcDirector;
  missions: MissionDirector;
  interactions: InteractionCoordinator;
}

const RESET_PLANE = -12;

export function GameLoop({
  world,
  player,
  spawn,
  director,
  npcs,
  missions,
  interactions,
}: Props): null {
  const tuning = getContent().tuning;
  const accumulator = useRef(0);
  const lastTime = useRef(performance.now());
  const secondTimer = useRef(0);
  const stepsThisSecond = useRef(0);
  // §7.1 — falling into deep water / off a ledge returns you to the last safe
  // ground, not to the zone spawn.
  const lastGround = useRef({ x: spawn[0], y: spawn[1], z: spawn[2] });

  useFrame(() => {
    const now = performance.now();
    // §13.6 — the loading screen owns the tab, so the first frame after it
    // closes is the first frame the zone is actually on screen. `markSceneReady`
    // is a no-op unless a transition is open and its bundles are in.
    markSceneReady(now);
    const elapsedMs = Math.min(now - lastTime.current, 250);
    lastTime.current = now;

    // §11.2 — audio planning runs even while the world is frozen, so a dialogue
    // ducks the music and a pause stops footsteps without stopping the tick.
    audioTick(elapsedMs / 1000, buildAudioSnapshot(useUiStore.getState().activeZone));

    // Dialogue freezes the world like a pause (§8.4 save rules), but the
    // dialogue panel itself stays interactive.
    if (useUiStore.getState().paused || useCombatStore.getState().gameOver || isDialogueOpen()) {
      accumulator.current = 0;
      return;
    }

    accumulator.current += elapsedMs / 1000;
    const fixed = tuning.logic.fixedDt;
    let steps = 0;
    const started = performance.now();

    while (accumulator.current >= fixed && steps < tuning.logic.maxCatchUpSteps) {
      const readyInput = consumeCombatInput();
      const intent = {
        light: readyInput.light,
        heavy: readyInput.heavy,
        dodge: readyInput.dodge,
        blockHeld: readyInput.blockHeld,
        sprinting: inputState.sprint,
        moveX: inputState.moveX,
        moveZ: inputState.moveZ,
        cameraYaw: cameraRuntime.yaw,
      };

      // Combat resolves first so its dodge impulse and hit-stop apply to this tick.
      director.step(fixed, intent);
      npcs.step(fixed);
      missions.step();
      interactions.step();
      const combat = director.combat;
      const frozen = director.frozen;
      const actionLocked =
        combat.state === 'attacking' ||
        combat.state === 'dodging' ||
        combat.state === 'hurt' ||
        combat.state === 'dead';

      if (!frozen) {
        player.step(fixed, {
          x: actionLocked ? 0 : inputState.moveX,
          z: actionLocked ? 0 : inputState.moveZ,
          sprint: inputState.sprint,
          jump: actionLocked ? false : consumeJump(),
          cameraYaw: cameraRuntime.yaw,
          externalX: combat.dodgeVelocity.x,
          externalZ: combat.dodgeVelocity.z,
        });
        world.step(fixed);
        player.sync();
        director.sync();
        npcs.sync();
      }

      accumulator.current -= fixed;
      steps += 1;
      playClock.tick(fixed);
      loopRuntime.logicTicks += 1;
      stepsThisSecond.current += 1;

      if (useCombatStore.getState().gameOver) break;
    }
    if (steps === tuning.logic.maxCatchUpSteps) accumulator.current = 0;

    loopRuntime.lastStepMs = performance.now() - started;
    loopRuntime.stepsThisSecond = stepsThisSecond.current;

    secondTimer.current += elapsedMs / 1000;
    if (secondTimer.current >= 1) {
      loopRuntime.ticksPerSecond = stepsThisSecond.current;
      stepsThisSecond.current = 0;
      secondTimer.current = 0;
    }

    playerRuntime.update(
      player.position,
      player.facingYaw,
      player.speed,
      player.state,
      player.grounded,
      player.sprintHeldSeconds,
    );

    if (player.grounded && player.position.y > -1.5) {
      lastGround.current.x = player.position.x;
      lastGround.current.y = player.position.y;
      lastGround.current.z = player.position.z;
    }

    // Never-fail rule (§7.1 / §12.2): no permanent fall states.
    if (player.isBelow(RESET_PLANE)) {
      const safe = lastGround.current;
      player.teleport(safe.x, safe.y + 0.1, safe.z);
    }
  });

  return null;
}
