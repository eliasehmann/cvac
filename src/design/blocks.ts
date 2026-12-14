import type { headers, photos, styles, themes, timelines } from '../spec/design.ts';
import type { Element, SectionType } from '../spec/index.ts';

/** The four parts a design is built from. */
export interface Blocks {
  header: (typeof headers)[number];
  timeline: (typeof timelines)[number];
  photo: (typeof photos)[number];
  style: (typeof styles)[number];
}
/** A ready-made design, from themes/<name>.json. */
export interface Theme extends Blocks {
  about: string;
  for: string;
  show: Partial<Record<SectionType, Element>>;
}
export type ThemeName = (typeof themes)[number];
export interface Font {
  family: string;
  file: string;
  weight: string;
  style?: string;
  range?: 'ext';
}
/** Type and colors, from blocks/style/<name>.json. */
export interface Style {
  about: string;
  color: string;
  colors: string[];
  paper: string;
  fonts: Font[];
}
