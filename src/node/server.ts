import { randomBytes, timingSafeEqual } from 'node:crypto';
import { type FSWatcher, readdirSync, statSync, watch } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { editor } from '../editor/server.ts';
import type { Design, Project } from '../spec/index.ts';
import { galleryHtml } from './gallery.ts';
import { localHost, messagePage, redirect, send, types } from './http.ts';
import { Printer, SetupError } from './pdf.ts';
import { buildPage, inTheme, loadProject, prepare } from './project.ts';
import { removeUnusedPhotos } from './store.ts';
import { listThemes, sampleDir } from './themes.ts';

const previewPath = /^\/gallery\/preview\/(sample|mine)\/([a-z]+)-([0-9a-f]{6})\.(html|pdf)$/;

/** A project shown in one of the ready-made designs. */
export const inDesign = (dir: string, theme: Design['theme'], color: string) => inTheme(loadProject(dir), theme, color);

/** Reloads a page when the CV changes. Pages inside the gallery or the editor are reloaded by them instead. */
const reloader = `<script>if(top===self)new EventSource('/events').addEventListener('change',()=>location.reload())</script>`;
const live = (page: string) => page.replace('</body>', `${reloader}</body>`);

/** Files that change without anything to show: backups, half-written files, and the output. */
const ignored = (name: string) => name.startsWith('.') || name.endsWith('.bak') || name === 'out' || name.startsWith('out/');

/** Calls back shortly after something in the folder changes. Polling works where file events don't arrive, such as some container mounts. */
function watchFolder(dir: string, poll: boolean, changed: () => void): () => void {
  let timer: NodeJS.Timeout | undefined;
  const soon = () => {
    clearTimeout(timer);
    timer = setTimeout(changed, 120);
  };
  if (!poll) {
    const watcher: FSWatcher = watch(dir, (_, name) => {
      if (!name || !ignored(name)) soon();
    });
    return () => {
      clearTimeout(timer);
      watcher.close();
    };
  }
  const look = () =>
    readdirSync(dir)
      .filter(name => !ignored(name))
      .map(name => {
        try {
          const s = statSync(join(dir, name));
          return `${name}:${s.mtimeMs}:${s.size}`;
        } catch {
          return name;
        }
      })
      .join('|');
  let last = look();
  const interval = setInterval(() => {
    const now = look();
    if (now !== last) {
      last = now;
      soon();
    }
  }, 1000);
  return () => {
    clearTimeout(timer);
    clearInterval(interval);
  };
}

export interface ServeOptions {
  port: number;
  /** Listen on every network, not only this computer. A secret token then guards every page. */
  host: boolean;
  /** Use only cached GitHub details. */
  offline?: boolean;
  /** Look for changes once a second instead of waiting for file events. */
  poll?: boolean;
}
export interface Running {
  /** The address to open, with the token if one is needed. */
  url: string;
  port: number;
  close(): Promise<void>;
}

/** Serves the live preview, the design browser and the editor. Nothing else in the folder is served. */
export async function serve(dir: string, { port, host, offline = false, poll = false }: ServeOptions): Promise<Running> {
  const printer = new Printer();
  const token = host ? randomBytes(18).toString('base64url') : undefined;
  const clients = new Set<ServerResponse>();
  const page = async (at: string, project: Project) => {
    await prepare(project, { offline });
    return buildPage(at, project, { target: 'web' });
  };
  const pdf = async (at: string, project: Project) => {
    await prepare(project, { offline });
    return (await printer.print(at, project)).pdf;
  };

  /** Without --host only this computer can connect. With it, a page needs the token, from the address or from the cookie it leaves. */
  function allowed(req: IncomingMessage, res: ServerResponse, url: URL): boolean {
    if (!token) {
      if (localHost(req)) return true;
      send(res, types.text, 'cvac only answers to localhost', 403);
      return false;
    }
    const given = url.searchParams.get('token') ?? /(?:^|;\s*)cvac=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1] ?? '';
    const ok = given.length === token.length && timingSafeEqual(Buffer.from(given), Buffer.from(token));
    if (!ok) {
      send(res, types.html, messagePage('Open the address that "cvac dev" printed. It contains the key to this preview.'), 401);
      return false;
    }
    if (url.searchParams.has('token')) {
      res.setHeader('set-cookie', `cvac=${token}; Path=/; HttpOnly; SameSite=Strict`);
      url.searchParams.delete('token');
      redirect(res, url.pathname + url.search);
      return false;
    }
    return true;
  }

  async function route(req: IncomingMessage, res: ServerResponse, url: string): Promise<void> {
    if (url === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.write(': connected\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (url === '/') return send(res, types.html, live(await page(dir, loadProject(dir))));
    if (url === '/cv.pdf') return send(res, types.pdf, await pdf(dir, loadProject(dir)));
    if (url === '/gallery') return redirect(res, '/gallery/');
    if (url === '/gallery/') return send(res, types.html, galleryHtml(listThemes(), 'live'));
    if (url === '/gallery/elements.html') {
      const at = sampleDir('elements');
      return send(res, types.html, live(await page(at, loadProject(at))));
    }
    const [, who, name, color, kind] = previewPath.exec(url) ?? [];
    const theme = listThemes().find(t => t.name === name)?.name;
    if (theme) {
      const at = who === 'sample' ? sampleDir(theme) : dir;
      const project = inDesign(at, theme, `#${color}`);
      if (kind === 'pdf') return send(res, types.pdf, await pdf(at, project));
      return send(res, types.html, live(await page(at, project)));
    }
    if (await editor(req, res, url, dir, offline)) return;
    send(res, types.html, messagePage(`Nothing here. Try / for your CV, /editor/ or /gallery/.`), 404);
  }

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://cvac');
    if (!allowed(req, res, url)) return;
    route(req, res, url.pathname).catch((e: Error) => {
      const message = e.name === 'CvacError' || e.name === 'SetupError' ? e.message : (e.stack ?? e.message);
      if (res.headersSent) res.end();
      else if (url.pathname.endsWith('.pdf') || url.pathname.startsWith('/editor/api/')) send(res, types.text, message, 500);
      else send(res, types.html, live(messagePage(message)), 500);
    });
  });

  const unwatch = watchFolder(dir, poll, () => {
    for (const client of clients) client.write('event: change\ndata: {}\n\n');
  });
  const heartbeat = setInterval(() => {
    for (const client of clients) client.write(': still here\n\n');
  }, 25_000);

  const removed = removeUnusedPhotos(dir);
  if (removed.length) console.log(`Removed photos the editor uploaded that cv.yaml no longer uses: ${removed.join(', ')}`);

  await new Promise<void>((resolve, reject) => {
    server.once('error', (e: NodeJS.ErrnoException) =>
      reject(e.code === 'EADDRINUSE' ? new SetupError(`port ${port} is in use. Pick another with --port.`) : e),
    );
    server.listen(port, host ? undefined : '127.0.0.1', resolve);
  });
  const actual = (server.address() as AddressInfo).port;
  return {
    url: `http://localhost:${actual}/${token ? `?token=${token}` : ''}`,
    port: actual,
    async close() {
      unwatch();
      clearInterval(heartbeat);
      for (const client of clients) client.end();
      server.closeAllConnections();
      await new Promise<void>(resolve => server.close(() => resolve()));
      await printer.close();
    },
  };
}
