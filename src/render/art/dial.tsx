import { formatMonths } from '../dates.ts';
import { round, type Stay, staysOf } from './data.ts';
import type { ArtProps } from './index.tsx';

const cx = 62,
  cy = 60,
  turn = 342;
const point = (degrees: number, r: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return { x: round(cx + r * Math.cos(a)), y: round(cy + r * Math.sin(a)) };
};
function arc(from: number, to: number, r: number): string {
  const a = point(from, r),
    b = point(to, r);
  return `M${a.x} ${a.y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}
/** The same arc the other way round, so that text on the lower half isn't upside down. */
function arcBack(from: number, to: number, r: number): string {
  const a = point(to, r),
    b = point(from, r);
  return `M${a.x} ${a.y}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.x} ${b.y}`;
}

/** A career as a watch face. One turn runs from the first year to today: jobs on the outer ring, education inside. */
export function Dial({ cv, res, lang }: ArtProps) {
  const stays = staysOf(cv, res.now);
  const first = Math.floor(Math.min(...stays.map(s => s.from), new Date(res.now).getFullYear() - 1));
  const last = Math.max(...stays.map(s => s.to), first + 1);
  const at = (year: number) => ((year - first) / (last - first)) * turn;
  const years = Array.from({ length: Math.ceil(last) - first }, (_, k) => first + k);
  const every = years.length > 24 ? 5 : years.length > 13 ? 2 : 1;
  const jobs = stays.filter(s => s.work);
  // Jobs at the same time share the ring: only the first one there gets a name, so names never print over each other.
  const named = new Set<Stay>();
  for (const s of jobs) if (![...named].some(n => s.from < n.to && n.from < s.to)) named.add(s);
  const Arc = ({ stay, r, strength, id, named }: { stay: Stay; r: number; strength: number; id: string; named: boolean }) => {
    const from = at(stay.from) + 0.7,
      to = at(stay.to) - 0.7,
      middle = (from + to) / 2,
      under = middle > 90 && middle < 270;
    const room = ((to - from) / 180) * Math.PI * r,
      label = `${stay.name}, ${formatMonths(stay.months, lang)}`;
    const text = !named ? '' : label.length * 1.12 < room - 3 ? label : stay.name.length * 1.12 < room - 3 ? stay.name : '';
    if (to <= from) return null;
    return (
      <g>
        <path class="span" d={arc(from, to, r)} style={{ '--m': `${Math.round(strength * 100)}%` } as unknown as Record<string, string>} />
        {text && (
          <>
            <path id={id} d={under ? arcBack(from, to, r + 0.75) : arc(from, to, r - 0.75)} fill="none" />
            <text class={strength > 0.55 ? 'on' : 'on dark'} text-anchor="middle">
              <textPath href={`#${id}`} startOffset="50%">
                {text}
              </textPath>
            </text>
          </>
        )}
      </g>
    );
  };
  const hand = { a: point(turn, 33), b: point(turn, 53) };
  return (
    <svg class="art" viewBox="0 0 210 118" aria-hidden="true">
      <circle class="rim" cx={cx} cy={cy} r="53" />
      {years.map(y => {
        const a = point(at(y), 50.5),
          b = point(at(y), (y - first) % every === 0 ? 48.6 : 49.6);
        return <line class="tick" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
      })}
      {years
        .filter(y => (y - first) % every === 0)
        .map(y => {
          const p = point(at(y), 56.4);
          return (
            <text class="year" x={p.x} y={p.y} dy=".35em" text-anchor="middle">
              {y}
            </text>
          );
        })}
      <circle class="groove" cx={cx} cy={cy} r="44.5" />
      <circle class="groove thin" cx={cx} cy={cy} r="37" />
      {jobs.map((s, i) => (
        <Arc stay={s} r={44.5} strength={0.3 + 0.7 * ((i + 1) / jobs.length)} id={`job${i}`} named={named.has(s)} />
      ))}
      {stays
        .filter(s => !s.work)
        .map((s, i) => (
          <path class="study" d={arc(at(s.from) + 0.7, Math.max(at(s.from) + 1, at(s.to) - 0.7), 37)} key={i} />
        ))}
      <line class="hand" x1={hand.a.x} y1={hand.a.y} x2={hand.b.x} y2={hand.b.y} />
      <circle class="hand-end" cx={hand.b.x} cy={hand.b.y} r="1.1" />
    </svg>
  );
}
