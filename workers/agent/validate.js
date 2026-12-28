// Checks arguments against the part of JSON Schema the tool definitions use, so
// a misspelled filter is an error an agent can fix and never silently ignored.
export class InputError extends Error {}

const typeOf = (v) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);

export function validate(schema, value, path = '') {
  const at = path || 'the request';
  const fail = (msg) => {
    throw new InputError(`${at}: ${msg}`);
  };
  const type = typeOf(value);
  if (schema.type === 'integer' ? !Number.isInteger(value) : schema.type === 'number' ? !Number.isFinite(value) : type !== schema.type)
    fail(`expected ${schema.type}, got ${type === 'number' ? value : type}`);
  if (schema.enum && !schema.enum.includes(value)) fail(`must be one of ${schema.enum.join(', ')}`);
  if (schema.minimum != null && value < schema.minimum) fail(`must be at least ${schema.minimum}`);
  if (schema.maximum != null && value > schema.maximum) fail(`must be at most ${schema.maximum}`);
  if (type === 'string' && value.length > 500) fail('is too long');
  if (type === 'array') {
    if (value.length < (schema.minItems ?? 0)) fail(`needs at least ${schema.minItems}`);
    if (value.length > (schema.maxItems ?? 50)) fail(`takes at most ${schema.maxItems ?? 50}`);
    value.forEach((v, i) => validate(schema.items, v, `${path}[${i}]`));
  }
  if (type === 'object') {
    for (const k of schema.required ?? []) if (value[k] === undefined) fail(`"${k}" is required`);
    for (const [k, v] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties, k)) fail(`unknown field "${k}"; known: ${Object.keys(schema.properties).join(', ')}`);
      validate(schema.properties[k], v, path ? `${path}.${k}` : k);
    }
  }
}
