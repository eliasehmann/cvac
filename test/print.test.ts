/** Checks in a real browser. They need Chromium: set CVAC_CHROMIUM, or run "npx playwright-core install chromium". */
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import axe from 'axe-core';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { type Browser, chromium, type Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { buildPdf, countPages } from '../src/node/pdf.ts';
import { buildPage, loadProject } from '../src/node/project.ts';
import { serve } from '../src/node/server.ts';
import { sampleDir } from '../src/node/themes.ts';
import { headers, themes, timelines } from '../src/spec/design.ts';
import type { Entry, Project } from '../src/spec/index.ts';
import { needs } from './needs.ts';

const path = process.env['CVAC_CHROMIUM'] ?? chromium.executablePath();
const browserTest = needs(
  'Chromium',
  existsSync(path),
  `Run "npx playwright-core install chromium", or set CVAC_CHROMIUM to a Chromium you have. Looked for ${path}.`,
);
let browser: Browser;
let page: Page;

interface Word {
  text: string;
  page: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
const open = (pdf: Buffer) => getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise;
async function words(pdf: Buffer): Promise<Word[]> {
  const doc = await open(pdf);
  const found: Word[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    for (const item of (await (await doc.getPage(n)).getTextContent()).items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const [, tilt = 0, , size = 0, x = 0, y = 0] = item.transform as number[];
      if (Math.abs(tilt) > 0.01) continue;
      // The middle of the letters. Tall accents and descenders may touch without being a problem.
      found.push({
        text: item.str,
        page: n,
        left: x,
        right: x + item.width,
        bottom: y + Math.abs(size) * 0.1,
        top: y + Math.abs(size) * 0.55,
      });
    }
  }
  return found;
}
function overlaps(all: Word[]): string[] {
  const hits: string[] = [];
  all.forEach((a, i) => {
    for (const b of all.slice(i + 1)) {
      if (
        a.page === b.page &&
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 &&
        Math.min(a.top, b.top) - Math.max(a.bottom, b.bottom) > 0.5
      )
        hits.push(`page ${a.page}: "${a.text}" and "${b.text}"`);
    }
  });
  return hits;
}

const dirOf = sampleDir('slate');
/** A CV with enough jobs for two pages. */
function longCv(change: Parameters<typeof loadProject>[1]): Project {
  const project = loadProject(dirOf, change);
  const job: Entry = {
    title: 'Engineering Team Lead',
    org: 'Example Works',
    start: '2016-01',
    end: '2018-06',
    highlights: [
      'Led a team of five through a long migration that touched every part of the product.',
      'Cut the time from commit to release from two days to twenty minutes.',
    ],
  };
  for (const s of project.cv.sections) if (s.type === 'experience') s.items = [...s.items, ...Array.from({ length: 6 }, () => job)];
  return project;
}

browserTest('browser', () => {
  beforeAll(async () => {
    browser = await chromium.launch({ executablePath: path });
    page = await browser.newPage();
  });
  afterAll(() => browser?.close());

  describe.each(themes)('%s', theme => {
    const dir = sampleDir(theme);
    const project = loadProject(dir, { theme });

    test('prints one clean, readable page', { timeout: 30_000 }, async () => {
      const { pdf, pages } = await buildPdf(dir, project);
      const all = await words(pdf);
      const text = all
        .map(w => w.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      expect(pages).toBe(1);
      expect(overlaps(all)).toEqual([]);
      for (const word of project.cv.person.name.toLowerCase().split(' ')) expect(text).toContain(word);
      for (const s of project.cv.sections)
        if (s.type === 'experience') for (const e of s.items) expect(text.replace(/- /g, '')).toContain(e.title.toLowerCase());
    });
    test('reads in order, as applicant tracking systems read it', { timeout: 30_000 }, async () => {
      // Text in the order the PDF holds it. Each column must read top to bottom: the headings it shows, in the order of cv.yaml.
      const text = (await words((await buildPdf(dir, project)).pdf))
        .map(w => w.text)
        .join(' ')
        .replace(/\s+/g, ' ')
        .toLowerCase();
      await page.emulateMedia({ media: 'print' });
      await page.setContent(buildPage(dir, project, { target: 'print' }));
      const columns = (await page.evaluate(`[...document.querySelectorAll('.main, .side')].map(column =>
        [...column.querySelectorAll('.sec > h2 > span')]
          .filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
          .map(e => e.innerText.replace(/\\s+/g, ' ').trim().toLowerCase()))`)) as string[][];
      await page.emulateMedia({ media: 'screen' });
      expect(columns.flat().length).toBeGreaterThan(1);
      for (const headings of columns) {
        let at = 0;
        for (const heading of headings) {
          const found = text.indexOf(heading, at);
          expect(found, `"${heading}" after "${text.slice(Math.max(0, at - 40), at)}"`).toBeGreaterThanOrEqual(at);
          at = found + heading.length;
        }
      }
    });
    test('keeps two pages tidy', { timeout: 30_000 }, async () => {
      const { pdf, pages } = await buildPdf(dirOf, longCv({ theme }));
      expect(pages).toBeGreaterThan(1);
      expect(countPages(pdf), 'cvac counts pages as a PDF reader does').toBe((await open(pdf)).numPages);
      expect(overlaps(await words(pdf)).join(' | ')).toEqual('');
    });
    test('is accessible', { timeout: 30_000 }, async () => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.setContent(buildPage(dir, project, { target: 'web' }));
      await page.addScriptTag({ content: axe.source });
      const result = await page.evaluate(async () => {
        const r = await (
          globalThis as unknown as {
            axe: { run(o: object): Promise<{ violations: { id: string; nodes: { target: unknown; any: { message: string }[] }[] }[] }> };
          }
        ).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
        return r.violations.flatMap(v => v.nodes.map(n => `${v.id}: ${String(n.target)} ${n.any[0]?.message ?? ''}`));
      });
      expect(result).toEqual([]);
    });
  });

  test.each(headers)('%s fits every screen with every timeline', { timeout: 60_000 }, async header => {
    for (const timeline of timelines) {
      await page.setContent(buildPage(sampleDir('branch'), loadProject(sampleDir('branch'), { header, timeline }), { target: 'web' }));
      for (const width of [360, 768, 960, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate('document.documentElement.scrollWidth - innerWidth'), `${timeline} at ${width}px`).toBeLessThanOrEqual(
          0,
        );
      }
    }
  });
  test.each(headers)('%s prints without overlaps with every timeline', { timeout: 90_000 }, async header => {
    for (const timeline of timelines) {
      const { pdf } = await buildPdf(dirOf, longCv({ header, timeline }));
      expect(overlaps(await words(pdf)).join(' | '), timeline).toEqual('');
    }
  });
  test.each(timelines)('%s has room for dates written as text', { timeout: 90_000 }, async timeline => {
    for (const lang of ['en', 'de', 'fr'] as const) {
      const project = longCv({ timeline, dates: 'text' });
      project.cv.lang = lang;
      const { pdf } = await buildPdf(dirOf, project);
      expect(overlaps(await words(pdf)).join(' | '), lang).toEqual('');
    }
  });
  test.each(headers)('%s starts the text on page one, however little is left over', { timeout: 120_000 }, async header => {
    // Chromium can push a whole row to the next page when something small at its end doesn't fit.
    for (let points = 0; points <= 14; points++) {
      const project = loadProject(dirOf, { header });
      for (const s of project.cv.sections) {
        if (s.type === 'experience')
          s.items = s.items.map((e, i) =>
            i
              ? e
              : { ...e, highlights: [...(e.highlights ?? []), ...Array.from({ length: points }, () => 'One more point about the work.')] },
          );
      }
      const all = await words((await buildPdf(dirOf, project)).pdf);
      expect(all.find(w => w.text.includes('Nordwerk'))?.page, `${points} more points`).toBe(1);
    }
  });
  test('tightens a CV to fit the page', { timeout: 60_000 }, async () => {
    const page = { size: 'A4', fit: 1 } as const;
    const tall = await buildPdf(dirOf, longCv({ theme: 'slate', page }));
    expect(tall).toMatchObject({ pages: 2, fits: false });
    expect(await buildPdf(dirOf, loadProject(dirOf, { theme: 'slate', page }))).toMatchObject({ pages: 1, fits: true });
  });
  test('the editor saves, and shows changes made in another program', { timeout: 60_000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'cvac-editor-'));
    cpSync('example', dir, { recursive: true });
    const running = await serve(dir, { port: 0, host: false, offline: true });
    const tab = await browser.newPage();
    try {
      await tab.goto(`http://localhost:${running.port}/editor/`);
      const title = tab.getByLabel('Job title');
      await title.fill('Head of Typing');
      await expect.poll(() => readFileSync(join(dir, 'cv.yaml'), 'utf8'), { timeout: 10_000 }).toContain('headline: Head of Typing');
      await expect.poll(() => tab.locator('[role=status]').textContent()).toBe('All changes saved');

      const file = readFileSync(join(dir, 'cv.yaml'), 'utf8');
      writeFileSync(join(dir, 'cv.yaml'), file.replace('headline: Head of Typing', 'headline: Edited Elsewhere # kept'));
      await expect.poll(() => title.inputValue(), { timeout: 10_000 }).toBe('Edited Elsewhere');
      await title.fill('Back in the editor');
      await expect
        .poll(() => readFileSync(join(dir, 'cv.yaml'), 'utf8'), { timeout: 10_000 })
        .toContain('headline: Back in the editor # kept');
    } finally {
      await tab.close();
      await running.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
