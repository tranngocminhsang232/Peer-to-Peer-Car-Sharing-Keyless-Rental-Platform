import type { OpenAPIObject } from '@nestjs/swagger';

type JsonObject = Record<string, unknown>;

// Swagger decorators can still emit OpenAPI 3.0 schema keywords. Convert schema
// objects only; example payloads and operation metadata must remain untouched.
function schema31(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const schema = { ...(value as JsonObject) };
  const nullable = schema.nullable === true;
  delete schema.nullable;
  for (const key of ['minimum', 'maximum']) {
    const exclusive = key === 'minimum' ? 'exclusiveMinimum' : 'exclusiveMaximum';
    if (typeof schema[exclusive] === 'boolean') {
      if (schema[exclusive]) {
        if (typeof schema[key] !== 'number')
          throw new Error(`${exclusive} requires a numeric ${key}`);
        schema[exclusive] = schema[key];
        delete schema[key];
      } else delete schema[exclusive];
    }
  }
  for (const key of ['properties', 'patternProperties', '$defs', 'dependentSchemas']) {
    if (schema[key] && typeof schema[key] === 'object') {
      schema[key] = Object.fromEntries(
        Object.entries(schema[key] as JsonObject).map(([k, v]) => [k, schema31(v)]),
      );
    }
  }
  for (const key of ['items', 'additionalProperties', 'not', 'contains', 'if', 'then', 'else']) {
    if (schema[key] !== undefined) schema[key] = schema31(schema[key]);
  }
  for (const key of ['allOf', 'anyOf', 'oneOf', 'prefixItems']) {
    if (Array.isArray(schema[key])) schema[key] = (schema[key] as unknown[]).map(schema31);
  }
  // anyOf preserves nullable $refs, enums and composite schemas without making
  // null satisfy their non-null constraints.
  return nullable ? { anyOf: [schema, { type: 'null' }] } : schema;
}

export function toOpenApi31(document: OpenAPIObject): OpenAPIObject {
  const result = structuredClone(document);
  result.openapi = '3.1.0';
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      if (['example', 'examples', 'default', 'enum', 'const'].includes(key)) continue;
      if (key === 'schema') (value as JsonObject)[key] = schema31(child);
      else if (key === 'schemas' && child && typeof child === 'object') {
        (value as JsonObject)[key] = Object.fromEntries(
          Object.entries(child).map(([name, schema]) => [name, schema31(schema)]),
        );
      } else visit(child);
    }
  };
  visit(result);
  return result;
}
