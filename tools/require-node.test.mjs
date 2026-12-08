import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meetsMinimumVersion } from './require-node.mjs';

test('rejects the Node 20 version reported under sudo', () => {
  assert.equal(meetsMinimumVersion('20.19.4', '24.15.0'), false);
});

test('rejects versions below the project minimum including early Node 24 releases', () => {
  for (const version of ['22.13.1', '24.0.0', '24.14.9']) {
    assert.equal(meetsMinimumVersion(version, '24.15.0'), false);
  }
});

test('accepts the minimum and newer patch, minor and major versions', () => {
  for (const version of ['24.15.0', 'v24.15.1', '24.16.0', '25.0.0']) {
    assert.equal(meetsMinimumVersion(version, '24.15.0'), true);
  }
});
