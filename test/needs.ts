import { describe } from 'vitest';

/**
 * Runs tests only when what they need is there. Locally a missing need skips them, and setup.ts says so.
 * In CI it fails them, so checks can never be skipped without anyone noticing.
 */
export function needs(what: string, ok: boolean, fix: string): typeof describe {
  if (ok) return describe;
  if (process.env['CI']) throw new Error(`${what} is missing, so its tests can't run. ${fix}`);
  return describe.skip as unknown as typeof describe;
}
