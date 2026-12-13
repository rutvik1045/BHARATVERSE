// Materials sampled from GDD §10.6. One library shared by every zone prop so
// draw calls stay in budget (§15.1) and disposal is a single pass (§15.3).
import * as THREE from 'three';

import type { MaterialKey } from '../../utils/contentSchema';
import { getTexture } from './assetLoader';

export type MaterialLibrary = Record<MaterialKey, THREE.MeshStandardMaterial>;

const TEXTURE_FOR: Partial<Record<MaterialKey, string>> = {
  sandstoneLight: 'TEX_SANDSTONE_LIGHT',
  sandstoneMid: 'TEX_SANDSTONE_MID',
  ashBrown: 'TEX_ASH_BROWN',
  terracotta: 'TEX_TERRACOTTA',
  brass: 'TEX_BRASS',
  teal: 'TEX_TEAL',
  olive: 'TEX_OLIVE',
  aether: 'TEX_AETHER',
};

function mapFor(key: MaterialKey): THREE.Texture | null {
  const assetId = TEXTURE_FOR[key];
  return assetId ? getTexture(assetId) : null;
}

export function createMaterials(): MaterialLibrary {
  const lib: MaterialLibrary = {
    sandstoneLight: new THREE.MeshStandardMaterial({
      color: '#EDE3CF',
      map: mapFor('sandstoneLight'),
      roughness: 0.94,
      metalness: 0.02,
    }),
    sandstoneMid: new THREE.MeshStandardMaterial({
      color: '#D9C3A0',
      map: mapFor('sandstoneMid'),
      roughness: 0.95,
      metalness: 0.02,
    }),
    ashBrown: new THREE.MeshStandardMaterial({
      color: '#2B2320',
      map: mapFor('ashBrown'),
      roughness: 1,
      metalness: 0,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: '#C4553B',
      map: mapFor('terracotta'),
      roughness: 0.85,
      metalness: 0.02,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: '#C9A24B',
      map: mapFor('brass'),
      roughness: 0.38,
      metalness: 0.65,
    }),
    teal: new THREE.MeshStandardMaterial({
      color: '#1B4E57',
      map: mapFor('teal'),
      roughness: 0.6,
      metalness: 0.1,
    }),
    olive: new THREE.MeshStandardMaterial({
      color: '#6E7B4F',
      map: mapFor('olive'),
      roughness: 0.95,
      metalness: 0,
    }),
    aether: new THREE.MeshStandardMaterial({
      color: '#7B6BD6',
      map: mapFor('aether'),
      emissive: new THREE.Color('#7B6BD6'),
      emissiveIntensity: 1.15,
      emissiveMap: mapFor('aether'),
      roughness: 0.5,
      metalness: 0.1,
    }),
    water: new THREE.MeshStandardMaterial({
      color: '#1B4E57',
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  };

  for (const material of Object.values(lib)) material.envMapIntensity = 0.4;
  return lib;
}

export function disposeMaterials(lib: MaterialLibrary): void {
  for (const material of Object.values(lib)) material.dispose();
}
