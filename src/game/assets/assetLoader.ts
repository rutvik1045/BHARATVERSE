// GDD §13.6 — zone bundle loading with honest, determinate progress.
// Progress is asset-completion based (loaded / queued) — never a fake timer.
import * as THREE from 'three';

import { getContent } from '../../utils/contentSchema';

export interface ProgressReport {
  loaded: number;
  total: number;
  label: string;
}

const textureCache = new Map<string, THREE.Texture>();
const pending = new Map<string, Promise<THREE.Texture>>();
let loadedBytes = 0;

const loader = new THREE.TextureLoader();

function configureTexture(texture: THREE.Texture): THREE.Texture {
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

async function ensureTexture(assetId: string, url: string): Promise<THREE.Texture> {
  const cached = textureCache.get(assetId);
  if (cached) return cached;
  const inFlight = pending.get(assetId);
  if (inFlight) return inFlight;

  const promise = loader
    .loadAsync(url)
    .then((texture) => {
      configureTexture(texture);
      textureCache.set(assetId, texture);
      const image = texture.image as { width?: number; height?: number } | undefined;
      const pixels = (image?.width ?? 0) * (image?.height ?? 0);
      // RGBA + mip chain ≈ 1.34× base size.
      loadedBytes += pixels * 4 * 1.34;
      pending.delete(assetId);
      return texture;
    })
    .catch((error: unknown) => {
      pending.delete(assetId);
      throw new Error(`Failed to load asset ${assetId} (${url}): ${String(error)}`);
    });

  pending.set(assetId, promise);
  return promise;
}

export async function loadBundle(
  bundleId: string,
  onProgress?: (report: ProgressReport) => void,
  maxAnisotropy = 4,
): Promise<void> {
  const { manifest } = getContent();
  const bundle = manifest.bundles.find((b) => b.id === bundleId);
  if (!bundle) throw new Error(`Unknown bundle ${bundleId}`);

  const assets = bundle.assets;
  const total = Math.max(assets.length, 1);
  let loaded = 0;
  onProgress?.({ loaded: 0, total, label: bundle.label });

  await Promise.all(
    assets.map(async (asset) => {
      if (asset.type === 'texture') {
        const texture = await ensureTexture(asset.id, asset.url);
        texture.anisotropy = maxAnisotropy;
      }
      loaded += 1;
      onProgress?.({ loaded, total, label: bundle.label });
    }),
  );
}

export function getTexture(assetId: string): THREE.Texture | null {
  return textureCache.get(assetId) ?? null;
}

export function textureStats(): { count: number; megabytes: number } {
  return { count: textureCache.size, megabytes: loadedBytes / (1024 * 1024) };
}

export function disposeAllTextures(): void {
  for (const texture of textureCache.values()) texture.dispose();
  textureCache.clear();
  loadedBytes = 0;
}
