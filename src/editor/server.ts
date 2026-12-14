import { existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { own, readOwn, tabIcon } from '../node/files.ts';
import { readBody, redirect, send, sendJson, types } from '../node/http.ts';
import { buildPage, loadProject, prepare } from '../node/project.ts';
import { ConflictError, type Raw, readRaw, saveRaw, write } from '../node/store.ts';
import { listStyles, listThemes } from '../node/themes.ts';
import { langs, languageLevels, sectionTypes } from '../spec/cv.ts';
import { headers, photos, sideTypes, timelines } from '../spec/design.ts';
import { CvacError, elements } from '../spec/index.ts';
import { networkNames } from '../spec/networks.ts';

/** Everything the editor needs to know to draw its menus. */
const options = () => ({
  themes: listThemes(),
  styles: listStyles(),
  headers,
  timelines,
  photos,
  elements,
  sideTypes,
  sectionTypes,
  languageLevels,
  langs,
  networks: networkNames,
});
export type Options = ReturnType<typeof options>;

/** What a photo really is, from its first bytes. A browser's word for it is not enough. */
export function photoType(data: Buffer): 'jpg' | 'png' | 'webp' | undefined {
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return undefined;
}

/** Only the editor page itself may change files. A browser won't let another website send this header. */
function trusted(req: IncomingMessage): boolean {
  const { origin, host } = req.headers;
  return req.headers['x-cvac'] === '1' && (!origin || (URL.canParse(origin) && new URL(origin).host === host));
}

function page(): string {
  if (!existsSync(own('dist', 'editor.js'))) throw new Error('The editor is not built yet. Run "npm run build" first.');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>cvac editor</title>${tabIcon}<style>${readOwn('styles', 'editor.css')}</style></head><body><div id="app"></div><script>${readOwn('dist', 'editor.js').replaceAll('</script', '<\\/script')}</script></body></html>`;
}

/** Answers requests below /editor. Returns false for all others. */
export async function editor(req: IncomingMessage, res: ServerResponse, url: string, dir: string, offline = false): Promise<boolean> {
  if (url === '/editor') {
    redirect(res, '/editor/');
    return true;
  }
  if (url === '/editor/') {
    send(res, types.html, page());
    return true;
  }
  if (!url.startsWith('/editor/api/')) return false;
  const call = `${req.method ?? 'GET'} ${url.slice('/editor/api/'.length)}`;

  if (call === 'GET preview') {
    const project = loadProject(dir);
    await prepare(project, { offline });
    send(res, types.html, buildPage(dir, project, { target: 'web' }));
    return true;
  }
  if (call === 'GET state') {
    sendJson(res, { ...readRaw(dir), options: options() });
    return true;
  }
  if (!trusted(req)) {
    sendJson(res, { error: 'not allowed' }, 403);
    return true;
  }
  try {
    if (call === 'PUT state') {
      let body: Raw & { version?: unknown };
      try {
        body = JSON.parse((await readBody(req, 2e6)).toString()) as Raw & { version?: unknown };
      } catch {
        throw new Error('that is not JSON');
      }
      const version = saveRaw(dir, body, typeof body.version === 'string' ? body.version : undefined);
      sendJson(res, { ok: true, version });
    } else if (call === 'POST photo') {
      const data = await readBody(req, 15e6);
      const ext = photoType(data);
      if (!ext) throw new Error('use a JPG, PNG or WebP photo');
      const name = `photo-${Date.now()}.${ext}`;
      write(dir, name, data);
      sendJson(res, { name });
    } else sendJson(res, { error: 'not found' }, 404);
  } catch (e) {
    if (e instanceof ConflictError) sendJson(res, { error: e.message, conflict: true }, 409);
    else if (e instanceof CvacError || e instanceof Error) sendJson(res, { error: e.message }, 400);
    else throw e;
  }
  return true;
}
