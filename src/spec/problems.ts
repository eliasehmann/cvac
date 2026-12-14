import { type Document, isMap, LineCounter } from 'yaml';
import type { z } from 'zod';
import { closest } from './nearest.ts';
import { readYaml } from './yaml.ts';

export interface Problem {
  file: string;
  path: string;
  message: string;
  line?: number;
  column?: number;
  excerpt?: string;
  guess?: string;
}

/** Something wrong in a file the person wrote. Its message is meant to be shown as it is. */
export class CvacError extends Error {
  readonly problems: Problem[];

  constructor(problems: Problem[]) {
    super(problems.map(format).join('\n\n'));
    this.problems = problems;
    this.name = 'CvacError';
  }
}

function format(p: Problem): string {
  const at = [p.file, p.line, p.column].filter(x => x !== undefined).join(':');
  const head = p.path ? `${at}  ${p.path}` : at;
  return `${head}\n  ${p.message}${p.excerpt ? `\n\n${p.excerpt}` : ''}`;
}

const missing = 'is missing';
type Path = readonly PropertyKey[];
const dotted = (path: Path) => path.map(String).join('.');

/** A YAML file that remembers where everything is, so problems can point at their line. */
export class Source {
  readonly file: string;
  readonly text: string;
  private readonly doc: Document;
  private readonly data: unknown;
  private readonly counter = new LineCounter();

  constructor(file: string, text: string) {
    this.file = file;
    this.text = text;
    this.doc = readYaml(text, this.counter);
    if (this.doc.errors.length) {
      throw new CvacError(
        this.doc.errors.map(e => ({ file, path: '', message: e.message.split('\n')[0] ?? '', ...this.position(e.pos[0]) })),
      );
    }
    try {
      this.data = this.doc.toJS() ?? {};
    } catch (e) {
      throw new CvacError([{ file, path: '', message: (e as Error).message }]);
    }
  }

  problem(path: Path, message: string, key?: string): Problem {
    return { file: this.file, path: dotted(path), message, ...this.position(this.offset(path, key)) };
  }

  /** Validates the file, or throws a CvacError listing everything that is wrong with it. */
  parse<S extends z.ZodType>(schema: S, knownKeys: readonly string[]): z.output<S> {
    const result = schema.safeParse(this.data);
    if (result.success) return result.data;
    const problems = result.error.issues.flatMap(issue => this.explain(issue, knownKeys));
    // A misspelled field is also a missing one. Saying it once is enough.
    const misspelled = new Set(problems.map(p => p.guess));
    throw new CvacError(problems.filter(p => !(p.message === missing && misspelled.has(p.path))));
  }

  private explain(issue: z.core.$ZodIssue, knownKeys: readonly string[]): Problem[] {
    if (issue.code === 'unrecognized_keys') {
      return issue.keys.map(key => {
        const guess = closest(key, knownKeys);
        const message =
          guess === key ? `"${key}" doesn't belong here` : `unknown field "${key}"${guess ? `, did you mean "${guess}"?` : ''}`;
        return { ...this.problem([...issue.path, key], message, key), guess: dotted([...issue.path, guess ?? '']) };
      });
    }
    let message = issue.message;
    const value = this.doc.getIn(issue.path as Path as unknown[]);
    if (value === undefined && issue.path.length && !message.startsWith('needs')) message = missing;
    else if (issue.code === 'invalid_value') {
      const options = issue.values.map(String);
      const guess = closest(String(value), options);
      message =
        options.length > 1 || message.startsWith('Invalid')
          ? `use one of ${options.join(', ')}${guess ? `. Did you mean "${guess}"?` : ''}`
          : message;
    } else if (issue.code === 'invalid_type' && message.startsWith('Invalid'))
      message = `must be ${names[issue.expected] ?? issue.expected}`;
    return [this.problem(issue.path, message)];
  }

  private offset(path: Path, key?: string): number | undefined {
    // A missing field has no place of its own, so point at the closest thing that contains it.
    for (let p = [...path]; ; p = p.slice(0, -1)) {
      if (key === undefined || p.length < path.length) {
        const node = p.length ? this.doc.getIn(p as unknown[], true) : this.doc.contents;
        const start = (node as { range?: [number, number, number] | null } | undefined)?.range?.[0];
        if (start !== undefined) return start;
      } else {
        const parent = p.length > 1 ? this.doc.getIn(p.slice(0, -1) as unknown[], true) : this.doc.contents;
        const pair = isMap(parent) ? parent.items.find(i => String((i.key as { value?: unknown }).value) === key) : undefined;
        const start = (pair?.key as { range?: [number, number, number] } | undefined)?.range?.[0];
        if (start !== undefined) return start;
      }
      if (!p.length) return undefined;
    }
  }

  private position(offset: number | undefined): Pick<Problem, 'line' | 'column' | 'excerpt'> {
    if (offset === undefined) return {};
    const { line, col } = this.counter.linePos(offset);
    const source = this.text.split('\n')[line - 1];
    if (source === undefined) return {};
    const gutter = `  ${line} | `;
    return { line, column: col, excerpt: `${gutter}${source}\n${' '.repeat(gutter.length + col - 1)}^` };
  }
}

const names: Record<string, string> = {
  string: 'text',
  number: 'a number',
  object: 'a group of fields',
  array: 'a list',
  record: 'a group of fields',
  boolean: 'true or false',
};
