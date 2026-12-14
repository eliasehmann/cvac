import { chmodSync, chownSync, existsSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The folder cvac itself is in: the nearest one above this file with cvac's package.json. */
function findHome(): string {
  for (let at = dirname(fileURLToPath(import.meta.url)); ; at = dirname(at)) {
    const manifest = join(at, 'package.json');
    if (existsSync(manifest) && (JSON.parse(readFileSync(manifest, 'utf8')) as { name?: string }).name === 'cvac') return at;
    if (dirname(at) === at) throw new Error('cvac cannot find its own package.json');
  }
}
export const home = findHome();
export const packages = createRequire(import.meta.url);
export const own = (...path: string[]) => join(home, ...path);
export const readOwn = (...path: string[]) => readFileSync(own(...path), 'utf8');
export const readOwnJson = <T>(...path: string[]): T => JSON.parse(readOwn(...path)) as T;
export const version = readOwnJson<{ version: string }>('package.json').version;

/** A text file, or the fallback if there is no such file. */
export function readText(file: string, fallback: string): string {
  try {
    return readFileSync(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw e;
  }
}
export const dataUri = (file: string, type: string) => `data:${type};base64,${readFileSync(file).toString('base64')}`;

/** Photo types by file extension. */
export const imageTypes: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

/**
 * Replaces a file in one step, so a crash or a full disk never leaves half a file behind.
 * A new file gets the folder's owner, an existing one keeps its owner and permissions, so files written inside a container stay editable outside it.
 */
export function writeAtomic(file: string, data: string | Buffer): void {
  const before = existsSync(file) ? statSync(file) : undefined;
  const owner = before ?? statSync(dirname(file));
  const temp = join(dirname(file), `.${basename(file)}.${process.pid}.tmp`);
  try {
    writeFileSync(temp, data, before ? { mode: before.mode & 0o7777 } : {});
    if (before) chmodSync(temp, before.mode & 0o7777);
    try {
      chownSync(temp, owner.uid, owner.gid);
    } catch {
      /* only root may change owners, and only root needs to */
    }
    renameSync(temp, file);
  } catch (e) {
    rmSync(temp, { force: true });
    throw e;
  }
}

/** The tab icon of cvac's own pages: a page with two lines of text. */
export const tabIcon =
  '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 32 32%22%3E%3Crect x=%225%22 y=%222%22 width=%2222%22 height=%2228%22 rx=%224%22 fill=%22%2315161a%22/%3E%3Cpath d=%22M10 11h12M10 17h8%22 stroke=%22%23fff%22 stroke-width=%222.5%22 stroke-linecap=%22round%22/%3E%3C/svg%3E">';
