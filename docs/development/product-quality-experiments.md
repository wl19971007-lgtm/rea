# Product-quality experiment gate

This optional, local maintainer check complements REA's existing compact tool schemas and retained Evidence. It is not a new agent, provider, publication step, or GitHub Actions workflow. It does not execute experiments, inspect targets, or fetch evidence. Use it for benign product-quality work such as classifying eligibility dates in public event notices, evaluating mobile navigation on an owned site, or comparing a report's accuracy under a bounded context budget.

1. Record the question and its failure mode. Pin the baseline commit and a reviewed, owned or public fixture list. Isolate one reversible variant. Define a binary pass criterion and the minimum number of additional accepted fixtures **before** collecting results.
2. Run the same fixtures through both variants and retain a short, redacted proof of the runs and any omissions. Set `sameFixture` to true only after checking that fixture identities, versions and pass rules match. In paired mode the gate checks equal, unique IDs; neither format can verify the underlying file contents, versions, pass rules, or the truth of a supplied outcome. Do not pipe raw webpages, unconstrained text, secrets or customer data into this program.
3. Set `regression` to pass only when existing required tests pass and no critical known-good fixture regresses; check scope, rollback and budget separately. "Unknown" is correct if evidence is missing.
4. Send only typed counts or opaque fixture IDs and binary outcomes, plus the required statuses. A recommendation to review is not permission to install, publish or deploy. Retain the winning evidence in the existing project/PR; do not dump the original dataset into context.

```sh
node --test scripts/experiment-gate.test.mjs
node scripts/experiment-gate.mjs <<'JSON'
{"baseline":{"passed":7,"total":10},"variant":{"passed":9,"total":10},"minGain":2,"sameFixture":true,"checks":{"regression":"pass","scope":"pass","rollback":"pass","cost":"pass"}}
JSON
```

The example is illustrative, not a measured improvement. The comparator returns `review-candidate` when the declared threshold is met, `retain-baseline` for below-threshold gains, or `hold` (nonzero exit) for invalid or incomparable input or outstanding checks. Each check must be `pass`, `fail`, or `unknown`. Only fixed vocabulary and counts leave the tool; its input is bounded to 16 KiB.

## Prefer paired evidence when individual outcomes are available

Use the same CLI and top-level fields, but replace both tallies with lists of `{"id":"case-01","passed":true}`. Each list may have 1–200 unique IDs (1–64 ASCII letters, digits, dot, underscore or hyphen); the 16 KiB CLI input limit still applies. Map the same immutable fixture to the same ID in both runs, independent of order. Never use raw queries or personal identifiers as IDs. Lists with different IDs cannot be compared even when the totals match. Aggregate mode remains available for compatibility, but it cannot detect a formerly passing case hidden by unrelated gains.

```sh
node scripts/experiment-gate.mjs <<'JSON'
{"baseline":[{"id":"a","passed":true},{"id":"b","passed":false},{"id":"c","passed":false}],"variant":[{"id":"c","passed":true},{"id":"b","passed":true},{"id":"a","passed":false}],"minGain":1,"sameFixture":true,"checks":{"regression":"pass","scope":"pass","rollback":"pass","cost":"pass"}}
JSON
```

This illustrative negative control returns `hold / fixture-regressed` (exit 2): two improvements cannot cancel one loss. A comparable paired result reports only the total, improvements, regressions and net gain, never fixture IDs or titles. External acceptance checks are still required; an omitted record in **both** lists cannot be detected without the reviewed fixture manifest.

## Build-versus-adopt record

- [Superpowers](https://github.com/obra/superpowers) (MIT): apply test-first and independently reviewable checkpoints; no installation. The optional visual companion can reach an external asset by default; it is not used.
- [Matt Pocock Skills](https://github.com/mattpocock/skills) (MIT): borrow the small reproducible test and measurable behavior principles, not skill files or setup scripts.
- [OpenAI Skills](https://github.com/openai/skills): directory-specific terms; no wholesale import. Review the exact version, instructions, dependencies and applicable license before adopting any individual skill.
- [Context Mode](https://github.com/mksglu/context-mode) (Elastic License 2.0, source-available): use the bounded output principle. REA already has compact schemas and retained Evidence pagination. No added MCP process, subprocess tooling or data cache without an independently demonstrated need and a separate review of permissions and license restrictions.

The gate and tests use the current Node runtime and standard library only; there are no new subscriptions, releases, services, lifecycle hooks, automated installs, or third-party code copied. Upstream metadata is point-in-time, not a dependency approval or security audit.
