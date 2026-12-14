/** cv.yaml: what you did. Nothing in here says how it looks. */
import { z } from 'zod';
import { closest } from './nearest.ts';
import { networkNames, profileProblem } from './networks.ts';
import { date, icon, id, rich, startDate, text, url, version } from './values.ts';

const period = z.strictObject({ start: startDate, end: date.optional() }).superRefine((p, ctx) => {
  if (p.end && before(p.end, p.start))
    ctx.addIssue({ code: 'custom', path: ['end'], message: `ends (${p.end}) before it starts (${p.start})` });
});
/** Compares only as precisely as both dates allow, so 2020 is not before 2020-05. */
function before(a: string, b: string) {
  if (a === 'present') return false;
  const n = Math.min(a.length, b.length);
  return a.slice(0, n) < b.slice(0, n);
}

const entry = z
  .strictObject({
    title: text.describe('Your role, degree or project'),
    org: text.optional().describe('Company, school or client'),
    location: text.optional(),
    url: url.optional(),
    start: startDate.optional(),
    end: date.optional(),
    periods: z.array(period).min(1).optional().describe('Use instead of start and end if you were there more than once'),
    summary: rich.optional(),
    highlights: z.array(rich).min(1).optional().describe('What you achieved, one point each'),
    tags: z.array(text).min(1).optional().describe('Technologies or topics'),
  })
  .superRefine((e, ctx) => {
    if (e.periods && (e.start || e.end))
      ctx.addIssue({ code: 'custom', path: ['periods'], message: 'use either periods, or start and end' });
    if (e.end && !e.start) ctx.addIssue({ code: 'custom', path: ['end'], message: 'needs a start' });
    if (e.start && e.end && before(e.end, e.start))
      ctx.addIssue({ code: 'custom', path: ['end'], message: `ends (${e.end}) before it starts (${e.start})` });
  });

/** The languages a CV can be written in: they set the headings and dates. */
export const langs = ['en', 'de', 'fr', 'es'] as const;

export const languageLevels = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native'] as const;
const base = {
  id: id.optional(),
  title: text.optional().describe('The heading. Left out, it follows the type and language.'),
  icon: icon.optional(),
};
const list = <T extends z.ZodType>(item: T) => z.array(item).min(1, 'needs at least one entry');
const entries = <T extends string>(type: T) => z.strictObject({ type: z.literal(type), ...base, items: list(entry) });

const rated = z
  .strictObject({
    type: z.literal('skills'),
    ...base,
    max: z.number().int().min(1).max(100).default(10).describe('The highest level'),
    items: list(z.strictObject({ name: text, level: z.number().min(0).optional(), icon: icon.optional() })),
  })
  .superRefine((s, ctx) => {
    s.items.forEach((item, i) => {
      if (item.level !== undefined && item.level > s.max)
        ctx.addIssue({ code: 'custom', path: ['items', i, 'level'], message: `is above the highest level (${s.max})` });
    });
  });

export const sectionTypes = [
  'experience',
  'education',
  'projects',
  'timeline',
  'skills',
  'languages',
  'certificates',
  'list',
  'interests',
  'repositories',
  'stats',
  'shares',
  'sliders',
  'profile',
  'quote',
] as const;

/** Explains a section whose type is missing or misspelled. */
function unknownType(issue: { input?: unknown }): string {
  const given = (issue.input as { type?: unknown } | null | undefined)?.type;
  if (given === undefined) return `needs a type, one of ${sectionTypes.join(', ')}`;
  const guess = closest(String(given), sectionTypes);
  return `unknown type "${String(given)}"${guess ? `, did you mean "${guess}"?` : `, use one of ${sectionTypes.join(', ')}`}`;
}

export const Section = z.discriminatedUnion(
  'type',
  [
    entries('experience'),
    entries('education'),
    entries('projects'),
    entries('timeline'),
    rated,
    z.strictObject({
      type: z.literal('languages'),
      ...base,
      items: list(
        z.strictObject({
          name: text,
          level: z.union([z.enum(languageLevels), z.number().min(0).max(10)], {
            error: `use ${languageLevels.join(', ')}, or a number from 0 to 10`,
          }),
        }),
      ),
    }),
    z.strictObject({
      type: z.literal('certificates'),
      ...base,
      items: list(
        z.strictObject({ title: text, org: text.optional(), date: startDate.optional(), url: url.optional(), icon: icon.optional() }),
      ),
    }),
    z.strictObject({ type: z.literal('list'), ...base, items: list(z.strictObject({ name: text, icon: icon.optional() })) }),
    z.strictObject({ type: z.literal('interests'), ...base, items: list(z.strictObject({ name: text, icon: icon.optional() })) }),
    z.strictObject({
      type: z.literal('repositories'),
      ...base,
      items: list(
        z
          .strictObject({
            github: z
              .string()
              .regex(/^[\w.-]+\/[\w.-]+$/, 'use owner/repository')
              .optional()
              .describe('owner/repository. Details are loaded from GitHub.'),
            name: text.optional(),
            summary: rich.optional(),
            url: url.optional(),
            language: text.optional(),
            stars: z.number().int().min(0).optional(),
            forks: z.number().int().min(0).optional(),
          })
          .refine(r => r.github || r.name, 'needs github or name'),
      ),
    }),
    z.strictObject({ type: z.literal('stats'), ...base, items: list(z.strictObject({ value: text, label: text })) }),
    z.strictObject({ type: z.literal('shares'), ...base, items: list(z.strictObject({ name: text, share: z.number().positive() })) }),
    z.strictObject({
      type: z.literal('sliders'),
      ...base,
      items: list(
        z.strictObject({ left: text, right: text, value: z.number().min(0).max(10).describe('0 is fully left, 10 is fully right') }),
      ),
    }),
    z.strictObject({ type: z.literal('profile'), ...base, text: rich }),
    z.strictObject({ type: z.literal('quote'), ...base, text: rich, by: text.optional() }),
  ],
  { error: unknownType },
);
export type Section = z.output<typeof Section>;
export type SectionType = Section['type'];
export type Entry = z.output<typeof entry>;

const signature = z.union([
  z.literal(true),
  z.strictObject({ text: text.optional(), place: text.optional().describe('Place and date, such as "Berlin, 01.02.2026"') }),
]);
export const privateFields = ['photo', 'born', 'address', 'email', 'phone', 'signature'] as const;

const person = z.strictObject({
  name: text,
  headline: text.optional().describe('Your job title'),
  photo: z
    .string()
    .regex(/^(?![/\\])(?!.*\.\.)[^:]+\.(jpe?g|png|webp|svg)$/i, 'use a JPG, PNG, WebP or SVG file in the same folder')
    .optional(),
  born: text.optional(),
  address: text.optional(),
  email: z.email('use an email address').optional(),
  phone: text.optional(),
  links: z
    .array(z.strictObject({ label: text, url, icon: icon.optional() }))
    .min(1)
    .optional(),
  profiles: z
    .partialRecord(z.enum(networkNames), text)
    .superRefine((all, ctx) => {
      for (const [n, v] of Object.entries(all)) {
        const message = profileProblem(n as (typeof networkNames)[number], v);
        if (message) ctx.addIssue({ code: 'custom', path: [n], message });
      }
    })
    .optional()
    .describe('Your user names, such as { github: octocat }'),
  qr: url.optional().describe('An address drawn as a QR code'),
  signature: signature.optional(),
  private: z.array(z.enum(privateFields)).min(1).optional().describe('Fields that appear in the PDF and never on the website'),
});

export const Cv = z
  .strictObject({
    cvac: version,
    lang: z.enum(langs).default('en').describe('The language of headings and dates'),
    person,
    sections: z.array(Section).default([]),
  })
  .superRefine((cv, ctx) => {
    const seen = new Set<string>();
    cv.sections.forEach((s, i) => {
      const key = sectionId(s);
      if (seen.has(key))
        ctx.addIssue({
          code: 'custom',
          path: ['sections', i, s.id ? 'id' : 'type'],
          message: `"${key}" is used twice. Give one of them its own id.`,
        });
      seen.add(key);
    });
  });
export type Cv = z.output<typeof Cv>;
export type Lang = Cv['lang'];

export const sectionId = (s: { id?: string | undefined; type: string }) => s.id ?? s.type;

/** A copy without anything marked private. Use it for everything public. */
export function publicCv(cv: Cv): Cv {
  const person = { ...cv.person };
  for (const key of person.private ?? []) delete person[key];
  delete person.private;
  return { ...cv, person };
}
