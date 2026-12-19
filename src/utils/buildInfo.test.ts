// §8.2 — the footer identity and the soak report both read the build. Two rules:
// the values never throw when Vite has not injected them (dev), and nothing but
// `buildInfo.ts` may reference the injected names directly.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { APP_VERSION, BUILD_SHA, buildLabel, resolveBuildInfo } from './buildInfo';

const ROOT = join(process.cwd(), 'src');

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (
      /\.(ts|tsx)$/.test(entry) &&
      !entry.endsWith('.d.ts') &&
      !entry.endsWith('.test.ts') &&
      !entry.endsWith('.test.tsx')
    ) {
      out.push(full);
    }
  }
  return out;
}

describe('build identity (§8.2)', () => {
  it('degrades to readable dev values when nothing was injected (dev server)', () => {
    expect(resolveBuildInfo(undefined, undefined)).toEqual({
      appVersion: '0.0.0-dev',
      buildSha: 'dev',
    });
    expect(resolveBuildInfo('', '')).toEqual({ appVersion: '0.0.0-dev', buildSha: 'dev' });
    expect(resolveBuildInfo(42, null)).toEqual({ appVersion: '0.0.0-dev', buildSha: 'dev' });
  });

  it('receives the version stamped in package.json, so the footer cannot drift', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      version: string;
    };
    expect(APP_VERSION).toBe(pkg.version);
    expect(BUILD_SHA.length).toBeGreaterThan(0);
    expect(buildLabel()).toBe(`v${pkg.version} · GDD v2.0 · build ${BUILD_SHA}`);
  });

  it('is the only module that references the injected globals', () => {
    const offenders = sourceFiles(ROOT)
      .filter((file) => !file.endsWith(join('utils', 'buildInfo.ts')))
      .filter((file) => {
        const source = readFileSync(file, 'utf8');
        return source.includes('__APP_VERSION__') || source.includes('__BUILD_SHA__');
      })
      .map((file) => file.slice(ROOT.length + 1));
    expect(offenders).toEqual([]);
  });
});
