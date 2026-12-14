import type { ArtProps } from './index.tsx';

/** The name along the left edge, read from the bottom up, like the spine of a book. Decoration: the name is also in the header. */
export function Spine({ cv }: ArtProps) {
  const name = cv.person.name;
  // Sized to run most of the page, but no wider than the band it sits in. 282 mm is the printable height of the first page.
  const size = Math.min(30, Math.round((250 / (name.length * 0.56)) * 10) / 10);
  return (
    <svg class="art" viewBox="0 0 40 282" aria-hidden="true">
      <text class="spine" x="0" y="0" font-size={size} transform="translate(32 268) rotate(-90)">
        {name}
      </text>
    </svg>
  );
}
