import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { Blocks } from '../design/blocks.ts';
import { composeCss } from '../design/css.ts';
import { renderPage } from '../render/page.tsx';
import {
  CvacError,
  type Design,
  type Element,
  elements,
  type Project,
  publicCv,
  readProject,
  type Section,
  sectionId,
} from '../spec/index.ts';
import { dataUri, imageTypes, own, packages, readOwn, readText } from './files.ts';
import { type LoadOptions, loadRepositories, repository } from './github.ts';
import { icon, logo, qr } from './icons.ts';
import * as themes from './themes.ts';

const missing = (file: string, path: string, name: string) =>
  new CvacError([{ file, path, message: `there is no file "${name}" in this folder` }]);

/** Reads and checks the two YAML files in a folder. */
export function loadProject(dir: string, change: Partial<Design> = {}): Project {
  if (!existsSync(join(dir, 'cv.yaml')))
    throw new CvacError([{ file: join(dir, 'cv.yaml'), path: '', message: 'this file is missing. "cvac init" creates one.' }]);
  const { cv, design } = readProject(readText(join(dir, 'cv.yaml'), ''), readText(join(dir, 'design.yaml'), 'cvac: 1\n'));
  return { cv, design: { ...design, ...change } };
}

/** Loads what a CV needs from the network. Call it once before building. Offline, it uses only what earlier runs cached. */
export async function prepare({ cv }: Project, options: LoadOptions = {}): Promise<void> {
  await loadRepositories(
    cv.sections.flatMap(s => (s.type === 'repositories' ? s.items.flatMap(i => i.github ?? []) : [])),
    options,
  );
}

/** The same project in a ready-made design: its own blocks replace the ones design.yaml picked, and the color too if one is given. */
export function inTheme(project: Project, theme: Design['theme'], color?: string): Project {
  const { header: _h, timeline: _t, photo: _p, style: _s, ...design } = project.design;
  return { cv: project.cv, design: { ...design, theme, ...(color && { color }) } };
}

/** The month that "present" means. SOURCE_DATE_EPOCH fixes it, for builds that must not change over time. */
export function currentMonth(): string {
  const epoch = process.env['SOURCE_DATE_EPOCH'];
  return (epoch ? new Date(Number(epoch) * 1000) : new Date()).toISOString().slice(0, 7);
}

export interface BuildOptions {
  /** Where the page goes. Only "print" contains private fields. */
  target: 'web' | 'print';
  /** How much to tighten the printed page, from 0 to 1. */
  fit?: number;
}

/** Turns a project into one HTML page with everything inside it. */
export function buildPage(dir: string, { cv: full, design }: Project, { target, fit = 0 }: BuildOptions): string {
  const cv = target === 'print' ? full : publicCv(full);
  const base = themes.theme(design.theme);
  const blocks: Blocks = {
    header: design.header ?? base.header,
    timeline: design.timeline ?? base.timeline,
    photo: design.photo ?? base.photo,
    style: design.style ?? base.style,
  };
  const style = themes.style(blocks.style);
  const block = (kind: keyof Blocks) => readOwn('blocks', kind, `${blocks[kind]}.css`);

  if (design.css && !existsSync(join(dir, design.css))) throw missing('design.yaml', 'css', design.css);
  if (cv.person.photo && !existsSync(join(dir, cv.person.photo))) throw missing('cv.yaml', 'person.photo', cv.person.photo);
  const photo = cv.person.photo && dataUri(join(dir, cv.person.photo), imageTypes[extname(cv.person.photo).toLowerCase()] ?? 'image/jpeg');

  const fonts = blocks.timeline === 'graph' && blocks.style !== 'code' ? [...style.fonts, graphFont] : style.fonts;
  const css = composeCss(
    {
      base: readOwn('styles', 'base.css') + readOwn('styles', 'elements.css') + readOwn('styles', 'art.css'),
      style: block('style'),
      header: block('header'),
      timeline: block('timeline'),
      photo: block('photo'),
      user: design.css && readText(join(dir, design.css), ''),
      fonts: fonts.map(fontFace),
    },
    { blocks, style, color: design.color, pageSize: design.page.size, fit },
  );
  const element = (s: Section): Element => {
    const inSide = design.side?.includes(sectionId(s));
    return design.show[sectionId(s)] ?? (s.type === 'certificates' && inSide ? 'rows' : (base.show[s.type] ?? fallback(s)));
  };
  return renderPage(
    cv,
    { ...blocks, theme: design.theme, mode: design.mode, dates: design.dates, side: design.side, element },
    { css, photo, now: currentMonth(), icon, logo, qr, repository },
  );
}

/** Bars make no sense for things nobody rated. */
const fallback = (s: Section): Element => (s.type === 'skills' && s.items.every(i => i.level === undefined) ? 'tags' : elements[s.type][0]);

const graphFont = {
  family: 'Geist Mono',
  file: '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2',
  weight: '100 900',
};
/** Fonts are large and never change while cvac runs, so each is read once. */
const fontData = new Map<string, string>();
function fontUri(name: string): string {
  let uri = fontData.get(name);
  if (!uri) {
    uri = dataUri(name.startsWith('./') ? own(name) : packages.resolve(name), 'font/woff2');
    fontData.set(name, uri);
  }
  return uri;
}
function fontFace(f: { family: string; file: string; weight: string; style?: string; range?: 'ext' }): string {
  const range = f.range === 'ext' ? 'unicode-range:U+0100-02FF,U+1E00-1EFF;' : '';
  return `@font-face{font-family:"${f.family}";src:url(${fontUri(f.file)}) format("woff2");font-weight:${f.weight};font-style:${f.style ?? 'normal'};${range}}`;
}
