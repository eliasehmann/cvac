import { type Document, type LineCounter, parseDocument, visit } from 'yaml';

/**
 * Reads YAML without losing what was written. Plain YAML would turn `phone: 0157` into the number 157 and `1.10` into 1.1,
 * so any number that would come out differently stays text.
 */
export function readYaml(text: string, lineCounter?: LineCounter): Document {
  const doc = parseDocument(text, { prettyErrors: false, ...(lineCounter && { lineCounter }) });
  visit(doc, {
    Scalar(_, node) {
      if (typeof node.value === 'number' && node.source !== undefined && String(node.value) !== node.source) node.value = node.source;
    },
  });
  return doc;
}
