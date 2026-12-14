import type { Cv, Entry } from '../../spec/index.ts';
import { months, yearOf } from '../dates.ts';

export interface Skill {
  name: string;
  strength: number;
}
/** The skills in a CV, strongest first. One without a level counts as middling. */
export function skillsOf(cv: Cv): Skill[] {
  const all = cv.sections.flatMap(s =>
    s.type === 'skills' ? s.items.map(i => ({ name: i.name, strength: i.level === undefined ? 0.6 : i.level / s.max })) : [],
  );
  return all.sort((a, b) => b.strength - a.strength);
}

export interface Stay {
  name: string;
  from: number;
  to: number;
  months: number;
  work: boolean;
}
/** Every dated job and degree, oldest first. */
export function staysOf(cv: Cv, now: string): Stay[] {
  const dated = (entries: Entry[], work: boolean) =>
    entries.flatMap(e =>
      (e.periods ?? [{ start: e.start, end: e.end }]).flatMap(p =>
        p.start && p.end
          ? [{ name: e.org ?? e.title, from: yearOf(p.start, now), to: yearOf(p.end, now), months: months(p.start, p.end, now), work }]
          : [],
      ),
    );
  return cv.sections
    .flatMap(s => (s.type === 'experience' ? dated(s.items, true) : s.type === 'education' ? dated(s.items, false) : []))
    .filter(s => s.to > s.from)
    .sort((a, b) => a.from - b.from);
}
export const round = (n: number) => Math.round(n * 100) / 100;
