import { useEffect, useMemo } from 'react';

import { getContent, zoneById } from '../utils/contentSchema';
import { useSettingsStore } from '../store/useSettingsStore';
import { CameraRig } from './camera/CameraRig';
import { CombatDirector } from './combat/combatDirector';
import { CombatFx } from './combat/CombatFx';
import { EnemyAvatar } from './combat/EnemyAvatar';
import { setCombatDirector } from './combat/combatSession';
import { closeDialogue } from './dialogue/dialogueController';
import { currentCheckpoint, setCheckpoint } from './checkpoint';
import { InteractionCoordinator } from './interaction/interactionCoordinator';
import { setInteractHandler } from './interaction/interactionSession';
import { MissionDirector } from './missions/missionDirector';
import { consumePendingRestore } from './save/pendingRestore';
import { playClock } from './save/playClock';
import { useNpcStore } from '../store/useNpcStore';
import { InteractionPrompt } from './npc/InteractionPrompt';
import { NpcAvatar } from './npc/NpcAvatar';
import { NpcDirector } from './npc/npcDirector';
import { setNpcDirector } from './npc/npcSession';
import { InputController } from './input/InputController';
import { GameLoop } from './GameLoop';
import { BenchmarkProbe } from './perf/BenchmarkProbe';
import { PlayerAvatar } from './player/PlayerAvatar';
import { PlayerController } from './player/playerController';
import { PhysicsWorld } from './physics/world';
import { cameraRuntime, gateFlags } from './runtime';
import { StatsProbe } from './StatsProbe';
import { PlayerBridge } from './PlayerBridge';
import { Lighting } from './world/Lighting';
import { ZoneView } from './world/ZoneView';

interface Props {
  zoneId: string;
}

export function GameScene({ zoneId }: Props) {
  const content = getContent();
  const zone = useMemo(() => zoneById(zoneId), [zoneId]);
  const assistMode = useSettingsStore((state) => state.assistMode);

  // Build world + colliders synchronously so the first tick never sees a hole.
  const world = useMemo(() => {
    const physics = new PhysicsWorld(content.tuning.player.gravity);
    for (const prop of zone.props) {
      if (prop.solid) {
        physics.addStaticBox(prop.pos, prop.size, prop.rotX, prop.rotY);
      }
    }
    physics.prewarm();
    gateFlags.zoneReady = true;
    return physics;
  }, [zone, content.tuning.player.gravity]);

  // Player + combat are built together so a pending save restore can place the
  // capsule and copy vitals before the first logic tick (§12.1).
  const rig = useMemo(() => {
    cameraRuntime.yaw = 0;
    cameraRuntime.pitch = 14;
    cameraRuntime.distance = content.tuning.camera.distance;
    cameraRuntime.shake = 0;
    const player = new PlayerController(world, zone.spawn, content.tuning);
    const restore = consumePendingRestore();
    if (restore && restore.zone === zone.id) {
      player.reset(restore.pos);
      cameraRuntime.yaw = restore.rotY;
      playClock.reset(restore.playtimeSec);
    }
    const director = new CombatDirector(world, player, content, zone);
    if (restore && restore.zone === zone.id) {
      director.combat.loadProgress({
        level: restore.level,
        xp: restore.xp,
        hp: restore.hp,
        hpMax: restore.hpMax,
        stamina: restore.stamina,
      });
    }
    return { player, director, restored: Boolean(restore && restore.zone === zone.id) };
  }, [world, zone, content]);

  const { player, director } = rig;

  const npcs = useMemo(
    () => new NpcDirector(world, player, content, zone, director),
    [world, player, content, zone, director],
  );

  const missions = useMemo(
    () => new MissionDirector(player, zone, content),
    [player, zone, content],
  );

  const interactions = useMemo(
    () => new InteractionCoordinator(npcs, missions),
    [npcs, missions],
  );

  useEffect(() => {
    setCombatDirector(director);
    setNpcDirector(npcs);
    // §8.11: entering a zone seeds its checkpoint — unless a loaded save (or an
    // existing checkpoint in this zone) already placed one.
    if (currentCheckpoint()?.zoneId !== zone.id) setCheckpoint(zone.id, zone.spawn);
    setInteractHandler(() => interactions.interact());
    return () => {
      setCombatDirector(null);
      setNpcDirector(null);
      setInteractHandler(null);
      closeDialogue();
      useNpcStore.getState().reset();
    };
  }, [director, npcs, interactions, zone.id, zone.spawn]);

  useEffect(() => {
    director.setAssistMode(assistMode);
  }, [director, assistMode]);

  useEffect(
    () => () => {
      gateFlags.zoneReady = false;
      world.dispose();
    },
    [world],
  );

  return (
    <>
      <Lighting zoneId={zone.id} />
      <ZoneView zone={zone} />
      <PlayerAvatar />
      {director.enemies.map((enemy) => (
        <EnemyAvatar key={enemy.id} enemy={enemy} />
      ))}
      {npcs.npcs.map((npc) => (
        <NpcAvatar key={npc.def.id} npc={npc} />
      ))}
      <InteractionPrompt />
      <CombatFx />
      <CameraRig world={world} player={player} />
      <BenchmarkProbe />
      <GameLoop
        world={world}
        player={player}
        spawn={zone.spawn}
        director={director}
        npcs={npcs}
        missions={missions}
        interactions={interactions}
      />
      <StatsProbe />
      <InputController />
      <PlayerBridge director={director} />
    </>
  );
}
