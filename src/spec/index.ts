/** The cvac format: two YAML files in, one checked project out. Nothing here touches the file system. */
import { z } from 'zod';
import { Cv, sectionId } from './cv.ts';
import { Design, elements } from './design.ts';
import { closest } from './nearest.ts';
import { CvacError, type Problem, Source } from './problems.ts';

export interface Project {
  cv: Cv;
  design: Design;
}

const jsonSchema = (schema: z.ZodType, title: string) => ({
  title,
  ...z.toJSONSchema(schema, { io: 'input', target: 'draft-7', unrepresentable: 'any' }),
});
/** JSON Schemas for editors, so they can complete and check the YAML files. */
export const schemas = { cv: jsonSchema(Cv, 'cvac cv.yaml, version 1'), design: jsonSchema(Design, 'cvac design.yaml, version 1') };

function keysOf(schema: unknown, found = new Set<string>()): Set<string> {
  if (schema && typeof schema === 'object') {
    for (const [k, v] of Object.entries(schema)) {
      if (k === 'properties' && v && typeof v === 'object') for (const x of Object.keys(v)) found.add(x);
      keysOf(v, found);
    }
  }
  return found;
}
const cvKeys = [...keysOf(schemas.cv)];
const designKeys = [...keysOf(schemas.design)];

/** Reads a project from the text of its files. Throws a CvacError that lists every problem. */
export function readProject(cvText: string, designText: string): Project {
  const cvSource = new Source('cv.yaml', cvText);
  const designSource = new Source('design.yaml', designText);
  const problems: Problem[] = [];
  const attempt = <T>(fn: () => T): T | undefined => {
    try {
      return fn();
    } catch (e) {
      if (!(e instanceof CvacError)) throw e;
      problems.push(...e.problems);
      return undefined;
    }
  };
  const cv = attempt(() => cvSource.parse(Cv, cvKeys));
  const design = attempt(() => designSource.parse(Design, designKeys));
  if (cv && design) problems.push(...mismatches(cv, design, designSource));
  if (problems.length || !cv || !design) throw new CvacError(problems);
  return { cv, design };
}

/** Finds places where design.yaml doesn't match cv.yaml. */
function mismatches(cv: Cv, design: Design, source: Source): Problem[] {
  const byId = new Map(cv.sections.map(s => [sectionId(s), s]));
  const ids = [...byId.keys()];
  const unknown = (name: string) => {
    const guess = closest(name, ids);
    return `cv.yaml has no section "${name}"${guess ? `, did you mean "${guess}"?` : ids.length ? `. It has ${ids.join(', ')}.` : '.'}`;
  };
  const problems: Problem[] = [];
  design.side?.forEach((name, i) => {
    if (!byId.has(name)) problems.push(source.problem(['side', i], unknown(name)));
  });
  for (const [name, element] of Object.entries(design.show)) {
    const section = byId.get(name);
    if (!section) problems.push(source.problem(['show', name], unknown(name)));
    else if (!(elements[section.type] as readonly string[]).includes(element)) {
      problems.push(
        source.problem(
          ['show', name],
          `a section of type "${section.type}" can't be shown as "${element}", use ${elements[section.type].join(', ')}`,
        ),
      );
    }
  }
  return problems;
}

export { Cv, type Entry, type Lang, publicCv, type Section, type SectionType, sectionId } from './cv.ts';
export { Design, type Element, elements, sideTypes } from './design.ts';
export { CvacError, type Problem } from './problems.ts';
