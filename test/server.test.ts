/** The preview server: what it serves, what it refuses, and how it saves. */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, test } from 'vitest';
import { photoType } from '../src/editor/server.ts';
import { type Running, serve } from '../src/node/server.ts';
import { ConflictError, readRaw, saveRaw, versionOf } from '../src/node/store.ts';

let dir: string;
let server: Running | undefined;
let base: string;
const get = (path: string, init?: RequestInit) => fetch(base + path, { redirect: 'manual', ...init });
const put = (body: unknown, headers: Record<string, string> = { 'x-cvac': '1' }) =>
  get('/editor/api/state', { method: 'PUT', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const state = async () =>
  (await (await get('/editor/api/state')).json()) as { cv: { person: Record<string, unknown> }; design: unknown; version: string };

beforeEach(async () => {
  await server?.close();
  dir = mkdtempSync(join(tmpdir(), 'cvac-server-'));
  cpSync('example', dir, { recursive: true });
  server = await serve(dir, { port: 0, host: false, offline: true });
  base = `http://127.0.0.1:${server.port}`;
});
afterAll(async () => {
  await server?.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('serves', () => {
  test('the CV, the gallery and a design', async () => {
    expect((await get('/')).status).toBe(200);
    expect((await get('/gallery/')).status).toBe(200);
    expect((await get('/gallery/preview/sample/slate-33475b.html')).status).toBe(200);
  });
  test('the CV with a script that reloads it when the files change', async () => {
    expect(await (await get('/')).text()).toContain("new EventSource('/events')");
  });
  test('nothing else from the folder, and no other files', async () => {
    for (const path of ['/cv.yaml', '/design.yaml', '/photo.svg', '/@fs/etc/passwd', '/../package.json', '/node_modules/yaml/package.json'])
      expect((await get(path)).status, path).toBe(404);
  });
  test('a change in the folder as an event', async () => {
    const res = await get('/events');
    const reader = (res.body as ReadableStream<Uint8Array>).getReader();
    await reader.read();
    writeFileSync(join(dir, 'design.yaml'), `${readFileSync(join(dir, 'design.yaml'), 'utf8')}\n`);
    let text = '';
    while (!text.includes('event: change')) text += new TextDecoder().decode((await reader.read()).value);
    await reader.cancel();
  });
});

describe('refuses', () => {
  test('websites that point their own name at this computer', async () => {
    const res = await new Promise<number>((resolve, reject) => {
      import('node:http').then(({ request }) =>
        request({ port: server?.port, host: '127.0.0.1', path: '/', headers: { host: 'evil.example' } }, r => resolve(r.statusCode ?? 0))
          .on('error', reject)
          .end(),
      );
    });
    expect(res).toBe(403);
  });
  test('changes without the editor header, or from another website', async () => {
    const { version, ...raw } = await state();
    expect((await put({ ...raw, version }, {})).status).toBe(403);
    expect((await put({ ...raw, version }, { 'x-cvac': '1', origin: 'https://evil.example' })).status).toBe(403);
  });
  test('a save over changes made elsewhere', async () => {
    const { version, ...raw } = await state();
    const edited = `${readFileSync(join(dir, 'cv.yaml'), 'utf8')}# edited in another program\n`;
    writeFileSync(join(dir, 'cv.yaml'), edited);
    raw.cv.person['headline'] = 'From the editor';
    const res = await put({ ...raw, version });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ conflict: true });
    expect(readFileSync(join(dir, 'cv.yaml'), 'utf8')).toBe(edited);
  });
  test('a photo that is not one', async () => {
    const res = await get('/editor/api/photo', {
      method: 'POST',
      headers: { 'x-cvac': '1', 'content-type': 'image/png' },
      body: '<svg onload=alert(1)>',
    });
    expect(res.status).toBe(400);
  });
});

describe('saves', () => {
  test('a change, and gives the new version', async () => {
    const { version, ...raw } = await state();
    raw.cv.person['headline'] = 'From the editor';
    const res = await put({ ...raw, version });
    expect(res.status).toBe(200);
    const { version: next } = (await res.json()) as { version: string };
    expect(next).toBe(versionOf(dir));
    expect(readFileSync(join(dir, 'cv.yaml'), 'utf8')).toContain('headline: From the editor');
    expect(readFileSync(join(dir, 'cv.yaml.bak'), 'utf8')).not.toContain('From the editor');
  });
  test('nothing that is not valid', async () => {
    const { version, ...raw } = await state();
    raw.cv.person['emial'] = 'x';
    const res = await put({ ...raw, version });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain('did you mean "email"?');
  });
  test('without a version, as before', () => {
    const { version: _, ...raw } = readRaw(dir);
    expect(() => saveRaw(dir, raw)).not.toThrow();
    expect(() => saveRaw(dir, raw, 'old')).toThrow(ConflictError);
  });
});

describe('with --host', () => {
  test('needs the key from the printed address, then remembers it', async () => {
    await server?.close();
    const running = await serve(dir, { port: 0, host: true, offline: true });
    server = running;
    base = `http://127.0.0.1:${running.port}`;
    const key = new URL(running.url).searchParams.get('token');
    expect(key).toMatch(/^[\w-]{20,}$/);
    expect((await get('/')).status).toBe(401);
    expect((await get('/?token=wrong')).status).toBe(401);
    const first = await get(`/gallery/?token=${key}`);
    expect(first.status).toBe(302);
    expect(first.headers.get('location')).toBe('/gallery/');
    const cookie = (first.headers.get('set-cookie') ?? '').split(';')[0] as string;
    expect((await get('/', { headers: { cookie } })).status).toBe(200);
  });
});

test('photos are known by their first bytes', () => {
  expect(photoType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpg');
  expect(photoType(Buffer.from('89504e470d0a1a0a0000', 'hex'))).toBe('png');
  expect(photoType(Buffer.from('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
  expect(photoType(Buffer.from('<svg/>'))).toBeUndefined();
});
