import test from 'node:test';
import assert from 'node:assert/strict';
import { assess } from './experiment-gate.mjs';

const record = () => ({
  baseline:{passed:7,total:10}, variant:{passed:9,total:10},
  minGain:2, sameFixture:true,
  checks:{regression:'pass',scope:'pass',rollback:'pass',cost:'pass'},
});
test('review only once threshold is met; review does not authorize adoption', () => {
  assert.deepEqual(assess(record()), {decision:'review-candidate',reason:'threshold-met',gain:2});
});
test('keep baseline for regressions, ties and marginal gains', () => {
  for (const passed of [6,7,8]) {
    const x=record(); x.variant.passed=passed;
    assert.equal(assess(x).decision,'retain-baseline');
  }
});
test('hold on differing fixture sets or denominators', () => {
  assert.equal(assess({...record(),sameFixture:false}).reason,'not-comparable');
  assert.equal(assess({...record(),variant:{passed:9,total:11}}).reason,'not-comparable');
});
test('hold on unknown or failed checks; list only known check names', () => {
  const x=record(); x.checks.rollback='unknown'; x.checks.cost='fail';
  assert.deepEqual(assess(x),{decision:'hold',reason:'checks-not-passed',blocked:['rollback','cost'],gain:2});
});
test('reject invalid and extra input, never echo a text payload', () => {
  const input={...record(),secret:'untrusted free text'};
  assert.deepEqual(assess(input),{decision:'hold',reason:'invalid-record'});
  for (const value of [-1,11,0.5,NaN]) {
    assert.equal(assess({...record(),variant:{passed:value,total:10}}).reason,'invalid-record');
  }
  assert.equal(assess({...record(),minGain:0}).reason,'invalid-record');
});
