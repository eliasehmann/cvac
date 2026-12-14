import { globSync, readFileSync } from 'node:fs';
import { HtmlValidate } from 'html-validate';
import { renderToStaticMarkup } from 'preact-render-to-string';
import { describe, expect, test } from 'vitest';
import { contrast, readable } from '../src/design/color.ts';
import { buildPage, loadProject } from '../src/node/project.ts';
import { updateYaml } from '../src/node/store.ts';
import { sampleDir } from '../src/node/themes.ts';
import { formatMonths, formatPeriod, months } from '../src/render/dates.ts';
import { Rich } from '../src/render/inline.tsx';
import { langs } from '../src/spec/cv.ts';
import { headers, photos, styles, themes, timelines } from '../src/spec/design.ts';
import { publicCv, readProject } from '../src/spec/index.ts';
import { profileLink } from '../src/spec/networks.ts';

const sample = (theme: (typeof themes)[number]) => loadProject(sampleDir(theme), { theme });
const page = (theme: (typeof themes)[number], target: 'web' | 'print' = 'web') => buildPage(sampleDir(theme), sample(theme), { target });

describe('layers', () => {
  const pure = globSync('src/{spec,render,design}/**/*.{ts,tsx}');
  test('the check finds every file, in subfolders too', () => expect(pure).toContain('src/render/art/cosmos.tsx'));
  test.each(pure)('%s uses no files or network', file => {
    const code = readFileSync(file, 'utf8');
    const imports = [...code.matchAll(/^(?:import|export)\s[^;=]*?\bfrom\s*'([^']+)'|\bimport\(\s*'([^']+)'/gm)].map(
      m => (m[1] ?? m[2]) as string,
    );
    const local = (i: string) =>
      i.startsWith('.') || ['preact', 'preact-render-to-string', 'yaml', 'zod'].some(p => i === p || i.startsWith(`${p}/`));
    expect(imports.filter(i => !local(i) || i.includes('/node/'))).toEqual([]);
    expect(code).not.toMatch(/\bprocess\.|\bfetch\(|\brequire\(|\bglobalThis\./);
  });
});

describe('page', () => {
  const validator = new HtmlValidate({
    extends: ['html-validate:standard'],
    rules: { 'no-inline-style': 'off', 'no-implicit-button-type': 'error', 'tel-non-breaking': 'off', 'require-sri': 'off' },
  });
  test.each(themes)('%s is valid HTML', async theme => {
    const html = page(theme)
      .replace(/<style>[\s\S]*?<\/style>/, '<style></style>')
      .replace(/data:[^"]+/g, 'data:,');
    const { results } = await validator.validateString(html);
    expect(results.flatMap(r => r.messages.map(m => `${m.ruleId}: ${m.message}`))).toEqual([]);
  });
  test('the same input gives the same page', () => expect(page('branch')).toBe(page('branch')));
  test('private fields stay off the website', () => {
    const { cv } = loadProject('example');
    const print = buildPage('example', loadProject('example'), { target: 'print' });
    const web = buildPage('example', loadProject('example'), { target: 'web' });
    expect(cv.person.private?.length).toBeGreaterThan(2);
    for (const secret of ['12 Sample Street', '14 June 1996', '23125']) {
      expect(print).toContain(secret);
      expect(web).not.toContain(secret);
    }
    expect(publicCv(cv).person).not.toHaveProperty('private');
  });
  test('text can never become markup', () => {
    const evil = '<img src=x onerror=alert(1)></style><script>alert(1)</script>';
    const { cv } = readProject(
      JSON.stringify({
        cvac: 1,
        person: { name: evil, headline: evil },
        sections: [
          { type: 'profile', title: evil, text: evil },
          { type: 'experience', items: [{ title: evil, highlights: [evil] }] },
        ],
      }),
      'cvac: 1\n',
    );
    const html = buildPage('example', { ...loadProject('example'), cv }, { target: 'web' });
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
  });
  test('no scripts and nothing loaded from elsewhere', () => {
    for (const theme of themes) {
      const html = page(theme);
      expect(html).not.toMatch(/<script|<link|@import|url\((?!data:|#)/);
    }
  });
  test('every combination of blocks builds', { timeout: 90_000 }, () => {
    const dir = sampleDir('branch');
    for (const header of headers)
      for (const timeline of timelines)
        for (const style of styles)
          for (const photo of photos) {
            expect(buildPage(dir, loadProject(dir, { header, timeline, style, photo }), { target: 'web' })).toContain(
              `data-header="${header}"`,
            );
          }
  });
});

describe('text', () => {
  const rich = (text: string) => renderToStaticMarkup(Rich({ text }));
  test.each([
    ['a **b** c', 'a <strong>b</strong> c'],
    ['*a* and `b`', '<em>a</em> and <code>b</code>'],
    ['[x](https://a.example/b)', '<a href="https://a.example/b">x</a>'],
    ['[x](javascript:alert)', '[x](javascript:alert)'],
    ['2 * 3 * 4 and C* or **', '2 * 3 * 4 and C* or **'],
    ['snake_case & <b>', 'snake_case &amp; &lt;b>'],
  ])('%s', (text, html) => expect(rich(text)).toBe(html));
});

describe('dates', () => {
  const now = '2026-12';
  test.each([
    ['2022-05', 'present', 56],
    ['2020-03', '2022-04', 26],
    ['2020-03', '2020-03', 1],
    ['2018', '2020', 24],
    ['2020', undefined, 0],
    ['2027', 'present', 0],
  ])('%s to %s', (start, end, n) => expect(months(start, end, now)).toBe(n));
  test('written out', () => {
    expect(formatPeriod('2022-05', 'present', 'de')).toBe('05/2022 – heute');
    expect(formatMonths(26, 'de')).toBe('2 J. 2 M.');
    expect(formatMonths(12, 'en')).toBe('1 yr');
    expect(formatMonths(26, 'fr')).toBe('2 ans 2 mois');
    expect(formatMonths(13, 'es')).toBe('1 año 1 mes');
  });
  test('written as text', () => {
    expect(formatPeriod('2022-05', 'present', 'en', 'text')).toBe('May 2022 – present');
    expect(formatPeriod('2022-03', '2023', 'de', 'text')).toBe('März 2022 – 2023');
    expect(formatPeriod('2021-09', undefined, 'fr', 'text')).toBe('sept. 2021');
  });
  test('a CV in every language and date style builds', () => {
    for (const lang of langs)
      for (const dates of ['numeric', 'text'] as const) {
        const project = sample('slate');
        const html = buildPage(
          sampleDir('slate'),
          { cv: { ...project.cv, lang }, design: { ...project.design, dates } },
          { target: 'web' },
        );
        expect(html).toContain(`lang="${lang}"`);
      }
  });
});

test('profiles become links', () => {
  expect(profileLink('github', 'octocat')).toEqual({ url: 'https://github.com/octocat', label: 'octocat' });
  expect(profileLink('linkedin', 'https://www.linkedin.com/in/someone/').label).toBe('someone');
  expect(profileLink('mastodon', '@me@example.social').url).toBe('https://example.social/@me');
});
test('accent colors stay readable on any paper', () => {
  for (const color of ['#ffd95c', '#c5b5ff', '#1c2358', '#000000', '#ffffff'])
    for (const paper of ['#ffffff', '#090c15']) expect(contrast(readable(color, paper), paper)).toBeGreaterThanOrEqual(3);
});

describe('saving', () => {
  const before =
    '# top\ncvac: 1\nperson:\n  name: Ann # my name\n  phone: "0123"\nsections:\n  # the best\n  - type: skills\n    items:\n      - { name: Go, level: 8 }\n';
  test('keeps comments and quotes', () => {
    const after = updateYaml(before, {
      cvac: 1,
      person: { name: 'Bea', phone: '0123' },
      sections: [{ type: 'skills', items: [{ name: 'Go', level: 9 }] }],
    });
    expect(after).toBe(before.replace('Ann', 'Bea').replace('level: 8', 'level: 9'));
  });
  const list = '# top\nitems:\n  # first\n  - a # one\n  # second\n  - b # two\n';
  test('keeps the comments of the other items when an item is added', () => {
    expect(updateYaml(list, { items: ['a', 'b', 'c'] })).toBe(`${list}  - c\n`);
    expect(updateYaml(list, { items: ['z', 'a', 'b'] })).toContain('- a # one\n  # second\n  - b # two');
  });
  test('keeps the comments of the other items when an item is removed', () => {
    expect(updateYaml(list, { items: ['b'] })).toContain('- b # two');
    expect(updateYaml(list, { items: ['a'] })).toContain('- a # one');
  });
  test('changes nothing when nothing changed', () => {
    const odd = 'cvac:   1\nperson: {name:   Ann}\n';
    expect(updateYaml(odd, { cvac: 1, person: { name: 'Ann' } })).toBe(odd);
  });
});
