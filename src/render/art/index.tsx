/** Headers that draw a picture from the CV itself. Decoration only: everything in them is also in the sections. */
import type { JSX } from 'preact';
import type { Cv, Lang } from '../../spec/index.ts';
import type { Resources } from '../resources.ts';
import { Circuit } from './circuit.tsx';
import { Contour } from './contour.tsx';
import { Cosmos } from './cosmos.tsx';
import { Dial } from './dial.tsx';
import { Skyline } from './skyline.tsx';
import { Spine } from './spine.tsx';

export interface ArtProps {
  cv: Cv;
  lang: Lang;
  res: Resources;
}
export const art: Record<string, (props: ArtProps) => JSX.Element | null> = {
  cosmos: Cosmos,
  circuit: Circuit,
  skyline: Skyline,
  dial: Dial,
  contour: Contour,
  spine: Spine,
};
