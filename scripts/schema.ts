/** Writes the JSON Schemas that editors use to complete and check the YAML files. */
import { writeFileSync } from 'node:fs';
import { schemas } from '../src/spec/index.ts';

for (const [name, schema] of Object.entries(schemas)) {
  writeFileSync(new URL(`../schema/${name}.schema.json`, import.meta.url), `${JSON.stringify(schema, null, 2)}\n`);
}
