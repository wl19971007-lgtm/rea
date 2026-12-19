#!/usr/bin/env node
// Maintainer-only experiment report. Never executes supplied input or changes project state.
import { pathToFileURL } from 'node:url';

const checkNames = ['regression', 'scope', 'rollback', 'cost'];
const outcomes = ['pass', 'fail', 'unknown'];
const plain = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const exact = (x, keys) => plain(x) && Object.keys(x).length === keys.length &&
  keys.every(k => Object.hasOwn(x, k));
const count = x => Number.isSafeInteger(x) && x >= 0 && x <= 1_000_000;
const tally = x => exact(x, ['passed','total']) && count(x.total) && x.total > 0 &&
  count(x.passed) && x.passed <= x.total;

export function assess(input) {
  if (!exact(input, ['baseline','variant','minGain','sameFixture','checks']) ||
      !tally(input.baseline) || !tally(input.variant) ||
      !count(input.minGain) || input.minGain < 1 ||
      typeof input.sameFixture !== 'boolean' || !exact(input.checks, checkNames) ||
      checkNames.some(name => !outcomes.includes(input.checks[name]))) {
    return {decision:'hold', reason:'invalid-record'};
  }
  const {baseline, variant, minGain, sameFixture, checks} = input;
  if (!sameFixture || baseline.total !== variant.total) {
    return {decision:'hold', reason:'not-comparable'};
  }
  const gain = variant.passed - baseline.passed;
  const blocked = checkNames.filter(name => checks[name] !== 'pass');
  if (blocked.length) return {decision:'hold', reason:'checks-not-passed', blocked, gain};
  if (gain < minGain) return {decision:'retain-baseline', reason:'gain-below-threshold', gain};
  return {decision:'review-candidate', reason:'threshold-met', gain};
}

async function main() {
  let total = 0;
  const chunks = [];
  for await (const chunk of process.stdin) {
    total += chunk.length;
    if (total > 16384) {
      console.log(JSON.stringify({decision:'hold', reason:'input-too-large'}));
      process.exitCode = 2;
      return;
    }
    chunks.push(chunk);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch {
    console.log(JSON.stringify({decision:'hold', reason:'invalid-json'}));
    process.exitCode = 2;
    return;
  }
  const result = assess(input);
  console.log(JSON.stringify(result));
  if (result.decision === 'hold') process.exitCode = 2;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
