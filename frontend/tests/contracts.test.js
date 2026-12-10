import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { contractsPath, contractsText } from '../scripts/build-contracts.mjs';

test('the PHP API uses the current choices and limits', () => {
  assert.equal(readFileSync(contractsPath, 'utf8').replaceAll('\r\n', '\n'), contractsText(), 'Run "npm run contracts".');
});

test('the shared file holds no sample products, secrets or unconfirmed terms', () => {
  const text = contractsText();
  assert.doesNotMatch(text, /"s-\d{3}"|password|secret/i);
  const { checkout } = JSON.parse(text);
  for (const option of checkout.fulfilment) { assert.equal(option.fee, null); assert.equal(option.estimate, null); }
});
