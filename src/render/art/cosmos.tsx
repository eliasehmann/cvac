import { round, skillsOf } from './data.ts';
import type { ArtProps } from './index.tsx';
import { LogoAt } from './logo.tsx';
import { seeded } from './random.ts';

const cx = 148,
  cy = 52;
/** Where planets may sit on each ring, in degrees clockwise from the right. The outer ring keeps to the part that is on the page. */
const rings = [
  { r: 35, at: [35, 155, 270] },
  { r: 47, at: [8, 95, 188, 300] },
  { r: 60, at: [132, 154, 176, 198, 220] },
];

/** The photo is a sun. Skills orbit it, the strongest closest. */
export function Cosmos({ cv, res }: ArtProps) {
  const random = seeded(cv.person.name);
  const places = rings.flatMap(ring => ring.at.map(degrees => ({ r: ring.r, a: (degrees * Math.PI) / 180 })));
  const planets = skillsOf(cv)
    .slice(0, places.length)
    .flatMap((skill, i) => {
      const p = places[i];
      return p ? [{ ...skill, x: round(cx + p.r * Math.cos(p.a)), y: round(cy + p.r * Math.sin(p.a)) }] : [];
    });
  const stars = Array.from({ length: 90 }, () => ({
    x: round(random() * 210),
    y: round(random() * 112),
    r: round(0.1 + random() ** 3 * 0.38),
    o: round(0.25 + random() * 0.6),
  }));
  return (
    <svg class="art" viewBox="0 0 210 116" aria-hidden="true">
      <defs>
        <radialGradient id="sun">
          <stop offset="0" class="sun-a" />
          <stop offset=".45" class="sun-b" />
          <stop offset="1" class="sun-c" />
        </radialGradient>
      </defs>
      {stars.map(s => (
        <circle class="star" cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
      ))}
      <circle cx={cx} cy={cy} r="62" fill="url(#sun)" />
      {rings
        .map(r => r.r)
        .map(r => (
          <circle class="ring-line" cx={cx} cy={cy} r={r} />
        ))}
      {planets.map(p => (
        <g>
          <circle class="planet" cx={p.x} cy={p.y} r={round(3.4 + p.strength * 1.5)} />
          <LogoAt name={p.name} x={p.x} y={p.y} size={round(3.6 + p.strength * 1.6)} res={res} />
          <text class="label" x={p.x} y={round(p.y + 8)} text-anchor="middle">
            {p.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
