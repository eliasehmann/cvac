import { round, skillsOf } from './data.ts';
import type { ArtProps } from './index.tsx';
import { LogoAt } from './logo.tsx';

const chip = { left: 120, top: 14, size: 60 };
const pins = 8,
  right = chip.left + chip.size,
  bottom = chip.top + chip.size;
const along = (i: number) => chip.size * ((i + 1) / (pins + 1));
const padY = 93;

/** A trace with one 45 degree bend, as on a circuit board. */
const trace = (points: [number, number][]) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`).join('');

/** The photo is the chip. Traces run from its pins to every skill. */
export function Circuit({ cv, res }: ArtProps) {
  const skills = skillsOf(cv).slice(0, pins);
  const spread = skills.length > 1 ? 172 / (skills.length - 1) : 0;
  const all = Array.from({ length: pins }, (_, i) => i);
  // Outer pins bend first, so that no two traces cross.
  const depth = (i: number) => 3 + (pins / 2 - 0.5 - Math.abs(i - (pins - 1) / 2)) * 2.6;
  const drift = (i: number) => (i - (pins - 1) / 2) * 2.4;
  const loose = [
    ...all.map(i => {
      const y = chip.top + along(i),
        d = depth(i),
        s = drift(i);
      return {
        path: trace([
          [chip.left - 3, y],
          [chip.left - 3 - d, y],
          [chip.left - 3 - d - Math.abs(s), y + s],
          [100 + (i % 3) * 3, y + s],
        ]),
        x: 100 + (i % 3) * 3,
        y: y + s,
      };
    }),
    ...all.map(i => {
      const y = chip.top + along(i),
        d = depth(i) * 0.6,
        s = drift(i);
      return {
        path: trace([
          [right + 3, y],
          [right + 3 + d, y],
          [right + 3 + d + Math.abs(s), y + s],
          [212, y + s],
        ]),
        x: undefined,
        y: 0,
      };
    }),
    ...all.map(i => {
      const x = chip.left + along(i),
        s = drift(i);
      return {
        path: trace([
          [x, chip.top - 3],
          [x, chip.top - 3 - depth(i) * 0.35],
          [x + s, chip.top - 3 - depth(i) * 0.35 - Math.abs(s)],
          [x + s, -2],
        ]),
        x: undefined,
        y: 0,
      };
    }),
  ];
  const wires = skills.map((skill, j) => {
    const pin = skills.length > 1 ? Math.round((j * (pins - 1)) / (skills.length - 1)) : 3;
    const x = chip.left + along(pin),
      to = skills.length > 1 ? 19 + j * spread : 105;
    const left = to < x;
    const group = skills.filter(
      (_, k) => 19 + k * spread < chip.left + along(skills.length > 1 ? Math.round((k * (pins - 1)) / (skills.length - 1)) : 3) === left,
    ).length;
    const order = left ? j : skills.length - 1 - j;
    const y = bottom + 4 + (order / Math.max(1, group)) * 9,
      dir = left ? -1 : 1,
      bend = Math.min(1.8, Math.abs(to - x) / 2);
    return {
      skill,
      to,
      path: trace([
        [x, bottom + 3],
        [x, y - bend],
        [x + dir * bend, y],
        [to - dir * bend, y],
        [to, y + bend],
        [to, padY - 5],
      ]),
    };
  });
  return (
    <svg class="art" viewBox="0 0 210 112" aria-hidden="true">
      <g class="traces">
        {loose.map(l => (
          <path d={l.path} />
        ))}
      </g>
      <g class="vias">{loose.map(l => l.x !== undefined && <circle cx={l.x} cy={round(l.y)} r="1" />)}</g>
      <g class="traces hot">
        {wires.map(w => (
          <path d={w.path} />
        ))}
      </g>
      <rect class="die" x={chip.left} y={chip.top} width={chip.size} height={chip.size} rx="3" />
      <g class="pins">
        {all.flatMap(i => [
          <rect x={chip.left - 3} y={round(chip.top + along(i) - 1)} width="3.4" height="2" rx=".4" />,
          <rect x={right - 0.4} y={round(chip.top + along(i) - 1)} width="3.4" height="2" rx=".4" />,
          <rect x={round(chip.left + along(i) - 1)} y={chip.top - 3} width="2" height="3.4" rx=".4" />,
          <rect x={round(chip.left + along(i) - 1)} y={bottom - 0.4} width="2" height="3.4" rx=".4" />,
        ])}
      </g>
      <circle class="mark" cx={chip.left + 4} cy={chip.top + 4} r="1.1" />
      {wires.map(w => (
        <g>
          <rect class="pad" x={round(w.to - 5)} y={padY - 5} width="10" height="10" rx="2" />
          <LogoAt name={w.skill.name} x={round(w.to)} y={padY} size={5.4} res={res} />
          <text class="label" x={round(w.to)} y={padY + 9} text-anchor="middle">
            {w.skill.name}
          </text>
        </g>
      ))}
    </svg>
  );
}
