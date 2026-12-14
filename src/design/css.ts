import type { Blocks, Style } from './blocks.ts';
import { contrast, readable } from './color.ts';

/** How a header prints. strip: width in mm of a color column on every page. bleed: no margin at the top of page one. */
const printing: Record<Blocks['header'], { strip?: number; bleed?: boolean }> = {
  side: { strip: 62 },
  portrait: { strip: 78, bleed: true },
  band: { bleed: true },
  glow: { bleed: true },
  circle: { bleed: true },
  top: {},
  cosmos: { bleed: true },
  circuit: { bleed: true },
  skyline: { bleed: true },
  dial: { bleed: true },
  contour: { bleed: true },
  sheet: {},
  center: {},
  spine: { bleed: true },
  grid: {},
};

export interface Sheets {
  base: string;
  style: string;
  header: string;
  timeline: string;
  photo: string;
  user?: string | undefined;
  fonts: string[];
}
export interface CssOptions {
  blocks: Blocks;
  style: Style;
  color?: string | undefined;
  pageSize: string;
  fit: number;
}

/** Puts a page's styles together. Later layers win over earlier ones, whatever their selectors. */
export function composeCss(sheets: Sheets, { blocks, style, color, pageSize, fit }: CssOptions): string {
  const side = color ?? style.color;
  const ink = '#18132c';
  const onSide =
    contrast(ink, side) > contrast('#ffffff', side) ? { text: ink, soft: 'rgb(24 19 44/.18)' } : { text: '#ffffff', soft: 'rgb(0 0 0/.3)' };
  const { strip, bleed } = printing[blocks.header];
  // Chromium can't paint a gradient on @page. A fixed strip repeats on every page, and margin boxes extend it to the paper edge.
  const box = `content:"";background:${side};width:${strip}mm;height:calc(100% + 1mm)`;
  const boxes = strip ? `@top-left{${box}}@bottom-left{${box};margin-top:-1mm}` : '';
  return [
    '@layer base, style, blocks, fit, user;',
    ...sheets.fonts,
    `@page{size:${pageSize};margin:13mm 0;background:${style.paper};${boxes}}`,
    bleed ? '@page:first{margin-top:0}' : '',
    `:root{--side:${side};--tint:${readable(side, style.paper)};--shape:${readable(side, style.paper, 3)};--on-side:${onSide.text};--on-side-soft:${onSide.soft}}`,
    `@layer base{${sheets.base}}`,
    `@layer style{${sheets.style}}`,
    `@layer blocks{${sheets.header}${sheets.timeline}${sheets.photo}}`,
    fit > 0 ? tighten(fit) : '',
    sheets.user ? `@layer user{${sheets.user}}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Print rules for a fit from 0 (as designed) to 1 (the tightest that still reads well). */
function tighten(fit: number): string {
  const mix = (from: number, to: number) => +(from + (to - from) * fit).toFixed(2);
  const margin = mix(13, 7);
  return `@page{margin-block:${margin}mm}@page:first{margin-bottom:${margin}mm}
@layer fit{@media print{
html{font-size:${mix(8.6, 7.2)}pt;line-height:${mix(1.55, 1.38)}}
.sheet{--pt:${mix(9, 3)}mm!important;--gs:${mix(8, 4)}mm!important;--ge:${mix(4.5, 2.2)}mm!important}
[data-header=glow] .sheet{--pt:0mm!important}[data-header=glow] .side{--gs:${mix(3.5, 2.5)}mm!important}
.main h2,.side h2{margin-bottom:${mix(4, 2)}mm}.sign{padding-top:${mix(4, 1)}mm}
}}`;
}
