/** design.yaml: how it looks. Nothing in here says what you did. */
import { z } from 'zod';
import type { SectionType } from './cv.ts';
import { id, version } from './values.ts';

export const themes = [
  'slate',
  'ledger',
  'grid',
  'folio',
  'spine',
  'tab',
  'branch',
  'midnight',
  'aperture',
  'plan',
  'arc',
  'cosmos',
  'circuit',
  'skyline',
  'dial',
  'contour',
] as const;
export const headers = [
  'side',
  'top',
  'band',
  'glow',
  'portrait',
  'circle',
  'sheet',
  'cosmos',
  'circuit',
  'skyline',
  'dial',
  'contour',
  'center',
  'spine',
  'grid',
] as const;
export const timelines = ['divider', 'dots', 'right', 'years', 'graph', 'ruler', 'trace', 'leader'] as const;
export const photos = ['circle', 'rounded', 'square', 'heptagon'] as const;
export const styles = [
  'classic',
  'code',
  'night',
  'thin',
  'draft',
  'soft',
  'lunar',
  'board',
  'fine',
  'air',
  'index',
  'swiss',
  'book',
  'gallery',
  'binder',
] as const;

/** The elements each type of section can be shown as. The first one is the default. */
export const elements = {
  experience: ['entries'],
  education: ['entries'],
  projects: ['entries'],
  timeline: ['entries'],
  skills: ['bars', 'segments', 'dots', 'rings', 'radar', 'orbit', 'logos', 'cloud', 'tags'],
  languages: ['bars', 'scale', 'segments', 'dots', 'rings', 'tags'],
  certificates: ['entries', 'rows'],
  list: ['tags', 'icons', 'rows', 'logos'],
  interests: ['icons', 'tags', 'rows'],
  repositories: ['cards'],
  stats: ['numbers'],
  shares: ['donut', 'bars'],
  sliders: ['sliders'],
  profile: ['text'],
  quote: ['quote'],
} as const satisfies Record<SectionType, readonly [string, ...string[]]>;
export type Element = (typeof elements)[SectionType][number];
export const elementNames = [...new Set(Object.values(elements).flat())] as [Element, ...Element[]];

/** Types that go in the side column unless design.yaml says otherwise. */
export const sideTypes: readonly SectionType[] = ['skills', 'languages', 'interests', 'shares', 'sliders'];

export const Design = z.strictObject({
  cvac: version,
  theme: z.enum(themes).default('slate').describe('The design to start from'),
  header: z.enum(headers).optional(),
  timeline: z.enum(timelines).optional(),
  photo: z.enum(photos).optional().describe('The photo shape'),
  style: z.enum(styles).optional().describe('Type and mood'),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'use a color such as "#6847ff"')
    .optional(),
  dates: z.enum(['numeric', 'text']).default('numeric').describe('numeric: 05/2022. text: May 2022, in the language of the CV'),
  mode: z.enum(['auto', 'light', 'dark']).default('auto').describe('Light or dark website, for the classic style'),
  side: z.array(id).optional().describe('The ids of the sections in the side column'),
  show: z.record(id, z.enum(elementNames)).default({}).describe('How to draw a section, such as { skills: radar }'),
  page: z
    .strictObject({
      size: z.enum(['A4', 'Letter']).default('A4'),
      fit: z.number().int().min(1).max(10).optional().describe('Tighten the PDF until it fits on this many pages'),
    })
    .default({ size: 'A4' }),
  css: z
    .string()
    .regex(/^(?![/\\])(?!.*\.\.)[^:]+\.css$/, 'use a CSS file in the same folder')
    .optional(),
});
export type Design = z.output<typeof Design>;
