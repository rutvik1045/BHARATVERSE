// Scripted time-of-day presets (§10.1). The slice has no dynamic day cycle:
// each zone/checkpoint sets one of these. Post-slice can drive the same rig.

export interface LightingPreset {
  sky: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientIntensity: number;
  exposure: number;
}

export const LIGHTING: Record<string, LightingPreset> = {
  Z_TEST_RANGE: {
    sky: '#9FB3B5',
    fog: '#B9C6C2',
    fogNear: 28,
    fogFar: 110,
    sunColor: '#FFE9C9',
    sunIntensity: 2.1,
    sunPosition: [22, 34, 12],
    hemiSky: '#CFE0E0',
    hemiGround: '#6B5A44',
    hemiIntensity: 0.55,
    ambientIntensity: 0.25,
    exposure: 1.0,
  },
  Z1_GATE: {
    sky: '#A8B6B0',
    fog: '#C4C6B4',
    fogNear: 25,
    fogFar: 120,
    sunColor: '#FFD9A0',
    sunIntensity: 2.35,
    sunPosition: [26, 28, 10],
    hemiSky: '#D6DED2',
    hemiGround: '#745B41',
    hemiIntensity: 0.5,
    ambientIntensity: 0.22,
    exposure: 1.05,
  },
  Z2_TOWN: {
    sky: '#3C3A52',
    fog: '#46425A',
    fogNear: 18,
    fogFar: 85,
    sunColor: '#FF9F6E',
    sunIntensity: 1.35,
    sunPosition: [-18, 16, 22],
    hemiSky: '#6A6486',
    hemiGround: '#3A2E28',
    hemiIntensity: 0.45,
    ambientIntensity: 0.35,
    exposure: 1.1,
  },
  Z_COMBAT_ARENA: {
    sky: '#5A4A44',
    fog: '#6B564C',
    fogNear: 20,
    fogFar: 80,
    sunColor: '#FFC98C',
    sunIntensity: 1.9,
    sunPosition: [18, 24, -8],
    hemiSky: '#8C7A6A',
    hemiGround: '#3A2E28',
    hemiIntensity: 0.55,
    ambientIntensity: 0.3,
    exposure: 1.08,
  },
  Z3_RIVER: {
    sky: '#B8CDD2',
    fog: '#CADCDD',
    fogNear: 30,
    fogFar: 130,
    sunColor: '#FFF3DC',
    sunIntensity: 2.55,
    sunPosition: [14, 36, 18],
    hemiSky: '#DCEDEC',
    hemiGround: '#6E7B4F',
    hemiIntensity: 0.5,
    ambientIntensity: 0.22,
    exposure: 1.0,
  },
};

export function lightingFor(zoneId: string): LightingPreset {
  return LIGHTING[zoneId] ?? LIGHTING.Z_TEST_RANGE;
}
