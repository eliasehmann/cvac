import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { Repository } from '../render/resources.ts';

interface Cached {
  at: number;
  repository: Repository;
}
const hour = 3_600_000;
/** When each repository last failed to load, so a missing network doesn't slow every page down. */
const failed = new Map<string, number>();

/** Where repository details are kept between runs. CVAC_CACHE or XDG_CACHE_HOME move it. */
const cacheFile = () =>
  join(process.env['CVAC_CACHE'] ?? join(process.env['XDG_CACHE_HOME'] ?? join(homedir(), '.cache'), 'cvac'), 'github.json');

let cache: Map<string, Cached> | undefined;
function loaded(): Map<string, Cached> {
  if (!cache) {
    try {
      cache = new Map(Object.entries(JSON.parse(readFileSync(cacheFile(), 'utf8')) as Record<string, Cached>));
    } catch {
      cache = new Map();
    }
  }
  return cache;
}
function store(): void {
  try {
    const file = cacheFile();
    mkdirSync(join(file, '..'), { recursive: true });
    writeFileSync(file, `${JSON.stringify(Object.fromEntries(loaded()), null, 1)}\n`);
  } catch {
    /* a cache that can't be written only makes the next run slower */
  }
}

export const repository = (name: string): Repository | undefined => loaded().get(name)?.repository;

export interface LoadOptions {
  /** Use only what is cached, and never ask GitHub. */
  offline?: boolean | undefined;
}

/**
 * Loads public repository details, at most once an hour. One that can't be loaded is still listed, without its numbers.
 * GITHUB_TOKEN, if set, raises GitHub's limit from 60 to 5000 requests an hour.
 */
export async function loadRepositories(names: string[], { offline = false }: LoadOptions = {}): Promise<void> {
  const known = loaded();
  if (offline) return;
  const now = Date.now();
  const stale = names.filter(n => now - (known.get(n)?.at ?? 0) > hour && now - (failed.get(n) ?? 0) > hour / 6);
  if (!stale.length) return;
  const token = process.env['GITHUB_TOKEN'];
  await Promise.all(
    stale.map(async name => {
      try {
        const res = await fetch(`https://api.github.com/repos/${name}`, {
          headers: { 'user-agent': 'cvac', accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) },
          signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) {
          const limited = res.status === 403 || res.status === 429;
          throw new Error(
            res.status === 404
              ? 'not found'
              : limited
                ? `rate limited by GitHub${token ? '' : ', set GITHUB_TOKEN to raise the limit'}`
                : `HTTP ${res.status}`,
          );
        }
        const r = (await res.json()) as {
          full_name: string;
          html_url: string;
          description: string | null;
          stargazers_count: number;
          forks_count: number;
          language: string | null;
        };
        known.set(name, {
          at: Date.now(),
          repository: {
            name: r.full_name,
            url: r.html_url,
            summary: r.description ?? undefined,
            language: r.language ?? undefined,
            stars: r.stargazers_count,
            forks: r.forks_count,
          },
        });
      } catch (e) {
        failed.set(name, Date.now());
        // Keep what an earlier run found, so a failure doesn't make numbers vanish.
        console.warn(`github: ${name}: ${(e as Error).message}${known.has(name) ? ', using the cached details' : ''}`);
      }
    }),
  );
  store();
}
