#!/usr/bin/env node
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { stringify } from 'yaml';
import { own, packages, readOwn, readText, version } from './node/files.ts';
import { galleryHtml } from './node/gallery.ts';
import { buildPdf, SetupError } from './node/pdf.ts';
import { buildPage, inTheme, loadProject, prepare } from './node/project.ts';
import { inDesign, serve } from './node/server.ts';
import { listThemes, sampleDir } from './node/themes.ts';
import { themes } from './spec/design.ts';
import { CvacError, type Design, type Project, readProject } from './spec/index.ts';
import { fromJsonResume } from './spec/jsonresume.ts';

const help = `cvac ${version}: CV as Code

  cvac init [dir]      start a new CV
  cvac setup           install Chromium, once, for PDFs
  cvac check [dir]     check cv.yaml and design.yaml
  cvac build [dir]     write the website to out/site/index.html
  cvac pdf [dir]       write out/cv.pdf
  cvac dev [dir]       live preview, editor and all designs
  cvac gallery [dir]   write all designs to out/gallery/index.html

  --from <file>        init: start from a JSON Resume (resume.json)
  --theme <name>       use another design instead of the one in design.yaml:
                       ${themes.join(', ')}
  --out <dir>          write somewhere else
  --samples            gallery: only the sample people, not your CV
  --offline            don't ask GitHub, use what earlier runs loaded
  --port <number>      port for cvac dev (4321)
  --open               open cvac dev in the browser
  --host               let other computers reach cvac dev, with a secret key in its address
  --poll               look for changes every second, where file events don't arrive (some containers)
  -v, --version        print the version`;

class UsageError extends Error {}

/** Writes a file, creating its folders. */
function save(file: string, data: string | Buffer): void {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}
/** Nothing in a CV runs scripts or loads anything, and this makes browsers enforce it. */
const sealed = (page: string) =>
  page.replace(
    '<meta charset="utf-8"/>',
    `$&<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'"/>`,
  );

/** What "cvac init" puts in .gitignore: the output, backups, and cvac's own files. */
const gitignore = 'out/\n*.bak\n.cvac/\n';

/** Keeps the JSON Schemas in .cvac/ in step with this version of cvac, for CVs whose files point there. */
function refreshSchemas(dir: string): void {
  if (!existsSync(join(dir, '.cvac')) && !readText(join(dir, 'cv.yaml'), '').includes('$schema=.cvac/')) return;
  for (const f of ['cv.schema.json', 'design.schema.json']) {
    const fresh = readOwn('schema', f);
    if (readText(join(dir, '.cvac', f), '') !== fresh) save(join(dir, '.cvac', f), fresh);
  }
}

/** Opens an address in the default browser, if there is one. */
function openBrowser(url: string): void {
  const [command, ...args] =
    process.platform === 'darwin' ? ['open', url] : process.platform === 'win32' ? ['cmd', '/c', 'start', '""', url] : ['xdg-open', url];
  const child = spawn(command as string, args, { stdio: 'ignore', detached: true });
  child.on('error', () => console.log(`Open ${url} in your browser`));
  child.unref();
}

interface Options {
  theme: Design['theme'] | undefined;
  out: string;
  samples: boolean;
  port: number;
  host: boolean;
  open: boolean;
  offline: boolean;
  poll: boolean;
  from: string | undefined;
}
type Command = (dir: string, o: Options) => Promise<void> | void;

function project(dir: string, o: Options): Project {
  refreshSchemas(dir);
  const p = loadProject(dir);
  return o.theme ? inTheme(p, o.theme) : p;
}

/** A new CV from a JSON Resume. Returns the problems left to fix, if any. */
function importResume(dir: string, from: string): string | undefined {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(from, 'utf8'));
  } catch (e) {
    throw new UsageError(`can't read ${from} as JSON: ${(e as Error).message}`);
  }
  const { cv, notes } = fromJsonResume(json);
  const yaml = `# yaml-language-server: $schema=.cvac/cv.schema.json\n# Imported from ${relative(dir, resolve(from))}\n${stringify(cv, { lineWidth: 0 })}`;
  save(join(dir, 'cv.yaml'), yaml);
  for (const note of notes) console.log(`  ${note}`);
  try {
    readProject(yaml, 'cvac: 1\n');
    return undefined;
  } catch (e) {
    if (e instanceof CvacError) return e.message;
    throw e;
  }
}

const commands: Record<string, Command> = {
  init(dir, o) {
    if (existsSync(join(dir, 'cv.yaml'))) throw new UsageError(`there already is a cv.yaml in ${dir}`);
    mkdirSync(dir, { recursive: true });
    const design = readOwn('example', 'design.yaml').replace('../schema/', '.cvac/');
    let problems: string | undefined;
    if (o.from) {
      problems = importResume(dir, o.from);
      // The example's side column names sections an imported CV may not have.
      save(join(dir, 'design.yaml'), design.replace(/^side: /m, '# side: '));
    } else {
      cpSync(own('example', 'photo.svg'), join(dir, 'photo.svg'), { force: false });
      save(join(dir, 'cv.yaml'), readOwn('example', 'cv.yaml').replace('../schema/', '.cvac/'));
      save(join(dir, 'design.yaml'), design);
    }
    for (const f of ['cv.schema.json', 'design.schema.json']) cpSync(own('schema', f), join(dir, '.cvac', f));
    if (!existsSync(join(dir, '.gitignore'))) save(join(dir, '.gitignore'), gitignore);
    const at = relative(process.cwd(), dir) || '.';
    console.log(`Created a CV in ${at}\nNext: npx cvac dev ${at}`);
    if (problems) {
      console.log(`\nFix these in cv.yaml first:\n\n${problems}`);
      process.exitCode = 1;
    }
  },
  setup() {
    // cvac's own playwright-core installs the Chromium it expects. A separate "npx playwright-core" could fetch another version.
    const cli = join(dirname(packages.resolve('playwright-core/package.json')), 'cli.js');
    execFileSync(process.execPath, [cli, 'install', 'chromium'], { stdio: 'inherit' });
    console.log('Ready for PDFs');
  },
  check(dir, o) {
    buildPage(dir, project(dir, o), { target: 'web' });
    console.log('No problems found');
  },
  async build(dir, o) {
    const p = project(dir, o);
    await prepare(p, o);
    const file = join(o.out, 'site/index.html');
    save(file, sealed(buildPage(dir, p, { target: 'web' })));
    console.log(file);
  },
  async pdf(dir, o) {
    const p = project(dir, o);
    await prepare(p, o);
    const { pdf, pages, fits } = await buildPdf(dir, p);
    const file = join(o.out, 'cv.pdf');
    save(file, pdf);
    console.log(`${file} (${pages} ${pages === 1 ? 'page' : 'pages'})`);
    if (!fits) console.warn(`It doesn't fit on ${p.design.page.fit}. Shorten the text or pick another design.`);
  },
  async dev(dir, o) {
    refreshSchemas(dir);
    loadProject(dir);
    const running = await serve(dir, o);
    const base = running.url.replace(/\/(\?.*)?$/, '');
    const key = running.url.match(/\?.*$/)?.[0] ?? '';
    console.log(`Editor:       ${base}/editor/${key}\nYour CV:      ${base}/${key}\nAll designs:  ${base}/gallery/${key}`);
    if (o.host)
      console.warn(
        '\nOther computers can reach this preview. It can show and change everything in your CV, private fields included.\nAnyone with one of the addresses above can, so share them with no one.',
      );
    if (o.open) openBrowser(`${base}/editor/${key}`);
    const stop = () => void running.close().then(() => process.exit(0));
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  },
  async gallery(dir, o) {
    const out = join(o.out, 'gallery');
    for (const t of listThemes())
      for (const color of t.colors)
        for (const who of o.samples ? (['sample'] as const) : (['sample', 'mine'] as const)) {
          const at = who === 'sample' ? sampleDir(t.name) : dir;
          const p = inDesign(at, t.name, color);
          await prepare(p, o);
          save(join(out, `preview/${who}/${t.name}-${color.slice(1)}.html`), sealed(buildPage(at, p, { target: 'web' })));
        }
    const at = sampleDir('elements');
    save(join(out, 'elements.html'), sealed(buildPage(at, loadProject(at), { target: 'web' })));
    save(join(out, 'index.html'), galleryHtml(listThemes(), o.samples ? 'samples' : 'files'));
    console.log(join(out, 'index.html'));
  },
};

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      theme: { type: 'string' },
      out: { type: 'string' },
      from: { type: 'string' },
      host: { type: 'boolean', default: false },
      open: { type: 'boolean', default: false },
      samples: { type: 'boolean', default: false },
      offline: { type: 'boolean', default: false },
      poll: { type: 'boolean', default: process.env['CVAC_POLL'] === '1' },
      port: { type: 'string', default: '4321' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.version) {
    console.log(version);
    return;
  }
  const [name, where = '.', ...rest] = positionals;
  if (values.help || !name) {
    console.log(help);
    return;
  }
  const command = commands[name];
  if (!command) throw new UsageError(`unknown command "${name}"\n\n${help}`);
  if (rest.length) throw new UsageError(`unexpected "${rest.join(' ')}"`);
  if (values.from && name !== 'init') throw new UsageError('--from only works with init');
  const theme = themes.find(t => t === values.theme);
  if (values.theme && !theme) throw new UsageError(`unknown design "${values.theme}", use one of ${themes.join(', ')}`);
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new UsageError(`"${values.port}" is not a port`);
  const dir = resolve(where);
  await command(dir, {
    theme,
    out: resolve(values.out ?? join(dir, 'out')),
    port,
    host: values.host,
    open: values.open,
    samples: values.samples,
    offline: values.offline,
    poll: values.poll,
    from: values.from && resolve(values.from),
  });
}

main().catch((e: Error) => {
  const expected =
    e instanceof CvacError ||
    e instanceof UsageError ||
    e instanceof SetupError ||
    (e as NodeJS.ErrnoException).code?.startsWith('ERR_PARSE_ARGS');
  console.error(expected ? e.message : e.stack);
  process.exitCode = e instanceof UsageError ? 2 : 1;
});
