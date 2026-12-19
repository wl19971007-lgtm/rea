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

// The per-row format is optional; legacy aggregates retain their original contract.
function indexRows(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 200) return null;
  const byId = new Map();
  for (const row of rows) {
    if (!exact(row, ['id','passed']) || typeof row.id !== 'string' ||
        row.id.length < 1 || row.id.length > 64 || /[^A-Za-z0-9._-]/.test(row.id) ||
        typeof row.passed !== 'boolean' || byId.has(row.id)) return null;
    byId.set(row.id, row.passed);
  }
  return byId;
}

export function assess(input) {
  const invalid = {decision:'hold', reason:'invalid-record'};
  const incomparable = {decision:'hold', reason:'not-comparable'};
  if (!exact(input, ['baseline','variant','minGain','sameFixture','checks']) ||
      !count(input.minGain) || input.minGain < 1 ||
      typeof input.sameFixture !== 'boolean' || !exact(input.checks, checkNames) ||
      checkNames.some(name => !outcomes.includes(input.checks[name]))) return invalid;

  const {baseline, variant, minGain, sameFixture, checks} = input;
  let metrics;
  if (Array.isArray(baseline) || Array.isArray(variant)) {
    const before = indexRows(baseline);
    const after = indexRows(variant);
    if (!before || !after) return invalid;
    if (!sameFixture || before.size !== after.size) return incomparable;
    let improved = 0, regressed = 0;
    for (const [id, passed] of before) {
      if (!after.has(id)) return incomparable;
      const now = after.get(id);
      if (passed && !now) regressed++;
      if (!passed && now) improved++;
    }
    metrics = {gain:improved-regressed, paired:{total:before.size, improved, regressed}};
    if (regressed) return {decision:'hold', reason:'fixture-regressed', ...metrics};
  } else {
    if (!tally(baseline) || !tally(variant)) return invalid;
    if (!sameFixture || baseline.total !== variant.total) return incomparable;
    metrics = {gain:variant.passed - baseline.passed};
  }
  const blocked = checkNames.filter(name => checks[name] !== 'pass');
  if (blocked.length) return {decision:'hold', reason:'checks-not-passed', blocked, ...metrics};
  if (metrics.gain < minGain) return {decision:'retain-baseline', reason:'gain-below-threshold', ...metrics};
  return {decision:'review-candidate', reason:'threshold-met', ...metrics};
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
