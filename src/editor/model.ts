import type { Options } from './server.ts';

// The editor works on the raw YAML data, which may be incomplete while someone is typing. The server checks it on every save.
export type Obj = Record<string, any>;
export interface State {
  cv: Obj;
  design: Obj;
}

export const names: Record<string, string> = {
  side: 'Sidebar',
  top: 'Simple top',
  band: 'Dark band',
  glow: 'Soft glow',
  portrait: 'Big portrait',
  circle: 'Circle',
  sheet: 'Drawing sheet',
  cosmos: 'Solar system',
  circuit: 'Circuit board',
  skyline: 'City skyline',
  dial: 'Watch face',
  contour: 'Landscape map',
  trace: 'Circuit trace',
  leader: 'Dotted leaders',
  center: 'Centered',
  spine: 'Name on the spine',
  grid: 'Swiss grid',
  lunar: 'Lunar',
  board: 'Board',
  fine: 'Fine',
  air: 'Air',
  divider: 'Dates and line',
  dots: 'Dots',
  right: 'Dates right',
  years: 'Big years',
  graph: 'Git graph',
  ruler: 'To scale',
  experience: 'Jobs',
  certificates: 'Certificates',
  list: 'Simple list',
  repositories: 'GitHub projects',
  stats: 'Big numbers',
  shares: 'How I spend my time',
  sliders: 'Working style',
  profile: 'Profile text',
  scale: 'A1 to C2',
  cloud: 'Word cloud',
  native: 'Native speaker',
  entries: 'Full entries',
  rows: 'Icon rows',
  logos: 'Tech logos',
  orbit: 'Orbit',
};
export const pretty = (s: string) => names[s] ?? s.charAt(0).toUpperCase() + s.slice(1).replaceAll('-', ' ');

export type Field = {
  key: string;
  label: string;
  kind?: 'text' | 'area' | 'lines' | 'date' | 'end' | 'range' | 'number' | 'icon' | 'language';
  hint?: string;
};
export const entryFields: Field[] = [
  { key: 'title', label: 'Title' },
  { key: 'org', label: 'Company or school' },
  { key: 'start', label: 'From', kind: 'date' },
  { key: 'end', label: 'To', kind: 'end' },
  { key: 'highlights', label: 'What you did, one point per line', kind: 'lines' },
  { key: 'summary', label: 'Short text', kind: 'area' },
  { key: 'url', label: 'Link', hint: 'https://' },
];
export const listFields: Field[] = [
  { key: 'name', label: 'Name' },
  { key: 'icon', label: 'Icon', kind: 'icon', hint: 'music' },
];
export const forms: Record<string, { fields: Field[]; blank: Obj }> = {
  experience: { fields: entryFields, blank: { title: 'New job' } },
  education: { fields: entryFields, blank: { title: 'New degree' } },
  projects: { fields: entryFields, blank: { title: 'New project' } },
  timeline: { fields: entryFields, blank: { title: 'New entry' } },
  skills: {
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'level', label: 'Level', kind: 'range' },
    ],
    blank: { name: 'New skill', level: 7 },
  },
  languages: {
    fields: [
      { key: 'name', label: 'Language' },
      { key: 'level', label: 'Level', kind: 'language' },
    ],
    blank: { name: 'English', level: 'B2' },
  },
  certificates: {
    fields: [
      { key: 'title', label: 'Name' },
      { key: 'org', label: 'From' },
      { key: 'date', label: 'Date', kind: 'date' },
      { key: 'url', label: 'Link', hint: 'https://' },
    ],
    blank: { title: 'New certificate' },
  },
  list: { fields: listFields, blank: { name: 'New item' } },
  interests: { fields: listFields, blank: { name: 'New interest', icon: 'star' } },
  repositories: {
    fields: [
      { key: 'github', label: 'Repository', hint: 'owner/repository' },
      { key: 'name', label: 'Name' },
      { key: 'summary', label: 'Description', kind: 'area', hint: 'from GitHub' },
    ],
    blank: { name: 'New project' },
  },
  stats: {
    fields: [
      { key: 'value', label: 'Number' },
      { key: 'label', label: 'What it counts' },
    ],
    blank: { value: '10', label: 'years of experience' },
  },
  shares: {
    fields: [
      { key: 'name', label: 'Name' },
      { key: 'share', label: 'Share', kind: 'number' },
    ],
    blank: { name: 'New part', share: 10 },
  },
  sliders: {
    fields: [
      { key: 'left', label: 'Left' },
      { key: 'right', label: 'Right' },
      { key: 'value', label: 'Position', kind: 'range' },
    ],
    blank: { left: 'Plan', right: 'Try', value: 5 },
  },
};
export const itemTitle = (i: Obj) => String(i.title ?? i.name ?? i.label ?? i.left ?? i.github ?? '');
export const idOf = (s: Obj): string => s.id ?? s.type;

export const clone = <T>(x: T): T => structuredClone(x);
export const set = (o: Obj, k: string, v: any) => {
  if (v === '' || v === undefined || v === null || (Array.isArray(v) && !v.length)) delete o[k];
  else o[k] = v;
};
export const move = <T>(a: T[], i: number, d: number) => {
  const item = a[i];
  if (item === undefined || i + d < 0 || i + d >= a.length) return a;
  return a.toSpliced(i, 1).toSpliced(i + d, 0, item);
};

export type P = { st: State; edit: (fn: (s: State) => void) => void; opt: Options };
