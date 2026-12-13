// Dev overlay data (§15.2). Written inside the render loop, read by the DOM
// overlay at 4 Hz so React never re-renders per frame.

export interface RenderInfo {
  calls: number;
  triangles: number;
  geometries: number;
  textures: number;
}

export const debugStats = {
  fps: 0,
  frameMs: 0,
  worstFrameMs: 0,
  drawCalls: 0,
  triangles: 0,
  geometries: 0,
  textureCount: 0,
  textureMegabytes: 0,
  jsHeapMb: 0,
  activeEnemies: 0,
  frames: 0,
};

export function recordFrame(dtSeconds: number, info: RenderInfo): void {
  const safeDt = Math.min(Math.max(dtSeconds, 1 / 240), 0.25);
  const instantFps = 1 / safeDt;
  debugStats.fps = debugStats.fps === 0 ? instantFps : debugStats.fps * 0.92 + instantFps * 0.08;
  debugStats.frameMs = safeDt * 1000;
  debugStats.worstFrameMs = Math.max(debugStats.worstFrameMs * 0.995, debugStats.frameMs);
  debugStats.drawCalls = info.calls;
  debugStats.triangles = info.triangles;
  debugStats.geometries = info.geometries;
  debugStats.textureCount = info.textures;
  debugStats.frames += 1;

  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  if (memory) debugStats.jsHeapMb = memory.usedJSHeapSize / (1024 * 1024);
}
