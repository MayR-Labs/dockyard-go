// Whether data is as a JSON Schema says that it has to be, in plain words and at its place. Nothing is fetched for it.
import { type Schema, type SchemaDraft, Validator } from '@cfworker/json-schema';
import { valueOf } from '../shared/convert.ts';
import { type Node, readJson } from '../shared/data.ts';

export interface Fault { n: Node; says: string }
const KIND: Record<string, string> = { string: 'a text', number: 'a number', integer: 'a whole number', boolean: 'true or false', null: 'nothing', object: 'an object', array: 'a list' };
const or = (all: string[]) => (all.length < 2 ? (all[0] ?? '') : `${all.slice(0, -1).join(', ')} or ${all.at(-1)}`);
const draftOf = (s: unknown): SchemaDraft => (/draft-0?4/.test(String(s)) ? '4' : /draft-0?[67]/.test(String(s)) ? '7' : /2019-09/.test(String(s)) ? '2019-09' : '2020-12');
const parts = (pointer: string) => pointer.replace(/^#?\/?/, '').split('/').filter(Boolean).map((x) => decodeURIComponent(x).replace(/~1/g, '/').replace(/~0/g, '~'));

/** The schema itself may be wrong, and then that is what it says */
export function check(schema: string, root: Node, most = 200): { faults: Fault[] } | { wrong: string } {
  let all: Schema | boolean;
  try { all = valueOf(readJson(schema)) as Schema | boolean; } catch (e) { return { wrong: `The schema isn’t valid JSON. ${(e as Error).message}.` }; }
  if (typeof all !== 'boolean' && (typeof all !== 'object' || all === null || Array.isArray(all))) return { wrong: 'This isn’t a schema. A schema is an object.' };
  let errors;
  try { errors = new Validator(all, draftOf((all as Schema).$schema), false).validate(valueOf(root)).errors; } catch (e) {
    const m = (e as Error).message;
    return { wrong: /Unresolved \$ref/.test(m) ? 'The schema points to another one that isn’t in it ($ref). Dockyard doesn’t fetch others.' : /Invalid regular expression/.test(m) ? 'A pattern in the schema isn’t a valid one.' : `The schema can’t be used. ${m.split('\n')[0]}` };
  }
  const at = (pointer: string): unknown => parts(pointer).reduce((x: unknown, p) => {
    const next = x && typeof x === 'object' ? (x as Record<string, unknown>)[p] : undefined;
    return p === '$ref' && typeof next === 'string' && next.startsWith('#') ? at(next) : next;
  }, all);
  const faults: Fault[] = [];
  const said = new Set<string>();
  for (const e of errors) {
    // These only say that something in them is wrong, and that comes by itself
    if (/^(properties|items|prefixItems|patternProperties|\$ref|\$dynamicRef|\$recursiveRef|allOf|then|else|if|dependentSchemas|dependencies|false)$/.test(e.keyword) && e.keyword !== 'false') continue;
    let n = root;
    for (const p of parts(e.instanceLocation)) n = n.kids?.findLast((k) => String(k.key) === p) ?? n;
    const value = at(e.keywordLocation);
    const v = typeof value === 'object' ? JSON.stringify(value) : String(value);
    const missing = /"([^"]*)"/.exec(e.error)?.[1] ?? '';
    const says: Record<string, () => string> = {
      type: () => `It has to be ${or([value].flat().map((x) => KIND[String(x)] ?? String(x)))}`,
      required: () => `“${missing}” is missing`,
      enum: () => `It has to be one of ${or((value as unknown[]).slice(0, 12).map((x) => JSON.stringify(x)))}`,
      const: () => `It has to be ${v}`,
      minimum: () => `It has to be ${v} or more`, maximum: () => `It has to be ${v} or less`, exclusiveMinimum: () => `It has to be more than ${v}`, exclusiveMaximum: () => `It has to be less than ${v}`,
      multipleOf: () => `It has to be a multiple of ${v}`,
      minLength: () => `It is too short. It needs at least ${v} letters`, maxLength: () => `It is too long. It can have at most ${v} letters`,
      pattern: () => `It doesn’t fit the pattern ${v}`, format: () => `It isn’t a valid ${v}`,
      minItems: () => `It needs at least ${v} items`, maxItems: () => `It can have at most ${v} items`, uniqueItems: () => 'Two of its items are the same', contains: () => 'None of its items is what one of them has to be',
      minProperties: () => `It needs at least ${v} names`, maxProperties: () => `It can have at most ${v} names`, propertyNames: () => 'One of its names isn’t allowed',
      additionalProperties: () => 'This name isn’t in the schema', unevaluatedProperties: () => 'This name isn’t in the schema', additionalItems: () => 'There are too many items', unevaluatedItems: () => 'There are too many items',
      anyOf: () => 'It fits none of the ways that it could be', oneOf: () => 'It has to fit exactly one of the ways that it could be', not: () => 'It is something that it may not be',
      dependentRequired: () => `“${missing}” is missing`,
    };
    if (e.keyword === 'false') continue;
    if (/^(additional|unevaluated)Properties$/.test(e.keyword) && missing) {
      // The library also says this of names that are known, if their value is wrong
      const around = at(e.keywordLocation.replace(/\/\w+$/, '')) as Schema | undefined;
      if (Object.hasOwn(around?.properties ?? {}, missing) || Object.keys(around?.patternProperties ?? {}).some((x) => new RegExp(x, 'u').test(missing))) continue;
      n = n.kids?.findLast((k) => String(k.key) === missing) ?? n;
    }
    const line = says[e.keyword]?.() ?? e.error;
    const key = `${n.from ?? ''} ${n.key ?? ''} ${line}`;
    if (said.has(key)) continue;
    said.add(key);
    faults.push({ n, says: line });
    if (faults.length >= most) break;
  }
  return { faults };
}
