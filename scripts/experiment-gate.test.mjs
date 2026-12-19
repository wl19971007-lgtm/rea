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


const rows = bits => bits.map((passed,i) => ({id:'case-'+i,passed}));
const paired = (before=[true,false,false],after=[true,true,true]) => ({
  ...record(), baseline:rows(before), variant:rows(after)
});
test('paired outcomes match by ID, not array order, and report only counts', () => {
  const x = paired();
  x.variant.reverse();
  assert.deepEqual(assess(x), {
    decision:'review-candidate',reason:'threshold-met',gain:2,
    paired:{total:3,improved:2,regressed:0}
  });
});
test('an improved total cannot hide a formerly passing case that failed', () => {
  const x = paired([true,false,false,false],[false,true,true,true]);
  assert.deepEqual(assess(x), {
    decision:'hold',reason:'fixture-regressed',gain:2,
    paired:{total:4,improved:3,regressed:1}
  });
});
test('hold on mismatched IDs or lengths even with declared sameFixture', () => {
  const x = paired();
  x.variant[1].id='case-other';
  assert.deepEqual(assess(x), {decision:'hold',reason:'not-comparable'});
  x.variant.pop();
  assert.deepEqual(assess(x), {decision:'hold',reason:'not-comparable'});
});
test('reject duplicate, malformed, oversized or mixed-format evidence', () => {
  for (const edit of [
    x=>{x.baseline[0].id=x.baseline[1].id}, x=>{x.variant[0].id=x.variant[1].id},
    x=>{x.variant[0].passed='true'}, x=>{x.baseline[0].id='case text'},
    x=>{x.baseline[0].id='a'.repeat(65)}, x=>{x.baseline[0].tag='extra'},
    x=>{x.baseline=[]}, x=>{x.baseline=rows(Array(201).fill(true))},
    x=>{x.variant={passed:2,total:3}}, x=>{x.baseline={passed:1,total:3}}
  ]) {
    const x=paired();edit(x);
    assert.deepEqual(assess(x),{decision:'hold',reason:'invalid-record'});
  }
});
test('paired records still require fixed inputs, external checks and minimum gain', () => {
  const x=paired();
  assert.equal(assess({...x,sameFixture:false}).reason,'not-comparable');
  assert.equal(assess({...x,minGain:3}).reason,'gain-below-threshold');
  assert.deepEqual(assess({...x,checks:{...x.checks,cost:'unknown'}}).blocked,['cost']);
});
