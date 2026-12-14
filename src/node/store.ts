import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { type Document, isMap, isSeq } from 'yaml';
import { readProject } from '../spec/index.ts';
import { readYaml } from '../spec/yaml.ts';
import { readText, writeAtomic } from './files.ts';

export interface Raw {
  cv: unknown;
  design: unknown;
}
const fileOf = { cv: 'cv.yaml', design: 'design.yaml' } as const;
const keys = Object.keys(fileOf) as (keyof Raw)[];
const text = (dir: string, key: keyof Raw) => readText(join(dir, fileOf[key]), key === 'design' ? 'cvac: 1\n' : '');

/** The two files changed since someone read them. Saving now would undo those changes. */
export class ConflictError extends Error {}

/** A short fingerprint of both files, so a save can tell whether they changed since they were read. */
const fingerprint = (texts: Record<keyof Raw, string>) =>
  createHash('sha256').update(texts.cv).update('\0').update(texts.design).digest('hex').slice(0, 16);
export const versionOf = (dir: string) => fingerprint({ cv: text(dir, 'cv'), design: text(dir, 'design') });

/** The two files as plain data, unchecked, with the version they were read at. */
export function readRaw(dir: string): Raw & { version: string } {
  const texts = { cv: text(dir, 'cv'), design: text(dir, 'design') };
  return { cv: readYaml(texts.cv).toJS() as unknown, design: readYaml(texts.design).toJS() as unknown, version: fingerprint(texts) };
}

/** Writes a file in the CV folder, in one step. */
export const write = (dir: string, name: string, data: string | Buffer) => writeAtomic(join(dir, name), data);

const backedUp = new Set<string>();
/** Keeps the file as it was before the first save of this session, as <name>.bak. */
function backUp(dir: string, name: string): void {
  const file = join(dir, name);
  if (backedUp.has(file) || !existsSync(file)) return;
  write(dir, `${name}.bak`, readFileSync(file));
  backedUp.add(file);
}

/**
 * Saves both files if together they are valid, and throws a CvacError without touching anything if they aren't.
 * With a version, throws a ConflictError if the files changed since that version was read. Returns the new version.
 */
export function saveRaw(dir: string, next: Raw, version?: string): string {
  const before = { cv: text(dir, 'cv'), design: text(dir, 'design') };
  if (version !== undefined && version !== fingerprint(before))
    throw new ConflictError('cv.yaml or design.yaml changed on disk since the editor read them');
  const after = { cv: updateYaml(before.cv, next.cv), design: updateYaml(before.design, next.design) };
  readProject(after.cv, after.design);
  for (const key of keys) {
    if (after[key] === before[key]) continue;
    backUp(dir, fileOf[key]);
    write(dir, fileOf[key], after[key]);
  }
  return fingerprint(after);
}

/** Photos the editor uploaded. */
const uploaded = /^photo-\d+\.(jpg|png|webp)$/;
/** Deletes photos the editor uploaded that cv.yaml no longer uses. */
export function removeUnusedPhotos(dir: string): string[] {
  const photo = (readYaml(text(dir, 'cv')).toJS() as { person?: { photo?: unknown } } | null)?.person?.photo;
  const unused = readdirSync(dir).filter(f => uploaded.test(f) && f !== photo);
  for (const f of unused) rmSync(join(dir, f));
  return unused;
}

/** Changes only what differs, so comments and formatting survive. */
export function updateYaml(source: string, next: unknown): string {
  const doc = readYaml(source);
  if (JSON.stringify(doc.toJS()) === JSON.stringify(next)) return source;
  merge(doc, [], next);
  return doc.toString({ lineWidth: 0, flowCollectionPadding: true });
}

type Path = (string | number)[];
const keyOf = (pair: { key: unknown }) => String((pair.key as { value?: unknown } | null)?.value ?? pair.key);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function merge(doc: Document, path: Path, next: unknown): void {
  const node = path.length ? doc.getIn(path, true) : doc.contents;
  if (isMap(node) && next && typeof next === 'object' && !Array.isArray(next)) {
    const wanted = next as Record<string, unknown>;
    for (const key of node.items.map(keyOf)) if (!(key in wanted)) doc.deleteIn([...path, key]);
    for (const [key, value] of Object.entries(wanted)) {
      if (doc.hasIn([...path, key])) merge(doc, [...path, key], value);
      else doc.setIn([...path, key], doc.createNode(value));
    }
    return;
  }
  if (isSeq(node) && Array.isArray(next)) {
    // Keep every item that is still there, with its comments: find the run of items that changed, and replace only that.
    const old = (node.toJSON() as unknown[]) ?? [];
    let head = 0;
    while (head < old.length && head < next.length && same(old[head], next[head])) head++;
    let tail = 0;
    while (tail < old.length - head && tail < next.length - head && same(old[old.length - 1 - tail], next[next.length - 1 - tail])) tail++;
    const removed = old.length - head - tail;
    const added = next.slice(head, next.length - tail);
    // Changed in place, item by item, so a small edit inside an item keeps that item's comments too.
    const both = Math.min(removed, added.length);
    for (let i = 0; i < both; i++) merge(doc, [...path, head + i], added[i]);
    node.items.splice(head + both, removed - both, ...added.slice(both).map(v => doc.createNode(v)));
    return;
  }
  const now = path.length ? (doc.getIn(path) as unknown) : undefined;
  if (now !== undefined && typeof now !== 'object' && typeof next !== 'object' && String(now) === String(next)) return;
  if (path.length) doc.setIn(path, next && typeof next === 'object' ? doc.createNode(next) : next);
  else doc.contents = doc.createNode(next) as unknown as typeof doc.contents;
}
