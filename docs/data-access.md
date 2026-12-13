# From product records to a pricing comparison

The lab has no automatic access to an agent, billing system or customer workspace. Start with the [public benchmark](method.md) or the fictional exports below. A product team can run the same analysis in its own environment if it can connect attempts, outcomes and costs.

## Run the example with Python 3.10 or newer

From the project root, pick a new output directory. These commands use only the standard library and the bundled fictional records.

```sh
python3 scripts/prepare.py examples/fictional-runs.csv examples/fictional-calls.csv private/demo
python3 replay.py --csv private/demo/runs.csv
```

The first command counts 11 runs and 200 attempts after removing one duplicate event. It writes two files without the original keys. It refuses to overwrite an existing directory.

- Open `site/replay.html` locally. Choose **Use my own CSV** and select `private/demo/runs.csv` for the pooled analysis. The browser's simple sensitivity test uses row order and a 75% split.
- Expand **Which customers pay more?** and choose **Use group CSV** with `private/demo/groups.csv`. This uses the exact period boundary. The output should match the [fictional example](groups.md).

## What needs to exist inside the company

| Owner | Evidence to obtain | When to stop |
|---|---|---|
| Product and customer success | One task definition and a final, observable result. For ticket resolution, decide on a reopening window. | The software sees only tool responses and has no signal of completion. |
| Engineering | One stable run key per attempted task and one attempt key per actual call, including retries. | Events cannot be linked reliably or retry attempts reuse the same key as duplicate log entries. |
| Operations or analytics | A complete start register, including abandoned attempts and attempts with no calls. | A sample containing only successful calls would exclude failures. |
| Finance | Delivery costs for each run in a common currency, including failures. Reconcile aggregate costs to provider records. | Costs cannot be attributed credibly. Limit analysis to the two-column billing scenarios. |
| Pricing | Current contract terms, activity statements and invoice totals for a separate reconciliation. | The hypothetical baseline differs materially from actual invoices and the reason is unknown. |

### Create two minimal extracts locally

1. **Runs.** Start with the orchestrator’s run register. Join a final product outcome or agreed evaluation to each run, then join costs already aggregated by run. A raw many-to-many join multiplies both costs and calls. Assign comparable completed billing periods 1 and 2. Wait until reversal and verification windows close. Keep unknown outcomes in a separate exception count. Report how many were excluded and whether they cluster by group. If this would bias the result, stop.
2. **Calls.** From the tool gateway or trace store, select one event per attempted invocation, including failed calls. Deduplicate repeated delivery of the same event using its run and attempt keys. A genuine retry must have a new attempt key. The export may contain zero events for a run. Confirm that this means no calls occurred before treating it as zero.
3. **Check linkage.** Use temporary opaque keys inside the approved environment. The exact CSV headers are in [fictional runs](../examples/fictional-runs.csv) and [fictional calls](../examples/fictional-calls.csv). The preparation script rejects duplicate run keys, orphan calls, extra columns and unrecognized results. It assigns temporary group numbers in first-seen order and strips keys. Do not combine separately numbered exports or share a lookup table. Include both periods in the same run of the script.
4. **Reconcile.** Compare unique runs, distinct attempts, verification counts, missing outcomes and variable cost with the source reports by period. Check example traces manually. Then compare calculated charges to current contracts separately. Existing allowances, included access, successful-call rules and refunds can produce different bills.

Use only extracts authorized for this purpose. Keep keys, logs, the derived counts and downloads inside the approved environment. Never put names, transcripts, tool arguments, prompts, secrets or real customer records in the repository. Numeric summaries can still be sensitive. The default ignore rules reduce accidental commits but cannot protect data copied elsewhere.

If you only have counts and a verified result, skip the script. Create a file with the header `calls,verified` as in the [simple example](../site/example.csv). Without a reliable outcome, measure usage and improve instrumentation before testing completion fees.

## Compare against current charges

A per-call estimate can overstate today's bill when a plan bundles usage. To check this, keep the same proposal and replace only the comparison baseline. Use the two fictional exports above and the [fictional charges](../examples/fictional-charges.csv). After running the preparation step, run this command from the repository root.

```sh
python3 -m scripts.reconcile examples/fictional-runs.csv examples/fictional-calls.csv examples/fictional-charges.csv private/demo/impact.csv
```

For a real analysis, have finance compute the charge attributable to this same workflow in period 2, after relevant discounts and allowances. Use the same opaque account keys as in the run register. Provide one nonnegative USD total per period 2 account, including zeros, with at most two decimal places. Exclude unrelated subscription fees and taxes consistently. A missing amount is unknown. Never substitute zero just to complete the table. If the workflow has no separable price, agree on an allocation or keep the comparison hypothetical.

The script rejects missing, duplicate or unmatched accounts. It sets the proposed rate on period 1 exactly as the simulator does. It compares the proposal to the supplied amounts without recalibrating. Output uses the temporary group numbers and omits source keys. Use a new output path each time. Options include `--rule per_call`, `--rule capped`, `--rule hybrid` (default), `--rule outcome`, `--cents 2` and `--cap 20`.

| Fictional group | Current charge | Proposed hybrid | Change | What to examine |
|---|---:|---:|---:|---|
| 1 | $0.00 | $0.80 | +$0.80 | A new charge for previously included work |
| 3 | $0.70 | $0.80 | +$0.10 | An increase of 14.3% |
| 2 | $1.00 | $0.40 | −$0.60 | Proposed charges fall below the $0.65 cost |
| Total | $1.70 | $2.00 | +$0.30 | An increase of 17.6% |

The same proposal appeared revenue-neutral against the hypothetical per-call baseline. The additional evidence changes that conclusion. This comparison relies on the approved amounts. It cannot reconstruct contract language, model refunds or verify an actual invoice. No invoice is issued.
