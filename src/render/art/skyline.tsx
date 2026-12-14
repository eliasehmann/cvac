import { round, skillsOf } from './data.ts';
import type { ArtProps } from './index.tsx';
import { seeded } from './random.ts';

const ground = 92;

/** Every skill is a tower as tall as its level. The photo is the sun above the city. */
export function Skyline({ cv }: ArtProps) {
  const random = seeded(cv.person.name);
  // Shuffled, because a real city isn't sorted by height.
  const skills = skillsOf(cv)
    .slice(0, 13)
    .map(s => ({ s, k: random() }))
    .sort((a, b) => a.k - b.k)
    .map(x => x.s);
  const step = 182 / Math.max(1, skills.length);
  const towers = skills.map((skill, i) => {
    const width = Math.min(11, step * (0.62 + random() * 0.2)),
      height = 6 + skill.strength * 22,
      x = 14 + step * i + (step - width) / 2;
    const columns = Math.max(2, Math.floor(width / 2.6)),
      rows = Math.floor((height - 3) / 2.7);
    const windows = Array.from({ length: columns * rows }, (_, k) => ({
      x: x + (width / columns) * ((k % columns) + 0.5) - 0.5,
      y: ground - height + 2.4 + Math.floor(k / columns) * 2.7,
      lit: random() < 0.45,
    })).filter(w => w.lit);
    return { skill, x, width, height, windows, mast: random() < 0.35 };
  });
  const back = Array.from({ length: 34 }, (_, i) => ({ x: i * 6.4 - 4, width: 4 + random() * 5, height: 5 + random() * 15 }));
  return (
    <svg class="art" viewBox="0 0 210 100" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" class="sky-a" />
          <stop offset=".55" class="sky-b" />
          <stop offset=".86" class="sky-c" />
          <stop offset="1" class="sky-d" />
        </linearGradient>
      </defs>
      <rect width="210" height={ground} fill="url(#sky)" />
      <g class="far">
        {back.map(b => (
          <rect x={round(b.x)} y={round(ground - b.height)} width={round(b.width)} height={round(b.height)} />
        ))}
      </g>
      {towers.map(t => (
        <g>
          {t.mast && <rect class="tower" x={round(t.x + t.width / 2 - 0.15)} y={round(ground - t.height - 4)} width=".3" height="4" />}
          <rect class="tower" x={round(t.x)} y={round(ground - t.height)} width={round(t.width)} height={round(t.height)} />
          {t.windows.map(w => (
            <rect class="window" x={round(w.x)} y={round(w.y)} width="1" height="1.3" />
          ))}
        </g>
      ))}
      {towers.map((t, i) => (
        <text class="label" x={round(t.x + t.width / 2)} y={ground + (i % 2 ? 7.4 : 4)} text-anchor="middle">
          {t.skill.name}
        </text>
      ))}
    </svg>
  );
}
