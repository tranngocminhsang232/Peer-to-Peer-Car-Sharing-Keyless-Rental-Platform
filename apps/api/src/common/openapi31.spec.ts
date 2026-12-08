import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { OpenAPIObject } from '@nestjs/swagger';
import { toOpenApi31 } from './openapi31';

describe('OpenAPI 3.1 schema migration', () => {
  it('preserves nullable references, enums and nested bounds without changing examples', () => {
    const source = {
      openapi: '3.0.0',
      info: { title: 'Test', version: '1' },
      paths: {},
      components: {
        schemas: {
          Referenced: { $ref: '#/components/schemas/Target', nullable: true },
          Target: {
            type: 'object',
            properties: {
              tier: { type: 'string', enum: ['BASIC'], nullable: true },
              amount: { type: 'number', minimum: 0, exclusiveMinimum: true },
              example: {
                type: 'object',
                example: { nullable: true, minimum: 2, exclusiveMinimum: true },
              },
            },
          },
        },
      },
    } as unknown as OpenAPIObject;
    const output = toOpenApi31(source) as any;
    assert.equal(output.openapi, '3.1.0');
    assert.deepEqual(output.components.schemas.Referenced.anyOf, [
      { $ref: '#/components/schemas/Target' },
      { type: 'null' },
    ]);
    assert.deepEqual(output.components.schemas.Target.properties.tier.anyOf[1], { type: 'null' });
    assert.deepEqual(output.components.schemas.Target.properties.amount, {
      type: 'number',
      exclusiveMinimum: 0,
    });
    assert.deepEqual(output.components.schemas.Target.properties.example.example, {
      nullable: true,
      minimum: 2,
      exclusiveMinimum: true,
    });
    assert.equal(source.openapi, '3.0.0');
  });
});
