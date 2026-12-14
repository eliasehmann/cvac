import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { stringify } from 'yaml';
import { themes } from '../src/spec/design.ts';
import { CvacError, readProject, schemas } from '../src/spec/index.ts';
import { fromJsonResume } from '../src/spec/jsonresume.ts';

const read = (file: string) => readFileSync(file, 'utf8');
const plain = 'cvac: 1\n';
const person = 'cvac: 1\nperson: { name: Ada }\n';
const section = (yaml: string) => `${person}sections:\n  - ${yaml}\n`;

/** The error for a project, or '' if it's fine. */
function problems(cv: string, design = plain): string {
  try {
    readProject(cv, design);
    return '';
  } catch (e) {
    if (e instanceof CvacError) return e.message;
    throw e;
  }
}

describe('valid', () => {
  test.each([
    ...readdirSync('samples')
      .filter(f => !f.includes('.'))
      .map(d => `samples/${d}`),
    'example',
  ])('%s', dir => {
    const design = dir === 'example' || dir.endsWith('elements') ? read(`${dir}/design.yaml`) : plain;
    expect(problems(read(`${dir}/cv.yaml`), design)).toBe('');
  });
  test('the smallest CV', () => expect(problems(person, '')).toContain('design.yaml'));
  test('numbers and years need no quotes', () => {
    const { cv } = readProject(section('{ type: experience, items: [{ title: 7, start: 2019, end: 2020-05 }] }'), plain);
    expect(cv.sections[0]).toMatchObject({ items: [{ title: '7', start: '2019', end: '2020-05' }] });
  });
  test('what looks like a number is kept as written', () => {
    const { cv } = readProject('cvac: 1\nperson: { name: A, phone: 0157364530, born: 1.10 }\n', plain);
    expect(cv.person).toMatchObject({ phone: '0157364530', born: '1.10' });
  });
  test('a job in the year it started is not backwards', () => {
    expect(problems(section('{ type: experience, items: [{ title: x, start: 2020-05, end: 2020 }] }'))).toBe('');
  });
});

describe('problems name the place and the fix', () => {
  test.each([
    ['a misspelled field', section('{ type: experience, items: [{ titel: x }] }'), 'unknown field "titel", did you mean "title"?'],
    ['a field from elsewhere', section('{ type: skills, items: [{ name: x, stars: 4 }] }'), `"stars" doesn't belong here`],
    ['a misspelled type', section('{ type: skils, items: [{ name: x }] }'), 'unknown type "skils", did you mean "skills"?'],
    ['a missing type', section('{ items: [{ name: x }] }'), 'needs a type'],
    [
      'an end before the start',
      section('{ type: experience, items: [{ title: x, start: 2022, end: 2019 }] }'),
      'ends (2019) before it starts (2022)',
    ],
    ['an end without a start', section('{ type: experience, items: [{ title: x, end: 2019 }] }'), 'needs a start'],
    [
      'a month that is not one',
      section('{ type: experience, items: [{ title: x, start: 2020-13 }] }'),
      'use a year (2022), a month (2022-05) or "present"',
    ],
    [
      'a start of present',
      section('{ type: experience, items: [{ title: x, start: present }] }'),
      'use a year (2022) or a month (2022-05)',
    ],
    [
      'periods and dates',
      section('{ type: experience, items: [{ title: x, start: 2020, periods: [{ start: 2021 }] }] }'),
      'use either periods',
    ],
    ['too high a level', section('{ type: skills, items: [{ name: x, level: 11 }] }'), 'is above the highest level (10)'],
    ['an unknown language level', section('{ type: languages, items: [{ name: x, level: D1 }] }'), 'use A1, A2, B1, B2, C1, C2, native'],
    ['an empty section', section('{ type: skills, items: [] }'), 'needs at least one entry'],
    [
      'two sections with one id',
      `${section('{ type: list, items: [{ name: x }] }')}  - { type: list, items: [{ name: y }] }\n`,
      '"list" is used twice',
    ],
    [
      'a script as a link',
      'cvac: 1\nperson: { name: x, links: [{ label: x, url: "javascript:alert(1)" }] }',
      'use a full address starting with https://',
    ],
    [
      'a script as a profile',
      'cvac: 1\nperson: { name: x, profiles: { github: "javascript:alert(1)" } }',
      'use a user name or a full address',
    ],
    ['a photo outside the folder', 'cvac: 1\nperson: { name: x, photo: ../../secret.png }', 'in the same folder'],
    ['no name', 'cvac: 1\nperson: { headline: x }', 'is missing'],
    ['no version', 'person: { name: x }', 'cvac\n  is missing'],
    ['a version from the future', 'cvac: 2\nperson: { name: x }', 'must be 1'],
    ['the same field twice', 'cvac: 1\nperson: { name: x, name: y }', 'cv.yaml:2'],
    ['broken YAML', 'cvac: 1\nperson: { name: x\n', 'cv.yaml:'],
    ['not a CV at all', 'just text', 'cv.yaml'],
    ['an empty file', '', 'is missing'],
    ['a link to nothing', 'cvac: 1\nperson: { name: *x }', 'alias'],
  ])('%s', (_, cv, expected) => expect(problems(cv)).toContain(expected));

  test.each([
    ['an unknown section', 'side: [skils]', 'cv.yaml has no section "skils", did you mean "skills"?'],
    ['an unknown design', 'theme: midnigt', 'Did you mean "midnight"?'],
    ['an element that does not fit', 'show: { skills: donut }', `can't be shown as "donut"`],
    ['a color that is not one', 'color: red', 'use a color such as'],
    ['CSS outside the folder', 'css: /etc/x.css', 'in the same folder'],
  ])('in the design: %s', (_, design, expected) => {
    const message = problems(section('{ type: skills, items: [{ name: x }] }'), `${plain}${design}\n`);
    expect(message).toContain(expected);
    expect(message).toMatch(/design\.yaml:2:\d+/);
  });

  test('a misspelled field is reported once, at its exact place', () => {
    const message = problems(`${person}sections:\n  - type: experience\n    items:\n      - title: x\n        strat: 2020\n`);
    expect(message.split('\n')[0]).toBe('cv.yaml:7:9  sections.0.items.0.strat');
    expect(message).toContain('  7 |         strat: 2020\n              ^'.replace('              ^', '              ^'));
  });
  test('every problem is reported at once', () => {
    expect(
      problems('cvac: 1\nperson: { nam: x, emial: y }\n', 'cvac: 1\ntheme: nope\n').match(/\.yaml:\d+/g)?.length,
    ).toBeGreaterThanOrEqual(3);
  });
});

/** A small seeded random generator, so a failure can be repeated. */
function random(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s % n;
  };
}

test('damaged files always give a clear problem, never a crash', () => {
  const good = read('samples/branch/cv.yaml');
  const junk = ['', ':', '- ', '{', ']', '"', '\t', '\n', '&a', '*a', '!!js', 'null', '[]', '0', '🙂', '<script>', '<<: ', '%', '|'];
  for (let seed = 1; seed <= 1500; seed++) {
    const pick = random(seed);
    let text = good;
    for (let k = 0; k <= pick(3); k++) {
      const at = pick(text.length);
      text = text.slice(0, at) + junk[pick(junk.length)] + text.slice(at + pick(12));
    }
    try {
      readProject(text, plain);
    } catch (e) {
      if (!(e instanceof CvacError)) throw new Error(`seed ${seed}: ${(e as Error).stack}`);
      if (!e.message.trim()) throw new Error(`seed ${seed}: empty message`);
    }
  }
});

test('the published schemas are up to date', () => {
  for (const [name, schema] of Object.entries(schemas))
    expect(JSON.parse(read(`schema/${name}.schema.json`)), 'run "npm run schema"').toEqual(JSON.parse(JSON.stringify(schema)));
});
test('every design in the spec exists', () => {
  expect(
    readdirSync('themes')
      .map(f => f.replace('.json', ''))
      .sort(),
  ).toEqual([...themes].sort());
});

test.each(['SPEC.md', 'README.md'])('the examples in %s are valid', file => {
  const [cv = '', design = ''] = [...read(file).matchAll(/```yaml\n([\s\S]*?)```/g)].map(m => m[1] ?? '');
  // The examples are short, so design.yaml may name sections that the CV example leaves out.
  expect(problems(cv, design.replace(/^(side|show):.*$/gm, ''))).toBe('');
});

describe('JSON Resume', () => {
  const { cv, notes } = fromJsonResume(JSON.parse(read('test/fixtures/resume.json')));
  const project = () => readProject(stringify(cv), plain);

  test('becomes a valid CV', () => expect(problems(stringify(cv))).toBe(''));
  test('keeps the person, and keeps contact details off the website', () => {
    expect(project().cv.person).toMatchObject({
      name: 'Mira Example',
      headline: 'Data Engineer',
      email: 'mira@example.com',
      address: '1 Example Road\n10115 Berlin\nDE',
      profiles: { github: 'mira-example', x: 'mira' },
      links: [
        { label: 'mira.example.com', url: 'https://mira.example.com' },
        { label: 'Some Forum', url: 'https://forum.example.com/u/mira' },
      ],
      private: ['phone', 'address'],
    });
  });
  test('turns work into experience, with months and an open end', () => {
    const experience = project().cv.sections.find(s => s.type === 'experience');
    expect(experience?.items).toEqual([
      expect.objectContaining({
        title: 'Data Engineer',
        org: 'Example Analytics',
        url: 'https://example.com',
        start: '2021-03',
        end: 'present',
      }),
      expect.objectContaining({ title: 'Analyst', org: 'Old Corp', start: '2018', end: '2021-02' }),
    ]);
  });
  test('keeps every other part it can', () => {
    const ids = project().cv.sections.map(s => s.id ?? s.type);
    expect(ids).toEqual([
      'profile',
      'experience',
      'volunteer',
      'education',
      'projects',
      'certificates',
      'skills',
      'languages',
      'interests',
      'publications',
    ]);
    const languages = project().cv.sections.find(s => s.type === 'languages');
    expect(languages?.items.map(i => i.level)).toEqual(['native', 'C1', 'B2']);
  });
  test('says what to check', () => {
    expect(notes.join('\n')).toMatch(/Klingon.*B2/);
    expect(notes.join('\n')).toContain('references');
  });
  test('survives files that are not a resume at all', () => {
    for (const junk of [null, 7, 'x', [], { basics: 'x', work: [1, null, 'y'] }, { work: [{ startDate: 'soon' }] }])
      expect(problems(stringify(fromJsonResume(junk).cv))).toBe('');
  });
});
