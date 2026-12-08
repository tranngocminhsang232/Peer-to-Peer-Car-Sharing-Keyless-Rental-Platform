import { createConfig, lint, parseYaml } from '@redocly/openapi-core';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const ref = 'packages/contracts/openapi.json';
const document = JSON.parse(readFileSync(ref, 'utf8'));
if (document.openapi !== '3.1.0') throw new Error('Contract must use OpenAPI 3.1.0');
assert.deepEqual(
  parseYaml(readFileSync('packages/contracts/openapi.yaml', 'utf8')),
  document,
  'YAML and JSON contracts must match',
);
const config = await createConfig({
  rules: { struct: 'error', 'no-unresolved-refs': 'error' },
});
const problems = await lint({ ref, config });
const errors = problems.filter((problem) => problem.severity === 'error');
for (const pathItem of Object.values(document.paths)) {
  for (const operation of Object.values(pathItem)) {
    for (const requirement of operation?.security || []) {
      for (const name of Object.keys(requirement)) {
        if (!document.components?.securitySchemes?.[name]) {
          errors.push({
            ruleId: 'security-reference',
            message: `Undefined security scheme ${name}`,
          });
        }
      }
    }
  }
}
for (const problem of errors)
  console.error(`${problem.ruleId}: ${problem.message} ${problem.location?.[0]?.pointer || ''}`);
if (errors.length) process.exitCode = 1;
else
  console.log(
    `OpenAPI 3.1: valid structure, resolved references and defined security (${Object.keys(document.paths).length} paths).`,
  );
