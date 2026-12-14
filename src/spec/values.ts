import { z } from 'zod';

const notEmpty = 'must be text, and not empty';

/** Text. Numbers are accepted because YAML reads `value: 140` as a number. */
export const text = z
  .union([z.string().trim().min(1, notEmpty), z.number()], { error: notEmpty })
  .transform(String)
  .describe('Text');

/** Text that may contain **bold**, *italic*, `code` and [links](https://example.com). */
export const rich = z
  .union([z.string().trim().min(1, notEmpty), z.number()], { error: notEmpty })
  .transform(String)
  .describe('Text. May contain **bold**, *italic*, `code` and [links](https://example.com).');

const dateHelp = 'use a year (2022), a month (2022-05) or "present"';
const month = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
export const date = z
  .union(
    [z.string().regex(/^(\d{4}(-(0[1-9]|1[0-2]))?|present)$/, dateHelp), z.number().int(dateHelp).min(1900, dateHelp).max(2200, dateHelp)],
    { error: dateHelp },
  )
  .transform(String)
  .describe('A year (2022), a month (2022-05) or "present"');
export const startDate = date.refine(d => month.test(d), 'use a year (2022) or a month (2022-05)');

export const url = z
  .string()
  .regex(/^(https?:\/\/\S+|mailto:\S+@\S+|tel:\+?[\d ()/-]+)$/i, 'use a full address starting with https://')
  .describe('A full address starting with https://');
export const icon = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use an icon name from https://lucide.dev/icons, such as "briefcase"')
  .describe('An icon name from https://lucide.dev/icons');
export const id = z
  .string()
  .regex(/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/, 'use lowercase letters, digits and hyphens')
  .describe('A short name that design.yaml can refer to');
export const version = z.literal(1, { error: 'must be 1, the version of the cvac format' }).describe('The version of the cvac format');
