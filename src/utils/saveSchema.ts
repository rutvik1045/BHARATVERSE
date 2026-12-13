// GDD §12.1 + Appendix C — save document schema, checksum and migration contract.
// The save *UI* is Phase 8; this module is the Phase-1 schema foundation and is
// unit-tested now so migrations cannot rot before the UI lands.
import { z } from 'zod';

export const SAVE_VERSION = 1 as const;

export const SAVE_MAX_BYTES = 256 * 1024;

export const SaveV1Schema = z.object({
  saveVersion: z.literal(1),
  checksum: z.string().startsWith('fnv1a:'),
  createdAt: z.string(),
  playtimeSec: z.number().nonnegative(),
  /** Narrative chapter label. Slice ships one chapter. */
  chapter: z.string(),
  /** Zone the player was standing in; `beginLoad(zone)` on load. */
  zone: z.string(),
  timeOfDay: z.enum(['day', 'dusk']),
  player: z.object({
    pos: z.tuple([z.number(), z.number(), z.number()]),
    rotY: z.number(),
    hp: z.number(),
    hpMax: z.number(),
    stamina: z.number(),
    level: z.number().int().min(1),
    xp: z.number().nonnegative(),
    xpToNext: z.number().positive(),
    coins: z.number().nonnegative(),
  }),
  inventory: z.array(
    z.object({ id: z.string(), qty: z.number().int().positive(), equipped: z.boolean().optional() }),
  ),
  missions: z.object({
    completed: z.array(z.string()),
    active: z.array(z.string()),
    objectives: z.record(z.array(z.string())),
  }),
  locationsDiscovered: z.array(z.string()),
  flags: z.record(z.unknown()),
  settings: z.record(z.unknown()),
  checkpoint: z.object({
    id: z.string(),
    respawnPos: z.tuple([z.number(), z.number(), z.number()]),
  }),
});

export type SaveV1 = z.infer<typeof SaveV1Schema>;

export type LoadResult =
  | { ok: true; save: SaveV1; warnings: string[] }
  | { ok: false; reason: 'invalid-json' | 'future-version' | 'damaged' | 'schema' | 'too-large'; detail: string };

/** FNV-1a 32-bit over a UTF-8 string, rendered as `fnv1a:<8 hex>`. */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `fnv1a:${hash.toString(16).padStart(8, '0')}`;
}

/** Checksum covers the canonical payload (everything except the checksum field). */
export function checksumFor(save: Omit<SaveV1, 'checksum'>): string {
  const {
    saveVersion,
    createdAt,
    playtimeSec,
    chapter,
    zone,
    timeOfDay,
    player,
    inventory,
    missions,
    locationsDiscovered,
    flags,
    settings,
    checkpoint,
  } = save;
  return fnv1a(
    JSON.stringify({
      saveVersion,
      createdAt,
      playtimeSec,
      chapter,
      zone,
      timeOfDay,
      player,
      inventory,
      missions,
      locationsDiscovered,
      flags,
      settings,
      checkpoint,
    }),
  );
}

export function createSave(
  input: Omit<SaveV1, 'saveVersion' | 'checksum' | 'createdAt'>,
): SaveV1 {
  const base = { saveVersion: SAVE_VERSION, createdAt: new Date().toISOString(), ...input };
  return { ...base, checksum: checksumFor(base) };
}

/** Pure migration chain. Each entry upgrades vN to v(N+1). */
export const migrations: Record<number, (save: Record<string, unknown>) => Record<string, unknown>> = {
  // v1 is the current schema; no migrations yet. Future example:
  // 1: (save) => ({ ...save, saveVersion: 2, newField: defaultValue }),
};

export function loadSave(raw: string): LoadResult {
  if (raw.length > SAVE_MAX_BYTES) {
    return { ok: false, reason: 'too-large', detail: `Save is ${raw.length} bytes (limit ${SAVE_MAX_BYTES}).` };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    return { ok: false, reason: 'invalid-json', detail: String(error) };
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, reason: 'schema', detail: 'Save root is not an object.' };
  }
  const record = parsed as Record<string, unknown>;
  const version = record.saveVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'schema', detail: 'Missing or invalid saveVersion.' };
  }
  if (version > SAVE_VERSION) {
    return {
      ok: false,
      reason: 'future-version',
      detail: `Save version ${version} is newer than this build (${SAVE_VERSION}). Refusing to guess.`,
    };
  }

  let working = record;
  for (let v = version; v < SAVE_VERSION; v++) {
    const migrate = migrations[v];
    if (!migrate) {
      return { ok: false, reason: 'schema', detail: `No migration registered from v${v}.` };
    }
    working = migrate(working);
  }

  const warnings: string[] = [];
  const declared = typeof working.checksum === 'string' ? working.checksum : null;
  if (!declared) {
    return { ok: false, reason: 'damaged', detail: 'Checksum missing — slot quarantined.' };
  }
  const withoutChecksum = { ...working } as Record<string, unknown>;
  delete withoutChecksum.checksum;
  const parsedSave = SaveV1Schema.safeParse({ ...working, checksum: declared });
  if (!parsedSave.success) {
    return {
      ok: false,
      reason: 'schema',
      detail: parsedSave.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    };
  }
  const expected = checksumFor({ ...(parsedSave.data as SaveV1), checksum: declared } as SaveV1);
  if (expected !== declared) {
    return { ok: false, reason: 'damaged', detail: 'Checksum mismatch — slot quarantined.' };
  }

  // §12.2 never-fail paths: drop unknown mission ids instead of crashing.
  const known = new Set(['M1', 'M2', 'M3']);
  const active = parsedSave.data.missions.active.filter((id) => {
    if (known.has(id)) return true;
    warnings.push(`Dropped unknown active mission ${id}.`);
    return false;
  });
  const completed = parsedSave.data.missions.completed.filter((id) => known.has(id));

  return {
    ok: true,
    warnings,
    save: {
      ...parsedSave.data,
      missions: { ...parsedSave.data.missions, active, completed },
    },
  };
}
