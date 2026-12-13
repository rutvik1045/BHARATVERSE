// GDD §13.8 — content is data. This module is the single validator for every
// content file. DEV hard-fails on any issue; PROD logs and continues.
import { z } from 'zod';

import tuningJson from '../content/tuning.json';
import manifestJson from '../content/manifest.json';
import zonesJson from '../content/zones.json';
import itemsJson from '../content/items.json';
import npcsJson from '../content/npcs.json';
import locationsJson from '../content/locations.json';
import frameDataJson from '../content/combat/frameData.json';
import barksJson from '../content/barks.json';
import interactablesJson from '../content/interactables.json';
import type { ConditionNode } from '../game/missions/missionRuntime';

export const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
export const Vec2BoundsSchema = z.tuple([z.tuple([z.number(), z.number()]), z.tuple([z.number(), z.number()])]);

export const MATERIAL_KEYS = [
  'sandstoneLight',
  'sandstoneMid',
  'ashBrown',
  'terracotta',
  'brass',
  'teal',
  'olive',
  'aether',
  'water',
] as const;
export const MaterialKeySchema = z.enum(MATERIAL_KEYS);

/* -------------------------------------------------------------- frame data */

export const MoveFrameSchema = z
  .object({
    id: z.string().min(2),
    label: z.string().min(2),
    comboIndex: z.number().int().min(0).max(3),
    windup: z.number().int().positive(),
    active: z.number().int().positive(),
    recovery: z.number().int().nonnegative(),
    damage: z.number().positive(),
    stamina: z.number().positive(),
    reach: z.number().positive(),
    arcDeg: z.number().min(30).max(360),
    hitStop: z.number().int().min(0).max(12),
    staggerFrames: z.number().int().nonnegative(),
    chainAtRecoveryPct: z.number().min(0).max(100),
    knockdown: z.boolean(),
    cameraShake: z.number().min(0).max(1),
  })
  .strict();

export const EnemyArchetypeSchema = z
  .object({
    id: z.string().regex(/^E_[A-Z0-9_]+$/),
    name: z.string().min(2),
    hp: z.number().positive(),
    /** Passive targets may be stationary (speed 0). */
    speed: z.number().nonnegative(),
    damageLight: z.number().positive(),
    damageSpecial: z.number().positive(),
    windup: z.number().int().positive(),
    active: z.number().int().positive(),
    recovery: z.number().int().nonnegative(),
    cooldown: z.number().nonnegative(),
    reach: z.number().positive(),
    attackRange: z.number().positive(),
    aggroRange: z.number().nonnegative(),
    staggerLight: z.number().int().nonnegative(),
    staggerHeavy: z.number().int().nonnegative(),
    xp: z.number().int().nonnegative(),
    bodyColor: z.string().startsWith('#'),
    hoodColor: z.string().startsWith('#'),
    /** Passive targets (training dummy) never leave idle and never attack. */
    passive: z.boolean().optional(),
  })
  .strict();

export const FrameDataSchema = z
  .object({
    playerMoves: z.object({
      light1: MoveFrameSchema,
      light2: MoveFrameSchema,
      light3: MoveFrameSchema,
      heavy: MoveFrameSchema,
      sprintAttack: MoveFrameSchema,
    }),
    dodge: z
      .object({
        windup: z.number().int().nonnegative(),
        iFrames: z.number().int().positive(),
        recovery: z.number().int().nonnegative(),
        stamina: z.number().positive(),
        distance: z.number().positive(),
        repeatPenaltyPct: z.number().min(0).max(100),
        repeatWindowFrames: z.number().int().positive(),
      })
      .strict(),
    block: z
      .object({
        staminaPerSecond: z.number().nonnegative(),
        staminaPerBlockedHit: z.number().nonnegative(),
        damageChip: z.number().min(0).max(1),
      })
      .strict(),
    enemies: z.record(EnemyArchetypeSchema),
    arena: z.record(
      z.array(
        z.object({
          archetype: z.string(),
          spawn: Vec3Schema,
          elite: z.boolean().optional(),
          /** Patrol loop in world X/Z; enemies start here and return here. */
          patrol: z.array(z.tuple([z.number(), z.number()])).min(2).optional(),
        }),
      ),
    ),
  })
  .strict();

/* ------------------------------------------------------------------ tuning */

export const TuningSchema = z
  .object({
    logic: z.object({
      tickHz: z.number().int().min(10).max(120),
      maxCatchUpSteps: z.number().int().min(1).max(10),
      fixedDt: z.number().positive(),
    }),
    player: z.object({
      capsuleRadius: z.number().positive(),
      capsuleHeight: z.number().min(0.8).max(2.4),
      walkSpeed: z.number().positive(),
      runSpeed: z.number().positive(),
      sprintSpeed: z.number().positive(),
      acceleration: z.number().positive(),
      deceleration: z.number().positive(),
      jumpVelocity: z.number().positive(),
      gravity: z.number().negative(),
      airControl: z.number().min(0).max(1),
      stepHeight: z.number().positive(),
      slopeMaxDeg: z.number().min(1).max(89),
      snapToGround: z.number().nonnegative(),
      maxFallSpeed: z.number().negative(),
      spawn: Vec3Schema,
    }),
    camera: z.object({
      distance: z.number().positive(),
      distanceMin: z.number().positive(),
      distanceMax: z.number().positive(),
      heightOffset: z.number(),
      lookHeight: z.number(),
      posStiffness: z.number().positive(),
      posDamping: z.number().positive(),
      fovBase: z.number().min(30).max(110),
      fovSprintBonus: z.number().min(0).max(30),
      fovSprintDelay: z.number().nonnegative(),
      pitchMinDeg: z.number(),
      pitchMaxDeg: z.number(),
      collisionRadius: z.number().nonnegative(),
      minFloorClearance: z.number().nonnegative(),
    }),
    input: z.object({
      bufferFrames: z.number().int().min(1).max(60),
      deadzone: z.number().min(0).max(0.9),
      deadzoneHysteresis: z.number().min(0).max(0.5),
      mouseSensitivity: z.number().min(0.05).max(5),
      sprintToggleDefault: z.boolean(),
    }),
    render: z.object({
      targetFps: z.number().int().positive(),
      renderScaleDefault: z.number().min(0.25).max(1),
      dprCap: z.number().min(1).max(4),
    }),
    combat: z.object({
      hpMax: z.number().positive(),
      hpPerLevel: z.number().positive(),
      staminaMax: z.number().positive(),
      healthRegen: z.number().nonnegative(),
      healthRegenDelay: z.number().nonnegative(),
      staminaRegen: z.number().nonnegative(),
      staminaRegenDelay: z.number().nonnegative(),
      windedRecoveryThreshold: z.number().positive(),
      inputBufferFrames: z.number().int().positive(),
      staggerComposureLimit: z.number().int().positive(),
      composureWindowSec: z.number().positive(),
      composureMultiplier: z.number().min(1).max(3),
      maxConcurrentAttackers: z.number().int().positive(),
      orbitDistance: z.number().positive(),
      assistDamageMultiplier: z.number().min(0.1).max(1),
      assistCooldownMultiplier: z.number().min(1).max(2),
      levelXpTable: z.array(z.number().positive()).min(1),
      xpSwordBonusLevel: z.number().int().positive(),
    }),
    ai: z.object({
      sightAngleDeg: z.number().min(30).max(360),
      sightRange: z.number().positive(),
      hearingSprint: z.number().nonnegative(),
      hearingCombat: z.number().nonnegative(),
      hearingInteract: z.number().nonnegative(),
      suspiciousSec: z.number().positive(),
      investigateSec: z.number().positive(),
      chaseLossSec: z.number().positive(),
      searchSec: z.number().positive(),
      returnSec: z.number().positive(),
      groupAlertRadius: z.number().positive(),
      blockChance: z.number().min(0).max(1),
      blockHoldSec: z.number().positive(),
      retreatSec: z.number().positive(),
    }),
    npc: z.object({
      observeRange: z.number().positive(),
      barkCooldownSec: z.number().positive(),
      idleLookAroundSec: z.number().positive(),
      interactRadius: z.number().positive(),
    }),
  })
  .strict()
  .superRefine((tuning, ctx) => {
    if (tuning.camera.distanceMin > tuning.camera.distanceMax) {
      ctx.addIssue({ code: 'custom', message: 'camera.distanceMin must be <= camera.distanceMax' });
    }
    if (tuning.camera.pitchMinDeg >= tuning.camera.pitchMaxDeg) {
      ctx.addIssue({ code: 'custom', message: 'camera.pitchMinDeg must be < pitchMaxDeg' });
    }
    if (Math.abs(tuning.logic.fixedDt - 1 / tuning.logic.tickHz) > 0.002) {
      ctx.addIssue({ code: 'custom', message: 'logic.fixedDt must equal 1 / logic.tickHz' });
    }
  });

/* ---------------------------------------------------------------- manifest */

export const AssetSchema = z.object({
  id: z.string().min(3),
  url: z.string().startsWith('/'),
  type: z.enum(['texture', 'model', 'audio', 'font']),
  category: z.string(),
  license: z.string().min(2),
  source: z.string().min(2),
  authored: z.boolean(),
  perfClass: z.enum(['env', 'hero', 'small']),
});

export const ManifestSchema = z.object({
  version: z.number().int().positive(),
  bundles: z.array(
    z.object({
      id: z.string().startsWith('bundle_'),
      label: z.string().min(2),
      assets: z.array(AssetSchema),
    }),
  ),
  zones: z.array(z.object({ id: z.string(), bundle: z.string() })),
});

/* ------------------------------------------------------------------- zones */

export const ZonePropSchema = z.object({
  id: z.string().regex(/^[a-z0-9_]+$/, 'prop ids are snake_case'),
  pos: Vec3Schema,
  size: z.tuple([
    z.number().positive(),
    z.number().positive(),
    z.number().positive(),
  ]),
  rotY: z.number().default(0),
  rotX: z.number().default(0),
  material: MaterialKeySchema,
  solid: z.boolean().default(true),
});

export const ZoneSchema = z.object({
  id: z.string().regex(/^Z[A-Z0-9_]+$/),
  name: z.string().min(2),
  dev: z.boolean(),
  bundle: z.string(),
  spawn: Vec3Schema,
  spawnYaw: z.number(),
  props: z.array(ZonePropSchema).min(1),
});

export const ZonesFileSchema = z.object({ zones: z.array(ZoneSchema).min(1) });

/* ------------------------------------------------------------------- items */

export const ItemSchema = z.object({
  id: z.string().regex(/^ITM_[A-Z0-9_]+$/),
  name: z.string().min(2),
  category: z.enum(['weapon', 'equipment', 'collectible', 'quest', 'consumable']),
  rarity: z.enum(['common', 'uncommon', 'rare', 'epic']),
  icon: z.string(),
  stack: z.number().int().min(1).max(99),
  usable: z.union([z.boolean(), z.enum(['equip', 'consume'])]),
  stats: z.record(z.number()).optional(),
  dropable: z.boolean(),
  description: z.string().min(10),
});

export const ItemsFileSchema = z.object({ items: z.array(ItemSchema).min(1) });

/* -------------------------------------------------------------------- npcs */

export const NpcSchema = z.object({
  id: z.string().regex(/^NPC_[A-Z0-9_]+$/),
  name: z.string().min(2),
  model: z.string(),
  /** Zone the NPC stands in (§7.5 static placement). */
  zone: z.string(),
  position: Vec3Schema,
  anchorFacing: z.number(),
  behaviours: z.array(z.enum(['idle', 'walk', 'observe', 'talk', 'react'])),
  /** Required when `walk` is in behaviours; loops in order. */
  waypoints: z.array(Vec3Schema).min(2).optional(),
  walkSpeed: z.number().positive().optional(),
  palette: z
    .object({
      robe: z.string().startsWith('#'),
      trim: z.string().startsWith('#'),
      skin: z.string().startsWith('#'),
    })
    .strict(),
  interactRadius: z.number().positive(),
  dialogue: z.string(),
  flagsRead: z.array(z.string()),
  flagsWrite: z.array(z.string()),
  barks: z.record(z.union([z.string(), z.array(z.string())])),
  /**
   * Reaction trees (§7.5). First variant whose flag is set wins, so a giver can
   * hand out, chase and close the same mission across a single dialogue id.
   */
  variants: z
    .array(
      z.object({
        dialogue: z.string(),
        requiresFlag: z.string(),
      }),
    )
    .optional(),
});

export const NpcsFileSchema = z.object({ npcs: z.array(NpcSchema).min(1) });

/* --------------------------------------------------------------- locations */

export const LocationSchema = z.object({
  id: z.string().regex(/^POI_[A-Z0-9_]+$/),
  name: z.string().min(2),
  zone: z.string(),
  type: z.enum(['hamlet', 'district', 'poi', 'secret']),
  discoveryXp: z.number().int().nonnegative(),
  mapIcon: z.string(),
  bounds: Vec2BoundsSchema,
  secret: z.boolean(),
});

export const LocationsFileSchema = z.object({ locations: z.array(LocationSchema).min(1) });

/* ---------------------------------------------------------------- missions */

/**
 * §7.6 completion grammar. Deliberately small and closed: a flag, an item
 * count, the time window, and boolean composition. Anything else is a data
 * bug, so the old `z.record(z.unknown())` catch-all is gone.
 */
export const ConditionSchema: z.ZodType<ConditionNode> = z.lazy(() =>
  z
    .object({
      flag: z.string().min(1).optional(),
      item: z.string().min(1).optional(),
      min: z.number().int().min(1).optional(),
      timeOfDay: z.enum(['day', 'dusk']).optional(),
      all: z.array(ConditionSchema).optional(),
      any: z.array(ConditionSchema).optional(),
      not: ConditionSchema.optional(),
    })
    .strict()
    .refine((node) => Object.keys(node).length > 0, {
      message: 'condition must name at least one term',
    }),
);

export const RewardSchema = z.object({
  xp: z.number().int().nonnegative(),
  coins: z.number().int().nonnegative().optional(),
  items: z.array(z.string()).optional(),
  unlock: z.array(z.string()).optional(),
});

export const MissionObjectiveSchema = z.object({
  id: z.string().regex(/^[OS]\d+$/),
  text: z.string().min(3),
  type: z.enum(['reach', 'talk', 'interact', 'interactCount', 'follow', 'travel', 'traverse', 'puzzle']),
  target: z.string(),
  count: z.number().int().positive().optional(),
  completeWhen: ConditionSchema,
});

export const MissionSchema = z.object({
  id: z.string().regex(/^[MS]\d+$/),
  title: z.string().min(3),
  /** Player-facing pitch, 3–4 lines max (§8.5). */
  description: z.string().min(20),
  category: z.enum(['main', 'side']),
  giver: z.string(),
  startCondition: ConditionSchema,
  objectives: z.array(MissionObjectiveSchema).min(1),
  optional: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      xp: z.number().int().nonnegative(),
      flag: z.string(),
    }),
  ),
  failCondition: ConditionSchema.nullable(),
  rewards: RewardSchema,
  prerequisites: z.array(z.string()),
  npcs: z.array(z.string()),
  location: z.string(),
  designNote: z.string(),
});

/* ------------------------------------------------------- world interactables */

export const InteractableSchema = z.object({
  id: z.string().regex(/^INT_[A-Z0-9_]+$/),
  zone: z.string(),
  position: Vec3Schema,
  radius: z.number().positive(),
  verb: z.string().min(2),
  label: z.string().min(2),
  kind: z.enum(['mission', 'pickup', 'door', 'bench', 'plate', 'transition']),
  /** Shared bucket for `interactCount` objectives (e.g. the three alley spots). */
  group: z.string().optional(),
  grantsItem: z.string().optional(),
  setsFlags: z.array(z.string()).optional(),
  requiresFlags: z.array(z.string()).optional(),
  requiresMission: z.string().optional(),
  oneShot: z.boolean().optional(),
  timeAdvance: z.enum(['dusk']).optional(),
  transitionZone: z.string().optional(),
  /** Line played when the interaction succeeds. */
  bark: z.string().optional(),
  /** Line played when the world refuses (locked door, missing weight). */
  failBark: z.string().optional(),
});

export const InteractablesFileSchema = z.object({ interactables: z.array(InteractableSchema).min(1) });

export type Interactable = z.infer<typeof InteractableSchema>;

/* ------------------------------------------------------------------- barks */

export const BarkSchema = z
  .object({ id: z.string().regex(/^BARK_[A-Z0-9_]+$/), text: z.string().min(2).max(120) })
  .strict();

export const BarksFileSchema = z.object({ barks: z.array(BarkSchema).min(1) });

/* ---------------------------------------------------------------- dialogue */

export const DialogueOptionSchema = z.object({
  text: z.string().min(1),
  next: z.string().nullable(),
  requiresFlag: z.string().optional(),
  setsFlag: z.string().optional(),
});

export const DialogueNodeSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  next: z.string().nullable().optional(),
  options: z.array(DialogueOptionSchema).optional(),
  setsFlag: z.string().optional(),
});

export const DialogueSchema = z.object({
  id: z.string().min(1),
  speaker: z.string(),
  root: z.string(),
  nodes: z.array(DialogueNodeSchema).min(1),
});

/* ---------------------------------------------------------------- assemble */

export type Tuning = z.infer<typeof TuningSchema>;
export type ZoneProp = z.infer<typeof ZonePropSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type Item = z.infer<typeof ItemSchema>;
export type Npc = z.infer<typeof NpcSchema>;
export type Location = z.infer<typeof LocationSchema>;
export type Mission = z.infer<typeof MissionSchema>;
export type Dialogue = z.infer<typeof DialogueSchema>;
export type Bark = z.infer<typeof BarkSchema>;
export type Manifest = z.infer<typeof ManifestSchema>;
export type FrameData = z.infer<typeof FrameDataSchema>;
export type EnemyArchetype = z.infer<typeof EnemyArchetypeSchema>;
export type MoveFrame = z.infer<typeof MoveFrameSchema>;
export type MaterialKey = z.infer<typeof MaterialKeySchema>;

export interface GameContent {
  tuning: Tuning;
  manifest: Manifest;
  zones: Zone[];
  items: Item[];
  npcs: Npc[];
  locations: Location[];
  missions: Mission[];
  interactables: Interactable[];
  dialogues: Dialogue[];
  barks: Bark[];
  frameData: FrameData;
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  content: GameContent | null;
}

const missionModules = import.meta.glob('../content/missions/*.json', { eager: true }) as Record<
  string,
  { default: unknown }
>;
const dialogueModules = import.meta.glob('../content/dialogue/*.json', { eager: true }) as Record<
  string,
  { default: unknown }
>;

function collectParse<S extends z.ZodTypeAny>(
  schema: S,
  value: unknown,
  label: string,
  errors: string[],
): z.infer<S> | null {
  const parsed = schema.safeParse(value) as z.SafeParseReturnType<unknown, z.infer<S>>;
  if (parsed.success) return parsed.data;
  for (const issue of parsed.error.issues) {
    errors.push(`${label}: ${issue.path.join('.') || '(root)'} — ${issue.message}`);
  }
  return null;
}

export function validateAllContent(): ValidationResult {
  const errors: string[] = [];
  const tuning = collectParse(TuningSchema, tuningJson, 'tuning.json', errors);
  const manifest = collectParse(ManifestSchema, manifestJson, 'manifest.json', errors);
  const zonesFile = collectParse(ZonesFileSchema, zonesJson, 'zones.json', errors);
  const itemsFile = collectParse(ItemsFileSchema, itemsJson, 'items.json', errors);
  const npcsFile = collectParse(NpcsFileSchema, npcsJson, 'npcs.json', errors);
  const locationsFile = collectParse(LocationsFileSchema, locationsJson, 'locations.json', errors);
  const frameData = collectParse(FrameDataSchema, frameDataJson, 'combat/frameData.json', errors);
  const barksFile = collectParse(BarksFileSchema, barksJson, 'barks.json', errors);
  const interactablesFile = collectParse(
    InteractablesFileSchema,
    interactablesJson,
    'interactables.json',
    errors,
  );

  const missions: Mission[] = [];
  for (const [path, mod] of Object.entries(missionModules)) {
    const mission = collectParse(MissionSchema, mod.default, path, errors);
    if (mission) missions.push(mission);
  }
  const dialogues: Dialogue[] = [];
  for (const [path, mod] of Object.entries(dialogueModules)) {
    const dialogue = collectParse(DialogueSchema, mod.default, path, errors);
    if (dialogue) dialogues.push(dialogue);
  }

  const zones = zonesFile?.zones ?? [];
  const items = itemsFile?.items ?? [];
  const npcs = npcsFile?.npcs ?? [];
  const barks = barksFile?.barks ?? [];
  const locations = locationsFile?.locations ?? [];
  const interactables = interactablesFile?.interactables ?? [];

  if (errors.length > 0) {
    return { ok: false, errors, content: null };
  }

  const zoneIds = new Set(zones.map((z) => z.id));
  const bundleIds = new Set(manifest!.bundles.map((b) => b.id));
  const itemIds = new Set(items.map((i) => i.id));
  const npcIds = new Set(npcs.map((n) => n.id));
  const locationIds = new Set(locations.map((l) => l.id));
  const missionIds = new Set(missions.map((m) => m.id));
  const dialogueIds = new Set(dialogues.map((d) => d.id));
  const barkIds = new Set(barks.map((b) => b.id));

  // Combat arena definitions must reference real zones and archetypes.
  for (const [zoneId, spawns] of Object.entries(frameData?.arena ?? {})) {
    if (!zoneIds.has(zoneId)) {
      errors.push(`combat/frameData.json: arena references unknown zone ${zoneId}`);
    }
    for (const spawn of spawns) {
      if (!frameData?.enemies[spawn.archetype]) {
        errors.push(`combat/frameData.json: arena ${zoneId} uses unknown archetype ${spawn.archetype}`);
      }
    }
  }
  for (const [id, archetype] of Object.entries(frameData?.enemies ?? {})) {
    if (archetype.id !== id) {
      errors.push(`combat/frameData.json: enemy key ${id} does not match id ${archetype.id}`);
    }
  }

  // Zones <-> manifest.
  for (const zone of zones) {
    if (!bundleIds.has(zone.bundle)) {
      errors.push(`zones.json: zone ${zone.id} references missing bundle ${zone.bundle}`);
    }
  }
  for (const mz of manifest!.zones) {
    if (!zoneIds.has(mz.id)) {
      errors.push(`manifest.json: zone entry ${mz.id} has no matching zone in zones.json`);
    }
    if (!bundleIds.has(mz.bundle)) {
      errors.push(`manifest.json: zone ${mz.id} references missing bundle ${mz.bundle}`);
    }
  }
  for (const id of zoneIds) {
    if (!manifest!.zones.some((z) => z.id === id)) {
      errors.push(`zones.json: zone ${id} is missing from manifest.json zone list`);
    }
  }

  // Assets.
  const seenAssets = new Set<string>();
  for (const bundle of manifest!.bundles) {
    for (const asset of bundle.assets) {
      if (seenAssets.has(asset.id)) {
        errors.push(`manifest.json: duplicate asset id ${asset.id}`);
      }
      seenAssets.add(asset.id);
    }
  }

  // Locations.
  for (const location of locations) {
    if (!zoneIds.has(location.zone)) {
      errors.push(`locations.json: ${location.id} references missing zone ${location.zone}`);
    }
  }

  // NPCs.
  for (const npc of npcs) {
    if (!dialogueIds.has(npc.dialogue)) {
      errors.push(`npcs.json: ${npc.id} references missing dialogue ${npc.dialogue}`);
    }
    if (!zoneIds.has(npc.zone)) {
      errors.push(`npcs.json: ${npc.id} stands in unknown zone ${npc.zone}`);
    }
    for (const variant of npc.variants ?? []) {
      if (!dialogueIds.has(variant.dialogue)) {
        errors.push(`npcs.json: ${npc.id} variant references missing dialogue ${variant.dialogue}`);
      }
    }
    if (npc.behaviours.includes('walk') && !npc.waypoints) {
      errors.push(`npcs.json: ${npc.id} has the walk behaviour but no waypoints`);
    }
    if (npc.waypoints && !npc.behaviours.includes('walk')) {
      errors.push(`npcs.json: ${npc.id} has waypoints but no walk behaviour`);
    }
    for (const [key, value] of Object.entries(npc.barks)) {
      for (const bark of Array.isArray(value) ? value : [value]) {
        if (!barkIds.has(bark)) {
          errors.push(`npcs.json: ${npc.id} bark ${key} references missing ${bark}`);
        }
      }
    }
  }

  // Barks must belong to someone (no orphan lines).
  const referencedBarks = new Set<string>();
  for (const npc of npcs) {
    for (const value of Object.values(npc.barks)) {
      for (const bark of Array.isArray(value) ? value : [value]) referencedBarks.add(bark);
    }
  }
  for (const interactable of interactables) {
    if (interactable.bark) referencedBarks.add(interactable.bark);
    if (interactable.failBark) referencedBarks.add(interactable.failBark);
  }
  for (const bark of barks) {
    if (!referencedBarks.has(bark.id) && bark.id !== 'BARK_NPC_STOP') {
      errors.push(`barks.json: ${bark.id} is not referenced by any NPC`);
    }
  }

  // Missions.
  for (const mission of missions) {
    if (!npcIds.has(mission.giver)) {
      errors.push(`missions/${mission.id}: giver ${mission.giver} is not a registered NPC`);
    }
    for (const npc of mission.npcs) {
      if (!npcIds.has(npc)) {
        errors.push(`missions/${mission.id}: npc reference ${npc} is not registered`);
      }
    }
    if (!locationIds.has(mission.location)) {
      errors.push(`missions/${mission.id}: location ${mission.location} is not registered`);
    }
    for (const itemId of mission.rewards.items ?? []) {
      if (!itemIds.has(itemId)) {
        errors.push(`missions/${mission.id}: reward item ${itemId} is not registered`);
      }
    }
    for (const pre of mission.prerequisites) {
      if (!missionIds.has(pre)) {
        errors.push(`missions/${mission.id}: prerequisite ${pre} is not a mission`);
      }
    }
    for (const unlock of mission.rewards.unlock ?? []) {
      if (!missionIds.has(unlock)) {
        errors.push(`missions/${mission.id}: unlock ${unlock} is not a mission`);
      }
    }
    const objectiveIds = new Set<string>();
    for (const objective of mission.objectives) {
      if (objectiveIds.has(objective.id)) {
        errors.push(`missions/${mission.id}: duplicate objective id ${objective.id}`);
      }
      objectiveIds.add(objective.id);
    }
    const targetsNpc = mission.objectives.some((o) => o.type === 'talk');
    if (targetsNpc && !mission.npcs.length) {
      errors.push(`missions/${mission.id}: talk objectives but no npc refs`);
    }
  }

  // Interactables.
  const interactableIds = new Set<string>();
  for (const interactable of interactables) {
    if (interactableIds.has(interactable.id)) {
      errors.push(`interactables.json: duplicate id ${interactable.id}`);
    }
    interactableIds.add(interactable.id);
    if (!zoneIds.has(interactable.zone)) {
      errors.push(`interactables.json: ${interactable.id} references unknown zone ${interactable.zone}`);
    }
    if (interactable.grantsItem && !itemIds.has(interactable.grantsItem)) {
      errors.push(`interactables.json: ${interactable.id} grants unknown item ${interactable.grantsItem}`);
    }
    if (interactable.requiresMission && !missionIds.has(interactable.requiresMission)) {
      errors.push(
        `interactables.json: ${interactable.id} requires unknown mission ${interactable.requiresMission}`,
      );
    }
    if (interactable.transitionZone && !zoneIds.has(interactable.transitionZone)) {
      errors.push(
        `interactables.json: ${interactable.id} transitions to unknown zone ${interactable.transitionZone}`,
      );
    }
    for (const [field, barkId] of [
      ['bark', interactable.bark],
      ['failBark', interactable.failBark],
    ] as const) {
      if (barkId && !barkIds.has(barkId)) {
        errors.push(`interactables.json: ${interactable.id} ${field} references missing ${barkId}`);
      }
    }
  }

  // Dialogues.
  for (const dialogue of dialogues) {
    if (!npcIds.has(dialogue.speaker)) {
      errors.push(`dialogue/${dialogue.id}: speaker ${dialogue.speaker} is not registered`);
    }
    const nodeIds = new Set(dialogue.nodes.map((n) => n.id));
    if (!nodeIds.has(dialogue.root)) {
      errors.push(`dialogue/${dialogue.id}: root node ${dialogue.root} does not exist`);
    }
    for (const node of dialogue.nodes) {
      if (node.next && !nodeIds.has(node.next)) {
        errors.push(`dialogue/${dialogue.id}: node ${node.id} points to missing node ${node.next}`);
      }
      for (const option of node.options ?? []) {
        if (option.next && !nodeIds.has(option.next)) {
          errors.push(
            `dialogue/${dialogue.id}: option in ${node.id} points to missing node ${option.next}`,
          );
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors, content: null };
  }

  return {
    ok: true,
    errors: [],
    content: {
      tuning: tuning!,
      manifest: manifest!,
      zones,
      items,
      npcs,
      locations,
      missions,
      interactables,
      dialogues,
      barks,
      frameData: frameData!,
    },
  };
}

let cached: GameContent | null = null;

/** Returns validated content. Throws if a caller skipped boot validation. */
export function getContent(): GameContent {
  if (cached) return cached;
  const result = validateAllContent();
  if (!result.ok || !result.content) {
    throw new Error(`Content validation failed:\n${result.errors.join('\n')}`);
  }
  cached = result.content;
  return cached;
}

export function zoneById(id: string): Zone {
  const zone = getContent().zones.find((z) => z.id === id);
  if (!zone) throw new Error(`Unknown zone ${id}`);
  return zone;
}
