/**
 * Writes the README pictures: docs/hero.jpg, docs/editor.jpg and docs/designs/<design>.jpg. Needs "npm run build" and Chromium first.
 * Names after it draw only those: npm run previews -- editor folio
 */
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { themes } from '../src/spec/design.ts';

const root = new URL('..', import.meta.url).pathname;
const json = (file: string) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const out = mkdtempSync(join(tmpdir(), 'cvac-'));
const target = join(root, 'docs/designs');
mkdirSync(target, { recursive: true });
const preview = (name: string) => {
  const color: string = json(`blocks/style/${json(`themes/${name}.json`).style}.json`).colors[0];
  return `file://${join(out, 'gallery/preview/sample', `${name}-${color.slice(1)}.html`)}`;
};

/** The hero: a CV's YAML on the left, three designs made from it on the right. */
const hero = (pages: string[], yaml: string) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1600px;height:800px;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
  background:radial-gradient(circle at 75% 40%,#353b58,#14161d 72%)}
.code{position:absolute;left:90px;top:150px;width:520px;padding:30px 34px;border-radius:16px;background:#0b0c10ee;
  box-shadow:0 30px 80px #0008,inset 0 0 0 1px #ffffff14;color:#d5d8e0;font-size:19px;line-height:1.55;white-space:pre}
.code .file{display:block;margin:-6px 0 18px;color:#7c8294;font-size:15px}.k{color:#8fb4ff}.s{color:#f3c487}.c{color:#7c8294}
.page{position:absolute;top:110px;width:400px;height:566px;border-radius:6px;background-size:cover;box-shadow:0 40px 90px #000a,0 0 0 1px #ffffff30}
</style><div class="code"><span class="file">cv.yaml</span>${yaml}</div>
<div class="page" style="left:740px;transform:rotate(-7deg) translateY(30px);background-image:url(${pages[0]})"></div>
<div class="page" style="left:1110px;transform:rotate(7deg) translateY(30px);background-image:url(${pages[2]})"></div>
<div class="page" style="left:925px;top:80px;transform:scale(1.04);background-image:url(${pages[1]})"></div>`;
const yaml = `<span class="k">person</span>:
  <span class="k">name</span>: <span class="s">Jonas Feldmann</span>
  <span class="k">headline</span>: <span class="s">Software Engineer</span>
  <span class="k">photo</span>: <span class="s">photo.svg</span>
<span class="k">sections</span>:
  - <span class="k">type</span>: <span class="s">experience</span>
    <span class="k">items</span>:
      - <span class="k">title</span>: <span class="s">Software Engineer</span>
        <span class="k">org</span>: <span class="s">Nordwerk Energie</span>
        <span class="k">start</span>: <span class="s">2022-05</span>
  - <span class="k">type</span>: <span class="s">skills</span>
    <span class="k">items</span>:
      - { <span class="k">name</span>: <span class="s">Java</span>, <span class="k">level</span>: <span class="s">10</span> }

<span class="c"># design.yaml</span>
<span class="k">theme</span>: <span class="s">slate</span>`;

const only = process.argv.slice(2);
const wanted = (name: string) => !only.length || only.includes(name);

/** The editor beside the CV it edits, as a person sees it. */
async function editorShot(browser: Awaited<ReturnType<typeof chromium.launch>>): Promise<void> {
  const dir = join(out, 'editor-cv');
  cpSync(join(root, 'example'), dir, { recursive: true });
  const dev = spawn(process.execPath, [join(root, 'dist/cli.js'), 'dev', dir, '--port', '0', '--offline'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const url = await new Promise<string>((resolve, reject) => {
      dev.stdout.on('data', (d: Buffer) => {
        const found = /Editor:\s+(\S+)/.exec(d.toString());
        if (found?.[1]) resolve(found[1]);
      });
      dev.on('exit', () => reject(new Error('cvac dev stopped')));
    });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await page.goto(url);
    await page.getByText('All changes saved').waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(root, 'docs/editor.jpg'), type: 'jpeg', quality: 82 });
    console.log('docs/editor.jpg');
  } finally {
    dev.kill();
  }
}

execFileSync(process.execPath, [join(root, 'dist/cli.js'), 'gallery', join(root, 'example'), '--out', out, '--offline'], {
  stdio: 'ignore',
});
const browser = await chromium.launch(process.env['CVAC_CHROMIUM'] ? { executablePath: process.env['CVAC_CHROMIUM'] } : {});
try {
  // The gallery draws a page 1072 pixels wide. Half that is sharp in the README, even on high-density screens.
  const page = await browser.newPage({ viewport: { width: 1072, height: 1516 }, deviceScaleFactor: 0.5 });
  if (wanted('editor')) await editorShot(browser);
  for (const name of themes.filter(wanted)) {
    await page.goto(preview(name));
    await page.evaluate('document.fonts.ready');
    await page.screenshot({ path: join(target, `${name}.jpg`), type: 'jpeg', quality: 82 });
    console.log(`docs/designs/${name}.jpg`);
  }
  if (wanted('hero')) {
    const big = await browser.newPage({ viewport: { width: 1072, height: 1516 } });
    const pages = [];
    for (const name of ['plan', 'slate', 'dial']) {
      await big.goto(preview(name));
      await big.evaluate('document.fonts.ready');
      pages.push(join(out, `${name}.png`));
      await big.screenshot({ path: pages.at(-1) as string });
    }
    writeFileSync(join(out, 'hero.html'), hero(pages, yaml));
    const wide = await browser.newPage({ viewport: { width: 1600, height: 800 }, deviceScaleFactor: 1.5 });
    await wide.goto(`file://${join(out, 'hero.html')}`);
    await wide.screenshot({ path: join(root, 'docs/hero.jpg'), type: 'jpeg', quality: 86 });
    console.log('docs/hero.jpg');
  }
} finally {
  await browser.close();
  rmSync(out, { recursive: true, force: true });
}
