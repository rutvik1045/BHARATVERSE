// Build identity — one place that knows where the version and the commit hash
// come from.
//
// `vite.config.ts` replaces `__APP_VERSION__`/`__BUILD_SHA__` at build time.
// Vite 5 deliberately skips that plugin for modules served in dev ("defined as
// globals during dev"), and nothing in this Vite version actually installs those
// globals — so a bare `__BUILD_SHA__` in a component is a ReferenceError the
// moment the menu renders under `npm run dev`. `typeof` on an undeclared
// identifier is legal, so this module is the only place allowed to touch the
// injected names, and it degrades to readable dev values instead of throwing.
//
// `buildInfo.test.ts` enforces that rule by reading the source tree.

export interface BuildInfo {
  appVersion: string;
  buildSha: string;
}

/**
 * Kept separate from the injected constants so the fallback is testable without
 * a build: feed it `undefined` and you get the dev values back.
 */
export function resolveBuildInfo(rawVersion: unknown, rawSha: unknown): BuildInfo {
  return {
    appVersion: typeof rawVersion === 'string' && rawVersion ? rawVersion : '0.0.0-dev',
    buildSha: typeof rawSha === 'string' && rawSha ? rawSha : 'dev',
  };
}

const injected = resolveBuildInfo(
  // `typeof` keeps a broken/uninjected build from throwing at import time.
  typeof __APP_VERSION__ === 'undefined' ? undefined : __APP_VERSION__,
  typeof __BUILD_SHA__ === 'undefined' ? undefined : __BUILD_SHA__,
);

export const APP_VERSION: string = injected.appVersion;
export const BUILD_SHA: string = injected.buildSha;

/** The menu footer line: same string in dev and in a release, honest in both. */
export function buildLabel(): string {
  return `v${APP_VERSION} · GDD v2.0 · build ${BUILD_SHA}`;
}
